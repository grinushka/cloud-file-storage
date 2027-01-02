import { BadRequestException } from "@nestjs/common";
import { toFileKey, toFolderKey, toFolderPrefix, toPath, toResourceKey } from "./s3-keys.js";

const USER_1_PREFIX_BYTES = Buffer.byteLength(toFolderPrefix(1, ""));

describe("toResourceKey", () => {
  it("adds the user's prefix to the path", () => {
    expect(toResourceKey(1, "My folder/Report 2026.txt")).toBe(
      "user-1-files/My folder/Report 2026.txt",
    );
  });

  it("accepts a file and a folder", () => {
    expect(toResourceKey(1, "a.txt")).toBe("user-1-files/a.txt");
    expect(toResourceKey(1, "docs/")).toBe("user-1-files/docs/");
  });

  it("does not mix up users 1 and 11", () => {
    expect(toResourceKey(11, "a.txt").startsWith(toFolderPrefix(1, ""))).toBe(false);
  });

  it("keeps %2E%2E as an ordinary name", () => {
    expect(toResourceKey(1, "%2E%2E/a.txt")).toBe("user-1-files/%2E%2E/a.txt");
  });

  it("stores a letter with a separate accent as one character", () => {
    expect(toResourceKey(1, "e\u0301.txt")).toBe("user-1-files/\u00E9.txt");
  });

  it.each(["", "../user-2-files/a.txt", "docs/../../user-2-files/", "/a.txt", "docs//a.txt"])(
    "throws a 400 for the invalid path %j",
    (path) => {
      expect(() => toResourceKey(1, path)).toThrow(BadRequestException);
    },
  );

  it("accepts a key of exactly 1024 bytes", () => {
    const key = toResourceKey(1, createPathOfBytes(1024 - USER_1_PREFIX_BYTES));

    expect(Buffer.byteLength(key)).toBe(1024);
  });

  it("throws a 400 when the key is 1025 bytes", () => {
    const path = createPathOfBytes(1025 - USER_1_PREFIX_BYTES);

    expect(() => toResourceKey(1, path)).toThrow(new BadRequestException("Path is too long"));
  });

  it("counts bytes and not characters", () => {
    const pathOf604Characters = `${"é".repeat(200)}/`.repeat(3) + "a";

    expect(() => toResourceKey(1, pathOf604Characters)).toThrow(
      new BadRequestException("Path is too long"),
    );
  });
});

describe("toFileKey", () => {
  it("adds the user's prefix to a file path", () => {
    expect(toFileKey(1, "docs/a.txt")).toBe("user-1-files/docs/a.txt");
  });

  it.each(["", "docs/"])("throws a 400 for the non-file path %j", (path) => {
    expect(() => toFileKey(1, path)).toThrow(BadRequestException);
  });
});

describe("toFolderKey", () => {
  it("adds the user's prefix to a folder path", () => {
    expect(toFolderKey(1, "docs/")).toBe("user-1-files/docs/");
  });

  it.each(["", "docs"])("throws a 400 for the non-folder path %j", (path) => {
    expect(() => toFolderKey(1, path)).toThrow(BadRequestException);
  });
});

describe("toFolderPrefix", () => {
  it("returns only the user's prefix for the root folder", () => {
    expect(toFolderPrefix(1, "")).toBe("user-1-files/");
  });

  it("adds the user's prefix to a folder path", () => {
    expect(toFolderPrefix(1, "docs/")).toBe("user-1-files/docs/");
  });

  it("throws a 400 for a path without a trailing / so docs does not match docs-old", () => {
    expect(() => toFolderPrefix(1, "docs")).toThrow(BadRequestException);
  });
});

describe("toPath", () => {
  it("removes the user's prefix", () => {
    expect(toPath(1, "user-1-files/My folder/Report 2026.txt")).toBe("My folder/Report 2026.txt");
  });
});

function createPathOfBytes(bytes: number): string {
  const folders = `${"a".repeat(249)}/`.repeat(4);

  return folders + "b".repeat(bytes - folders.length);
}
