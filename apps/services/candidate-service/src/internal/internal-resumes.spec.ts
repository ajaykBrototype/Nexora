import {
  BadRequestException,
  ServiceUnavailableException,
  ValidationPipe,
} from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StorageService } from "../storage/storage.service.js";
import { GenerateInternalDownloadUrlDto } from "./dto/generate-internal-download-url.dto.js";
import { InternalResumesController } from "./internal-resumes.controller.js";

describe("InternalResumesController", () => {
  let controller: InternalResumesController;
  let storageService: {
    generateVersionedDownloadUrl: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    storageService = {
      generateVersionedDownloadUrl: vi.fn(),
    };
    controller = new InternalResumesController(
      storageService as unknown as StorageService,
    );
  });

  it("generates a signed download URL and expiresAt for a valid internal request", async () => {
    storageService.generateVersionedDownloadUrl.mockResolvedValue(
      "https://s3.example.com/signed-url",
    );

    const result = await controller.generateDownloadUrl({
      storageKey: "resumes/profile-1/resume.pdf",
      storageVersionId: "ver-123",
    });

    expect(storageService.generateVersionedDownloadUrl).toHaveBeenCalledWith(
      "resumes/profile-1/resume.pdf",
      "ver-123",
      300,
    );
    expect(result.downloadUrl).toBe("https://s3.example.com/signed-url");
    expect(new Date(result.expiresAt).getTime()).toBeGreaterThan(Date.now());
  });

  it("propagates storage provider failures safely", async () => {
    storageService.generateVersionedDownloadUrl.mockRejectedValue(
      new ServiceUnavailableException("S3 unavailable"),
    );

    await expect(
      controller.generateDownloadUrl({
        storageKey: "resumes/profile-1/resume.pdf",
        storageVersionId: "ver-123",
      }),
    ).rejects.toThrow(ServiceUnavailableException);
  });

  describe("GenerateInternalDownloadUrlDto", () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });

    it("rejects missing storageKey", async () => {
      await expect(
        pipe.transform(
          { storageVersionId: "ver-123" },
          { type: "body", metatype: GenerateInternalDownloadUrlDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it("rejects missing storageVersionId", async () => {
      await expect(
        pipe.transform(
          { storageKey: "resumes/profile-1/resume.pdf" },
          { type: "body", metatype: GenerateInternalDownloadUrlDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
