import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { PrismaService } from "../database/prisma.service.js";
import type { AuthenticatedUser } from "../auth/interfaces/jwt-payload.interface.js";
import { CreateExperienceDto } from "./dto/create-experience.dto.js";
import { UpdateExperienceDto } from "./dto/update-experience.dto.js";

@Injectable()
export class ExperienceService {
  constructor(private readonly prisma: PrismaService) {}

  private async getProfileId(identityUserId: string): Promise<string> {
    const profile = await this.prisma.candidateProfile.findUnique({
      where: { identityUserId },
      select: { id: true },
    });

    if (!profile) {
      throw new NotFoundException("Candidate profile not found");
    }

    return profile.id;
  }

  private validateDateRange(startDate: Date, endDate: Date | null): void {
    if (endDate && startDate > endDate) {
      throw new BadRequestException("Start date cannot be after end date");
    }
  }

  private trimNullable(
    value: string | null | undefined,
  ): string | null | undefined {
    if (value === undefined) return undefined;
    return value === null ? null : value.trim();
  }

  async create(user: AuthenticatedUser, dto: CreateExperienceDto) {
    const profileId = await this.getProfileId(user.userId);

    const startDate = new Date(dto.startDate);
    const isCurrent = dto.currentlyWorking ?? false;
    let endDate: Date | null = null;

    if (!isCurrent) {
      if (!dto.endDate) {
        throw new BadRequestException(
          "End date is required when not currently working",
        );
      }
      endDate = new Date(dto.endDate);
    }

    this.validateDateRange(startDate, endDate);

    return this.prisma.experience.create({
      data: {
        profileId,
        company: dto.company.trim(),
        jobTitle: dto.position.trim(),
        employmentType: dto.employmentType,
        location: dto.location?.trim(),
        startDate,
        endDate,
        isCurrent,
        description: dto.description?.trim(),
      },
    });
  }

  async findAll(user: AuthenticatedUser) {
    const profileId = await this.getProfileId(user.userId);

    return this.prisma.experience.findMany({
      where: { profileId },
      orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
    });
  }

  async findOne(user: AuthenticatedUser, experienceId: string) {
    const profileId = await this.getProfileId(user.userId);

    const experience = await this.prisma.experience.findFirst({
      where: {
        id: experienceId,
        profileId,
      },
    });

    if (!experience) {
      throw new NotFoundException("Experience record not found");
    }

    return experience;
  }

  async update(
    user: AuthenticatedUser,
    experienceId: string,
    dto: UpdateExperienceDto,
  ) {
    const existing = await this.findOne(user, experienceId);

    const startDate =
      dto.startDate !== undefined ? new Date(dto.startDate) : existing.startDate;
    const isCurrent =
      dto.currentlyWorking !== undefined
        ? dto.currentlyWorking
        : existing.isCurrent;
    let endDate: Date | null = null;

    if (!isCurrent) {
      endDate =
        dto.endDate !== undefined ? new Date(dto.endDate) : existing.endDate;
      if (!endDate) {
        throw new BadRequestException(
          "End date is required when not currently working",
        );
      }
    }

    this.validateDateRange(startDate, endDate);

    return this.prisma.experience.update({
      where: { id: existing.id },
      data: {
        ...(dto.company !== undefined && { company: dto.company.trim() }),
        ...(dto.position !== undefined && { jobTitle: dto.position.trim() }),
        ...(dto.employmentType !== undefined && {
          employmentType: dto.employmentType,
        }),
        ...(dto.location !== undefined && {
          location: this.trimNullable(dto.location),
        }),
        ...(dto.startDate !== undefined && { startDate }),
        ...((dto.endDate !== undefined || dto.currentlyWorking !== undefined) && {
          endDate,
        }),
        ...(dto.currentlyWorking !== undefined && { isCurrent }),
        ...(dto.description !== undefined && {
          description: this.trimNullable(dto.description),
        }),
      },
    });
  }

  async remove(user: AuthenticatedUser, experienceId: string) {
    const existing = await this.findOne(user, experienceId);

    await this.prisma.experience.delete({
      where: { id: existing.id },
    });

    return { message: "Experience record deleted successfully" };
  }
}
