import { NotFoundException } from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PrismaService } from "../database/prisma.service.js";
import { SavedJobsService } from "./saved-jobs.service.js";

describe("SavedJobsService", () => {
  let service: SavedJobsService;
  let prisma: {
    candidateProfile: { findUnique: ReturnType<typeof vi.fn> };
    savedJob: {
      findMany: ReturnType<typeof vi.fn>;
      upsert: ReturnType<typeof vi.fn>;
      deleteMany: ReturnType<typeof vi.fn>;
    };
  };

  const userId = "user-111";
  const profileId = "profile-111";
  const jobId = "11111111-1111-4111-8111-111111111111";

  beforeEach(() => {
    prisma = {
      candidateProfile: {
        findUnique: vi.fn().mockResolvedValue({ id: profileId }),
      },
      savedJob: {
        findMany: vi.fn(),
        upsert: vi.fn(),
        deleteMany: vi.fn(),
      },
    };
    service = new SavedJobsService(prisma as unknown as PrismaService);
  });

  it("lists saved jobs scoped to the authenticated candidate profile", async () => {
    const rows = [{ id: "sj-1", jobId, createdAt: new Date() }];
    prisma.savedJob.findMany.mockResolvedValue(rows);

    const result = await service.listSavedJobs(userId);

    expect(prisma.savedJob.findMany).toHaveBeenCalledWith({
      where: { profileId },
      select: { id: true, jobId: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    });
    expect(result).toEqual(rows);
  });

  it("saves a job idempotently via upsert", async () => {
    const saved = { id: "sj-1", jobId, createdAt: new Date() };
    prisma.savedJob.upsert.mockResolvedValue(saved);

    const result = await service.saveJob(userId, jobId);

    expect(prisma.savedJob.upsert).toHaveBeenCalledWith({
      where: { profileId_jobId: { profileId, jobId } },
      create: { profileId, jobId },
      update: {},
      select: { id: true, jobId: true, createdAt: true },
    });
    expect(result).toEqual(saved);
  });

  it("removes a saved job scoped to the authenticated candidate profile", async () => {
    prisma.savedJob.deleteMany.mockResolvedValue({ count: 1 });

    const result = await service.removeSavedJob(userId, jobId);

    expect(prisma.savedJob.deleteMany).toHaveBeenCalledWith({
      where: { profileId, jobId },
    });
    expect(result).toEqual({ deleted: true, jobId });
  });

  it("throws NotFoundException when candidate profile does not exist", async () => {
    prisma.candidateProfile.findUnique.mockResolvedValue(null);

    await expect(service.listSavedJobs(userId)).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.saveJob(userId, jobId)).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.removeSavedJob(userId, jobId)).rejects.toThrow(
      NotFoundException,
    );
  });
});
