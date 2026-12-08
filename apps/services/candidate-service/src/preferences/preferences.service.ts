import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { PrismaService } from "../database/prisma.service.js";
import { WorkMode } from "../generated/prisma/enums.js";
import type { AuthenticatedUser } from "../auth/interfaces/jwt-payload.interface.js";
import { UpsertPreferencesDto } from "./dto/upsert-preferences.dto.js";
import { UpdatePreferencesDto } from "./dto/update-preferences.dto.js";

@Injectable()
export class PreferencesService {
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

  private trimNullable(
    value: string | null | undefined,
  ): string | null | undefined {
    if (value === undefined) return undefined;
    return value === null ? null : value.trim();
  }

  private validateSalaryRange(
    minSalary: number | null | undefined,
    maxSalary: number | null | undefined,
  ): void {
    if (
      minSalary !== null &&
      minSalary !== undefined &&
      maxSalary !== null &&
      maxSalary !== undefined &&
      minSalary > maxSalary
    ) {
      throw new BadRequestException(
        "Minimum expected salary cannot be greater than maximum expected salary",
      );
    }
  }

  async getPreferences(user: AuthenticatedUser) {
    const profileId = await this.getProfileId(user.userId);

    const preferences = await this.prisma.candidatePreference.findUnique({
      where: { profileId },
    });

    if (!preferences) {
      throw new NotFoundException("Candidate preferences not found");
    }

    return preferences;
  }

  async upsertPreferences(user: AuthenticatedUser, dto: UpsertPreferencesDto) {
    const profileId = await this.getProfileId(user.userId);

    const expectedSalaryMin = dto.expectedSalaryMin ?? null;
    const expectedSalaryMax = dto.expectedSalaryMax ?? null;
    this.validateSalaryRange(expectedSalaryMin, expectedSalaryMax);

    const data = {
      desiredJobTitle: this.trimNullable(dto.desiredJobTitle) ?? null,
      preferredLocation: this.trimNullable(dto.preferredLocation) ?? null,
      workMode: dto.workMode ?? WorkMode.ANY,
      expectedSalaryMin,
      expectedSalaryMax,
      noticePeriodDays: dto.noticePeriodDays ?? null,
      availableToWork: dto.availableToWork ?? true,
    };

    return this.prisma.candidatePreference.upsert({
      where: { profileId },
      create: {
        profileId,
        ...data,
      },
      update: data,
    });
  }

  async updatePreferences(
    user: AuthenticatedUser,
    dto: UpdatePreferencesDto,
  ) {
    const profileId = await this.getProfileId(user.userId);

    const existing = await this.prisma.candidatePreference.findUnique({
      where: { profileId },
    });

    if (!existing) {
      throw new NotFoundException("Candidate preferences not found");
    }

    const effectiveMin =
      dto.expectedSalaryMin !== undefined
        ? dto.expectedSalaryMin
        : existing.expectedSalaryMin !== null
          ? Number(existing.expectedSalaryMin)
          : null;

    const effectiveMax =
      dto.expectedSalaryMax !== undefined
        ? dto.expectedSalaryMax
        : existing.expectedSalaryMax !== null
          ? Number(existing.expectedSalaryMax)
          : null;

    this.validateSalaryRange(effectiveMin, effectiveMax);

    return this.prisma.candidatePreference.update({
      where: { profileId },
      data: {
        ...(dto.desiredJobTitle !== undefined && {
          desiredJobTitle: this.trimNullable(dto.desiredJobTitle),
        }),
        ...(dto.preferredLocation !== undefined && {
          preferredLocation: this.trimNullable(dto.preferredLocation),
        }),
        ...(dto.workMode !== undefined && { workMode: dto.workMode }),
        ...(dto.expectedSalaryMin !== undefined && {
          expectedSalaryMin: dto.expectedSalaryMin,
        }),
        ...(dto.expectedSalaryMax !== undefined && {
          expectedSalaryMax: dto.expectedSalaryMax,
        }),
        ...(dto.noticePeriodDays !== undefined && {
          noticePeriodDays: dto.noticePeriodDays,
        }),
        ...(dto.availableToWork !== undefined && {
          availableToWork: dto.availableToWork,
        }),
      },
    });
  }
}
