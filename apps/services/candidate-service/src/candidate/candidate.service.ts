import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";

import { PrismaService } from "../database/prisma.service.js";
import type { AuthenticatedUser } from "../auth/interfaces/jwt-payload.interface.js";

import { CreateCandidateProfileDto } from "./dto/create-candidate-profile.dto.js";
import { UpdateCandidateProfileDto } from "./dto/update-candidate-profile.dto.js";

@Injectable()
export class CandidateService {
  constructor(private readonly prisma: PrismaService) {}

  async createProfile(user: AuthenticatedUser, dto: CreateCandidateProfileDto) {
    const existingProfile = await this.prisma.candidateProfile.findUnique({
      where: {
        identityUserId: user.userId,
      },
    });

    if (existingProfile) {
      throw new ConflictException("Candidate profile already exists");
    }

    return this.prisma.candidateProfile.create({
      data: {
        identityUserId: user.userId,
        headline: dto.headline,
        professionalSummary: dto.summary,
        phone: dto.phone,
        location: dto.location,
        profileImageUrl: dto.profileImageUrl,
      },
    });
  }

  async getMyProfile(user: AuthenticatedUser) {
    const profile = await this.prisma.candidateProfile.findUnique({
      where: {
        identityUserId: user.userId,
      },
      include: {
        skills: true,
        education: true,
        experiences: true,
        projects: true,
        certifications: true,
        resumes: true,
        preferences: true,
      },
    });

    if (!profile) {
      throw new NotFoundException("Candidate profile not found");
    }

    return profile;
  }

  async updateMyProfile(user: AuthenticatedUser, dto: UpdateCandidateProfileDto) {
    const existingProfile = await this.prisma.candidateProfile.findUnique({
      where: {
        identityUserId: user.userId,
      },
    });

    if (!existingProfile) {
      throw new NotFoundException("Candidate profile not found");
    }

    const { summary, ...profileData } = dto;

    return this.prisma.candidateProfile.update({
      where: {
        identityUserId: user.userId,
      },
      data: {
        ...profileData,
        ...(summary !== undefined && {
          professionalSummary: summary,
        }),
      },
    });
  }
}
