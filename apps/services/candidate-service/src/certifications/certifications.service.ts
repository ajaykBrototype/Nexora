import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { PrismaService } from "../database/prisma.service.js";
import type { AuthenticatedUser } from "../auth/interfaces/jwt-payload.interface.js";
import { CreateCertificationDto } from "./dto/create-certification.dto.js";
import { UpdateCertificationDto } from "./dto/update-certification.dto.js";

@Injectable()
export class CertificationsService {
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

  private validateDateRange(
    issueDate: Date | null,
    expiryDate: Date | null,
  ): void {
    if (issueDate && expiryDate && issueDate > expiryDate) {
      throw new BadRequestException("Issue date cannot be after expiry date");
    }
  }

  private trimNullable(value: string | null | undefined): string | null | undefined {
    if (value === undefined) return undefined;
    return value === null ? null : value.trim();
  }

  private parseNullableDate(
    value: string | null | undefined,
  ): Date | null | undefined {
    if (value === undefined) return undefined;
    return value === null ? null : new Date(value);
  }

  async create(user: AuthenticatedUser, dto: CreateCertificationDto) {
    const profileId = await this.getProfileId(user.userId);

    const issueDate = this.parseNullableDate(dto.issueDate) ?? null;
    const expiryDate = this.parseNullableDate(dto.expiryDate) ?? null;

    this.validateDateRange(issueDate, expiryDate);

    return this.prisma.certification.create({
      data: {
        profileId,
        name: dto.name.trim(),
        issuingOrganization: dto.issuingOrganization.trim(),
        issueDate,
        expiryDate,
        credentialId: this.trimNullable(dto.credentialId),
        credentialUrl: this.trimNullable(dto.credentialUrl),
      },
    });
  }

  async findAll(user: AuthenticatedUser) {
    const profileId = await this.getProfileId(user.userId);

    return this.prisma.certification.findMany({
      where: { profileId },
      orderBy: [{ issueDate: "desc" }, { createdAt: "desc" }],
    });
  }

  async findOne(user: AuthenticatedUser, certificationId: string) {
    const profileId = await this.getProfileId(user.userId);

    const certification = await this.prisma.certification.findFirst({
      where: {
        id: certificationId,
        profileId,
      },
    });

    if (!certification) {
      throw new NotFoundException("Certification not found");
    }

    return certification;
  }

  async update(
    user: AuthenticatedUser,
    certificationId: string,
    dto: UpdateCertificationDto,
  ) {
    const existing = await this.findOne(user, certificationId);

    const parsedIssueDate = this.parseNullableDate(dto.issueDate);
    const parsedExpiryDate = this.parseNullableDate(dto.expiryDate);

    const issueDate =
      parsedIssueDate !== undefined ? parsedIssueDate : existing.issueDate;
    const expiryDate =
      parsedExpiryDate !== undefined ? parsedExpiryDate : existing.expiryDate;

    this.validateDateRange(issueDate, expiryDate);

    return this.prisma.certification.update({
      where: { id: existing.id },
      data: {
        ...(dto.name !== undefined && { name: dto.name.trim() }),
        ...(dto.issuingOrganization !== undefined && {
          issuingOrganization: dto.issuingOrganization.trim(),
        }),
        ...(parsedIssueDate !== undefined && { issueDate: parsedIssueDate }),
        ...(parsedExpiryDate !== undefined && { expiryDate: parsedExpiryDate }),
        ...(dto.credentialId !== undefined && {
          credentialId: this.trimNullable(dto.credentialId),
        }),
        ...(dto.credentialUrl !== undefined && {
          credentialUrl: this.trimNullable(dto.credentialUrl),
        }),
      },
    });
  }

  async remove(user: AuthenticatedUser, certificationId: string) {
    const existing = await this.findOne(user, certificationId);

    await this.prisma.certification.delete({
      where: { id: existing.id },
    });

    return { message: "Certification deleted successfully" };
  }
}
