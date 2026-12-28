import { ConflictException } from "@nestjs/common";
import { InMemoryUserRepository } from "../../test/support/in-memory-user.repository.js";
import { PasswordService } from "./password.service.js";
import { UsersService } from "./users.service.js";

const credentials = { username: "user_1", password: "password" };

describe("UsersService", () => {
  let repository: InMemoryUserRepository;
  let users: UsersService;

  beforeEach(() => {
    repository = new InMemoryUserRepository();
    users = new UsersService(repository, new PasswordService());
  });

  it("saves a new user with a hashed password", async () => {
    const createdUser = await users.create(credentials);

    expect(createdUser).toEqual({ id: 1, username: "user_1" });
    expect(repository.savedUsers).toEqual([
      { id: 1, username: "user_1", passwordHash: expect.stringMatching(/^\$argon2id\$/) },
    ]);
  });

  it("rejects a username that is already taken", async () => {
    await users.create(credentials);

    const secondCreate = users.create({ ...credentials, password: "other_password" });

    await expect(secondCreate).rejects.toThrow(ConflictException);
    expect(repository.savedUsers).toHaveLength(1);
  });

  it("returns the user without the hash when the password is right", async () => {
    const createdUser = await users.create(credentials);

    const foundUser = await users.findByCredentials(credentials);

    expect(foundUser).toEqual({ id: createdUser.id, username: "user_1" });
  });

  it("returns null when the password is wrong", async () => {
    await users.create(credentials);

    const foundUser = await users.findByCredentials({ ...credentials, password: "passwore" });

    expect(foundUser).toBeNull();
  });

  it("returns null when the username is unknown", async () => {
    const foundUser = await users.findByCredentials(credentials);

    expect(foundUser).toBeNull();
  });
});
