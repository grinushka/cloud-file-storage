import { z } from "zod";

export const MAX_UPLOAD_FILE_SIZE_BYTES = 5 * 1024 ** 3;

const envBoolean = z
  .enum(["true", "false"], { error: 'Expected "true" or "false"' })
  .transform((value) => value === "true");

const positiveInt = z.coerce.number().int().positive();

export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),

  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/, error: "Expected a postgresql:// URL" }),
  REDIS_URL: z.url({ protocol: /^rediss?$/, error: "Expected a redis:// URL" }),

  SESSION_SECRET: z.string().min(32),
  SESSION_TTL_SECONDS: positiveInt.default(60 * 60 * 24 * 7),
  COOKIE_SECURE: envBoolean,
  TRUST_PROXY: envBoolean,

  S3_ENDPOINT: z.url(),
  S3_REGION: z.string().min(1).default("us-east-1"),
  S3_ACCESS_KEY_ID: z.string().min(1),
  S3_SECRET_ACCESS_KEY: z.string().min(1),
  S3_BUCKET: z.string().min(1).default("user-files"),
  S3_FORCE_PATH_STYLE: envBoolean,

  UPLOAD_MAX_FILE_SIZE_BYTES: positiveInt
    .max(MAX_UPLOAD_FILE_SIZE_BYTES)
    .default(MAX_UPLOAD_FILE_SIZE_BYTES),
  UPLOAD_MAX_FILES: positiveInt.default(100),

  SWAGGER_ENABLED: envBoolean.default(false),
});

export type Env = z.infer<typeof envSchema>;
