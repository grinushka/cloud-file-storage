import { BadRequestException } from "@nestjs/common";
import { toKey, toPath } from "./s3-keys.js";

const USER_1_PREFIX_BYTES = 13;

describe("toKey", () => {
  it("adds the user's prefix to the path", () => {
    expect(toKey(1, "My folder/Report 2026.txt")).toBe("user-1-files/My folder/Report 2026.txt");
  });

  it("returns only the user's prefix when the path is the root folder", () => {
    expect(toKey(1, "")).toBe("user-1-files/");
  });

  it("does not mix up users 1 and 11", () => {
    expect(toKey(11, "a.txt").startsWith(toKey(1, ""))).toBe(false);
  });

  it("keeps %2E%2E as an ordinary name", () => {
    expect(toKey(1, "%2E%2E/a.txt")).toBe("user-1-files/%2E%2E/a.txt");
  });

  it("stores a letter with a separate accent as one character", () => {
    expect(toKey(1, "e\u0301.txt")).toBe("user-1-files/\u00E9.txt");
  });

  it.each(["../user-2-files/a.txt", "docs/../../user-2-files/", "/a.txt", "docs//a.txt"])(
    "throws a 400 for the invalid path %j",
    (path) => {
      expect(() => toKey(1, path)).toThrow(BadRequestException);
    },
  );

  it("accepts a key of exactly 1024 bytes", () => {
    expect(Buffer.byteLength(toKey(1, createPathOfBytes(1024 - USER_1_PREFIX_BYTES)))).toBe(1024);
  });

  it("throws a 400 when the key is 1025 bytes", () => {
    const path = createPathOfBytes(1025 - USER_1_PREFIX_BYTES);

    expect(() => toKey(1, path)).toThrow(new BadRequestException("Path is too long"));
  });

  it("counts bytes and not characters", () => {
    const pathOf604Characters = `${"é".repeat(200)}/`.repeat(3) + "a";

    expect(() => toKey(1, pathOf604Characters)).toThrow(
      new BadRequestException("Path is too long"),
    );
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
