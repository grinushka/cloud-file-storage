import { execSync } from "node:child_process";
import { PostgreSqlContainer } from "@testcontainers/postgresql";
import { RedisContainer } from "@testcontainers/redis";
import type { TestProject } from "vitest/node";

const POSTGRES_IMAGE = "postgres:18.7-alpine";
const REDIS_IMAGE = "redis:8.12.2-alpine";

declare module "vitest" {
  export interface ProvidedContext {
    databaseUrl: string;
    redisUrl: string;
  }
}

export default async function setup(project: TestProject) {
  const [postgres, redis] = await Promise.all([
    new PostgreSqlContainer(POSTGRES_IMAGE).start(),
    new RedisContainer(REDIS_IMAGE).start(),
  ]);

  const databaseUrl = postgres.getConnectionUri();
  applyMigrations(databaseUrl);

  project.provide("databaseUrl", databaseUrl);
  project.provide("redisUrl", redis.getConnectionUrl());

  return async function teardown() {
    await Promise.all([postgres.stop(), redis.stop()]);
  };
}

function applyMigrations(databaseUrl: string) {
  execSync("pnpm exec prisma migrate deploy", {
    cwd: new URL("../../", import.meta.url),
    env: { ...process.env, DATABASE_URL: databaseUrl },
  });
}
