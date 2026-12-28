export type PublicUser = {
  id: number;
  username: string;
};

export type UserWithPasswordHash = PublicUser & {
  passwordHash: string;
};

export type NewUser = {
  username: string;
  passwordHash: string;
};

export abstract class UserRepository {
  abstract create(newUser: NewUser): Promise<PublicUser>;

  abstract findById(id: number): Promise<PublicUser | null>;

  abstract findByUsername(username: string): Promise<UserWithPasswordHash | null>;
}
