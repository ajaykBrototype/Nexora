import {
  BadRequestException,
  InternalServerErrorException,
  NotFoundException,
} from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { Test } from "@nestjs/testing";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { StorageModule } from "./storage.module.js";
import { StorageService } from "./storage.service.js";
import {
  DEFAULT_DOWNLOAD_EXPIRY_SECONDS,
  MAX_DOWNLOAD_EXPIRY_SECONDS,
  MAX_UPLOAD_FILE_SIZE_BYTES,
} from "./storage.constants.js";
import type { StorageConfig } from "./interfaces/storage-config.interface.js";

vi.mock("@aws-sdk/s3-presigned-post", () => ({
  createPresignedPost: vi.fn(),
}));

vi.mock("@aws-sdk/s3-request-presigner", () => ({
  getSignedUrl: vi.fn(),
}));

describe("StorageService", () => {
  const config: StorageConfig = {
    region: "ap-south-1",
    accessKeyId: "test-access-key",
    secretAccessKey: "test-secret-key",
    bucket: "test-bucket",
  };

  let s3Client: { send: ReturnType<typeof vi.fn> };
  let service: StorageService;

  beforeEach(() => {
    vi.clearAllMocks();
    s3Client = { send: vi.fn() };
    service = new StorageService(s3Client as unknown as S3Client, config);
  });

  it("generates a presigned upload URL with MIME and size policy conditions", async () => {
    vi.mocked(createPresignedPost).mockResolvedValue({
      url: "https://test-bucket.s3.ap-south-1.amazonaws.com",
      fields: { key: "resumes/123.pdf", "Content-Type": "application/pdf" },
    });

    const result = await service.generateUploadUrl(
      "resumes/123.pdf",
      "application/pdf",
      5 * 1024 * 1024,
    );

    expect(result).toEqual({
      url: "https://test-bucket.s3.ap-south-1.amazonaws.com",
      fields: { key: "resumes/123.pdf", "Content-Type": "application/pdf" },
    });
    expect(createPresignedPost).toHaveBeenCalledWith(
      s3Client,
      expect.objectContaining({
        Bucket: "test-bucket",
        Key: "resumes/123.pdf",
        Conditions: [
          ["eq", "$Content-Type", "application/pdf"],
          ["content-length-range", 1, 5 * 1024 * 1024],
        ],
      }),
    );
  });

  it("rejects non-PDF MIME types on generateUploadUrl", async () => {
    await expect(
      service.generateUploadUrl(
        "resumes/123.docx",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        1024,
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.generateUploadUrl("resumes/123.png", "image/png", 1024),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.generateUploadUrl("resumes/123.txt", "text/plain", 1024),
    ).rejects.toThrow(BadRequestException);
  });

  it("normalizes uppercase MIME types before PDF validation", async () => {
    vi.mocked(createPresignedPost).mockResolvedValue({
      url: "https://test-bucket.s3.ap-south-1.amazonaws.com",
      fields: { key: "resumes/123.pdf", "Content-Type": "application/pdf" },
    });

    await service.generateUploadUrl(
      "resumes/123.pdf",
      "  APPLICATION/PDF  ",
      1024,
    );

    expect(createPresignedPost).toHaveBeenCalledWith(
      s3Client,
      expect.objectContaining({
        Conditions: [
          ["eq", "$Content-Type", "application/pdf"],
          ["content-length-range", 1, 1024],
        ],
      }),
    );
  });

  it("rejects empty or whitespace-only storage keys", async () => {
    await expect(
      service.generateUploadUrl("", "application/pdf", 1024),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.generateDownloadUrl("   "),
    ).rejects.toThrow(BadRequestException);
    await expect(service.verifyObject("  ")).rejects.toThrow(
      BadRequestException,
    );
    await expect(service.deleteObject("")).rejects.toThrow(BadRequestException);
  });

  it("rejects invalid file size inputs on generateUploadUrl", async () => {
    await expect(
      service.generateUploadUrl("resumes/123.pdf", "application/pdf", 0),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.generateUploadUrl(
        "resumes/123.pdf",
        "application/pdf",
        MAX_UPLOAD_FILE_SIZE_BYTES + 1,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it("generates a presigned download URL with default or custom expiry", async () => {
    vi.mocked(getSignedUrl).mockResolvedValue(
      "https://test-bucket.s3.ap-south-1.amazonaws.com/resumes/123.pdf?X-Amz-Signature=abc",
    );

    const url = await service.generateDownloadUrl("resumes/123.pdf");

    expect(url).toContain("X-Amz-Signature=abc");
    expect(getSignedUrl).toHaveBeenCalledWith(
      s3Client,
      expect.any(GetObjectCommand),
      { expiresIn: DEFAULT_DOWNLOAD_EXPIRY_SECONDS },
    );
  });

  it("generates a presigned download URL with a custom valid expiry", async () => {
    vi.mocked(getSignedUrl).mockResolvedValue(
      "https://test-bucket.s3.ap-south-1.amazonaws.com/resumes/123.pdf?X-Amz-Signature=custom",
    );

    const url = await service.generateDownloadUrl("resumes/123.pdf", 600);

    expect(url).toContain("X-Amz-Signature=custom");
    expect(getSignedUrl).toHaveBeenCalledWith(
      s3Client,
      expect.any(GetObjectCommand),
      { expiresIn: 600 },
    );
  });

  it("rejects invalid expiry durations on generateDownloadUrl", async () => {
    await expect(
      service.generateDownloadUrl("resumes/123.pdf", 0),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.generateDownloadUrl(
        "resumes/123.pdf",
        MAX_DOWNLOAD_EXPIRY_SECONDS + 1,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it("verifies an existing object and returns metadata", async () => {
    s3Client.send.mockResolvedValue({
      ContentLength: 204800,
      ContentType: "application/pdf",
    });

    const metadata = await service.verifyObject("resumes/123.pdf");

    expect(s3Client.send).toHaveBeenCalledWith(expect.any(HeadObjectCommand));
    expect(metadata).toEqual({
      contentLength: 204800,
      contentType: "application/pdf",
    });
  });

  it("returns fallback metadata when ContentLength or ContentType is undefined", async () => {
    s3Client.send.mockResolvedValue({});

    const metadata = await service.verifyObject("resumes/123.pdf");

    expect(metadata).toEqual({
      contentLength: 0,
      contentType: "application/octet-stream",
    });
  });

  it("throws NotFoundException when verified object is missing", async () => {
    s3Client.send.mockRejectedValue({
      name: "NotFound",
      $metadata: { httpStatusCode: 404 },
    });

    await expect(service.verifyObject("resumes/missing.pdf")).rejects.toThrow(
      NotFoundException,
    );
  });

  it("deletes an object successfully", async () => {
    s3Client.send.mockResolvedValue({});

    await expect(
      service.deleteObject("resumes/123.pdf"),
    ).resolves.toBeUndefined();
    expect(s3Client.send).toHaveBeenCalledWith(expect.any(DeleteObjectCommand));
  });

  it("throws InternalServerErrorException on unexpected AWS SDK failures", async () => {
    vi.mocked(createPresignedPost).mockRejectedValue(new Error("S3 down"));
    await expect(
      service.generateUploadUrl("resumes/123.pdf", "application/pdf", 1024),
    ).rejects.toThrow(InternalServerErrorException);

    vi.mocked(getSignedUrl).mockRejectedValue(new Error("S3 down"));
    await expect(
      service.generateDownloadUrl("resumes/123.pdf"),
    ).rejects.toThrow(InternalServerErrorException);

    s3Client.send.mockRejectedValue(new Error("AccessDenied"));
    await expect(service.verifyObject("resumes/123.pdf")).rejects.toThrow(
      InternalServerErrorException,
    );
    await expect(service.deleteObject("resumes/123.pdf")).rejects.toThrow(
      InternalServerErrorException,
    );
  });

  it("fails startup when required AWS configuration is missing", async () => {
    await expect(
      Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({ ignoreEnvFile: true, isGlobal: true }),
          StorageModule,
        ],
      })
        .overrideProvider(ConfigService)
        .useValue({
          get: (key: string) =>
            key === "AWS_REGION" ? "ap-south-1" : undefined,
        })
        .compile(),
    ).rejects.toThrow(/Missing required AWS S3 configuration/);
  });
});
