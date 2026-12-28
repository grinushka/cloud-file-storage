import { Injectable } from "@nestjs/common";
import type { Credentials } from "@app/shared";
import { PasswordService } from "./password.service.js";
import { type PublicUser, UserRepository } from "./user.repository.js";

@Injectable()
export class UsersService {
  constructor(
    private readonly users: UserRepository,
    private readonly passwords: PasswordService,
  ) {}

  async create({ username, password }: Credentials): Promise<PublicUser> {
    const passwordHash = await this.passwords.hash(password);

    return this.users.create({ username, passwordHash });
  }

  async findById(id: number): Promise<PublicUser | null> {
    return this.users.findById(id);
  }

  async findByCredentials({ username, password }: Credentials): Promise<PublicUser | null> {
    const user = await this.users.findByUsername(username);

    if (!user) {
      return null;
    }

    const isPasswordCorrect = await this.passwords.verify(user.passwordHash, password);
    return isPasswordCorrect ? { id: user.id, username: user.username } : null;
  }
}
