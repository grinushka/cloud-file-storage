import { toDirectoryResource, toFileResource, toResource } from "./to-resource.js";

describe("toResource", () => {
  it("returns a folder for a path with a trailing slash", () => {
    expect(toResource("docs/a/", 0)).toEqual({ type: "DIRECTORY", path: "docs/", name: "a" });
  });

  it("returns a file for a path without a trailing slash", () => {
    expect(toResource("docs/a", 5)).toEqual({ type: "FILE", path: "docs/", name: "a", size: 5 });
  });
});

describe("toFileResource", () => {
  it("splits the path into the parent folder and the name", () => {
    expect(toFileResource("My folder/docs/Report 2026.txt", 5)).toEqual({
      type: "FILE",
      path: "My folder/docs/",
      name: "Report 2026.txt",
      size: 5,
    });
  });

  it("returns an empty parent path for a file in the root", () => {
    expect(toFileResource("a.txt", 0)).toEqual({ type: "FILE", path: "", name: "a.txt", size: 0 });
  });
});

describe("toDirectoryResource", () => {
  it("returns the name without the trailing slash", () => {
    expect(toDirectoryResource("folder1/folder2/")).toEqual({
      type: "DIRECTORY",
      path: "folder1/",
      name: "folder2",
    });
  });

  it("returns an empty parent path for a folder in the root", () => {
    expect(toDirectoryResource("folder1/")).toEqual({
      type: "DIRECTORY",
      path: "",
      name: "folder1",
    });
  });
});
