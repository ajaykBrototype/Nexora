import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { PrismaService } from "../database/prisma.service.js";
import type { AuthenticatedUser } from "../auth/interfaces/jwt-payload.interface.js";
import { CreateProjectDto } from "./dto/create-project.dto.js";
import { UpdateProjectDto } from "./dto/update-project.dto.js";

@Injectable()
export class ProjectsService {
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

  private normalizeTechnologies(technologies?: string[]): string[] {
    if (!technologies) {
      return [];
    }

    const seen = new Set<string>();
    const normalized: string[] = [];

    for (const tech of technologies) {
      const trimmed = tech.trim();
      if (!trimmed) {
        continue;
      }
      const key = trimmed.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        normalized.push(trimmed);
      }
    }

    return normalized;
  }

  private trimNullable(value: string | null | undefined): string | null | undefined {
    if (value === undefined) return undefined;
    return value === null ? null : value.trim();
  }

  private parseNullableDate(value: string | null | undefined): Date | null | undefined {
    if (value === undefined) return undefined;
    return value === null ? null : new Date(value);
  }

  async create(user: AuthenticatedUser, dto: CreateProjectDto) {
    const profileId = await this.getProfileId(user.userId);

    const startDate = this.parseNullableDate(dto.startDate) ?? null;
    const endDate = this.parseNullableDate(dto.endDate) ?? null;

    this.validateDateRange(startDate, endDate);

    return this.prisma.project.create({
      data: {
        profileId,
        title: dto.title.trim(),
        description: this.trimNullable(dto.description),
        projectUrl: this.trimNullable(dto.projectUrl),
        repositoryUrl: this.trimNullable(dto.repositoryUrl),
        technologies: this.normalizeTechnologies(dto.technologies),
        startDate,
        endDate,
      },
    });
  }

  async findAll(user: AuthenticatedUser) {
    const profileId = await this.getProfileId(user.userId);

    return this.prisma.project.findMany({
      where: { profileId },
      orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
    });
  }

  async findOne(user: AuthenticatedUser, projectId: string) {
    const profileId = await this.getProfileId(user.userId);

    const project = await this.prisma.project.findFirst({
      where: {
        id: projectId,
        profileId,
      },
    });

    if (!project) {
      throw new NotFoundException("Project not found");
    }

    return project;
  }

  async update(
    user: AuthenticatedUser,
    projectId: string,
    dto: UpdateProjectDto,
  ) {
    const existing = await this.findOne(user, projectId);

    const parsedStartDate = this.parseNullableDate(dto.startDate);
    const parsedEndDate = this.parseNullableDate(dto.endDate);

    const startDate =
      parsedStartDate !== undefined ? parsedStartDate : existing.startDate;
    const endDate =
      parsedEndDate !== undefined ? parsedEndDate : existing.endDate;

    this.validateDateRange(startDate, endDate);

    return this.prisma.project.update({
      where: { id: existing.id },
      data: {
        ...(dto.title !== undefined && { title: dto.title.trim() }),
        ...(dto.description !== undefined && {
          description: this.trimNullable(dto.description),
        }),
        ...(dto.projectUrl !== undefined && {
          projectUrl: this.trimNullable(dto.projectUrl),
        }),
        ...(dto.repositoryUrl !== undefined && {
          repositoryUrl: this.trimNullable(dto.repositoryUrl),
        }),
        ...(dto.technologies !== undefined && {
          technologies: this.normalizeTechnologies(dto.technologies),
        }),
        ...(parsedStartDate !== undefined && { startDate: parsedStartDate }),
        ...(parsedEndDate !== undefined && { endDate: parsedEndDate }),
      },
    });
  }

  async remove(user: AuthenticatedUser, projectId: string) {
    const existing = await this.findOne(user, projectId);

    await this.prisma.project.delete({
      where: { id: existing.id },
    });

    return { message: "Project deleted successfully" };
  }
}
