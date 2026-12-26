import { ConflictException } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { Test, type TestingModule } from "@nestjs/testing";
import { envSchema } from "../src/config/env.schema.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { UsersModule } from "../src/users/users.module.js";
import { UsersService } from "../src/users/users.service.js";

const credentials = { username: "user_1", password: "password" };

describe("UsersService", () => {
  let moduleRef: TestingModule;
  let users: UsersService;
  let prisma: PrismaService;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true, validationSchema: envSchema }),
        UsersModule,
      ],
    }).compile();
    await moduleRef.init();

    users = moduleRef.get(UsersService);
    prisma = moduleRef.get(PrismaService, { strict: false });
  });

  beforeEach(async () => {
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await moduleRef?.close();
  });

  it("saves a new user with a hashed password", async () => {
    const createdUser = await users.create(credentials);

    const savedUsers = await prisma.user.findMany();

    expect(savedUsers).toEqual([
      {
        id: createdUser.id,
        username: "user_1",
        passwordHash: expect.stringMatching(/^\$argon2id\$/),
        createdAt: expect.any(Date),
      },
    ]);
  });

  it("rejects a username that is already taken", async () => {
    await users.create(credentials);

    const secondCreate = users.create({ ...credentials, password: "other_password" });

    await expect(secondCreate).rejects.toThrow(ConflictException);
    expect(await prisma.user.count()).toBe(1);
  });

  it("returns the user when the password is right", async () => {
    const createdUser = await users.create(credentials);

    const foundUser = await users.findByCredentials(credentials);

    expect(foundUser).toEqual({ id: createdUser.id, username: "user_1" });
  });

  it("returns null when the password is wrong", async () => {
    await users.create(credentials);

    const foundUser = await users.findByCredentials({ ...credentials, password: "passwore" });

    expect(foundUser).toBeNull();
  });
});
