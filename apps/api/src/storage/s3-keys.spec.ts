import { toKey, toPath } from "./s3-keys.js";

describe("toKey", () => {
  it("puts the path under the user's prefix", () => {
    expect(toKey(1, "My folder/Report 2026.txt")).toBe("user-1-files/My folder/Report 2026.txt");
  });

  it("returns the user's prefix for the root folder", () => {
    expect(toKey(1, "")).toBe("user-1-files/");
  });

  it("keeps users with similar ids apart", () => {
    expect(toKey(11, "a.txt").startsWith(toKey(1, ""))).toBe(false);
  });
});

describe("toPath", () => {
  it("removes the user's prefix", () => {
    expect(toPath(1, "user-1-files/My folder/Report 2026.txt")).toBe("My folder/Report 2026.txt");
  });
});
