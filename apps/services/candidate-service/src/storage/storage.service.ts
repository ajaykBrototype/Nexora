import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import {
  CopyObjectCommand,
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
  PDF_MAGIC_BYTES,
  S3_CLIENT,
  STORAGE_CONFIG,
} from "./storage.constants.js";
import type {
  CopiedObjectResult,
  PresignedUploadResult,
  StorageConfig,
  VerifiedObjectMetadata,
  VerifiedObjectVersionMetadata,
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

  private assertValidVersionId(versionId: string): string {
    const trimmed = versionId.trim();
    if (!trimmed) {
      throw new BadRequestException("Storage object versionId is required");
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

  async getObjectVersionMetadata(
    key: string,
  ): Promise<VerifiedObjectVersionMetadata> {
    const objectKey = this.assertValidKey(key);

    try {
      const response = await this.s3Client.send(
        new HeadObjectCommand({
          Bucket: this.config.bucket,
          Key: objectKey,
        }),
      );

      if (!response.VersionId) {
        throw new Error("Missing VersionId in HeadObject response");
      }

      return {
        contentLength: response.ContentLength ?? 0,
        contentType: response.ContentType ?? "application/octet-stream",
        versionId: response.VersionId,
      };
    } catch (error: unknown) {
      if (this.isNotFoundError(error)) {
        throw new NotFoundException("Stored object not found");
      }
      this.logger.error(
        `Failed to get object version metadata for "${objectKey}": ${error instanceof Error ? error.message : "Unknown error"}`,
      );
      throw new InternalServerErrorException(
        "Failed to get stored object metadata",
      );
    }
  }

  async verifyObjectVersion(
    key: string,
    versionId: string,
  ): Promise<VerifiedObjectVersionMetadata> {
    const objectKey = this.assertValidKey(key);
    const objectVersionId = this.assertValidVersionId(versionId);

    try {
      const response = await this.s3Client.send(
        new HeadObjectCommand({
          Bucket: this.config.bucket,
          Key: objectKey,
          VersionId: objectVersionId,
        }),
      );

      return {
        contentLength: response.ContentLength ?? 0,
        contentType: response.ContentType ?? "application/octet-stream",
        versionId: response.VersionId ?? objectVersionId,
      };
    } catch (error: unknown) {
      if (this.isNotFoundError(error)) {
        throw new NotFoundException("Stored object version not found");
      }
      this.logger.error(
        `Failed to verify stored object version "${objectKey}": ${error instanceof Error ? error.message : "Unknown error"}`,
      );
      throw new InternalServerErrorException(
        "Failed to verify stored object version",
      );
    }
  }

  async verifyPdfSignature(key: string, versionId: string): Promise<void> {
    const objectKey = this.assertValidKey(key);
    const objectVersionId = this.assertValidVersionId(versionId);

    let body: unknown;
    try {
      const response = await this.s3Client.send(
        new GetObjectCommand({
          Bucket: this.config.bucket,
          Key: objectKey,
          VersionId: objectVersionId,
          Range: "bytes=0-4",
        }),
      );
      body = response.Body;
    } catch (error: unknown) {
      if (this.isNotFoundError(error)) {
        throw new NotFoundException("Stored object version not found");
      }
      if (this.isInvalidRangeError(error)) {
        throw new BadRequestException("Uploaded file is not a valid PDF");
      }
      this.logger.error(
        `Failed to verify PDF signature for "${objectKey}": ${error instanceof Error ? error.message : "Unknown error"}`,
      );
      throw new InternalServerErrorException("Failed to verify PDF signature");
    }

    const bytes = await this.readStreamBytes(body);
    if (
      bytes.length < PDF_MAGIC_BYTES.length ||
      !bytes.subarray(0, PDF_MAGIC_BYTES.length).equals(PDF_MAGIC_BYTES)
    ) {
      throw new BadRequestException("Uploaded file is not a valid PDF");
    }
  }

  async copyObjectVersion(
    sourceKey: string,
    sourceVersionId: string,
    destinationKey: string,
  ): Promise<CopiedObjectResult> {
    const srcKey = this.assertValidKey(sourceKey);
    const srcVersionId = this.assertValidVersionId(sourceVersionId);
    const destKey = this.assertValidKey(destinationKey);

    const metadata = await this.verifyObjectVersion(srcKey, srcVersionId);
    if (
      metadata.contentLength <= 0 ||
      metadata.contentLength > MAX_UPLOAD_FILE_SIZE_BYTES
    ) {
      throw new BadRequestException(
        `File size must be between 1 and ${MAX_UPLOAD_FILE_SIZE_BYTES} bytes`,
      );
    }

    if (metadata.contentType.trim().toLowerCase() !== "application/pdf") {
      throw new BadRequestException("Only application/pdf files are allowed");
    }

    await this.verifyPdfSignature(srcKey, srcVersionId);

    const encodedKey = encodeURIComponent(srcKey).replace(/%2F/g, "/");
    const copySource = `${this.config.bucket}/${encodedKey}?versionId=${encodeURIComponent(srcVersionId)}`;

    try {
      const response = await this.s3Client.send(
        new CopyObjectCommand({
          Bucket: this.config.bucket,
          CopySource: copySource,
          Key: destKey,
        }),
      );

      if (!response.VersionId) {
        throw new Error("Missing VersionId in CopyObject response");
      }

      return { versionId: response.VersionId };
    } catch (error: unknown) {
      if (this.isNotFoundError(error)) {
        throw new NotFoundException("Stored object version not found");
      }
      this.logger.error(
        `Failed to copy object version "${srcKey}" to "${destKey}": ${error instanceof Error ? error.message : "Unknown error"}`,
      );
      throw new InternalServerErrorException("Failed to copy stored object");
    }
  }

  async generateVersionedDownloadUrl(
    key: string,
    versionId: string,
    expiresInSeconds: number = DEFAULT_DOWNLOAD_EXPIRY_SECONDS,
  ): Promise<string> {
    const objectKey = this.assertValidKey(key);
    const objectVersionId = this.assertValidVersionId(versionId);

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
        VersionId: objectVersionId,
        ResponseContentDisposition: "attachment",
        ResponseContentType: "application/pdf",
      });

      return await getSignedUrl(this.s3Client, command, {
        expiresIn: expiresInSeconds,
      });
    } catch (error: unknown) {
      this.logger.error(
        `Failed to generate versioned download URL for key "${objectKey}": ${error instanceof Error ? error.message : "Unknown error"}`,
      );
      throw new InternalServerErrorException("Failed to generate download URL");
    }
  }

  async deleteObjectVersion(key: string, versionId: string): Promise<void> {
    const objectKey = this.assertValidKey(key);
    const objectVersionId = this.assertValidVersionId(versionId);

    try {
      await this.s3Client.send(
        new DeleteObjectCommand({
          Bucket: this.config.bucket,
          Key: objectKey,
          VersionId: objectVersionId,
        }),
      );
    } catch (error: unknown) {
      this.logger.error(
        `Failed to delete stored object version "${objectKey}": ${error instanceof Error ? error.message : "Unknown error"}`,
      );
      throw new InternalServerErrorException(
        "Failed to delete stored object version",
      );
    }
  }

  private async readStreamBytes(body: unknown): Promise<Buffer> {
    if (
      !body ||
      typeof body !== "object" ||
      !(Symbol.asyncIterator in body) ||
      typeof (body as { [Symbol.asyncIterator]?: unknown })[
        Symbol.asyncIterator
      ] !== "function"
    ) {
      throw new InternalServerErrorException(
        "Unsupported storage response stream",
      );
    }

    const maxBytes = PDF_MAGIC_BYTES.length;
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    const stream = body as AsyncIterable<Uint8Array | string> & {
      destroy?: () => void;
    };
    try {
      for await (const chunk of stream) {
        const buf =
          typeof chunk === "string" ? Buffer.from(chunk) : Buffer.from(chunk);
        chunks.push(buf);
        totalBytes += buf.length;
        if (totalBytes >= maxBytes) {
          break;
        }
      }
      return Buffer.concat(chunks).subarray(0, maxBytes);
    } finally {
      if (typeof stream.destroy === "function") {
        stream.destroy();
      }
    }
  }

  private isInvalidRangeError(error: unknown): boolean {
    if (!error || typeof error !== "object") {
      return false;
    }
    const err = error as {
      name?: string;
      $metadata?: { httpStatusCode?: number };
    };
    return (
      err.name === "InvalidRange" || err.$metadata?.httpStatusCode === 416
    );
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
      err.name === "NoSuchVersion" ||
      err.$metadata?.httpStatusCode === 404
    );
  }
}
