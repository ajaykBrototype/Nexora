import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import {
  ALLOWED_UPLOAD_MIME_TYPES,
  DEFAULT_DOWNLOAD_EXPIRY_SECONDS,
  DEFAULT_UPLOAD_EXPIRY_SECONDS,
  MAX_DOWNLOAD_EXPIRY_SECONDS,
  MAX_UPLOAD_FILE_SIZE_BYTES,
  S3_CLIENT,
  STORAGE_CONFIG,
} from "./storage.constants.js";
import type {
  PresignedUploadResult,
  StorageConfig,
  VerifiedObjectMetadata,
} from "./interfaces/storage-config.interface.js";

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);

  constructor(
    @Inject(S3_CLIENT) private readonly s3Client: S3Client,
    @Inject(STORAGE_CONFIG) private readonly config: StorageConfig,
  ) {}

  private assertValidKey(key: string): string {
    const trimmed = key.trim();
    if (!trimmed) {
      throw new BadRequestException("Storage object key is required");
    }
    return trimmed;
  }

  async generateUploadUrl(
    key: string,
    mimeType: string,
    maxFileSizeBytes: number,
  ): Promise<PresignedUploadResult> {
    const objectKey = this.assertValidKey(key);
    const normalizedMimeType = mimeType.trim().toLowerCase();

    if (
      !ALLOWED_UPLOAD_MIME_TYPES.includes(
        normalizedMimeType as (typeof ALLOWED_UPLOAD_MIME_TYPES)[number],
      )
    ) {
      throw new BadRequestException("Only application/pdf files are allowed");
    }

    if (
      !Number.isFinite(maxFileSizeBytes) ||
      maxFileSizeBytes <= 0 ||
      maxFileSizeBytes > MAX_UPLOAD_FILE_SIZE_BYTES
    ) {
      throw new BadRequestException(
        `Maximum file size must be between 1 and ${MAX_UPLOAD_FILE_SIZE_BYTES} bytes`,
      );
    }

    try {
      const { url, fields } = await createPresignedPost(this.s3Client, {
        Bucket: this.config.bucket,
        Key: objectKey,
        Conditions: [
          ["eq", "$Content-Type", normalizedMimeType],
          ["content-length-range", 1, maxFileSizeBytes],
        ],
        Fields: {
          "Content-Type": normalizedMimeType,
        },
        Expires: DEFAULT_UPLOAD_EXPIRY_SECONDS,
      });

      return { url, fields };
    } catch (error: unknown) {
      this.logger.error(
        `Failed to generate upload URL for key "${objectKey}": ${error instanceof Error ? error.message : "Unknown error"}`,
      );
      throw new InternalServerErrorException("Failed to generate upload URL");
    }
  }

  async generateDownloadUrl(
    key: string,
    expiresInSeconds: number = DEFAULT_DOWNLOAD_EXPIRY_SECONDS,
  ): Promise<string> {
    const objectKey = this.assertValidKey(key);

    if (
      !Number.isFinite(expiresInSeconds) ||
      expiresInSeconds <= 0 ||
      expiresInSeconds > MAX_DOWNLOAD_EXPIRY_SECONDS
    ) {
      throw new BadRequestException(
        `Expiry duration must be between 1 and ${MAX_DOWNLOAD_EXPIRY_SECONDS} seconds`,
      );
    }

    try {
      const command = new GetObjectCommand({
        Bucket: this.config.bucket,
        Key: objectKey,
      });

      return await getSignedUrl(this.s3Client, command, {
        expiresIn: expiresInSeconds,
      });
    } catch (error: unknown) {
      this.logger.error(
        `Failed to generate download URL for key "${objectKey}": ${error instanceof Error ? error.message : "Unknown error"}`,
      );
      throw new InternalServerErrorException("Failed to generate download URL");
    }
  }

  async verifyObject(key: string): Promise<VerifiedObjectMetadata> {
    const objectKey = this.assertValidKey(key);

    try {
      const response = await this.s3Client.send(
        new HeadObjectCommand({
          Bucket: this.config.bucket,
          Key: objectKey,
        }),
      );

      return {
        contentLength: response.ContentLength ?? 0,
        contentType: response.ContentType ?? "application/octet-stream",
      };
    } catch (error: unknown) {
      if (this.isNotFoundError(error)) {
        throw new NotFoundException("Stored object not found");
      }
      this.logger.error(
        `Failed to verify stored object "${objectKey}": ${error instanceof Error ? error.message : "Unknown error"}`,
      );
      throw new InternalServerErrorException("Failed to verify stored object");
    }
  }

  async deleteObject(key: string): Promise<void> {
    const objectKey = this.assertValidKey(key);

    try {
      await this.s3Client.send(
        new DeleteObjectCommand({
          Bucket: this.config.bucket,
          Key: objectKey,
        }),
      );
    } catch (error: unknown) {
      this.logger.error(
        `Failed to delete stored object "${objectKey}": ${error instanceof Error ? error.message : "Unknown error"}`,
      );
      throw new InternalServerErrorException("Failed to delete stored object");
    }
  }

  private isNotFoundError(error: unknown): boolean {
    if (!error || typeof error !== "object") {
      return false;
    }
    const err = error as {
      name?: string;
      $metadata?: { httpStatusCode?: number };
    };
    return (
      err.name === "NotFound" ||
      err.name === "NoSuchKey" ||
      err.$metadata?.httpStatusCode === 404
    );
  }
}
