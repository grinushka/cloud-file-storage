import { HeadBucketCommand, NotFound, S3Client } from "@aws-sdk/client-s3";
import { Injectable, OnApplicationShutdown, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "../config/env.schema.js";

const BUCKET_CHECK_TIMEOUT_MS = 5000;

@Injectable()
export class S3Service implements OnModuleInit, OnApplicationShutdown {
  readonly client: S3Client;
  readonly bucket: string;

  constructor(config: ConfigService<Env, true>) {
    this.bucket = config.get("S3_BUCKET", { infer: true });

    this.client = new S3Client({
      endpoint: config.get("S3_ENDPOINT", { infer: true }),
      region: config.get("S3_REGION", { infer: true }),
      credentials: {
        accessKeyId: config.get("S3_ACCESS_KEY_ID", { infer: true }),
        secretAccessKey: config.get("S3_SECRET_ACCESS_KEY", { infer: true }),
      },
      forcePathStyle: config.get("S3_FORCE_PATH_STYLE", { infer: true }),
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
  }

  async onModuleInit() {
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }), {
        abortSignal: AbortSignal.timeout(BUCKET_CHECK_TIMEOUT_MS),
      });
    } catch (error) {
      if (error instanceof NotFound) {
        throw new Error(
          `S3 bucket "${this.bucket}" does not exist, create it as described in README`,
          { cause: error },
        );
      }

      throw new Error(`Could not access S3 bucket "${this.bucket}", check the S3_* variables`, {
        cause: error,
      });
    }
  }

  onApplicationShutdown() {
    this.client.destroy();
  }
}
