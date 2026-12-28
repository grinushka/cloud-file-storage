import { ConflictException, Injectable } from "@nestjs/common";
import { Prisma } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import {
  type NewUser,
  type PublicUser,
  UserRepository,
  type UserWithPasswordHash,
} from "./user.repository.js";

@Injectable()
export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create({ username, passwordHash }: NewUser): Promise<PublicUser> {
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

  async findByUsername(username: string): Promise<UserWithPasswordHash | null> {
    return this.prisma.user.findUnique({
      where: { username },
      select: { id: true, username: true, passwordHash: true },
    });
  }
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}
