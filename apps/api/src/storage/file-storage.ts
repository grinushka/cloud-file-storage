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
  // TODO: when adding endpoints, check the root with folderExists, because this throws a 400 for it
  abstract findResource(userId: number, path: string): Promise<Resource | null>;

  abstract folderExists(userId: number, folderPath: string): Promise<boolean>;

  abstract listResourcesInFolder(userId: number, folderPath: string): Promise<Resource[]>;

  abstract listResourcesInFolderRecursively(
    userId: number,
    folderPath: string,
  ): Promise<Resource[]>;

  abstract openFile(userId: number, filePath: string): Promise<OpenedFile>;

  // TODO: when adding POST /directory, return 409 if a file with the same name exists
  abstract createFolder(userId: number, folderPath: string): Promise<void>;

  // TODO: when adding upload, check the folder path joined with the file name by filePathSchema
  abstract saveFile(userId: number, filePath: string, content: Readable): Promise<void>;

  // TODO: when adding move, recreate folders with createFolder, because markers can't be copied
  // TODO: when adding move, check that all target keys fit 1024 bytes before the first copy
  abstract copyFile(userId: number, sourcePath: string, targetPath: string): Promise<void>;

  abstract deleteFile(userId: number, filePath: string): Promise<void>;

  abstract deleteFolder(userId: number, folderPath: string): Promise<void>;
}
