import {
  BadRequestException,
  InternalServerErrorException,
  NotFoundException,
} from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { Test } from "@nestjs/testing";
import {
  CopyObjectCommand,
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

  it("verifies a specific object version and returns metadata", async () => {
    s3Client.send.mockResolvedValue({
      ContentLength: 102400,
      ContentType: "application/pdf",
      VersionId: "v1-abc",
    });

    const result = await service.verifyObjectVersion("staging/1.pdf", "v1-abc");

    expect(s3Client.send).toHaveBeenCalledWith(expect.any(HeadObjectCommand));
    expect(result).toEqual({
      contentLength: 102400,
      contentType: "application/pdf",
      versionId: "v1-abc",
    });
  });

  it("rejects missing versionId on version-aware operations", async () => {
    await expect(
      service.verifyObjectVersion("staging/1.pdf", "  "),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.verifyPdfSignature("staging/1.pdf", ""),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.copyObjectVersion("staging/1.pdf", "", "final/1.pdf"),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.generateVersionedDownloadUrl("final/1.pdf", "  "),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.deleteObjectVersion("final/1.pdf", ""),
    ).rejects.toThrow(BadRequestException);
  });

  const makeAsyncBody = (data: string) => ({
    destroy: vi.fn(),
    async *[Symbol.asyncIterator]() {
      yield Buffer.from(data);
    },
  });

  it("validates PDF magic bytes and rejects invalid signatures", async () => {
    s3Client.send.mockResolvedValue({
      Body: makeAsyncBody("%PDF-1.7"),
    });
    await expect(
      service.verifyPdfSignature("staging/1.pdf", "v1"),
    ).resolves.toBeUndefined();

    s3Client.send.mockResolvedValue({
      Body: makeAsyncBody("PK\x03\x04"),
    });
    await expect(
      service.verifyPdfSignature("staging/1.pdf", "v1"),
    ).rejects.toThrow(BadRequestException);
  });

  it("copies a verified staging object version to final key and returns destination VersionId", async () => {
    s3Client.send
      .mockResolvedValueOnce({
        ContentLength: 2048,
        ContentType: "application/pdf",
        VersionId: "v-stage-1",
      })
      .mockResolvedValueOnce({
        Body: makeAsyncBody("%PDF-"),
      })
      .mockResolvedValueOnce({
        VersionId: "v-final-1",
      });

    const result = await service.copyObjectVersion(
      "uploads/resumes/p1/s1.pdf",
      "v-stage-1",
      "resumes/p1/r1.pdf",
    );

    expect(result).toEqual({ versionId: "v-final-1" });
    const copyCmd = s3Client.send.mock.calls[2][0] as CopyObjectCommand;
    expect(copyCmd).toBeInstanceOf(CopyObjectCommand);
    expect(copyCmd.input.CopySource).toBe(
      "test-bucket/uploads/resumes/p1/s1.pdf?versionId=v-stage-1",
    );
  });

  it("rejects oversized files before copying", async () => {
    s3Client.send.mockResolvedValueOnce({
      ContentLength: MAX_UPLOAD_FILE_SIZE_BYTES + 1,
      ContentType: "application/pdf",
      VersionId: "v-stage-1",
    });

    await expect(
      service.copyObjectVersion(
        "uploads/resumes/p1/s1.pdf",
        "v-stage-1",
        "resumes/p1/r1.pdf",
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it("generates a versioned download URL with exact VersionId", async () => {
    vi.mocked(getSignedUrl).mockResolvedValue(
      "https://test-bucket.s3.ap-south-1.amazonaws.com/resumes/p1/r1.pdf?versionId=v-final-1",
    );

    const url = await service.generateVersionedDownloadUrl(
      "resumes/p1/r1.pdf",
      "v-final-1",
      600,
    );

    expect(url).toContain("versionId=v-final-1");
    const cmd = vi.mocked(getSignedUrl).mock.calls[0][1] as GetObjectCommand;
    expect(cmd.input.VersionId).toBe("v-final-1");
  });

  it("deletes a specific object version with exact VersionId", async () => {
    s3Client.send.mockResolvedValue({});

    await expect(
      service.deleteObjectVersion("resumes/p1/r1.pdf", "v-final-1"),
    ).resolves.toBeUndefined();

    const cmd = s3Client.send.mock.calls[0][0] as DeleteObjectCommand;
    expect(cmd).toBeInstanceOf(DeleteObjectCommand);
    expect(cmd.input.VersionId).toBe("v-final-1");
  });

  it("maps zero-byte InvalidRange (416) in verifyPdfSignature to BadRequestException", async () => {
    s3Client.send.mockRejectedValue({
      name: "InvalidRange",
      $metadata: { httpStatusCode: 416 },
    });

    await expect(
      service.verifyPdfSignature("staging/empty.pdf", "v1"),
    ).rejects.toThrow(BadRequestException);
  });

  it("stops reading AsyncIterable stream after 5 bytes and destroys it", async () => {
    const destroy = vi.fn();
    const asyncStream = {
      destroy,
      async *[Symbol.asyncIterator]() {
        yield Buffer.from("%PDF-");
        yield Buffer.from("extra-ignored-bytes");
      },
    };
    s3Client.send.mockResolvedValue({ Body: asyncStream });

    await expect(
      service.verifyPdfSignature("staging/1.pdf", "v1"),
    ).resolves.toBeUndefined();
    expect(destroy).toHaveBeenCalledTimes(1);
  });

  it("rejects copyObjectVersion when destination VersionId is missing", async () => {
    s3Client.send
      .mockResolvedValueOnce({
        ContentLength: 2048,
        ContentType: "application/pdf",
        VersionId: "v-stage-1",
      })
      .mockResolvedValueOnce({
        Body: makeAsyncBody("%PDF-"),
      })
      .mockResolvedValueOnce({});

    await expect(
      service.copyObjectVersion("staging/1.pdf", "v-stage-1", "final/1.pdf"),
    ).rejects.toThrow(InternalServerErrorException);
  });

  it("rejects copyObjectVersion when ContentType is not application/pdf", async () => {
    s3Client.send.mockResolvedValueOnce({
      ContentLength: 2048,
      ContentType: "text/html",
      VersionId: "v-stage-1",
    });

    await expect(
      service.copyObjectVersion("staging/1.pdf", "v-stage-1", "final/1.pdf"),
    ).rejects.toThrow(BadRequestException);
  });

  it("maps NoSuchVersion and NoSuchKey to NotFoundException", async () => {
    s3Client.send.mockRejectedValueOnce({ name: "NoSuchVersion" });
    await expect(
      service.verifyObjectVersion("staging/1.pdf", "v-missing"),
    ).rejects.toThrow(NotFoundException);

    s3Client.send.mockRejectedValueOnce({ name: "NoSuchKey" });
    await expect(
      service.verifyPdfSignature("staging/missing.pdf", "v1"),
    ).rejects.toThrow(NotFoundException);
  });

  it("encodes special characters in CopySource", async () => {
    s3Client.send
      .mockResolvedValueOnce({
        ContentLength: 2048,
        ContentType: "application/pdf",
        VersionId: "v+1",
      })
      .mockResolvedValueOnce({
        Body: makeAsyncBody("%PDF-"),
      })
      .mockResolvedValueOnce({ VersionId: "v-final" });

    await service.copyObjectVersion(
      "uploads/my resume (1).pdf",
      "v+1",
      "resumes/1.pdf",
    );

    const copyCmd = s3Client.send.mock.calls[2][0] as CopyObjectCommand;
    expect(copyCmd.input.CopySource).toBe(
      "test-bucket/uploads/my%20resume%20(1).pdf?versionId=v%2B1",
    );
  });

  it("sets attachment headers and rejects invalid expiry on generateVersionedDownloadUrl", async () => {
    vi.mocked(getSignedUrl).mockResolvedValue("https://signed.example/pdf");

    await service.generateVersionedDownloadUrl("final/1.pdf", "v1", 300);
    const cmd = vi.mocked(getSignedUrl).mock.calls[0][1] as GetObjectCommand;
    expect(cmd.input.ResponseContentDisposition).toBe("attachment");
    expect(cmd.input.ResponseContentType).toBe("application/pdf");

    await expect(
      service.generateVersionedDownloadUrl("final/1.pdf", "v1", 0),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.generateVersionedDownloadUrl(
        "final/1.pdf",
        "v1",
        MAX_DOWNLOAD_EXPIRY_SECONDS + 1,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it("rejects unsupported non-AsyncIterable response bodies without calling transformToByteArray", async () => {
    const transformToByteArray = vi.fn();
    s3Client.send.mockResolvedValueOnce({
      Body: { transformToByteArray },
    });

    await expect(
      service.verifyPdfSignature("staging/1.pdf", "v1"),
    ).rejects.toThrow(InternalServerErrorException);
    expect(transformToByteArray).not.toHaveBeenCalled();
  });

  it("getObjectVersionMetadata returns VersionId, ContentLength, and ContentType, rejects missing VersionId, and maps 404 to NotFoundException", async () => {
    s3Client.send.mockResolvedValueOnce({
      ContentLength: 4096,
      ContentType: "application/pdf",
      VersionId: "v-head-1",
    });
    await expect(
      service.getObjectVersionMetadata("uploads/1.pdf"),
    ).resolves.toEqual({
      contentLength: 4096,
      contentType: "application/pdf",
      versionId: "v-head-1",
    });

    s3Client.send.mockResolvedValueOnce({
      ContentLength: 4096,
      ContentType: "application/pdf",
    });
    await expect(
      service.getObjectVersionMetadata("uploads/1.pdf"),
    ).rejects.toThrow(InternalServerErrorException);

    s3Client.send.mockRejectedValueOnce({
      name: "NotFound",
      $metadata: { httpStatusCode: 404 },
    });
    await expect(
      service.getObjectVersionMetadata("uploads/missing.pdf"),
    ).rejects.toThrow(NotFoundException);
  });
});
