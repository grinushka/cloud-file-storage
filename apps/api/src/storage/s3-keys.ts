export function toKey(userId: number, path: string): string {
  return `${getUserPrefix(userId)}${path}`;
}

export function toPath(userId: number, key: string): string {
  return key.slice(getUserPrefix(userId).length);
}

function getUserPrefix(userId: number): string {
  return `user-${userId}-files/`;
}
