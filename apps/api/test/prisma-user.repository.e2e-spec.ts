import { ConflictException } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { Test, type TestingModule } from "@nestjs/testing";
import { envSchema } from "../src/config/env.schema.js";
import { PrismaModule } from "../src/prisma/prisma.module.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { PrismaUserRepository } from "../src/users/prisma-user.repository.js";

const newUser = { username: "user_1", passwordHash: "test-hash" };

describe("PrismaUserRepository", () => {
  let moduleRef: TestingModule;
  let repository: PrismaUserRepository;
  let prisma: PrismaService;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true, validationSchema: envSchema }),
        PrismaModule,
      ],
      providers: [PrismaUserRepository],
    }).compile();
    await moduleRef.init();

    repository = moduleRef.get(PrismaUserRepository);
    prisma = moduleRef.get(PrismaService, { strict: false });
  });

  beforeEach(async () => {
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await moduleRef?.close();
  });

  it("saves a new user and returns it without the hash", async () => {
    const createdUser = await repository.create(newUser);

    const savedUsers = await prisma.user.findMany();

    expect(createdUser).toEqual({ id: expect.any(Number), username: "user_1" });
    expect(savedUsers).toEqual([{ ...newUser, id: createdUser.id, createdAt: expect.any(Date) }]);
  });

  it("rejects a username that is already taken", async () => {
    await repository.create(newUser);

    const secondCreate = repository.create({ ...newUser, passwordHash: "other-hash" });

    await expect(secondCreate).rejects.toThrow(ConflictException);
    expect(await prisma.user.count()).toBe(1);
  });

  it("finds a user by id without the hash", async () => {
    const createdUser = await repository.create(newUser);

    const foundUser = await repository.findById(createdUser.id);

    expect(foundUser).toEqual({ id: createdUser.id, username: "user_1" });
  });

  it("finds a user by username with the hash", async () => {
    const createdUser = await repository.create(newUser);

    const foundUser = await repository.findByUsername("user_1");

    expect(foundUser).toEqual({ ...newUser, id: createdUser.id });
  });

  it("returns null when there is no such user", async () => {
    expect(await repository.findById(1)).toBeNull();
    expect(await repository.findByUsername("user_1")).toBeNull();
  });
});
