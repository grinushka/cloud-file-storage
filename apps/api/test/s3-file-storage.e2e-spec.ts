import { text } from "node:stream/consumers";
import { DeleteObjectsCommand, paginateListObjectsV2, PutObjectCommand } from "@aws-sdk/client-s3";
import { NotFoundException } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { Test, type TestingModule } from "@nestjs/testing";
import { envSchema } from "../src/config/env.schema.js";
import { S3Service } from "../src/s3/s3.service.js";
import { FileStorage } from "../src/storage/file-storage.js";
import { StorageModule } from "../src/storage/storage.module.js";

const USER_ID = 1;

describe("S3FileStorage", () => {
  let moduleRef: TestingModule;
  let storage: FileStorage;
  let s3: S3Service;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true, validationSchema: envSchema }),
        StorageModule,
      ],
    }).compile();
    await moduleRef.init();

    storage = moduleRef.get(FileStorage);
    s3 = moduleRef.get(S3Service, { strict: false });
  });

  beforeEach(async () => {
    await clearBucket();
  });

  afterAll(async () => {
    await moduleRef?.close();
  });

  async function clearBucket() {
    const pages = paginateListObjectsV2({ client: s3.client }, { Bucket: s3.bucket });
    const keys: string[] = [];

    for await (const { Contents = [] } of pages) {
      keys.push(...Contents.map(({ Key = "" }) => Key));
    }

    // SeaweedFS keeps an empty folder if its marker is deleted before its contents
    keys.reverse();

    while (keys.length > 0) {
      const Objects = keys.splice(0, 1000).map((Key) => ({ Key }));
      // oxlint-disable-next-line no-await-in-loop
      await s3.client.send(new DeleteObjectsCommand({ Bucket: s3.bucket, Delete: { Objects } }));
    }
  }

  async function putObject(key: string, content = "") {
    await s3.client.send(
      new PutObjectCommand({
        Bucket: s3.bucket,
        Key: key,
        Body: content,
        ContentLength: Buffer.byteLength(content),
      }),
    );
  }

  describe("findResource", () => {
    it("returns a file with its size", async () => {
      await putObject("user-1-files/My folder/");
      await putObject("user-1-files/My folder/Report 2026.txt", "hello");

      const resource = await storage.findResource(USER_ID, "My folder/Report 2026.txt");

      expect(resource).toEqual({
        type: "FILE",
        path: "My folder/",
        name: "Report 2026.txt",
        size: 5,
      });
    });

    it("returns an empty folder", async () => {
      await putObject("user-1-files/docs/");

      const resource = await storage.findResource(USER_ID, "docs/");

      expect(resource).toEqual({ type: "DIRECTORY", path: "", name: "docs" });
    });

    it("returns null when there is no such file or folder", async () => {
      expect(await storage.findResource(USER_ID, "missing.txt")).toBeNull();
      expect(await storage.findResource(USER_ID, "missing/")).toBeNull();
    });

    it("returns null for a file of another user", async () => {
      await putObject("user-2-files/secret.txt", "secret");

      expect(await storage.findResource(USER_ID, "secret.txt")).toBeNull();
    });
  });

  describe("folderExists", () => {
    it("returns true for the root of a user without files", async () => {
      expect(await storage.folderExists(USER_ID, "")).toBe(true);
    });

    it("returns true for an empty folder", async () => {
      await putObject("user-1-files/docs/");

      expect(await storage.folderExists(USER_ID, "docs/")).toBe(true);
    });

    it("returns false for a missing folder", async () => {
      expect(await storage.folderExists(USER_ID, "missing/")).toBe(false);
    });

    it("returns false for a folder of another user", async () => {
      await putObject("user-2-files/docs/");

      expect(await storage.folderExists(USER_ID, "docs/")).toBe(false);
    });
  });

  describe("listResourcesInFolder", () => {
    it("returns only direct children, without the folder itself", async () => {
      await putObject("user-1-files/docs/");
      await putObject("user-1-files/docs/a.txt", "hello");
      await putObject("user-1-files/docs/sub/");
      await putObject("user-1-files/docs/sub/deep.txt", "deep");
      await putObject("user-1-files/other.txt", "other");

      const resources = await storage.listResourcesInFolder(USER_ID, "docs/");

      expect(resources).toEqual([
        { type: "DIRECTORY", path: "docs/", name: "sub" },
        { type: "FILE", path: "docs/", name: "a.txt", size: 5 },
      ]);
    });

    it("returns only the current user's resources in the root", async () => {
      await putObject("user-1-files/mine.txt", "mine");
      await putObject("user-2-files/secret.txt", "secret");
      await putObject("user-11-files/secret.txt", "secret");

      const resources = await storage.listResourcesInFolder(USER_ID, "");

      expect(resources).toEqual([{ type: "FILE", path: "", name: "mine.txt", size: 4 }]);
    });

    it("returns an empty list for an empty folder", async () => {
      await putObject("user-1-files/docs/");

      expect(await storage.listResourcesInFolder(USER_ID, "docs/")).toEqual([]);
    });
  });

  describe("listResourcesInFolderRecursively", () => {
    it("returns everything inside, without the folder itself", async () => {
      await putObject("user-1-files/docs/");
      await putObject("user-1-files/docs/a.txt", "hello");
      await putObject("user-1-files/docs/sub/");
      await putObject("user-1-files/docs/sub/deep.txt", "deep");
      await putObject("user-1-files/other.txt", "other");

      const resources = await storage.listResourcesInFolderRecursively(USER_ID, "docs/");

      expect(resources).toEqual([
        { type: "FILE", path: "docs/", name: "a.txt", size: 5 },
        { type: "DIRECTORY", path: "docs/", name: "sub" },
        { type: "FILE", path: "docs/sub/", name: "deep.txt", size: 4 },
      ]);
    });
  });

  it("lists more than 1000 files", async () => {
    const keys = Array.from({ length: 1001 }, (_, index) => `user-1-files/many/${index}.txt`);

    await putObject("user-1-files/many/");

    while (keys.length > 0) {
      const batch = keys.splice(0, 50);
      // oxlint-disable-next-line no-await-in-loop
      await Promise.all(batch.map((key) => putObject(key)));
    }

    expect(await storage.listResourcesInFolder(USER_ID, "many/")).toHaveLength(1001);
    expect(await storage.listResourcesInFolderRecursively(USER_ID, "many/")).toHaveLength(1001);
  });

  describe("openFile", () => {
    it("returns the content as a stream and the size", async () => {
      await putObject("user-1-files/My folder/");
      await putObject("user-1-files/My folder/Report 2026.txt", "hello");

      const { stream, size } = await storage.openFile(USER_ID, "My folder/Report 2026.txt");

      expect(await text(stream)).toBe("hello");
      expect(size).toBe(5);
    });

    it("throws a 404 when there is no such file", async () => {
      await expect(storage.openFile(USER_ID, "missing.txt")).rejects.toThrow(NotFoundException);
    });

    it("throws a 404 for a file of another user", async () => {
      await putObject("user-2-files/secret.txt", "secret");

      await expect(storage.openFile(USER_ID, "secret.txt")).rejects.toThrow(NotFoundException);
    });
  });
});
