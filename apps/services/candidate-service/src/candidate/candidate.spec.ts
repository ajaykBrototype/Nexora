import { ConflictException, NotFoundException } from "@nestjs/common";
import { GUARDS_METADATA } from "@nestjs/common/constants.js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CandidateController } from "./candidate.controller.js";
import { CandidateService } from "./candidate.service.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import { CandidateRoleGuard } from "../auth/guards/candidate-role.guard.js";
import type { PrismaService } from "../database/prisma.service.js";
import type { AuthenticatedUser } from "../auth/interfaces/jwt-payload.interface.js";

describe("CandidateModule (Profile Completion)", () => {
  const candidateUser: AuthenticatedUser = {
    userId: "11111111-1111-4111-8111-111111111111",
    email: "candidate@nexora.dev",
    accountType: "CANDIDATE",
  };

  let prisma: {
    candidateProfile: {
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
  };
  let service: CandidateService;
  let controller: CandidateController;

  const baseProfile = () => ({
    headline: "Senior Backend Engineer",
    professionalSummary: "8+ years building distributed systems",
    phone: "+1234567890",
    location: "Remote",
    preferences: {
      desiredJobTitle: "Staff Engineer",
      preferredLocation: "Remote",
    },
    _count: {
      skills: 3,
      education: 1,
      experiences: 2,
      resumes: 1,
      projects: 1,
      certifications: 1,
    },
  });

  beforeEach(() => {
    prisma = {
      candidateProfile: {
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
    };
    service = new CandidateService(prisma as unknown as PrismaService);
    controller = new CandidateController(service);
  });

  it("applies JwtAuthGuard and CandidateRoleGuard on CandidateController", () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, CandidateController);
    expect(guards).toEqual([JwtAuthGuard, CandidateRoleGuard]);
  });

  it("throws NotFoundException when candidate profile does not exist", async () => {
    prisma.candidateProfile.findUnique.mockResolvedValue(null);

    await expect(
      controller.getProfileCompletion(candidateUser),
    ).rejects.toThrow(NotFoundException);

    expect(prisma.candidateProfile.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { identityUserId: candidateUser.userId },
      }),
    );
  });

  it("returns 0% for a completely empty profile", async () => {
    prisma.candidateProfile.findUnique.mockResolvedValue({
      headline: null,
      professionalSummary: null,
      phone: null,
      location: null,
      preferences: null,
      _count: {
        skills: 0,
        education: 0,
        experiences: 0,
        resumes: 0,
        projects: 0,
        certifications: 0,
      },
    });

    const result = await controller.getProfileCompletion(candidateUser);

    expect(result.completionPercentage).toBe(0);
    expect(result.isComplete).toBe(false);
    expect(result.sections.basicProfile.missingFields).toEqual([
      "headline",
      "professionalSummary",
      "phone",
      "location",
    ]);
    expect(result.missingSections).toEqual([
      "basicProfile",
      "skills",
      "education",
      "experience",
      "resume",
      "preferences",
      "projectsOrCertifications",
    ]);
  });

  it("returns 100% for a fully completed profile (and awards 5% once when both project & certification exist)", async () => {
    prisma.candidateProfile.findUnique.mockResolvedValue(baseProfile());

    const result = await controller.getProfileCompletion(candidateUser);

    expect(result.completionPercentage).toBe(100);
    expect(result.isComplete).toBe(true);
    expect(result.sections.projectsOrCertifications.earned).toBe(5);
    expect(result.missingSections).toEqual([]);
  });

  it("treats whitespace-only basic profile fields as incomplete and tracks each missing field", async () => {
    prisma.candidateProfile.findUnique.mockResolvedValue({
      ...baseProfile(),
      headline: "   ",
      phone: "",
    });

    const result = await controller.getProfileCompletion(candidateUser);

    expect(result.sections.basicProfile).toEqual({
      completed: false,
      weight: 20,
      earned: 10,
      missingFields: ["headline", "phone"],
    });
    expect(result.completionPercentage).toBe(90);
    expect(result.missingSections).toContain("basicProfile");
  });

  it("handles missing skills, education, experience, and resumes independently", async () => {
    prisma.candidateProfile.findUnique.mockResolvedValue({
      ...baseProfile(),
      _count: {
        skills: 0,
        education: 0,
        experiences: 0,
        resumes: 0,
        projects: 1,
        certifications: 0,
      },
    });

    const result = await controller.getProfileCompletion(candidateUser);

    expect(result.completionPercentage).toBe(35);
    expect(result.missingSections).toEqual([
      "skills",
      "education",
      "experience",
      "resume",
    ]);
  });

  it("requires at least one of desiredJobTitle or preferredLocation for preferences", async () => {
    prisma.candidateProfile.findUnique.mockResolvedValueOnce({
      ...baseProfile(),
      preferences: { desiredJobTitle: "  ", preferredLocation: null },
    });
    const neither = await controller.getProfileCompletion(candidateUser);
    expect(neither.sections.preferences.completed).toBe(false);
    expect(neither.sections.preferences.earned).toBe(0);

    prisma.candidateProfile.findUnique.mockResolvedValueOnce({
      ...baseProfile(),
      preferences: { desiredJobTitle: "Engineer", preferredLocation: null },
    });
    const titleOnly = await controller.getProfileCompletion(candidateUser);
    expect(titleOnly.sections.preferences.completed).toBe(true);
    expect(titleOnly.sections.preferences.earned).toBe(10);

    prisma.candidateProfile.findUnique.mockResolvedValueOnce({
      ...baseProfile(),
      preferences: { desiredJobTitle: null, preferredLocation: "London" },
    });
    const locationOnly = await controller.getProfileCompletion(candidateUser);
    expect(locationOnly.sections.preferences.completed).toBe(true);
    expect(locationOnly.sections.preferences.earned).toBe(10);
  });

  it("awards 5% for project only or certification only", async () => {
    prisma.candidateProfile.findUnique.mockResolvedValueOnce({
      ...baseProfile(),
      _count: {
        skills: 1,
        education: 1,
        experiences: 1,
        resumes: 1,
        projects: 1,
        certifications: 0,
      },
    });
    const projectOnly = await controller.getProfileCompletion(candidateUser);
    expect(projectOnly.sections.projectsOrCertifications.earned).toBe(5);

    prisma.candidateProfile.findUnique.mockResolvedValueOnce({
      ...baseProfile(),
      _count: {
        skills: 1,
        education: 1,
        experiences: 1,
        resumes: 1,
        projects: 0,
        certifications: 1,
      },
    });
    const certOnly = await controller.getProfileCompletion(candidateUser);
    expect(certOnly.sections.projectsOrCertifications.earned).toBe(5);
  });

  describe("Candidate Profile CRUD", () => {
    it("creates a profile associated with authenticated identityUserId", async () => {
      const created = {
        id: "profile-1",
        identityUserId: candidateUser.userId,
        headline: "Backend Engineer",
        professionalSummary: "Node.js & NestJS",
        phone: "+1234567890",
        location: "Remote",
        profileImageUrl: "https://example.com/avatar.png",
      };
      prisma.candidateProfile.findUnique.mockResolvedValueOnce(null);
      prisma.candidateProfile.create.mockResolvedValueOnce(created);

      const result = await controller.createProfile(candidateUser, {
        headline: "Backend Engineer",
        summary: "Node.js & NestJS",
        phone: "+1234567890",
        location: "Remote",
        profileImageUrl: "https://example.com/avatar.png",
      });

      expect(result).toEqual(created);
      expect(prisma.candidateProfile.create).toHaveBeenCalledWith({
        data: {
          identityUserId: candidateUser.userId,
          headline: "Backend Engineer",
          professionalSummary: "Node.js & NestJS",
          phone: "+1234567890",
          location: "Remote",
          profileImageUrl: "https://example.com/avatar.png",
        },
      });
    });

    it("throws ConflictException when candidate already has a profile", async () => {
      prisma.candidateProfile.findUnique.mockResolvedValueOnce({
        id: "profile-1",
      });

      await expect(
        controller.createProfile(candidateUser, { headline: "Engineer" }),
      ).rejects.toThrow(ConflictException);
    });

    it("retrieves authenticated candidate profile scoped to identityUserId", async () => {
      const profile = { id: "profile-1", identityUserId: candidateUser.userId };
      prisma.candidateProfile.findUnique.mockResolvedValueOnce(profile);

      const result = await controller.getMyProfile(candidateUser);

      expect(result).toEqual(profile);
      expect(prisma.candidateProfile.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { identityUserId: candidateUser.userId },
        }),
      );
    });

    it("throws NotFoundException when getMyProfile finds no profile", async () => {
      prisma.candidateProfile.findUnique.mockResolvedValueOnce(null);

      await expect(controller.getMyProfile(candidateUser)).rejects.toThrow(
        NotFoundException,
      );
    });

    it("updates allowed profile fields scoped to identityUserId", async () => {
      const updated = {
        id: "profile-1",
        identityUserId: candidateUser.userId,
        headline: "Staff Engineer",
        professionalSummary: "Updated summary",
      };
      prisma.candidateProfile.findUnique.mockResolvedValueOnce({
        id: "profile-1",
      });
      prisma.candidateProfile.update.mockResolvedValueOnce(updated);

      const result = await controller.updateMyProfile(candidateUser, {
        headline: "Staff Engineer",
        summary: "Updated summary",
      });

      expect(result).toEqual(updated);
      expect(prisma.candidateProfile.update).toHaveBeenCalledWith({
        where: { identityUserId: candidateUser.userId },
        data: {
          headline: "Staff Engineer",
          professionalSummary: "Updated summary",
        },
      });
    });

    it("throws NotFoundException when updateMyProfile finds no profile", async () => {
      prisma.candidateProfile.findUnique.mockResolvedValueOnce(null);

      await expect(
        controller.updateMyProfile(candidateUser, { headline: "Staff" }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
