import { ConflictException, Injectable } from "@nestjs/common";
import type { Credentials } from "@app/shared";
import { Prisma, type User } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { PasswordService } from "./password.service.js";

export type PublicUser = Pick<User, "id" | "username">;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
  ) {}

  async create({ username, password }: Credentials): Promise<PublicUser> {
    const passwordHash = await this.passwords.hash(password);

    try {
      return await this.prisma.user.create({
        data: { username, passwordHash },
        select: { id: true, username: true },
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException("Username is already taken");
      }

      throw error;
    }
  }

  async findById(id: number): Promise<PublicUser | null> {
    return this.prisma.user.findUnique({
      where: { id },
      select: { id: true, username: true },
    });
  }

  async findByCredentials({ username, password }: Credentials): Promise<PublicUser | null> {
    const user = await this.prisma.user.findUnique({ where: { username } });

    if (!user) {
      return null;
    }

    const isPasswordCorrect = await this.passwords.verify(user.passwordHash, password);
    return isPasswordCorrect ? { id: user.id, username: user.username } : null;
  }
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}
