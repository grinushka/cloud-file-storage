import { Module } from "@nestjs/common";
import { S3Module } from "../s3/s3.module.js";
import { FileStorage } from "./file-storage.js";
import { S3FileStorage } from "./s3-file-storage.js";

@Module({
  imports: [S3Module],
  providers: [{ provide: FileStorage, useClass: S3FileStorage }],
  exports: [FileStorage],
})
export class StorageModule {}
