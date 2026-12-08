import { randomUUID } from "node:crypto";
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { PrismaService } from "../database/prisma.service.js";
import { StorageService } from "../storage/storage.service.js";
import { MAX_UPLOAD_FILE_SIZE_BYTES } from "../storage/storage.constants.js";
import { ResumeUploadStatus } from "../generated/prisma/enums.js";
import type { AuthenticatedUser } from "../auth/interfaces/jwt-payload.interface.js";
import { InitiateResumeUploadDto } from "./dto/initiate-resume-upload.dto.js";

const MAX_RESUMES_PER_CANDIDATE = 5;
const MAX_PENDING_SESSIONS_PER_CANDIDATE = 5;
const UPLOAD_SESSION_TTL_MS = 5 * 60 * 1000;

@Injectable()
export class ResumesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: StorageService,
  ) {}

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
}
