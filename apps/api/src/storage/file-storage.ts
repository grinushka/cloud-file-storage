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
