import { describe, expect, it } from "vitest";
import { credentialsSchema } from "./auth.js";

const VALID_USERNAME = "user_1";
const VALID_PASSWORD = "password";

describe("credentialsSchema username", () => {
  it.each([
    ["3 characters", "abc"],
    ["32 characters", "a".repeat(32)],
    ["letters, digits and _", "user_1"],
  ])("accepts %s", (_description, username) => {
    expect(isValid(username, VALID_PASSWORD)).toBe(true);
  });

  it.each([
    ["2 characters", "ab"],
    ["33 characters", "a".repeat(33)],
    ["an uppercase letter", "User_1"],
    ["a hyphen", "user-1"],
    ["a space", "user 1"],
    ["a non-ASCII letter", "usér_1"],
  ])("rejects %s", (_description, username) => {
    expect(isValid(username, VALID_PASSWORD)).toBe(false);
  });
});

describe("credentialsSchema password", () => {
  it.each([
    ["8 characters", "a".repeat(8)],
    ["64 characters", "a".repeat(64)],
    ["64 non-ASCII characters", "é".repeat(64)],
  ])("accepts %s", (_description, password) => {
    expect(isValid(VALID_USERNAME, password)).toBe(true);
  });

  it.each([
    ["7 characters", "a".repeat(7)],
    ["65 characters", "a".repeat(65)],
  ])("rejects %s", (_description, password) => {
    expect(isValid(VALID_USERNAME, password)).toBe(false);
  });
});

function isValid(username: string, password: string): boolean {
  return credentialsSchema.safeParse({ username, password }).success;
}
