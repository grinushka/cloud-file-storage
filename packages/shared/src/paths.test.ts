import { describe, expect, it } from "vitest";
import {
  filePathSchema,
  folderPathOrRootSchema,
  folderPathSchema,
  resourceNameSchema,
  resourcePathSchema,
} from "./paths.js";

const DECOMPOSED_E_ACUTE = "e\u0301";
const COMPOSED_E_ACUTE = "\u00E9";

describe("resourcePathSchema", () => {
  it.each([
    ["a file", "docs/report.txt"],
    ["a folder", "docs/reports/"],
    ["Cyrillic letters", "\u0434\u043E\u043A/\u0444\u0430\u0439\u043B.txt"],
    ["spaces inside a name", "My folder/Report 2026.txt"],
    ["special URL characters", "a#b?c%d&e+f.txt"],
    ["dots that are part of a name", ".env/report..txt/..."],
    ["a name of 255 characters", `docs/${"a".repeat(255)}`],
    ["a name of 255 emoji", "😀".repeat(255)],
  ])("accepts %s", (_description, path) => {
    expect(resourcePathSchema.parse(path)).toBe(path);
  });

  it("keeps %2E%2E as an ordinary name", () => {
    expect(resourcePathSchema.parse("%2E%2E")).toBe("%2E%2E");
  });

  it("stores a letter with a separate accent as one character", () => {
    expect(resourcePathSchema.parse(`${DECOMPOSED_E_ACUTE}.txt`)).toBe(`${COMPOSED_E_ACUTE}.txt`);
  });

  it.each([
    ["an empty path", "", "Must not be empty"],
    ["an absolute path", "/docs/a.txt", "Must not start with /"],
    ["an empty segment", "docs//a.txt", "Must not contain //"],
    ["a backslash", "docs\\a.txt", "Must not contain \\"],
    ["the first control character", "a\u0000b", "Must not contain control characters"],
    ["the last control character before space", "a\u001Fb", "Must not contain control characters"],
    ["the Delete character", "a\u007Fb", "Must not contain control characters"],
    ["a lone high surrogate", "\uD800.txt", "Must be valid Unicode"],
    ["a lone low surrogate", "a\uDC00", "Must be valid Unicode"],
    ["a . segment", "docs/./a.txt", "Names . and .. are not allowed"],
    ["a .. segment", "a/../b", "Names . and .. are not allowed"],
    ["only ..", "..", "Names . and .. are not allowed"],
    ["a .. folder", "../", "Names . and .. are not allowed"],
    ["a space at the start of a name", "docs/ a.txt", "Names must not start or end with a space"],
    ["a space at the end of a name", "docs /a.txt", "Names must not start or end with a space"],
    [
      "a name of 256 characters",
      `docs/${"a".repeat(256)}`,
      "Names must be at most 255 characters long",
    ],
  ])("rejects %s", (_description, path, message) => {
    expect(getErrorMessages(resourcePathSchema.safeParse(path))).toEqual([message]);
  });

  it.each([
    ["a missing path", undefined],
    ["several paths", ["a", "b"]],
  ])("rejects %s", (_description, path) => {
    expect(resourcePathSchema.safeParse(path).success).toBe(false);
  });
});

describe("filePathSchema", () => {
  it("accepts a file", () => {
    expect(filePathSchema.parse("docs/a.txt")).toBe("docs/a.txt");
  });

  it.each(["docs/", "", "../a.txt"])("rejects %j", (path) => {
    expect(filePathSchema.safeParse(path).success).toBe(false);
  });
});

describe("folderPathSchema", () => {
  it("accepts a folder", () => {
    expect(folderPathSchema.parse("docs/reports/")).toBe("docs/reports/");
  });

  it.each(["docs", "", "../docs/"])("rejects %j", (path) => {
    expect(folderPathSchema.safeParse(path).success).toBe(false);
  });
});

describe("folderPathOrRootSchema", () => {
  it.each(["", "docs/"])("accepts %j", (path) => {
    expect(folderPathOrRootSchema.parse(path)).toBe(path);
  });

  it.each(["docs", "/", "../", undefined])("rejects %j", (path) => {
    expect(folderPathOrRootSchema.safeParse(path).success).toBe(false);
  });
});

describe("resourceNameSchema", () => {
  it("accepts a name", () => {
    expect(resourceNameSchema.parse("Report 2026.txt")).toBe("Report 2026.txt");
  });

  it.each(["docs/a.txt", "docs/", "", ".."])("rejects %j", (name) => {
    expect(resourceNameSchema.safeParse(name).success).toBe(false);
  });
});

function getErrorMessages(result: ReturnType<typeof resourcePathSchema.safeParse>): string[] {
  return result.error?.issues.map((issue) => issue.message) ?? [];
}
