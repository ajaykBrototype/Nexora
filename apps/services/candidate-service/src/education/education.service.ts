import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { PrismaService } from "../database/prisma.service.js";
import type { AuthenticatedUser } from "../auth/interfaces/jwt-payload.interface.js";
import { CreateEducationDto } from "./dto/create-education.dto.js";
import { UpdateEducationDto } from "./dto/update-education.dto.js";

@Injectable()
export class EducationService {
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

  private validateDateRange(startDate: Date | null, endDate: Date | null): void {
    if (startDate && endDate && startDate > endDate) {
      throw new BadRequestException("Start date cannot be after end date");
    }
  }

  private trimNullable(
    value: string | null | undefined,
  ): string | null | undefined {
    if (value === undefined) return undefined;
    return value === null ? null : value.trim();
  }

  async create(user: AuthenticatedUser, dto: CreateEducationDto) {
    const profileId = await this.getProfileId(user.userId);

    const startDate = dto.startDate ? new Date(dto.startDate) : null;
    const endDate = dto.currentlyStudying
      ? null
      : dto.endDate
        ? new Date(dto.endDate)
        : null;

    this.validateDateRange(startDate, endDate);

    return this.prisma.education.create({
      data: {
        profileId,
        institution: dto.institution.trim(),
        degree: dto.degree.trim(),
        fieldOfStudy: dto.fieldOfStudy?.trim(),
        startDate,
        endDate,
        grade: dto.grade?.trim(),
        description: dto.description?.trim(),
      },
    });
  }

  async findAll(user: AuthenticatedUser) {
    const profileId = await this.getProfileId(user.userId);

    return this.prisma.education.findMany({
      where: { profileId },
      orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
    });
  }

  async findOne(user: AuthenticatedUser, educationId: string) {
    const profileId = await this.getProfileId(user.userId);

    const education = await this.prisma.education.findFirst({
      where: {
        id: educationId,
        profileId,
      },
    });

    if (!education) {
      throw new NotFoundException("Education record not found");
    }

    return education;
  }

  async update(
    user: AuthenticatedUser,
    educationId: string,
    dto: UpdateEducationDto,
  ) {
    const existing = await this.findOne(user, educationId);

    const startDate =
      dto.startDate !== undefined ? new Date(dto.startDate) : existing.startDate;
    const endDate = dto.currentlyStudying
      ? null
      : dto.endDate !== undefined
        ? new Date(dto.endDate)
        : existing.endDate;

    this.validateDateRange(startDate, endDate);

    return this.prisma.education.update({
      where: { id: existing.id },
      data: {
        ...(dto.institution !== undefined && {
          institution: dto.institution.trim(),
        }),
        ...(dto.degree !== undefined && { degree: dto.degree.trim() }),
        ...(dto.fieldOfStudy !== undefined && {
          fieldOfStudy: this.trimNullable(dto.fieldOfStudy),
        }),
        ...(dto.startDate !== undefined && { startDate }),
        ...((dto.endDate !== undefined || dto.currentlyStudying) && { endDate }),
        ...(dto.grade !== undefined && { grade: this.trimNullable(dto.grade) }),
        ...(dto.description !== undefined && {
          description: this.trimNullable(dto.description),
        }),
      },
    });
  }

  async remove(user: AuthenticatedUser, educationId: string) {
    const existing = await this.findOne(user, educationId);

    await this.prisma.education.delete({
      where: { id: existing.id },
    });

    return { message: "Education record deleted successfully" };
  }
}
