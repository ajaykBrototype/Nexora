import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { S3Client } from "@aws-sdk/client-s3";

import { S3_CLIENT, STORAGE_CONFIG } from "./storage.constants.js";
import { StorageService } from "./storage.service.js";
import type { StorageConfig } from "./interfaces/storage-config.interface.js";

function loadStorageConfig(configService: ConfigService): StorageConfig {
  const region = configService.get<string>("AWS_REGION")?.trim();
  const accessKeyId = configService.get<string>("AWS_ACCESS_KEY_ID")?.trim();
  const secretAccessKey = configService
    .get<string>("AWS_SECRET_ACCESS_KEY")
    ?.trim();
  const bucket = configService.get<string>("AWS_S3_BUCKET")?.trim();

  const missing: string[] = [];
  if (!region) missing.push("AWS_REGION");
  if (!accessKeyId) missing.push("AWS_ACCESS_KEY_ID");
  if (!secretAccessKey) missing.push("AWS_SECRET_ACCESS_KEY");
  if (!bucket) missing.push("AWS_S3_BUCKET");

  if (missing.length > 0) {
    throw new Error(
      `Missing required AWS S3 configuration: ${missing.join(", ")}`,
    );
  }

  return {
    region: region!,
    accessKeyId: accessKeyId!,
    secretAccessKey: secretAccessKey!,
    bucket: bucket!,
  };
}

@Module({
  providers: [
    {
      provide: STORAGE_CONFIG,
      inject: [ConfigService],
      useFactory: (configService: ConfigService): StorageConfig =>
        loadStorageConfig(configService),
    },
    {
      provide: S3_CLIENT,
      inject: [STORAGE_CONFIG],
      useFactory: (config: StorageConfig): S3Client =>
        new S3Client({
          region: config.region,
          credentials: {
            accessKeyId: config.accessKeyId,
            secretAccessKey: config.secretAccessKey,
          },
        }),
    },
    StorageService,
  ],
  exports: [StorageService],
})
export class StorageModule {}
