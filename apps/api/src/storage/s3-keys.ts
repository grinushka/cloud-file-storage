import {
  filePathSchema,
  folderPathOrRootSchema,
  folderPathSchema,
  resourcePathSchema,
} from "@app/shared";
import { BadRequestException } from "@nestjs/common";
import type { ZodType } from "zod";

const MAX_KEY_BYTES = 1024;

export function toResourceKey(userId: number, path: string): string {
  return toKey(userId, path, resourcePathSchema);
}

export function toFileKey(userId: number, filePath: string): string {
  return toKey(userId, filePath, filePathSchema);
}

export function toFolderKey(userId: number, folderPath: string): string {
  return toKey(userId, folderPath, folderPathSchema);
}

export function toFolderPrefix(userId: number, folderPath: string): string {
  return toKey(userId, folderPath, folderPathOrRootSchema);
}

export function toPath(userId: number, key: string): string {
  return key.slice(getUserPrefix(userId).length);
}

function toKey(userId: number, path: string, pathSchema: ZodType<string>): string {
  const result = pathSchema.safeParse(path);

  if (!result.success) {
    throw new BadRequestException(result.error.issues.map((issue) => issue.message));
  }

  const key = `${getUserPrefix(userId)}${result.data}`;
  const isTooLong = Buffer.byteLength(key) > MAX_KEY_BYTES;

  if (isTooLong) {
    throw new BadRequestException("Path is too long");
  }

  return key;
}

function getUserPrefix(userId: number): string {
  return `user-${userId}-files/`;
}
