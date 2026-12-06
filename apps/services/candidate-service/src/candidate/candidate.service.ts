import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";

import { PrismaService } from "../database/prisma.service.js";
import type { AuthenticatedUser } from "../auth/interfaces/jwt-payload.interface.js";

import { CreateCandidateProfileDto } from "./dto/create-candidate-profile.dto.js";
import { UpdateCandidateProfileDto } from "./dto/update-candidate-profile.dto.js";
import { CreateCandidateSkillDto } from "./dto/create-candidate-skill.dto.js";
import { UpdateCandidateSkillDto } from "./dto/update-candidate-skill.dto.js";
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

  async addSkill(user: AuthenticatedUser, dto: CreateCandidateSkillDto) {
    const profile = await this.prisma.candidateProfile.findUnique({
      where: {
        identityUserId: user.userId,
      },
      select: {
        id: true,
      },
    });

    if (!profile) {
      throw new NotFoundException("Candidate profile not found");
    }

    const existingSkill = await this.prisma.candidateSkill.findFirst({
      where: {
        profileId: profile.id,
        name: {
          equals: dto.name.trim(),
          mode: "insensitive",
        },
      },
    });

    if (existingSkill) {
      throw new ConflictException("Skill already exists");
    }

    return this.prisma.candidateSkill.create({
      data: {
        profileId: profile.id,
        name: dto.name.trim(),
        proficiency: dto.proficiency,
        yearsOfExperience: dto.yearsOfExperience,
      },
    });
  }

  async getMySkills(user: AuthenticatedUser) {
    const profile = await this.prisma.candidateProfile.findUnique({
      where: {
        identityUserId: user.userId,
      },
      select: {
        id: true,
      },
    });

    if (!profile) {
      throw new NotFoundException("Candidate profile not found");
    }

    return this.prisma.candidateSkill.findMany({
      where: {
        profileId: profile.id,
      },
      orderBy: {
        createdAt: "desc",
      },
    });
  }
  async updateSkill(user: AuthenticatedUser, skillId: string, dto: UpdateCandidateSkillDto) {
    const profile = await this.prisma.candidateProfile.findUnique({
      where: {
        identityUserId: user.userId,
      },
      select: {
        id: true,
      },
    });

    if (!profile) {
      throw new NotFoundException("Candidate profile not found");
    }

    const skill = await this.prisma.candidateSkill.findFirst({
      where: {
        id: skillId,
        profileId: profile.id,
      },
    });

    if (!skill) {
      throw new NotFoundException("Skill not found");
    }

    if (dto.name) {
      const existingSkill = await this.prisma.candidateSkill.findFirst({
        where: {
          profileId: profile.id,
          name: {
            equals: dto.name.trim(),
            mode: "insensitive",
          },
          NOT: {
            id: skillId,
          },
        },
      });

      if (existingSkill) {
        throw new ConflictException("Skill already exists");
      }
    }

    return this.prisma.candidateSkill.update({
      where: {
        id: skillId,
      },
      data: {
        ...(dto.name !== undefined && {
          name: dto.name.trim(),
        }),
        ...(dto.proficiency !== undefined && {
          proficiency: dto.proficiency,
        }),
        ...(dto.yearsOfExperience !== undefined && {
          yearsOfExperience: dto.yearsOfExperience,
        }),
      },
    });
  }

  async deleteSkill(user: AuthenticatedUser, skillId: string) {
    const profile = await this.prisma.candidateProfile.findUnique({
      where: {
        identityUserId: user.userId,
      },
      select: {
        id: true,
      },
    });

    if (!profile) {
      throw new NotFoundException("Candidate profile not found");
    }

    const skill = await this.prisma.candidateSkill.findFirst({
      where: {
        id: skillId,
        profileId: profile.id,
      },
    });

    if (!skill) {
      throw new NotFoundException("Skill not found");
    }

    await this.prisma.candidateSkill.delete({
      where: {
        id: skillId,
      },
    });

    return {
      message: "Skill deleted successfully",
    };
  }
}
