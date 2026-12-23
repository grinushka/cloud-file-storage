import { envSchema, MAX_UPLOAD_FILE_SIZE_BYTES } from "./env.schema.js";

const validEnv = {
  NODE_ENV: "production",
  PORT: "8080",
  DATABASE_URL: "postgresql://app:app@localhost:5432/cloud_file_storage",
  REDIS_URL: "redis://localhost:6379",
  SESSION_SECRET: "a".repeat(32),
  SESSION_TTL_SECONDS: "3600",
  COOKIE_SECURE: "true",
  TRUST_PROXY: "false",
  S3_ENDPOINT: "http://localhost:8333",
  S3_REGION: "eu-central-1",
  S3_ACCESS_KEY_ID: "key",
  S3_SECRET_ACCESS_KEY: "secret",
  S3_BUCKET: "user-files",
  S3_FORCE_PATH_STYLE: "true",
  UPLOAD_MAX_FILE_SIZE_BYTES: "1048576",
  UPLOAD_MAX_FILES: "10",
  SWAGGER_ENABLED: "false",
};

function issuePaths(env: Record<string, string | undefined>) {
  const result = envSchema.safeParse(env);
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join("."));
}

describe("envSchema", () => {
  it("parses a valid env into typed values", () => {
    expect(envSchema.parse(validEnv)).toEqual({
      ...validEnv,
      PORT: 8080,
      SESSION_TTL_SECONDS: 3600,
      COOKIE_SECURE: true,
      TRUST_PROXY: false,
      S3_FORCE_PATH_STYLE: true,
      UPLOAD_MAX_FILE_SIZE_BYTES: 1048576,
      UPLOAD_MAX_FILES: 10,
      SWAGGER_ENABLED: false,
    });
  });

  it("fails when a secret is missing", () => {
    expect(issuePaths({ ...validEnv, S3_SECRET_ACCESS_KEY: undefined })).toEqual([
      "S3_SECRET_ACCESS_KEY",
    ]);
  });

  it('parses "false" as false', () => {
    expect(envSchema.parse({ ...validEnv, COOKIE_SECURE: "false" }).COOKIE_SECURE).toBe(false);
  });

  it.each(["yes", "1", "TRUE", ""])('rejects "%s" for a boolean', (value) => {
    expect(issuePaths({ ...validEnv, COOKIE_SECURE: value })).toEqual(["COOKIE_SECURE"]);
  });

  it("rejects a SESSION_SECRET shorter than 32 characters", () => {
    expect(issuePaths({ ...validEnv, SESSION_SECRET: "a".repeat(31) })).toEqual(["SESSION_SECRET"]);
  });

  it("rejects UPLOAD_MAX_FILE_SIZE_BYTES over 5 GiB", () => {
    expect(
      issuePaths({
        ...validEnv,
        UPLOAD_MAX_FILE_SIZE_BYTES: String(MAX_UPLOAD_FILE_SIZE_BYTES + 1),
      }),
    ).toEqual(["UPLOAD_MAX_FILE_SIZE_BYTES"]);
  });

  it("applies defaults for non-secret values", () => {
    const env = envSchema.parse({
      ...validEnv,
      NODE_ENV: undefined,
      PORT: undefined,
      SESSION_TTL_SECONDS: undefined,
      S3_REGION: undefined,
      S3_BUCKET: undefined,
      UPLOAD_MAX_FILE_SIZE_BYTES: undefined,
      UPLOAD_MAX_FILES: undefined,
      SWAGGER_ENABLED: undefined,
    });

    expect(env).toMatchObject({
      NODE_ENV: "development",
      PORT: 3000,
      SESSION_TTL_SECONDS: 604800,
      S3_REGION: "us-east-1",
      S3_BUCKET: "user-files",
      UPLOAD_MAX_FILE_SIZE_BYTES: MAX_UPLOAD_FILE_SIZE_BYTES,
      UPLOAD_MAX_FILES: 100,
      SWAGGER_ENABLED: false,
    });
  });
});
