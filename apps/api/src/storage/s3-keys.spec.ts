import { toKey, toPath } from "./s3-keys.js";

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
});

describe("toPath", () => {
  it("removes the user's prefix", () => {
    expect(toPath(1, "user-1-files/My folder/Report 2026.txt")).toBe("My folder/Report 2026.txt");
  });
});
