import { ConfigModule } from "@nestjs/config";
import { Test, type TestingModule } from "@nestjs/testing";
import { envSchema } from "../src/config/env.schema.js";
import { S3Module } from "../src/s3/s3.module.js";

describe("S3Service", () => {
  let moduleRef: TestingModule | undefined;

  async function startS3Module() {
    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true, validationSchema: envSchema }),
        S3Module,
      ],
    }).compile();

    return moduleRef.init();
  }

  afterEach(async () => {
    vi.unstubAllEnvs();
    await moduleRef?.close();
  });

  it("starts when the bucket exists", async () => {
    await expect(startS3Module()).resolves.toBeDefined();
  });

  it("stops the startup when the bucket is missing", async () => {
    vi.stubEnv("S3_BUCKET", "missing-bucket");

    await expect(startS3Module()).rejects.toThrow('S3 bucket "missing-bucket" does not exist');
  });

  it("stops the startup when the secret key is wrong", async () => {
    vi.stubEnv("S3_SECRET_ACCESS_KEY", "wrong-secret-key");

    await expect(startS3Module()).rejects.toThrow('Could not access S3 bucket "user-files"');
  });
});
