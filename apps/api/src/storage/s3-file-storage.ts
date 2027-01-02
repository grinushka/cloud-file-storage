import type { Readable } from "node:stream";
import {
  CopyObjectCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  NoSuchKey,
  NotFound,
  paginateListObjectsV2,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import { Injectable, NotFoundException } from "@nestjs/common";
import { S3Service } from "../s3/s3.service.js";
import { FileStorage, type OpenedFile, type Resource } from "./file-storage.js";
import { toFileKey, toFolderKey, toFolderPrefix, toPath, toResourceKey } from "./s3-keys.js";
import { toDirectoryResource, toFileResource, toResource } from "./to-resource.js";

const MAX_KEYS_PER_DELETE = 1000;

@Injectable()
export class S3FileStorage implements FileStorage {
  constructor(private readonly s3: S3Service) {}

  async findResource(userId: number, path: string): Promise<Resource | null> {
    try {
      const { ContentLength = 0 } = await this.s3.client.send(
        new HeadObjectCommand({ Bucket: this.s3.bucket, Key: toResourceKey(userId, path) }),
      );

      return toResource(path, ContentLength);
    } catch (error) {
      if (isNotFound(error)) {
        return null;
      }

      throw error;
    }
  }

  async folderExists(userId: number, folderPath: string): Promise<boolean> {
    if (folderPath === "") {
      return true;
    }

    const resource = await this.findResource(userId, folderPath);

    return resource?.type === "DIRECTORY";
  }

  async listResourcesInFolder(userId: number, folderPath: string): Promise<Resource[]> {
    const folderKey = toFolderPrefix(userId, folderPath);
    const pages = paginateListObjectsV2(
      { client: this.s3.client },
      { Bucket: this.s3.bucket, Prefix: folderKey, Delimiter: "/" },
    );
    const folders: Resource[] = [];
    const files: Resource[] = [];

    for await (const { CommonPrefixes = [], Contents = [] } of pages) {
      for (const { Prefix = "" } of CommonPrefixes) {
        folders.push(toDirectoryResource(toPath(userId, Prefix)));
      }

      for (const { Key = "", Size = 0 } of Contents) {
        if (Key !== folderKey) {
          files.push(toFileResource(toPath(userId, Key), Size));
        }
      }
    }

    return [...folders, ...files];
  }

  // TODO: when adding search, also return folders that have no marker (spec 8.9)
  // TODO: when adding search, normalize the query to NFC, because stored paths are in NFC
  async listResourcesInFolderRecursively(userId: number, folderPath: string): Promise<Resource[]> {
    const folderKey = toFolderPrefix(userId, folderPath);
    const pages = paginateListObjectsV2(
      { client: this.s3.client },
      { Bucket: this.s3.bucket, Prefix: folderKey },
    );
    const resources: Resource[] = [];

    for await (const { Contents = [] } of pages) {
      for (const { Key = "", Size = 0 } of Contents) {
        if (Key !== folderKey) {
          resources.push(toResource(toPath(userId, Key), Size));
        }
      }
    }

    return resources;
  }

  async openFile(userId: number, filePath: string): Promise<OpenedFile> {
    try {
      const { Body, ContentLength = 0 } = await this.s3.client.send(
        new GetObjectCommand({ Bucket: this.s3.bucket, Key: toFileKey(userId, filePath) }),
      );

      return { stream: Body as Readable, size: ContentLength };
    } catch (error) {
      if (isNotFound(error)) {
        throw new NotFoundException("Resource not found");
      }

      throw error;
    }
  }

  async createFolder(userId: number, folderPath: string): Promise<void> {
    await this.s3.client.send(
      new PutObjectCommand({
        Bucket: this.s3.bucket,
        Key: toFolderKey(userId, folderPath),
        ContentLength: 0,
      }),
    );
  }

  async saveFile(userId: number, filePath: string, content: Readable): Promise<void> {
    const upload = new Upload({
      client: this.s3.client,
      params: { Bucket: this.s3.bucket, Key: toFileKey(userId, filePath), Body: content },
    });

    await upload.done();
  }

  async copyFile(userId: number, sourcePath: string, targetPath: string): Promise<void> {
    try {
      await this.s3.client.send(
        new CopyObjectCommand({
          Bucket: this.s3.bucket,
          Key: toFileKey(userId, targetPath),
          CopySource: toCopySource(this.s3.bucket, toFileKey(userId, sourcePath)),
        }),
      );
    } catch (error) {
      if (isNotFound(error)) {
        throw new NotFoundException("Resource not found");
      }

      throw error;
    }
  }

  async deleteFile(userId: number, filePath: string): Promise<void> {
    await this.s3.client.send(
      new DeleteObjectCommand({ Bucket: this.s3.bucket, Key: toFileKey(userId, filePath) }),
    );
  }

  async deleteFolder(userId: number, folderPath: string): Promise<void> {
    const keys = await this.listKeysInFolder(toFolderKey(userId, folderPath));

    // SeaweedFS removes only empty folders, so delete the contents first and the folder last
    keys.reverse();

    while (keys.length > 0) {
      // oxlint-disable-next-line no-await-in-loop
      await this.deleteObjects(keys.splice(0, MAX_KEYS_PER_DELETE));
    }
  }

  private async listKeysInFolder(folderKey: string): Promise<string[]> {
    const pages = paginateListObjectsV2(
      { client: this.s3.client },
      { Bucket: this.s3.bucket, Prefix: folderKey },
    );
    const keys: string[] = [];

    for await (const { Contents = [] } of pages) {
      keys.push(...Contents.map(({ Key = "" }) => Key));
    }

    return keys;
  }

  private async deleteObjects(keys: string[]): Promise<void> {
    const { Errors = [] } = await this.s3.client.send(
      new DeleteObjectsCommand({
        Bucket: this.s3.bucket,
        Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true },
      }),
    );
    const [firstError] = Errors;

    if (firstError) {
      throw new Error(
        `S3 did not delete ${Errors.length} of ${keys.length} objects, first error: ${firstError.Code}`,
      );
    }
  }
}

function toCopySource(bucket: string, key: string): string {
  return `${bucket}/${key}`.split("/").map(encodeURIComponent).join("/");
}

function isNotFound(error: unknown): boolean {
  return error instanceof NotFound || error instanceof NoSuchKey;
}
