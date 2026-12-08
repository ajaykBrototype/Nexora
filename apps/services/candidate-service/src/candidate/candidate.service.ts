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

  async getProfileCompletion(user: AuthenticatedUser) {
    const profile = await this.prisma.candidateProfile.findUnique({
      where: {
        identityUserId: user.userId,
      },
      select: {
        headline: true,
        professionalSummary: true,
        phone: true,
        location: true,
        preferences: {
          select: {
            desiredJobTitle: true,
            preferredLocation: true,
          },
        },
        _count: {
          select: {
            skills: true,
            education: true,
            experiences: true,
            resumes: true,
            projects: true,
            certifications: true,
          },
        },
      },
    });

    if (!profile) {
      throw new NotFoundException("Candidate profile not found");
    }

    const basicFields = [
      { key: "headline", value: profile.headline },
      { key: "professionalSummary", value: profile.professionalSummary },
      { key: "phone", value: profile.phone },
      { key: "location", value: profile.location },
    ] as const;

    const missingFields = basicFields
      .filter((f) => !f.value?.trim())
      .map((f) => f.key);
    const basicEarned = (basicFields.length - missingFields.length) * 5;
    const basicCompleted = missingFields.length === 0;

    const skillsCompleted = profile._count.skills > 0;
    const educationCompleted = profile._count.education > 0;
    const experienceCompleted = profile._count.experiences > 0;
    const resumeCompleted = profile._count.resumes > 0;

    const preferencesCompleted = Boolean(
      profile.preferences &&
        (profile.preferences.desiredJobTitle?.trim() ||
          profile.preferences.preferredLocation?.trim()),
    );

    const projectsOrCertsCompleted =
      profile._count.projects > 0 || profile._count.certifications > 0;

    const sections = {
      basicProfile: {
        completed: basicCompleted,
        weight: 20,
        earned: basicEarned,
        missingFields,
      },
      skills: {
        completed: skillsCompleted,
        weight: 15,
        earned: skillsCompleted ? 15 : 0,
      },
      education: {
        completed: educationCompleted,
        weight: 15,
        earned: educationCompleted ? 15 : 0,
      },
      experience: {
        completed: experienceCompleted,
        weight: 15,
        earned: experienceCompleted ? 15 : 0,
      },
      resume: {
        completed: resumeCompleted,
        weight: 20,
        earned: resumeCompleted ? 20 : 0,
      },
      preferences: {
        completed: preferencesCompleted,
        weight: 10,
        earned: preferencesCompleted ? 10 : 0,
      },
      projectsOrCertifications: {
        completed: projectsOrCertsCompleted,
        weight: 5,
        earned: projectsOrCertsCompleted ? 5 : 0,
      },
    };

    const completionPercentage =
      sections.basicProfile.earned +
      sections.skills.earned +
      sections.education.earned +
      sections.experience.earned +
      sections.resume.earned +
      sections.preferences.earned +
      sections.projectsOrCertifications.earned;

    const missingSections = (
      Object.keys(sections) as Array<keyof typeof sections>
    ).filter((key) => !sections[key].completed);

    return {
      completionPercentage,
      isComplete: completionPercentage === 100,
      sections,
      missingSections,
    };
  }
}
