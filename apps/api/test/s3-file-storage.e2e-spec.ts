import { Readable } from "node:stream";
import { buffer, text } from "node:stream/consumers";
import {
  DeleteObjectsCommand,
  ListMultipartUploadsCommand,
  paginateListObjectsV2,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { NotFoundException } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { Test, type TestingModule } from "@nestjs/testing";
import { envSchema } from "../src/config/env.schema.js";
import { S3Service } from "../src/s3/s3.service.js";
import { FileStorage } from "../src/storage/file-storage.js";
import { StorageModule } from "../src/storage/storage.module.js";

const USER_ID = 1;

async function* breakAfterFirstPart() {
  yield Buffer.alloc(6 * 1024 * 1024);
  throw new Error("Connection lost");
}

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

  afterEach(() => {
    vi.restoreAllMocks();
  });

  async function listKeys() {
    const pages = paginateListObjectsV2({ client: s3.client }, { Bucket: s3.bucket });
    const keys: string[] = [];

    for await (const { Contents = [] } of pages) {
      keys.push(...Contents.map(({ Key = "" }) => Key));
    }

    return keys;
  }

  async function clearBucket() {
    const keys = await listKeys();

    // SeaweedFS removes only empty folders, so delete the contents first and the folder last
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

    it("returns a folder", async () => {
      await putObject("user-1-files/docs/");

      const resource = await storage.findResource(USER_ID, "docs/");

      expect(resource).toEqual({ type: "DIRECTORY", path: "", name: "docs" });
    });

    it("returns null when the file or folder does not exist", async () => {
      expect(await storage.findResource(USER_ID, "missing.txt")).toBeNull();
      expect(await storage.findResource(USER_ID, "missing/")).toBeNull();
    });

    it("returns null when the file belongs to another user", async () => {
      await putObject("user-2-files/secret.txt", "secret");

      expect(await storage.findResource(USER_ID, "secret.txt")).toBeNull();
    });
  });

  describe("folderExists", () => {
    it("returns true for the root folder when the user has no files", async () => {
      expect(await storage.folderExists(USER_ID, "")).toBe(true);
    });

    it("returns true when the folder is empty", async () => {
      await putObject("user-1-files/docs/");

      expect(await storage.folderExists(USER_ID, "docs/")).toBe(true);
    });

    it("returns false when the folder does not exist", async () => {
      expect(await storage.folderExists(USER_ID, "missing/")).toBe(false);
    });

    it("returns false when the folder belongs to another user", async () => {
      await putObject("user-2-files/docs/");

      expect(await storage.folderExists(USER_ID, "docs/")).toBe(false);
    });
  });

  describe("listResourcesInFolder", () => {
    it("returns files and folders but not the contents of subfolders", async () => {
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

    it("does not return files of other users", async () => {
      await putObject("user-1-files/mine.txt", "mine");
      await putObject("user-2-files/secret.txt", "secret");
      await putObject("user-11-files/secret.txt", "secret");

      const resources = await storage.listResourcesInFolder(USER_ID, "");

      expect(resources).toEqual([{ type: "FILE", path: "", name: "mine.txt", size: 4 }]);
    });

    it("returns an empty list when the folder is empty", async () => {
      await putObject("user-1-files/docs/");

      expect(await storage.listResourcesInFolder(USER_ID, "docs/")).toEqual([]);
    });
  });

  describe("listResourcesInFolderRecursively", () => {
    it("returns files and folders from all subfolders too", async () => {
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

  describe("a folder with more than 1000 files", () => {
    beforeEach(async () => {
      const keys = Array.from({ length: 1001 }, (_, index) => `user-1-files/many/${index}.txt`);

      await putObject("user-1-files/many/");

      while (keys.length > 0) {
        const batch = keys.splice(0, 50);
        // oxlint-disable-next-line no-await-in-loop
        await Promise.all(batch.map((key) => putObject(key)));
      }
    });

    it("lists all files", async () => {
      expect(await storage.listResourcesInFolder(USER_ID, "many/")).toHaveLength(1001);
      expect(await storage.listResourcesInFolderRecursively(USER_ID, "many/")).toHaveLength(1001);
    });

    it("deletes all files and the folder", async () => {
      await storage.deleteFolder(USER_ID, "many/");

      expect(await listKeys()).toEqual([]);
      expect(await storage.folderExists(USER_ID, "many/")).toBe(false);
    });
  });

  describe("openFile", () => {
    it("returns the file content and size", async () => {
      await putObject("user-1-files/My folder/");
      await putObject("user-1-files/My folder/Report 2026.txt", "hello");

      const { stream, size } = await storage.openFile(USER_ID, "My folder/Report 2026.txt");

      expect(await text(stream)).toBe("hello");
      expect(size).toBe(5);
    });

    it("throws a 404 when the file does not exist", async () => {
      await expect(storage.openFile(USER_ID, "missing.txt")).rejects.toThrow(NotFoundException);
    });

    it("throws a 404 when the file belongs to another user", async () => {
      await putObject("user-2-files/secret.txt", "secret");

      await expect(storage.openFile(USER_ID, "secret.txt")).rejects.toThrow(NotFoundException);
    });
  });

  describe("createFolder", () => {
    it("creates an empty folder", async () => {
      await storage.createFolder(USER_ID, "My folder/");

      expect(await listKeys()).toEqual(["user-1-files/My folder/"]);
      expect(await storage.folderExists(USER_ID, "My folder/")).toBe(true);
      expect(await storage.listResourcesInFolder(USER_ID, "My folder/")).toEqual([]);
    });
  });

  describe("saveFile", () => {
    it("saves a file with its content", async () => {
      await storage.createFolder(USER_ID, "My folder/");
      await storage.saveFile(USER_ID, "My folder/Report 2026.txt", Readable.from(["hel", "lo"]));

      const { stream, size } = await storage.openFile(USER_ID, "My folder/Report 2026.txt");

      expect(await text(stream)).toBe("hello");
      expect(size).toBe(5);
    });

    it("saves an empty file", async () => {
      await storage.saveFile(USER_ID, "empty.txt", Readable.from([]));

      const resource = await storage.findResource(USER_ID, "empty.txt");

      expect(resource).toEqual({ type: "FILE", path: "", name: "empty.txt", size: 0 });
    });

    it("saves a large file", async () => {
      const chunks = ["a", "b", "c"].map((letter) => Buffer.alloc(4 * 1024 * 1024, letter));

      await storage.saveFile(USER_ID, "big.bin", Readable.from(chunks));

      const { stream } = await storage.openFile(USER_ID, "big.bin");
      const content = await buffer(stream);

      expect(content.equals(Buffer.concat(chunks))).toBe(true);
    });

    it("deletes everything already uploaded when the upload breaks in the middle", async () => {
      const saving = storage.saveFile(USER_ID, "big.bin", Readable.from(breakAfterFirstPart()));

      await expect(saving).rejects.toThrow("Connection lost");

      const { Uploads = [] } = await s3.client.send(
        new ListMultipartUploadsCommand({ Bucket: s3.bucket }),
      );

      expect(await listKeys()).toEqual([]);
      expect(Uploads).toEqual([]);
    });
  });

  describe("copyFile", () => {
    it.each(["Report 2026.txt", "100% done #1?.txt", "a+b&c=d.txt", "café.txt"])(
      'copies a file named "%s" and keeps the original',
      async (name) => {
        await putObject(`user-1-files/${name}`, "hello");
        await storage.createFolder(USER_ID, "copies/");

        await storage.copyFile(USER_ID, name, `copies/${name}`);

        const { stream } = await storage.openFile(USER_ID, `copies/${name}`);

        expect(await text(stream)).toBe("hello");
        expect(await storage.findResource(USER_ID, name)).not.toBeNull();
      },
    );

    it("throws a 404 when the file does not exist", async () => {
      await expect(storage.copyFile(USER_ID, "missing.txt", "copy.txt")).rejects.toThrow(
        NotFoundException,
      );
    });

    it("throws a 404 when the file belongs to another user", async () => {
      await putObject("user-2-files/secret.txt", "secret");

      await expect(storage.copyFile(USER_ID, "secret.txt", "copy.txt")).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe("deleteFile", () => {
    it("deletes the file but keeps other files", async () => {
      await putObject("user-1-files/a.txt", "mine");
      await putObject("user-1-files/b.txt", "mine");
      await putObject("user-2-files/a.txt", "other");

      await storage.deleteFile(USER_ID, "a.txt");

      expect(await listKeys()).toEqual(["user-1-files/b.txt", "user-2-files/a.txt"]);
    });
  });

  describe("deleteFolder", () => {
    it("deletes the folder and its contents but keeps other folders", async () => {
      await putObject("user-1-files/docs/");
      await putObject("user-1-files/docs/a.txt", "a");
      await putObject("user-1-files/docs/sub/");
      await putObject("user-1-files/docs/sub/deep.txt", "deep");
      await putObject("user-1-files/docs-old/");
      await putObject("user-2-files/docs/");

      await storage.deleteFolder(USER_ID, "docs/");

      expect(await listKeys()).toEqual(["user-1-files/docs-old/", "user-2-files/docs/"]);
      expect(await storage.folderExists(USER_ID, "docs/")).toBe(false);
    });

    it("throws an error when S3 fails to delete a file", async () => {
      await putObject("user-1-files/docs/");

      const send = s3.client.send.bind(s3.client);
      vi.spyOn(s3.client, "send").mockImplementation((command: unknown) =>
        command instanceof DeleteObjectsCommand
          ? Promise.resolve({ Errors: [{ Key: "user-1-files/docs/", Code: "AccessDenied" }] })
          : send(command as never),
      );

      await expect(storage.deleteFolder(USER_ID, "docs/")).rejects.toThrow(
        "S3 did not delete 1 of 1 objects, first error: AccessDenied",
      );
    });
  });
});
