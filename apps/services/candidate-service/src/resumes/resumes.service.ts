import { randomUUID } from "node:crypto";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";

import { PrismaService } from "../database/prisma.service.js";
import { StorageService } from "../storage/storage.service.js";
import {
  DEFAULT_DOWNLOAD_EXPIRY_SECONDS,
  MAX_UPLOAD_FILE_SIZE_BYTES,
} from "../storage/storage.constants.js";
import { ResumeUploadStatus } from "../generated/prisma/enums.js";
import type { CandidateResume } from "../generated/prisma/client.js";
import type { AuthenticatedUser } from "../auth/interfaces/jwt-payload.interface.js";
import { InitiateResumeUploadDto } from "./dto/initiate-resume-upload.dto.js";

const MAX_RESUMES_PER_CANDIDATE = 5;
const MAX_PENDING_SESSIONS_PER_CANDIDATE = 5;
const UPLOAD_SESSION_TTL_MS = 5 * 60 * 1000;
const EXPIRY_GRACE_PERIOD_MS = 5 * 60 * 1000;
const CLEANUP_INTERVAL_MS = 15 * 60 * 1000;

@Injectable()
export class ResumesService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ResumesService.name);
  private cleanupTimer: ReturnType<typeof setInterval> | null = null;
  private isCleanupRunning = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: StorageService,
  ) {}

  onModuleInit(): void {
    this.cleanupTimer = setInterval(() => {
      void this.runScheduledCleanup();
    }, CLEANUP_INTERVAL_MS);
    this.cleanupTimer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
  }

  async runScheduledCleanup(): Promise<void> {
    if (this.isCleanupRunning) {
      return;
    }

    this.isCleanupRunning = true;
    try {
      await this.cleanupExpiredUploadSessions(50);
    } catch (error: unknown) {
      this.logger.error(
        `Scheduled expired upload-session cleanup failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    } finally {
      this.isCleanupRunning = false;
    }
  }

  private sanitizeFileName(rawFileName: string): string {
    const withoutControlChars = Array.from(rawFileName)
      .filter((ch) => {
        const code = ch.charCodeAt(0);
        return code >= 32 && code !== 127;
      })
      .join("");

    const cleaned = withoutControlChars
      .replace(/[/\\]/g, "")
      .replace(/\.\.+/g, ".")
      .trim();

    if (!cleaned || cleaned === ".") {
      throw new BadRequestException("Invalid file name");
    }

    return cleaned.slice(0, 255);
  }

  async initiateUpload(user: AuthenticatedUser, dto: InitiateResumeUploadDto) {
    const profile = await this.prisma.candidateProfile.findUnique({
      where: { identityUserId: user.userId },
      select: { id: true },
    });

    if (!profile) {
      throw new NotFoundException("Candidate profile not found");
    }

    const sanitizedFileName = this.sanitizeFileName(dto.fileName);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + UPLOAD_SESSION_TTL_MS);

    const session = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "candidate_profiles" WHERE id = ${profile.id}::uuid FOR UPDATE`;

      const resumeCount = await tx.candidateResume.count({
        where: { profileId: profile.id },
      });
      if (resumeCount >= MAX_RESUMES_PER_CANDIDATE) {
        throw new BadRequestException(
          `Maximum of ${MAX_RESUMES_PER_CANDIDATE} resumes allowed`,
        );
      }

      const pendingCount = await tx.resumeUploadSession.count({
        where: {
          profileId: profile.id,
          status: ResumeUploadStatus.PENDING,
          expiresAt: { gt: now },
        },
      });
      if (pendingCount >= MAX_PENDING_SESSIONS_PER_CANDIDATE) {
        throw new BadRequestException(
          `Maximum of ${MAX_PENDING_SESSIONS_PER_CANDIDATE} active upload sessions allowed`,
        );
      }

      if (resumeCount + pendingCount >= MAX_RESUMES_PER_CANDIDATE) {
        throw new BadRequestException(
          `Maximum of ${MAX_RESUMES_PER_CANDIDATE} resumes (including pending uploads) allowed`,
        );
      }

      const sessionId = randomUUID();
      const stagingKey = `uploads/resumes/${profile.id}/${sessionId}.pdf`;

      return tx.resumeUploadSession.create({
        data: {
          id: sessionId,
          profileId: profile.id,
          fileName: sanitizedFileName,
          stagingKey,
          mimeType: dto.mimeType,
          fileSize: dto.fileSize,
          status: ResumeUploadStatus.PENDING,
          expiresAt,
        },
      });
    });

    try {
      const presigned = await this.storageService.generateUploadUrl(
        session.stagingKey,
        session.mimeType,
        session.fileSize,
      );

      return {
        sessionId: session.id,
        uploadUrl: presigned.url,
        fields: presigned.fields,
        expiresAt: session.expiresAt,
        constraints: {
          mimeType: "application/pdf",
          maxFileSizeBytes: MAX_UPLOAD_FILE_SIZE_BYTES,
        },
      };
    } catch (error) {
      await this.prisma.resumeUploadSession
        .update({
          where: { id: session.id },
          data: { status: ResumeUploadStatus.FAILED },
        })
        .catch(() => undefined);
      throw error;
    }
  }

  async completeUpload(user: AuthenticatedUser, sessionId: string) {
    const profile = await this.prisma.candidateProfile.findUnique({
      where: { identityUserId: user.userId },
      select: { id: true },
    });

    if (!profile) {
      throw new NotFoundException("Candidate profile not found");
    }

    const session = await this.prisma.resumeUploadSession.findFirst({
      where: { id: sessionId, profileId: profile.id },
    });

    if (!session) {
      throw new NotFoundException("Upload session not found");
    }

    if (session.status === ResumeUploadStatus.COMPLETED) {
      return this.getCompletedResumeOrThrow(session.id);
    }

    if (session.status !== ResumeUploadStatus.PENDING) {
      throw new ConflictException(
        `Upload session is already ${session.status.toLowerCase()}`,
      );
    }

    const now = new Date();
    if (now > session.expiresAt) {
      await this.prisma.resumeUploadSession.updateMany({
        where: { id: session.id, status: ResumeUploadStatus.PENDING },
        data: { status: ResumeUploadStatus.EXPIRED },
      });
      throw new BadRequestException("Upload session has expired");
    }

    const stagingVersionId = await this.resolveAndPersistStagingVersionId(
      session.id,
      session.stagingKey,
      session.stagingVersionId,
    );

    const resumeId = randomUUID();
    const finalStorageKey = `resumes/${profile.id}/${resumeId}.pdf`;
    let storageVersionId: string;

    try {
      const copied = await this.storageService.copyObjectVersion(
        session.stagingKey,
        stagingVersionId,
        finalStorageKey,
      );
      storageVersionId = copied.versionId;
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        await this.prisma.resumeUploadSession
          .updateMany({
            where: { id: session.id, status: ResumeUploadStatus.PENDING },
            data: { status: ResumeUploadStatus.FAILED },
          })
          .catch(() => undefined);
      }
      throw error;
    }

    let txResult: {
      alreadyCompleted: boolean;
      resume: CandidateResume;
    };

    try {
      txResult = await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "candidate_profiles" WHERE id = ${profile.id}::uuid FOR UPDATE`;

        const currentSession = await tx.resumeUploadSession.findFirst({
          where: { id: session.id, profileId: profile.id },
        });

        if (!currentSession) {
          throw new NotFoundException("Upload session not found");
        }

        if (currentSession.status === ResumeUploadStatus.COMPLETED) {
          const existingResume = await tx.candidateResume.findUnique({
            where: { uploadSessionId: currentSession.id },
          });
          if (!existingResume) {
            throw new ConflictException(
              "Upload session was completed and the resume was subsequently deleted",
            );
          }
          return { alreadyCompleted: true, resume: existingResume };
        }

        if (currentSession.status !== ResumeUploadStatus.PENDING) {
          throw new ConflictException(
            `Upload session is already ${currentSession.status.toLowerCase()}`,
          );
        }

        const commitTime = new Date();
        if (commitTime > currentSession.expiresAt) {
          await tx.resumeUploadSession.update({
            where: { id: currentSession.id },
            data: { status: ResumeUploadStatus.EXPIRED },
          });
          throw new BadRequestException("Upload session has expired");
        }

        const resumeCount = await tx.candidateResume.count({
          where: { profileId: profile.id },
        });
        if (resumeCount >= MAX_RESUMES_PER_CANDIDATE) {
          throw new BadRequestException(
            `Maximum of ${MAX_RESUMES_PER_CANDIDATE} resumes allowed`,
          );
        }

        const resume = await tx.candidateResume.create({
          data: {
            id: resumeId,
            profileId: profile.id,
            uploadSessionId: currentSession.id,
            fileName: currentSession.fileName,
            storageKey: finalStorageKey,
            storageVersionId,
            mimeType: currentSession.mimeType,
            fileSize: currentSession.fileSize,
            isDefault: resumeCount === 0,
          },
        });

        await tx.resumeUploadSession.update({
          where: { id: currentSession.id },
          data: {
            status: ResumeUploadStatus.COMPLETED,
            completedAt: commitTime,
            stagingVersionId,
          },
        });

        return { alreadyCompleted: false, resume };
      });
    } catch (error) {
      await this.compensateCopiedObject(finalStorageKey, storageVersionId);
      throw error;
    }

    if (txResult.alreadyCompleted) {
      await this.compensateCopiedObject(finalStorageKey, storageVersionId);
      return txResult.resume;
    }

    await this.storageService
      .deleteObjectVersion(session.stagingKey, stagingVersionId)
      .catch((err: unknown) => {
        this.logger.warn(
          `Failed to delete staging object "${session.stagingKey}" (version "${stagingVersionId}"): ${err instanceof Error ? err.message : "Unknown error"}`,
        );
      });

    return txResult.resume;
  }

  async listResumes(user: AuthenticatedUser) {
    const profile = await this.prisma.candidateProfile.findUnique({
      where: { identityUserId: user.userId },
      select: { id: true },
    });

    if (!profile) {
      throw new NotFoundException("Candidate profile not found");
    }

    return this.prisma.candidateResume.findMany({
      where: { profileId: profile.id },
      orderBy: [{ isDefault: "desc" }, { uploadedAt: "desc" }],
    });
  }

  async getDownloadUrl(user: AuthenticatedUser, resumeId: string) {
    const profile = await this.prisma.candidateProfile.findUnique({
      where: { identityUserId: user.userId },
      select: { id: true },
    });

    if (!profile) {
      throw new NotFoundException("Candidate profile not found");
    }

    const resume = await this.prisma.candidateResume.findFirst({
      where: { id: resumeId, profileId: profile.id },
    });

    if (!resume) {
      throw new NotFoundException("Resume not found");
    }

    if (!resume.storageVersionId) {
      throw new BadRequestException(
        "Resume does not have a valid stored version ID",
      );
    }

    const downloadUrl =
      await this.storageService.generateVersionedDownloadUrl(
        resume.storageKey,
        resume.storageVersionId,
        DEFAULT_DOWNLOAD_EXPIRY_SECONDS,
      );

    return {
      downloadUrl,
      expiresInSeconds: DEFAULT_DOWNLOAD_EXPIRY_SECONDS,
    };
  }

  async setDefaultResume(user: AuthenticatedUser, resumeId: string) {
    const profile = await this.prisma.candidateProfile.findUnique({
      where: { identityUserId: user.userId },
      select: { id: true },
    });

    if (!profile) {
      throw new NotFoundException("Candidate profile not found");
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "candidate_profiles" WHERE id = ${profile.id}::uuid FOR UPDATE`;

      const resume = await tx.candidateResume.findFirst({
        where: { id: resumeId, profileId: profile.id },
      });

      if (!resume) {
        throw new NotFoundException("Resume not found");
      }

      if (resume.isDefault) {
        return resume;
      }

      await tx.candidateResume.updateMany({
        where: { profileId: profile.id, isDefault: true },
        data: { isDefault: false },
      });

      return tx.candidateResume.update({
        where: { id: resume.id },
        data: { isDefault: true },
      });
    });
  }

  async deleteResume(user: AuthenticatedUser, resumeId: string) {
    const profile = await this.prisma.candidateProfile.findUnique({
      where: { identityUserId: user.userId },
      select: { id: true },
    });

    if (!profile) {
      throw new NotFoundException("Candidate profile not found");
    }

    const deletedResume = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "candidate_profiles" WHERE id = ${profile.id}::uuid FOR UPDATE`;

      const resume = await tx.candidateResume.findFirst({
        where: { id: resumeId, profileId: profile.id },
      });

      if (!resume) {
        throw new NotFoundException("Resume not found");
      }

      await tx.candidateResume.delete({
        where: { id: resume.id },
      });

      if (resume.isDefault) {
        const nextDefault = await tx.candidateResume.findFirst({
          where: { profileId: profile.id },
          orderBy: { uploadedAt: "desc" },
        });

        if (nextDefault) {
          await tx.candidateResume.update({
            where: { id: nextDefault.id },
            data: { isDefault: true },
          });
        }
      }

      return resume;
    });

    if (!deletedResume.storageVersionId) {
      this.logger.warn(
        `Deleted resume "${deletedResume.id}" has null storageVersionId; skipping S3 deletion for key="${deletedResume.storageKey}"`,
      );
    } else {
      try {
        await this.storageService.deleteObjectVersion(
          deletedResume.storageKey,
          deletedResume.storageVersionId,
        );
      } catch (error: unknown) {
        this.logger.error(
          `S3 deletion failed after DB commit: key="${deletedResume.storageKey}" versionId="${deletedResume.storageVersionId}": ${error instanceof Error ? error.message : "Unknown error"}`,
        );
      }
    }

    return { message: "Resume deleted successfully" };
  }

  async cleanupExpiredUploadSessions(batchSize = 50) {
    const cutoff = new Date(Date.now() - EXPIRY_GRACE_PERIOD_MS);

    const candidates = await this.prisma.resumeUploadSession.findMany({
      where: {
        status: ResumeUploadStatus.PENDING,
        expiresAt: { lt: cutoff },
      },
      orderBy: { expiresAt: "asc" },
      take: batchSize,
    });

    let expiredCount = 0;
    let cleanedCount = 0;
    let failedCount = 0;

    for (const session of candidates) {
      const transitioned = await this.prisma.resumeUploadSession.updateMany({
        where: {
          id: session.id,
          status: ResumeUploadStatus.PENDING,
          expiresAt: { lt: cutoff },
        },
        data: { status: ResumeUploadStatus.EXPIRED },
      });

      if (transitioned.count === 0) {
        continue;
      }

      expiredCount += 1;

      if (!session.stagingVersionId) {
        this.logger.warn(
          `Expired upload session "${session.id}" has null stagingVersionId; skipping S3 deletion for stagingKey="${session.stagingKey}"`,
        );
        continue;
      }

      try {
        await this.storageService.deleteObjectVersion(
          session.stagingKey,
          session.stagingVersionId,
        );
        cleanedCount += 1;
      } catch (error: unknown) {
        failedCount += 1;
        this.logger.error(
          `Failed to clean up staging object for expired session "${session.id}": key="${session.stagingKey}" versionId="${session.stagingVersionId}": ${error instanceof Error ? error.message : "Unknown error"}`,
        );
      }
    }

    return {
      processed: candidates.length,
      expiredCount,
      cleanedCount,
      failedCount,
    };
  }

  private async getCompletedResumeOrThrow(sessionId: string) {
    const existingResume = await this.prisma.candidateResume.findUnique({
      where: { uploadSessionId: sessionId },
    });
    if (!existingResume) {
      throw new ConflictException(
        "Upload session was completed and the resume was subsequently deleted",
      );
    }
    return existingResume;
  }

  private async resolveAndPersistStagingVersionId(
    sessionId: string,
    stagingKey: string,
    persistedVersionId: string | null,
  ): Promise<string> {
    if (persistedVersionId) {
      return persistedVersionId;
    }

    try {
      const metadata =
        await this.storageService.getObjectVersionMetadata(stagingKey);

      await this.prisma.resumeUploadSession.updateMany({
        where: {
          id: sessionId,
          status: ResumeUploadStatus.PENDING,
          stagingVersionId: null,
        },
        data: { stagingVersionId: metadata.versionId },
      });

      const persisted = await this.prisma.resumeUploadSession.findUnique({
        where: { id: sessionId },
        select: { stagingVersionId: true },
      });

      if (!persisted?.stagingVersionId) {
        throw new ConflictException(
          "Upload session staging version could not be persisted",
        );
      }

      return persisted.stagingVersionId;
    } catch (error) {
      if (error instanceof NotFoundException) {
        await this.prisma.resumeUploadSession
          .updateMany({
            where: { id: sessionId, status: ResumeUploadStatus.PENDING },
            data: { status: ResumeUploadStatus.FAILED },
          })
          .catch(() => undefined);
      }
      throw error;
    }
  }

  private async compensateCopiedObject(
    storageKey: string,
    versionId: string,
  ): Promise<void> {
    try {
      await this.storageService.deleteObjectVersion(storageKey, versionId);
    } catch (error: unknown) {
      this.logger.error(
        `Compensation failed: orphaned S3 object key="${storageKey}" versionId="${versionId}": ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }
  }
}
