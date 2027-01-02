import type { Readable } from "node:stream";
import {
  GetObjectCommand,
  HeadObjectCommand,
  NoSuchKey,
  NotFound,
  paginateListObjectsV2,
} from "@aws-sdk/client-s3";
import { Injectable, NotFoundException } from "@nestjs/common";
import { S3Service } from "../s3/s3.service.js";
import { FileStorage, type OpenedFile, type Resource } from "./file-storage.js";
import { toKey, toPath } from "./s3-keys.js";
import { toDirectoryResource, toFileResource, toResource } from "./to-resource.js";

@Injectable()
export class S3FileStorage implements FileStorage {
  constructor(private readonly s3: S3Service) {}

  async findResource(userId: number, path: string): Promise<Resource | null> {
    try {
      const { ContentLength = 0 } = await this.s3.client.send(
        new HeadObjectCommand({ Bucket: this.s3.bucket, Key: toKey(userId, path) }),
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
    const folderKey = toKey(userId, folderPath);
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
  async listResourcesInFolderRecursively(userId: number, folderPath: string): Promise<Resource[]> {
    const folderKey = toKey(userId, folderPath);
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
        new GetObjectCommand({ Bucket: this.s3.bucket, Key: toKey(userId, filePath) }),
      );

      return { stream: Body as Readable, size: ContentLength };
    } catch (error) {
      if (isNotFound(error)) {
        throw new NotFoundException("Resource not found");
      }

      throw error;
    }
  }
}

function isNotFound(error: unknown): boolean {
  return error instanceof NotFound || error instanceof NoSuchKey;
}
