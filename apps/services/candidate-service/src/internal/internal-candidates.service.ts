import { Injectable } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service.js";

@Injectable()
export class InternalCandidatesService {
  constructor(private readonly prisma: PrismaService) {}

  async getProfilesBatch(candidateProfileIds: string[]) {
    const uniqueIds = Array.from(new Set(candidateProfileIds));

    const profiles = await this.prisma.candidateProfile.findMany({
      where: {
        id: {
          in: uniqueIds,
        },
      },
      select: {
        id: true,
        headline: true,
        location: true,
        professionalSummary: true,
        skills: {
          select: {
            id: true,
            name: true,
            proficiency: true,
            yearsOfExperience: true,
          },
          orderBy: { createdAt: "asc" },
        },
        experiences: {
          select: {
            id: true,
            company: true,
            jobTitle: true,
            employmentType: true,
            location: true,
            startDate: true,
            endDate: true,
            isCurrent: true,
            description: true,
          },
          orderBy: { startDate: "desc" },
        },
        education: {
          select: {
            id: true,
            institution: true,
            degree: true,
            fieldOfStudy: true,
            startDate: true,
            endDate: true,
            grade: true,
            description: true,
          },
          orderBy: { startDate: "desc" },
        },
        certifications: {
          select: {
            id: true,
            name: true,
            issuingOrganization: true,
            issueDate: true,
            expiryDate: true,
            credentialId: true,
            credentialUrl: true,
          },
          orderBy: { issueDate: "desc" },
        },
      },
    });

    return {
      profiles: profiles.map((profile) => ({
        candidateProfileId: profile.id,
        headline: profile.headline,
        location: profile.location,
        professionalSummary: profile.professionalSummary,
        skills: profile.skills,
        experience: profile.experiences,
        education: profile.education,
        certifications: profile.certifications,
      })),
    };
  }
}
