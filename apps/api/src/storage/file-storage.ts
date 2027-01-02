import type { Readable } from "node:stream";

export type FileResource = {
  type: "FILE";
  path: string;
  name: string;
  size: number;
};

export type DirectoryResource = {
  type: "DIRECTORY";
  path: string;
  name: string;
};

export type Resource = FileResource | DirectoryResource;

export type OpenedFile = {
  stream: Readable;
  size: number;
};

export abstract class FileStorage {
  abstract findResource(userId: number, path: string): Promise<Resource | null>;

  abstract folderExists(userId: number, folderPath: string): Promise<boolean>;

  abstract listResourcesInFolder(userId: number, folderPath: string): Promise<Resource[]>;

  abstract listResourcesInFolderRecursively(
    userId: number,
    folderPath: string,
  ): Promise<Resource[]>;

  abstract openFile(userId: number, filePath: string): Promise<OpenedFile>;

  abstract createFolder(userId: number, folderPath: string): Promise<void>;

  abstract saveFile(userId: number, filePath: string, content: Readable): Promise<void>;

  abstract copyFile(userId: number, sourcePath: string, targetPath: string): Promise<void>;

  abstract deleteFile(userId: number, filePath: string): Promise<void>;

  abstract deleteFolder(userId: number, folderPath: string): Promise<void>;
}
