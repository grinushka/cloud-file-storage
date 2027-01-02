import { z } from "zod";

const MAX_SEGMENT_LENGTH = 255;

export const resourcePathSchema = z
  .string()
  .normalize("NFC")
  .min(1, "Must not be empty")
  .refine((path) => !path.startsWith("/"), "Must not start with /")
  .refine((path) => !path.includes("//"), "Must not contain //")
  .refine((path) => !path.includes("\\"), "Must not contain \\")
  .refine((path) => !hasControlCharacter(path), "Must not contain control characters")
  .refine((path) => !hasLoneSurrogate(path), "Must be valid Unicode")
  .refine((path) => !getSegments(path).some(isDotSegment), "Names . and .. are not allowed")
  .refine(
    (path) => !getSegments(path).some(hasSpaceAtEdge),
    "Names must not start or end with a space",
  )
  .refine(
    (path) => !getSegments(path).some(isTooLong),
    `Names must be at most ${MAX_SEGMENT_LENGTH} characters long`,
  );

export const filePathSchema = resourcePathSchema.refine(
  (path) => !path.endsWith("/"),
  "File path must not end with /",
);

export const folderPathSchema = resourcePathSchema.refine(
  (path) => path.endsWith("/"),
  "Folder path must end with /",
);

export const folderPathOrRootSchema = z.union([z.literal(""), folderPathSchema]);

export const resourceNameSchema = resourcePathSchema.refine(
  (name) => !name.includes("/"),
  "Name must not contain /",
);

function getSegments(path: string): string[] {
  return path.split("/");
}

function hasControlCharacter(path: string): boolean {
  return [...path].some((character) => character <= "\u001F" || character === "\u007F");
}

function hasLoneSurrogate(path: string): boolean {
  return /\p{Surrogate}/u.test(path);
}

function isDotSegment(segment: string): boolean {
  return segment === "." || segment === "..";
}

function hasSpaceAtEdge(segment: string): boolean {
  return segment.startsWith(" ") || segment.endsWith(" ");
}

function isTooLong(segment: string): boolean {
  return [...segment].length > MAX_SEGMENT_LENGTH;
}
