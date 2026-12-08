import {
  BadRequestException,
  InternalServerErrorException,
  NotFoundException,
  ValidationPipe,
} from "@nestjs/common";
import { GUARDS_METADATA } from "@nestjs/common/constants.js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ResumesController } from "./resumes.controller.js";
import { ResumesService } from "./resumes.service.js";
import { InitiateResumeUploadDto } from "./dto/initiate-resume-upload.dto.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import { CandidateRoleGuard } from "../auth/guards/candidate-role.guard.js";
import { MAX_UPLOAD_FILE_SIZE_BYTES } from "../storage/storage.constants.js";
import { ResumeUploadStatus } from "../generated/prisma/enums.js";
import type { PrismaService } from "../database/prisma.service.js";
import type { StorageService } from "../storage/storage.service.js";
import type { AuthenticatedUser } from "../auth/interfaces/jwt-payload.interface.js";

describe("ResumesModule (Upload Initiation)", () => {
  const candidateUser: AuthenticatedUser = {
    userId: "11111111-1111-4111-8111-111111111111",
    email: "candidate@nexora.dev",
    accountType: "CANDIDATE",
  };
  const profileId = "22222222-2222-4222-8222-222222222222";

  let tx: {
    $queryRaw: ReturnType<typeof vi.fn>;
    candidateResume: { count: ReturnType<typeof vi.fn> };
    resumeUploadSession: {
      count: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
    };
  };
  let prisma: {
    candidateProfile: { findUnique: ReturnType<typeof vi.fn> };
    resumeUploadSession: { update: ReturnType<typeof vi.fn> };
    $transaction: ReturnType<typeof vi.fn>;
  };
  let storageService: { generateUploadUrl: ReturnType<typeof vi.fn> };
  let service: ResumesService;
  let controller: ResumesController;

  beforeEach(() => {
    tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: profileId }]),
      candidateResume: { count: vi.fn().mockResolvedValue(0) },
      resumeUploadSession: {
        count: vi.fn().mockResolvedValue(0),
        create: vi.fn().mockImplementation(async ({ data }) => data),
      },
    };
    prisma = {
      candidateProfile: {
        findUnique: vi.fn().mockResolvedValue({ id: profileId }),
      },
      resumeUploadSession: {
        update: vi.fn().mockResolvedValue({}),
      },
      $transaction: vi.fn().mockImplementation(async (cb) => cb(tx)),
    };
    storageService = {
      generateUploadUrl: vi.fn().mockResolvedValue({
        url: "https://s3.ap-south-1.amazonaws.com/test-bucket",
        fields: { key: "uploads/resumes/p1/s1.pdf" },
      }),
    };
    service = new ResumesService(
      prisma as unknown as PrismaService,
      storageService as unknown as StorageService,
    );
    controller = new ResumesController(service);
  });

  it("initiates a resume upload session and returns presigned POST data", async () => {
    const result = await controller.initiateUpload(candidateUser, {
      fileName: "my-resume.pdf",
      mimeType: "application/pdf",
      fileSize: 1024 * 500,
    });

    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(prisma.candidateProfile.findUnique).toHaveBeenCalledWith({
      where: { identityUserId: candidateUser.userId },
      select: { id: true },
    });
    expect(result.sessionId).toBeDefined();
    expect(result.uploadUrl).toBe(
      "https://s3.ap-south-1.amazonaws.com/test-bucket",
    );
    expect(result.fields).toEqual({ key: "uploads/resumes/p1/s1.pdf" });
    expect(result.expiresAt).toBeInstanceOf(Date);
    expect(result.constraints).toEqual({
      mimeType: "application/pdf",
      maxFileSizeBytes: MAX_UPLOAD_FILE_SIZE_BYTES,
    });
    expect(result).not.toHaveProperty("stagingKey");
  });

  it("throws NotFoundException when candidate profile is missing", async () => {
    prisma.candidateProfile.findUnique.mockResolvedValue(null);

    await expect(
      controller.initiateUpload(candidateUser, {
        fileName: "resume.pdf",
        mimeType: "application/pdf",
        fileSize: 1024,
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it("validates MIME type, file size, and fileName via ValidationPipe", async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });

    await expect(
      pipe.transform(
        { fileName: "resume.docx", mimeType: "text/plain", fileSize: 1024 },
        { type: "body", metatype: InitiateResumeUploadDto },
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      pipe.transform(
        {
          fileName: "resume.pdf",
          mimeType: "application/pdf",
          fileSize: MAX_UPLOAD_FILE_SIZE_BYTES + 1,
        },
        { type: "body", metatype: InitiateResumeUploadDto },
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      pipe.transform(
        { fileName: "   ", mimeType: "application/pdf", fileSize: 1024 },
        { type: "body", metatype: InitiateResumeUploadDto },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it("sanitizes path traversal and control characters in fileName", async () => {
    await controller.initiateUpload(candidateUser, {
      fileName: "../../evil\x00/resume.pdf",
      mimeType: "application/pdf",
      fileSize: 1024,
    });

    expect(tx.resumeUploadSession.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        fileName: ".evilresume.pdf",
      }),
    });
  });

  it("enforces maximum 5 completed resumes per candidate", async () => {
    tx.candidateResume.count.mockResolvedValue(5);

    await expect(
      controller.initiateUpload(candidateUser, {
        fileName: "resume.pdf",
        mimeType: "application/pdf",
        fileSize: 1024,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it("enforces maximum 5 active pending upload sessions per candidate", async () => {
    tx.resumeUploadSession.count.mockResolvedValue(5);

    await expect(
      controller.initiateUpload(candidateUser, {
        fileName: "resume.pdf",
        mimeType: "application/pdf",
        fileSize: 1024,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it("marks session FAILED if StorageService.generateUploadUrl fails", async () => {
    storageService.generateUploadUrl.mockRejectedValue(
      new InternalServerErrorException("S3 error"),
    );

    await expect(
      controller.initiateUpload(candidateUser, {
        fileName: "resume.pdf",
        mimeType: "application/pdf",
        fileSize: 1024,
      }),
    ).rejects.toThrow(InternalServerErrorException);

    expect(prisma.resumeUploadSession.update).toHaveBeenCalledWith({
      where: { id: expect.any(String) },
      data: { status: ResumeUploadStatus.FAILED },
    });
  });

  it("rejects filenames that become invalid after sanitization", async () => {
    await expect(
      controller.initiateUpload(candidateUser, {
        fileName: "../../",
        mimeType: "application/pdf",
        fileSize: 1024,
      }),
    ).rejects.toThrow(new BadRequestException("Invalid file name"));

    await expect(
      controller.initiateUpload(candidateUser, {
        fileName: "\x00\x01",
        mimeType: "application/pdf",
        fileSize: 1024,
      }),
    ).rejects.toThrow(new BadRequestException("Invalid file name"));
  });

  it("applies JwtAuthGuard and CandidateRoleGuard on ResumesController", () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, ResumesController);
    expect(guards).toEqual([JwtAuthGuard, CandidateRoleGuard]);
  });

  it("rejects upload initiation when 4 completed resumes + 1 pending session reach the 5-resume limit", async () => {
    tx.candidateResume.count.mockResolvedValue(4);
    tx.resumeUploadSession.count.mockResolvedValue(1);

    await expect(
      controller.initiateUpload(candidateUser, {
        fileName: "resume.pdf",
        mimeType: "application/pdf",
        fileSize: 1024,
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
