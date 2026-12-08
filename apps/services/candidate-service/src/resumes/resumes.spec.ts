import {
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
  Logger,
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
import {
  DEFAULT_DOWNLOAD_EXPIRY_SECONDS,
  MAX_UPLOAD_FILE_SIZE_BYTES,
} from "../storage/storage.constants.js";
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
  const sessionId = "33333333-3333-4333-8333-333333333333";

  let tx: {
    $queryRaw: ReturnType<typeof vi.fn>;
    candidateResume: {
      count: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
    resumeUploadSession: {
      count: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
  };
  let prisma: {
    candidateProfile: { findUnique: ReturnType<typeof vi.fn> };
    candidateResume: {
      findUnique: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
    };
    resumeUploadSession: {
      findFirst: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
  };
  let storageService: {
    generateUploadUrl: ReturnType<typeof vi.fn>;
    getObjectVersionMetadata: ReturnType<typeof vi.fn>;
    copyObjectVersion: ReturnType<typeof vi.fn>;
    deleteObjectVersion: ReturnType<typeof vi.fn>;
    generateVersionedDownloadUrl: ReturnType<typeof vi.fn>;
  };
  let service: ResumesService;
  let controller: ResumesController;

  beforeEach(() => {
    tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: profileId }]),
      candidateResume: {
        count: vi.fn().mockResolvedValue(0),
        create: vi.fn().mockImplementation(async ({ data }) => data),
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        update: vi.fn().mockImplementation(async ({ data }) => data),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        delete: vi.fn().mockResolvedValue({}),
      },
      resumeUploadSession: {
        count: vi.fn().mockResolvedValue(0),
        create: vi.fn().mockImplementation(async ({ data }) => data),
        findFirst: vi.fn(),
        update: vi.fn().mockResolvedValue({}),
      },
    };
    prisma = {
      candidateProfile: {
        findUnique: vi.fn().mockResolvedValue({ id: profileId }),
      },
      candidateResume: {
        findUnique: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
        findFirst: vi.fn(),
      },
      resumeUploadSession: {
        findFirst: vi.fn(),
        findUnique: vi.fn().mockResolvedValue({ stagingVersionId: "v-stage-1" }),
        findMany: vi.fn().mockResolvedValue([]),
        update: vi.fn().mockResolvedValue({}),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: vi.fn().mockImplementation(async (cb) => cb(tx)),
    };
    storageService = {
      generateUploadUrl: vi.fn().mockResolvedValue({
        url: "https://s3.ap-south-1.amazonaws.com/test-bucket",
        fields: { key: "uploads/resumes/p1/s1.pdf" },
      }),
      getObjectVersionMetadata: vi.fn().mockResolvedValue({
        contentLength: 1024,
        contentType: "application/pdf",
        versionId: "v-stage-1",
      }),
      copyObjectVersion: vi.fn().mockResolvedValue({
        versionId: "v-final-1",
      }),
      deleteObjectVersion: vi.fn().mockResolvedValue(undefined),
      generateVersionedDownloadUrl: vi
        .fn()
        .mockResolvedValue("https://signed.example/resume.pdf?versionId=v1"),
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

  describe("Upload Completion", () => {
    const pendingSession = () => ({
      id: sessionId,
      profileId,
      fileName: "resume.pdf",
      stagingKey: `uploads/resumes/${profileId}/${sessionId}.pdf`,
      stagingVersionId: null as string | null,
      mimeType: "application/pdf",
      fileSize: 1024,
      status: ResumeUploadStatus.PENDING,
      expiresAt: new Date(Date.now() + 60_000),
    });

    it("completes upload, persists stagingVersionId, copies exact version, and creates CandidateResume", async () => {
      const session = pendingSession();
      prisma.resumeUploadSession.findFirst.mockResolvedValue(session);
      tx.resumeUploadSession.findFirst.mockResolvedValue({
        ...session,
        stagingVersionId: "v-stage-1",
      });

      const result = await controller.completeUpload(candidateUser, sessionId);

      expect(storageService.getObjectVersionMetadata).toHaveBeenCalledWith(
        session.stagingKey,
      );
      expect(prisma.resumeUploadSession.updateMany).toHaveBeenCalledWith({
        where: {
          id: sessionId,
          status: ResumeUploadStatus.PENDING,
          stagingVersionId: null,
        },
        data: { stagingVersionId: "v-stage-1" },
      });
      expect(storageService.copyObjectVersion).toHaveBeenCalledWith(
        session.stagingKey,
        "v-stage-1",
        expect.stringMatching(new RegExp(`^resumes/${profileId}/.+\\.pdf$`)),
      );
      expect(result).toEqual(
        expect.objectContaining({
          profileId,
          uploadSessionId: sessionId,
          storageVersionId: "v-final-1",
          isDefault: true,
        }),
      );
      expect(storageService.deleteObjectVersion).toHaveBeenCalledWith(
        session.stagingKey,
        "v-stage-1",
      );
    });

    it("reuses persisted stagingVersionId on retry without calling getObjectVersionMetadata", async () => {
      const session = { ...pendingSession(), stagingVersionId: "v-persisted" };
      prisma.resumeUploadSession.findFirst.mockResolvedValue(session);
      tx.resumeUploadSession.findFirst.mockResolvedValue(session);

      await controller.completeUpload(candidateUser, sessionId);

      expect(storageService.getObjectVersionMetadata).not.toHaveBeenCalled();
      expect(storageService.copyObjectVersion).toHaveBeenCalledWith(
        session.stagingKey,
        "v-persisted",
        expect.any(String),
      );
    });

    it("returns 404 when upload session is missing or belongs to another candidate", async () => {
      prisma.resumeUploadSession.findFirst.mockResolvedValue(null);

      await expect(
        controller.completeUpload(candidateUser, sessionId),
      ).rejects.toThrow(NotFoundException);
    });

    it("marks expired PENDING session as EXPIRED and throws BadRequestException", async () => {
      const expired = {
        ...pendingSession(),
        expiresAt: new Date(Date.now() - 10_000),
      };
      prisma.resumeUploadSession.findFirst.mockResolvedValue(expired);

      await expect(
        controller.completeUpload(candidateUser, sessionId),
      ).rejects.toThrow(BadRequestException);

      expect(prisma.resumeUploadSession.updateMany).toHaveBeenCalledWith({
        where: { id: sessionId, status: ResumeUploadStatus.PENDING },
        data: { status: ResumeUploadStatus.EXPIRED },
      });
    });

    it("returns existing resume idempotently when session is already COMPLETED", async () => {
      const completed = {
        ...pendingSession(),
        status: ResumeUploadStatus.COMPLETED,
      };
      const existingResume = { id: "r1", uploadSessionId: sessionId };
      prisma.resumeUploadSession.findFirst.mockResolvedValue(completed);
      prisma.candidateResume.findUnique.mockResolvedValue(existingResume);

      const result = await controller.completeUpload(candidateUser, sessionId);

      expect(result).toEqual(existingResume);
      expect(storageService.copyObjectVersion).not.toHaveBeenCalled();
    });

    it("handles concurrent completion idempotently and compensates extra S3 copy", async () => {
      const session = pendingSession();
      const existingResume = { id: "r1", uploadSessionId: sessionId };
      prisma.resumeUploadSession.findFirst.mockResolvedValue(session);
      tx.resumeUploadSession.findFirst.mockResolvedValue({
        ...session,
        status: ResumeUploadStatus.COMPLETED,
      });
      tx.candidateResume.findUnique.mockResolvedValue(existingResume);

      const result = await controller.completeUpload(candidateUser, sessionId);

      expect(result).toEqual(existingResume);
      expect(storageService.deleteObjectVersion).toHaveBeenCalledWith(
        expect.stringMatching(new RegExp(`^resumes/${profileId}/.+\\.pdf$`)),
        "v-final-1",
      );
    });

    it("marks session FAILED on permanent validation error (invalid PDF)", async () => {
      const session = { ...pendingSession(), stagingVersionId: "v-stage-1" };
      prisma.resumeUploadSession.findFirst.mockResolvedValue(session);
      storageService.copyObjectVersion.mockRejectedValue(
        new BadRequestException("Uploaded file is not a valid PDF"),
      );

      await expect(
        controller.completeUpload(candidateUser, sessionId),
      ).rejects.toThrow(BadRequestException);

      expect(prisma.resumeUploadSession.updateMany).toHaveBeenCalledWith({
        where: { id: sessionId, status: ResumeUploadStatus.PENDING },
        data: { status: ResumeUploadStatus.FAILED },
      });
    });

    it("preserves PENDING status on temporary S3 error so client can retry", async () => {
      const session = { ...pendingSession(), stagingVersionId: "v-stage-1" };
      prisma.resumeUploadSession.findFirst.mockResolvedValue(session);
      storageService.copyObjectVersion.mockRejectedValue(
        new InternalServerErrorException("Temporary S3 error"),
      );

      await expect(
        controller.completeUpload(candidateUser, sessionId),
      ).rejects.toThrow(InternalServerErrorException);

      expect(prisma.resumeUploadSession.updateMany).not.toHaveBeenCalled();
    });

    it("compensates copied S3 object if 5-resume limit is reached or DB transaction fails", async () => {
      const session = { ...pendingSession(), stagingVersionId: "v-stage-1" };
      prisma.resumeUploadSession.findFirst.mockResolvedValue(session);
      tx.resumeUploadSession.findFirst.mockResolvedValue(session);
      tx.candidateResume.count.mockResolvedValue(5);

      await expect(
        controller.completeUpload(candidateUser, sessionId),
      ).rejects.toThrow(BadRequestException);

      expect(storageService.deleteObjectVersion).toHaveBeenCalledWith(
        expect.stringMatching(new RegExp(`^resumes/${profileId}/.+\\.pdf$`)),
        "v-final-1",
      );
    });

    it("throws ConflictException when session is FAILED or EXPIRED", async () => {
      prisma.resumeUploadSession.findFirst.mockResolvedValue({
        ...pendingSession(),
        status: ResumeUploadStatus.FAILED,
      });

      await expect(
        controller.completeUpload(candidateUser, sessionId),
      ).rejects.toThrow(ConflictException);
    });

    it("rethrows original DB/quota error and logs recovery details when compensation fails", async () => {
      const session = { ...pendingSession(), stagingVersionId: "v-stage-1" };
      prisma.resumeUploadSession.findFirst.mockResolvedValue(session);
      prisma.$transaction.mockRejectedValueOnce(
        new InternalServerErrorException("DB connection lost"),
      );
      storageService.deleteObjectVersion.mockRejectedValueOnce(
        new InternalServerErrorException("S3 delete failed"),
      );
      const loggerSpy = vi
        .spyOn(Logger.prototype, "error")
        .mockImplementation(() => undefined);

      await expect(
        controller.completeUpload(candidateUser, sessionId),
      ).rejects.toThrow("DB connection lost");

      expect(loggerSpy).toHaveBeenCalledWith(
        expect.stringContaining(`resumes/${profileId}/`),
      );
      expect(loggerSpy).toHaveBeenCalledWith(
        expect.stringContaining("v-final-1"),
      );

      loggerSpy.mockRestore();
    });

    it("uses the winning persisted stagingVersionId when losing the concurrent updateMany race", async () => {
      const session = pendingSession();
      prisma.resumeUploadSession.findFirst.mockResolvedValue(session);
      storageService.getObjectVersionMetadata.mockResolvedValueOnce({
        contentLength: 1024,
        contentType: "application/pdf",
        versionId: "v-loser",
      });
      prisma.resumeUploadSession.updateMany.mockResolvedValueOnce({ count: 0 });
      prisma.resumeUploadSession.findUnique.mockResolvedValueOnce({
        stagingVersionId: "v-winner",
      });
      tx.resumeUploadSession.findFirst.mockResolvedValue({
        ...session,
        stagingVersionId: "v-winner",
      });

      await controller.completeUpload(candidateUser, sessionId);

      expect(storageService.copyObjectVersion).toHaveBeenCalledWith(
        session.stagingKey,
        "v-winner",
        expect.any(String),
      );
    });
  });

  describe("Resume Management", () => {
    const resumeId = "44444444-4444-4444-8444-444444444444";

    it("lists resumes belonging only to the authenticated candidate", async () => {
      const resumes = [{ id: resumeId, profileId, isDefault: true }];
      prisma.candidateResume.findMany.mockResolvedValue(resumes);

      const result = await controller.listResumes(candidateUser);

      expect(result).toEqual(resumes);
      expect(prisma.candidateResume.findMany).toHaveBeenCalledWith({
        where: { profileId },
        orderBy: [{ isDefault: "desc" }, { uploadedAt: "desc" }],
      });
    });

    it("generates a version-pinned download URL using storageKey and storageVersionId", async () => {
      prisma.candidateResume.findFirst.mockResolvedValue({
        id: resumeId,
        profileId,
        storageKey: `resumes/${profileId}/${resumeId}.pdf`,
        storageVersionId: "v-final-1",
      });

      const result = await controller.getDownloadUrl(candidateUser, resumeId);

      expect(storageService.generateVersionedDownloadUrl).toHaveBeenCalledWith(
        `resumes/${profileId}/${resumeId}.pdf`,
        "v-final-1",
        DEFAULT_DOWNLOAD_EXPIRY_SECONDS,
      );
      expect(result).toEqual({
        downloadUrl: "https://signed.example/resume.pdf?versionId=v1",
        expiresInSeconds: DEFAULT_DOWNLOAD_EXPIRY_SECONDS,
      });
    });

    it("throws NotFoundException when downloading a missing or foreign resume", async () => {
      prisma.candidateResume.findFirst.mockResolvedValue(null);

      await expect(
        controller.getDownloadUrl(candidateUser, resumeId),
      ).rejects.toThrow(NotFoundException);
    });

    it("rejects download when resume has no stored version ID", async () => {
      prisma.candidateResume.findFirst.mockResolvedValue({
        id: resumeId,
        profileId,
        storageKey: `resumes/${profileId}/${resumeId}.pdf`,
        storageVersionId: null,
      });

      await expect(
        controller.getDownloadUrl(candidateUser, resumeId),
      ).rejects.toThrow(BadRequestException);
      expect(
        storageService.generateVersionedDownloadUrl,
      ).not.toHaveBeenCalled();
    });

    it("switches default resume inside a FOR UPDATE transaction", async () => {
      tx.candidateResume.findFirst.mockResolvedValue({
        id: resumeId,
        profileId,
        isDefault: false,
      });
      tx.candidateResume.update.mockResolvedValue({
        id: resumeId,
        profileId,
        isDefault: true,
      });

      const result = await controller.setDefaultResume(candidateUser, resumeId);

      expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
      expect(tx.candidateResume.updateMany).toHaveBeenCalledWith({
        where: { profileId, isDefault: true },
        data: { isDefault: false },
      });
      expect(tx.candidateResume.update).toHaveBeenCalledWith({
        where: { id: resumeId },
        data: { isDefault: true },
      });
      expect(result).toEqual({ id: resumeId, profileId, isDefault: true });
    });

    it("throws NotFoundException when setting default on a missing or foreign resume", async () => {
      tx.candidateResume.findFirst.mockResolvedValue(null);

      await expect(
        controller.setDefaultResume(candidateUser, resumeId),
      ).rejects.toThrow(NotFoundException);
    });

    it("deletes a non-default resume and its exact S3 object version", async () => {
      tx.candidateResume.findFirst.mockResolvedValue({
        id: resumeId,
        profileId,
        storageKey: `resumes/${profileId}/${resumeId}.pdf`,
        storageVersionId: "v-final-1",
        isDefault: false,
      });

      const result = await controller.deleteResume(candidateUser, resumeId);

      expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
      expect(tx.candidateResume.delete).toHaveBeenCalledWith({
        where: { id: resumeId },
      });
      expect(storageService.deleteObjectVersion).toHaveBeenCalledWith(
        `resumes/${profileId}/${resumeId}.pdf`,
        "v-final-1",
      );
      expect(result).toEqual({ message: "Resume deleted successfully" });
    });

    it("deletes the default resume and promotes the most recently uploaded remaining resume", async () => {
      const nextResumeId = "55555555-5555-4555-8555-555555555555";
      tx.candidateResume.findFirst
        .mockResolvedValueOnce({
          id: resumeId,
          profileId,
          storageKey: `resumes/${profileId}/${resumeId}.pdf`,
          storageVersionId: "v-final-1",
          isDefault: true,
        })
        .mockResolvedValueOnce({
          id: nextResumeId,
          profileId,
          isDefault: false,
        });

      await controller.deleteResume(candidateUser, resumeId);

      expect(tx.candidateResume.update).toHaveBeenCalledWith({
        where: { id: nextResumeId },
        data: { isDefault: true },
      });
    });

    it("throws NotFoundException when deleting a missing or foreign resume", async () => {
      tx.candidateResume.findFirst.mockResolvedValue(null);

      await expect(
        controller.deleteResume(candidateUser, resumeId),
      ).rejects.toThrow(NotFoundException);
      expect(storageService.deleteObjectVersion).not.toHaveBeenCalled();
    });

    it("does not fail API response when S3 deletion fails after DB commit", async () => {
      tx.candidateResume.findFirst.mockResolvedValue({
        id: resumeId,
        profileId,
        storageKey: `resumes/${profileId}/${resumeId}.pdf`,
        storageVersionId: "v-final-1",
        isDefault: false,
      });
      storageService.deleteObjectVersion.mockRejectedValueOnce(
        new InternalServerErrorException("S3 down"),
      );
      const loggerSpy = vi
        .spyOn(Logger.prototype, "error")
        .mockImplementation(() => undefined);

      const result = await controller.deleteResume(candidateUser, resumeId);

      expect(result).toEqual({ message: "Resume deleted successfully" });
      expect(loggerSpy).toHaveBeenCalledWith(
        expect.stringContaining("v-final-1"),
      );
      loggerSpy.mockRestore();
    });

    it("skips S3 deletion and logs warning when storageVersionId is null", async () => {
      tx.candidateResume.findFirst.mockResolvedValue({
        id: resumeId,
        profileId,
        storageKey: `resumes/${profileId}/${resumeId}.pdf`,
        storageVersionId: null,
        isDefault: false,
      });
      const warnSpy = vi
        .spyOn(Logger.prototype, "warn")
        .mockImplementation(() => undefined);

      const result = await controller.deleteResume(candidateUser, resumeId);

      expect(storageService.deleteObjectVersion).not.toHaveBeenCalled();
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining(`resumes/${profileId}/${resumeId}.pdf`),
      );
      expect(result).toEqual({ message: "Resume deleted successfully" });
      warnSpy.mockRestore();
    });
  });

  describe("Expired Upload Session Cleanup", () => {
    it("queries expired PENDING sessions with a 5-minute grace period and deletes exact staging versions", async () => {
      const expiredSession = {
        id: sessionId,
        profileId,
        stagingKey: `uploads/resumes/${profileId}/${sessionId}.pdf`,
        stagingVersionId: "v-stage-1",
        status: ResumeUploadStatus.PENDING,
        expiresAt: new Date(Date.now() - 10 * 60_000),
      };
      prisma.resumeUploadSession.findMany.mockResolvedValue([expiredSession]);
      prisma.resumeUploadSession.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.cleanupExpiredUploadSessions();

      expect(prisma.resumeUploadSession.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: ResumeUploadStatus.PENDING,
            expiresAt: { lt: expect.any(Date) },
          },
        }),
      );
      expect(storageService.deleteObjectVersion).toHaveBeenCalledWith(
        expiredSession.stagingKey,
        "v-stage-1",
      );
      expect(result).toEqual({
        processed: 1,
        expiredCount: 1,
        cleanedCount: 1,
        failedCount: 0,
      });
    });

    it("skips S3 deletion when atomic PENDING -> EXPIRED transition loses to concurrent completion", async () => {
      prisma.resumeUploadSession.findMany.mockResolvedValue([
        {
          id: sessionId,
          stagingKey: "uploads/resumes/p1/s1.pdf",
          stagingVersionId: "v-stage-1",
        },
      ]);
      prisma.resumeUploadSession.updateMany.mockResolvedValue({ count: 0 });

      const result = await service.cleanupExpiredUploadSessions();

      expect(storageService.deleteObjectVersion).not.toHaveBeenCalled();
      expect(result).toEqual({
        processed: 1,
        expiredCount: 0,
        cleanedCount: 0,
        failedCount: 0,
      });
    });

    it("logs warning and skips S3 deletion when stagingVersionId is null", async () => {
      prisma.resumeUploadSession.findMany.mockResolvedValue([
        {
          id: sessionId,
          stagingKey: "uploads/resumes/p1/s1.pdf",
          stagingVersionId: null,
        },
      ]);
      prisma.resumeUploadSession.updateMany.mockResolvedValue({ count: 1 });
      const warnSpy = vi
        .spyOn(Logger.prototype, "warn")
        .mockImplementation(() => undefined);

      const result = await service.cleanupExpiredUploadSessions();

      expect(storageService.deleteObjectVersion).not.toHaveBeenCalled();
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining(sessionId));
      expect(result).toEqual({
        processed: 1,
        expiredCount: 1,
        cleanedCount: 0,
        failedCount: 0,
      });
      warnSpy.mockRestore();
    });

    it("continues processing batch and logs error when S3 deletion fails", async () => {
      prisma.resumeUploadSession.findMany.mockResolvedValue([
        {
          id: "s-fail",
          stagingKey: "uploads/resumes/p1/s-fail.pdf",
          stagingVersionId: "v-fail",
        },
        {
          id: "s-ok",
          stagingKey: "uploads/resumes/p1/s-ok.pdf",
          stagingVersionId: "v-ok",
        },
      ]);
      prisma.resumeUploadSession.updateMany.mockResolvedValue({ count: 1 });
      storageService.deleteObjectVersion
        .mockRejectedValueOnce(new InternalServerErrorException("S3 error"))
        .mockResolvedValueOnce(undefined);
      const errorSpy = vi
        .spyOn(Logger.prototype, "error")
        .mockImplementation(() => undefined);

      const result = await service.cleanupExpiredUploadSessions();

      expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining("v-fail"));
      expect(result).toEqual({
        processed: 2,
        expiredCount: 2,
        cleanedCount: 1,
        failedCount: 1,
      });
      errorSpy.mockRestore();
    });

    it("initializes and clears the 15-minute cleanup interval on module lifecycle", () => {
      vi.useFakeTimers();
      const cleanupSpy = vi
        .spyOn(service, "cleanupExpiredUploadSessions")
        .mockResolvedValue({
          processed: 0,
          expiredCount: 0,
          cleanedCount: 0,
          failedCount: 0,
        });

      service.onModuleInit();
      vi.advanceTimersByTime(15 * 60 * 1000);
      expect(cleanupSpy).toHaveBeenCalledWith(50);

      service.onModuleDestroy();
      vi.advanceTimersByTime(15 * 60 * 1000);
      expect(cleanupSpy).toHaveBeenCalledTimes(1);

      cleanupSpy.mockRestore();
      vi.useRealTimers();
    });

    it("prevents overlapping scheduled cleanup runs", async () => {
      let resolveFirst!: () => void;
      const firstRun = new Promise<{
        processed: number;
        expiredCount: number;
        cleanedCount: number;
        failedCount: number;
      }>((resolve) => {
        resolveFirst = () =>
          resolve({
            processed: 0,
            expiredCount: 0,
            cleanedCount: 0,
            failedCount: 0,
          });
      });

      const cleanupSpy = vi
        .spyOn(service, "cleanupExpiredUploadSessions")
        .mockReturnValueOnce(firstRun);

      const p1 = service.runScheduledCleanup();
      const p2 = service.runScheduledCleanup();

      expect(cleanupSpy).toHaveBeenCalledTimes(1);
      resolveFirst();
      await Promise.all([p1, p2]);

      cleanupSpy.mockRestore();
    });

    it("catches and logs unexpected errors in runScheduledCleanup without throwing", async () => {
      const cleanupSpy = vi
        .spyOn(service, "cleanupExpiredUploadSessions")
        .mockRejectedValueOnce(new Error("DB timeout"));
      const errorSpy = vi
        .spyOn(Logger.prototype, "error")
        .mockImplementation(() => undefined);

      await expect(service.runScheduledCleanup()).resolves.toBeUndefined();
      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining("DB timeout"),
      );

      cleanupSpy.mockRestore();
      errorSpy.mockRestore();
    });
  });
});
