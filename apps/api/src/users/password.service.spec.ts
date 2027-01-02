import { PasswordService } from "./password.service.js";

describe("PasswordService", () => {
  const passwords = new PasswordService();

  it("hashes with argon2id and the OWASP minimum parameters", async () => {
    expect(await passwords.hash("password")).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
  });

  it("gives different hashes for the same password", async () => {
    expect(await passwords.hash("password")).not.toBe(await passwords.hash("password"));
  });

  it("accepts the right password and rejects a wrong one", async () => {
    const passwordHash = await passwords.hash("password");

    expect(await passwords.verify(passwordHash, "password")).toBe(true);
    expect(await passwords.verify(passwordHash, "passwore")).toBe(false);
  });

  it("checks every character of a 64-character non-ASCII password", async () => {
    const passwordHash = await passwords.hash("é".repeat(64));

    expect(await passwords.verify(passwordHash, "é".repeat(63) + "ü")).toBe(false);
  });
});
