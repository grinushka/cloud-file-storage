import { resourcePathSchema } from "@app/shared";
import { BadRequestException } from "@nestjs/common";

const MAX_KEY_BYTES = 1024;

export function toKey(userId: number, path: string): string {
  const key = `${getUserPrefix(userId)}${validatePath(path)}`;

  if (Buffer.byteLength(key) > MAX_KEY_BYTES) {
    throw new BadRequestException("Path is too long");
  }

  return key;
}

export function toPath(userId: number, key: string): string {
  return key.slice(getUserPrefix(userId).length);
}

function validatePath(path: string): string {
  const isRoot = path === "";

  if (isRoot) {
    return path;
  }

  const result = resourcePathSchema.safeParse(path);

  if (!result.success) {
    throw new BadRequestException(result.error.issues.map((issue) => issue.message));
  }

  return result.data;
}

function getUserPrefix(userId: number): string {
  return `user-${userId}-files/`;
}
