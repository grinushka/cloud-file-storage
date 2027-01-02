import type { DirectoryResource, FileResource, Resource } from "./file-storage.js";

export function toResource(path: string, size: number): Resource {
  return path.endsWith("/") ? toDirectoryResource(path) : toFileResource(path, size);
}

export function toFileResource(filePath: string, size: number): FileResource {
  return { type: "FILE", ...splitPath(filePath), size };
}

export function toDirectoryResource(folderPath: string): DirectoryResource {
  const pathWithoutSlash = folderPath.slice(0, -1);

  return { type: "DIRECTORY", ...splitPath(pathWithoutSlash) };
}

function splitPath(resourcePath: string) {
  const nameStart = resourcePath.lastIndexOf("/") + 1;

  return { path: resourcePath.slice(0, nameStart), name: resourcePath.slice(nameStart) };
}
