import { toDirectoryResource, toFileResource } from "./to-resource.js";

describe("toFileResource", () => {
  it("splits the path into the parent folder and the name", () => {
    expect(toFileResource("Папка/docs/Отчёт 2026.txt", 5)).toEqual({
      type: "FILE",
      path: "Папка/docs/",
      name: "Отчёт 2026.txt",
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
