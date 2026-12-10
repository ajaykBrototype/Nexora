import {
  BadRequestException,
  UnauthorizedException,
  ValidationPipe,
  type ExecutionContext,
} from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { InternalServiceGuard } from "../auth/guards/internal-service.guard.js";
import type { PrismaService } from "../database/prisma.service.js";
import { BatchCandidateProfilesDto } from "./dto/batch-candidate-profiles.dto.js";
import { InternalCandidatesService } from "./internal-candidates.service.js";

describe("Candidate Service Internal API", () => {
  describe("InternalServiceGuard", () => {
    const makeContext = (secretHeader?: string): ExecutionContext =>
      ({
        switchToHttp: () => ({
          getRequest: () => ({
            headers:
              secretHeader !== undefined
                ? { "x-internal-service-secret": secretHeader }
                : {},
          }),
        }),
      }) as unknown as ExecutionContext;

    it("rejects when INTERNAL_SERVICE_SECRET is missing from configuration", () => {
      const config = { get: vi.fn().mockReturnValue(undefined) };
      const guard = new InternalServiceGuard(config as unknown as ConfigService);
      expect(() => guard.canActivate(makeContext("some-secret"))).toThrow(
        UnauthorizedException,
      );
    });

    it("rejects when x-internal-service-secret header is missing", () => {
      const config = { get: vi.fn().mockReturnValue("super-secret-123") };
      const guard = new InternalServiceGuard(config as unknown as ConfigService);
      expect(() => guard.canActivate(makeContext(undefined))).toThrow(
        UnauthorizedException,
      );
    });

    it("rejects when secret does not match", () => {
      const config = { get: vi.fn().mockReturnValue("super-secret-123") };
      const guard = new InternalServiceGuard(config as unknown as ConfigService);
      expect(() => guard.canActivate(makeContext("wrong-secret-123"))).toThrow(
        UnauthorizedException,
      );
    });

    it("rejects when secret length differs", () => {
      const config = { get: vi.fn().mockReturnValue("super-secret-123") };
      const guard = new InternalServiceGuard(config as unknown as ConfigService);
      expect(() => guard.canActivate(makeContext("short"))).toThrow(
        UnauthorizedException,
      );
    });

    it("allows request when secret matches", () => {
      const config = { get: vi.fn().mockReturnValue("super-secret-123") };
      const guard = new InternalServiceGuard(config as unknown as ConfigService);
      expect(guard.canActivate(makeContext("super-secret-123"))).toBe(true);
    });
  });

  describe("BatchCandidateProfilesDto", () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });

    it("rejects empty arrays", async () => {
      await expect(
        pipe.transform(
          { candidateProfileIds: [] },
          { type: "body", metatype: BatchCandidateProfilesDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it("rejects non-UUID payloads", async () => {
      await expect(
        pipe.transform(
          { candidateProfileIds: ["not-a-uuid"] },
          { type: "body", metatype: BatchCandidateProfilesDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it("rejects batches exceeding 100 IDs", async () => {
      const ids = Array.from(
        { length: 101 },
        (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
      );
      await expect(
        pipe.transform(
          { candidateProfileIds: ids },
          { type: "body", metatype: BatchCandidateProfilesDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe("InternalCandidatesService", () => {
    let service: InternalCandidatesService;
    let prisma: {
      candidateProfile: { findMany: ReturnType<typeof vi.fn> };
    };

    beforeEach(() => {
      prisma = {
        candidateProfile: { findMany: vi.fn() },
      };
      service = new InternalCandidatesService(
        prisma as unknown as PrismaService,
      );
    });

    it("retrieves requested candidate profiles without private storage fields", async () => {
      const id1 = "11111111-1111-4111-8111-111111111111";
      prisma.candidateProfile.findMany.mockResolvedValue([
        {
          id: id1,
          headline: "Full Stack Developer",
          location: "Kerala, India",
          professionalSummary: "5+ years building NestJS and React apps.",
          skills: [{ id: "s1", name: "TypeScript" }],
          experiences: [{ id: "e1", company: "Nexora", jobTitle: "SDE" }],
          education: [{ id: "ed1", institution: "NIT", degree: "B.Tech" }],
          certifications: [],
        },
      ]);

      const result = await service.getProfilesBatch([id1, id1]);

      expect(prisma.candidateProfile.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: { in: [id1] } },
          select: expect.not.objectContaining({
            resumes: true,
            resumeUploadSessions: true,
            phone: true,
          }),
        }),
      );
      expect(result).toEqual({
        profiles: [
          {
            candidateProfileId: id1,
            headline: "Full Stack Developer",
            location: "Kerala, India",
            professionalSummary: "5+ years building NestJS and React apps.",
            skills: [{ id: "s1", name: "TypeScript" }],
            experience: [{ id: "e1", company: "Nexora", jobTitle: "SDE" }],
            education: [{ id: "ed1", institution: "NIT", degree: "B.Tech" }],
            certifications: [],
          },
        ],
      });
    });

    it("handles unknown IDs gracefully by returning empty profiles array", async () => {
      prisma.candidateProfile.findMany.mockResolvedValue([]);

      const result = await service.getProfilesBatch([
        "00000000-0000-4000-8000-000000000000",
      ]);

      expect(result).toEqual({ profiles: [] });
    });

    it("returns multiple matched profiles and selects valid Certification.expiryDate field", async () => {
      const id1 = "11111111-1111-4111-8111-111111111111";
      const id2 = "22222222-2222-4222-8222-222222222222";
      const missingId = "99999999-9999-4999-8999-999999999999";

      prisma.candidateProfile.findMany.mockResolvedValue([
        {
          id: id1,
          headline: "Backend Engineer",
          location: "Bengaluru",
          professionalSummary: "NestJS",
          skills: [],
          experiences: [],
          education: [],
          certifications: [{ id: "c1", name: "AWS SAA", expiryDate: null }],
        },
        {
          id: id2,
          headline: "Frontend Engineer",
          location: "Kochi",
          professionalSummary: "React",
          skills: [],
          experiences: [],
          education: [],
          certifications: [],
        },
      ]);

      const result = await service.getProfilesBatch([id1, id2, missingId]);

      expect(prisma.candidateProfile.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          select: expect.objectContaining({
            certifications: expect.objectContaining({
              select: expect.objectContaining({
                expiryDate: true,
              }),
            }),
          }),
        }),
      );
      expect(result.profiles).toHaveLength(2);
      expect(result.profiles.map((p) => p.candidateProfileId)).toEqual([
        id1,
        id2,
      ]);
    });
  });
});
