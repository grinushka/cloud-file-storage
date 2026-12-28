import {
  type NewUser,
  type PublicUser,
  UserRepository,
  type UserWithPasswordHash,
} from "../../src/users/user.repository.js";

export class InMemoryUserRepository implements UserRepository {
  readonly savedUsers: UserWithPasswordHash[] = [];

  async create({ username, passwordHash }: NewUser): Promise<PublicUser> {
    const id = this.savedUsers.length + 1;
    this.savedUsers.push({ id, username, passwordHash });

    return { id, username };
  }

  async findById(id: number): Promise<PublicUser | null> {
    const user = this.savedUsers.find((savedUser) => savedUser.id === id);

    return user ? { id: user.id, username: user.username } : null;
  }

  async findByUsername(username: string): Promise<UserWithPasswordHash | null> {
    return this.savedUsers.find((savedUser) => savedUser.username === username) ?? null;
  }
}
