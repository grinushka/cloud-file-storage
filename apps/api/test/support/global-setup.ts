import { execSync } from "node:child_process";
import { CreateBucketCommand, S3Client } from "@aws-sdk/client-s3";
import { PostgreSqlContainer } from "@testcontainers/postgresql";
import { RedisContainer } from "@testcontainers/redis";
import { GenericContainer, type StartedTestContainer, Wait } from "testcontainers";
import type { TestProject } from "vitest/node";

const POSTGRES_IMAGE = "postgres:18.7-alpine";
const REDIS_IMAGE = "redis:8.12.2-alpine";
const SEAWEEDFS_IMAGE = "chrislusf/seaweedfs:4.59";
const S3_PORT = 8333;

declare module "vitest" {
  export interface ProvidedContext {
    databaseUrl: string;
    redisUrl: string;
    s3Endpoint: string;
  }
}

export default async function setup(project: TestProject) {
  const env = project.config.env as Record<string, string>;

  const [postgres, redis, s3] = await Promise.all([
    new PostgreSqlContainer(POSTGRES_IMAGE).start(),
    new RedisContainer(REDIS_IMAGE).start(),
    startSeaweedfs(env),
  ]);

  const databaseUrl = postgres.getConnectionUri();
  const s3Endpoint = getS3Endpoint(s3);

  applyMigrations(databaseUrl);
  await createBucket(s3Endpoint, env);

  project.provide("databaseUrl", databaseUrl);
  project.provide("redisUrl", redis.getConnectionUrl());
  project.provide("s3Endpoint", s3Endpoint);

  return async function teardown() {
    await Promise.all([postgres.stop(), redis.stop(), s3.stop()]);
  };
}

function startSeaweedfs(env: Record<string, string>) {
  return new GenericContainer(SEAWEEDFS_IMAGE)
    .withCommand(["mini", "-s3.autoCreateBucket=false", "-master.telemetry=false"])
    .withEnvironment({
      AWS_ACCESS_KEY_ID: env.S3_ACCESS_KEY_ID,
      AWS_SECRET_ACCESS_KEY: env.S3_SECRET_ACCESS_KEY,
    })
    .withExposedPorts(S3_PORT)
    .withWaitStrategy(Wait.forHttp("/healthz", S3_PORT))
    .start();
}

function getS3Endpoint(container: StartedTestContainer) {
  const host = container.getHost();
  const port = container.getMappedPort(S3_PORT);

  return `http://${host}:${port}`;
}

async function createBucket(endpoint: string, env: Record<string, string>) {
  const client = new S3Client({
    endpoint,
    region: env.S3_REGION,
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    },
    forcePathStyle: true,
  });

  try {
    await client.send(new CreateBucketCommand({ Bucket: env.S3_BUCKET }));
  } finally {
    client.destroy();
  }
}

function applyMigrations(databaseUrl: string) {
  execSync("pnpm exec prisma migrate deploy", {
    cwd: new URL("../../", import.meta.url),
    env: { ...process.env, DATABASE_URL: databaseUrl },
  });
}
