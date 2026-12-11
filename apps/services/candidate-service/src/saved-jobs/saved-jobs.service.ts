import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service.js";

@Injectable()
export class SavedJobsService {
  constructor(private readonly prisma: PrismaService) {}

  private async getProfileIdOrThrow(identityUserId: string): Promise<string> {
    const profile = await this.prisma.candidateProfile.findUnique({
      where: { identityUserId },
      select: { id: true },
    });

    if (!profile) {
      throw new NotFoundException("Candidate profile not found");
    }

    return profile.id;
  }

  async listSavedJobs(identityUserId: string) {
    const profileId = await this.getProfileIdOrThrow(identityUserId);

    return this.prisma.savedJob.findMany({
      where: { profileId },
      select: {
        id: true,
        jobId: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async saveJob(identityUserId: string, jobId: string) {
    const profileId = await this.getProfileIdOrThrow(identityUserId);

    return this.prisma.savedJob.upsert({
      where: {
        profileId_jobId: {
          profileId,
          jobId,
        },
      },
      create: {
        profileId,
        jobId,
      },
      update: {},
      select: {
        id: true,
        jobId: true,
        createdAt: true,
      },
    });
  }

  async removeSavedJob(identityUserId: string, jobId: string) {
    const profileId = await this.getProfileIdOrThrow(identityUserId);

    await this.prisma.savedJob.deleteMany({
      where: {
        profileId,
        jobId,
      },
    });

    return {
      deleted: true,
      jobId,
    };
  }
}
