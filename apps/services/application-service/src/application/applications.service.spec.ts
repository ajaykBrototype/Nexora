import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApplicationsService } from "./applications.service.js";
import { ApplicationStatus } from "../generated/prisma/enums.js";
import { CompanyUserGuard } from "../auth/guards/company-user.guard.js";
import type { ExecutionContext } from "@nestjs/common";
import type { PrismaService } from "../database/prisma.service.js";
import type { JobClientService } from "../integrations/job-client.service.js";
import type { CandidateClientService } from "../integrations/candidate-client.service.js";
import type { OrganizationClientService } from "../integrations/organization-client.service.js";
import type { IdentityClientService } from "../integrations/identity-client.service.js";

describe("ApplicationsService", () => {
  let service: ApplicationsService;
  let prisma: {
    application: {
      findUnique: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
      count: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
  };
  let tx: {
    application: {
      create: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
      findUniqueOrThrow: ReturnType<typeof vi.fn>;
    };
    applicationAnswer: {
      createMany: ReturnType<typeof vi.fn>;
      deleteMany: ReturnType<typeof vi.fn>;
    };
    applicationStatusHistory: {
      create: ReturnType<typeof vi.fn>;
    };
  };
  let jobClient: {
    getPublicJob: ReturnType<typeof vi.fn>;
  };
  let candidateClient: {
    getMyProfile: ReturnType<typeof vi.fn>;
    getMyResumes: ReturnType<typeof vi.fn>;
    getProfilesBatch: ReturnType<typeof vi.fn>;
    generateInternalDownloadUrl: ReturnType<typeof vi.fn>;
  };
  let organizationClient: {
    getMyOrganization: ReturnType<typeof vi.fn>;
  };
  let identityClient: {
    getUsersBatch: ReturnType<typeof vi.fn>;
  };

  const userId = "user-111";
  const accessToken = "Bearer token-123";
  const profileId = "profile-111";
  const jobId = "job-111";
  const organizationId = "org-111";
  const applicationId = "app-111";
  const resumeId = "resume-111";

  const mockJob = {
    id: jobId,
    organizationId,
    title: "Backend Engineer",
    status: "PUBLISHED" as const,
    allowApplications: true,
    applicationDeadline: null as string | null,
    maxApplications: null as number | null,
    hiringStages: [],
    screeningQuestions: [],
  };

  const mockProfile = {
    id: profileId,
    identityUserId: userId,
    headline: "Senior Backend Engineer",
    location: "Bengaluru, India",
    phone: "9876543210",
    professionalSummary: "Experienced NestJS and PostgreSQL engineer.",
  };

  const mockResume = {
    id: resumeId,
    fileName: "resume.pdf",
    storageKey: "resumes/profile-111/resume.pdf",
    storageVersionId: "ver-1",
    isDefault: true,
  };

  beforeEach(() => {
    tx = {
      application: {
        create: vi.fn(),
        updateMany: vi.fn(),
        findUniqueOrThrow: vi.fn(),
      },
      applicationAnswer: {
        createMany: vi.fn(),
        deleteMany: vi.fn(),
      },
      applicationStatusHistory: {
        create: vi.fn(),
      },
    };

    prisma = {
      application: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        findFirst: vi.fn(),
        count: vi.fn().mockResolvedValue(0),
      },
      $transaction: vi.fn(async (cb: (client: typeof tx) => Promise<unknown>) =>
        cb(tx),
      ),
    };

    jobClient = {
      getPublicJob: vi.fn().mockResolvedValue(mockJob),
    };

    candidateClient = {
      getMyProfile: vi.fn().mockResolvedValue(mockProfile),
      getMyResumes: vi.fn().mockResolvedValue([mockResume]),
      getProfilesBatch: vi.fn().mockResolvedValue([
        {
          candidateProfileId: profileId,
          headline: mockProfile.headline,
          location: mockProfile.location,
          professionalSummary: mockProfile.professionalSummary,
          skills: [{ id: "s1", skillName: "TypeScript" }],
          experience: [],
          education: [],
          certifications: [],
        },
      ]),
      generateInternalDownloadUrl: vi.fn().mockResolvedValue({
        downloadUrl: "https://s3.example.com/signed-resume",
        expiresAt: "2026-12-10T11:00:00.000Z",
      }),
    };

    organizationClient = {
      getMyOrganization: vi.fn().mockResolvedValue({ id: organizationId }),
    };

    identityClient = {
      getUsersBatch: vi.fn().mockResolvedValue([
        {
          id: userId,
          firstName: "Ajay",
          lastName: "Kumar",
          email: "ajay@example.com",
        },
      ]),
    };

    service = new ApplicationsService(
      prisma as unknown as PrismaService,
      jobClient as unknown as JobClientService,
      candidateClient as unknown as CandidateClientService,
      organizationClient as unknown as OrganizationClientService,
      identityClient as unknown as IdentityClientService,
    );
  });

  describe("createDraft", () => {
    it("1. creates a draft successfully", async () => {
      prisma.application.findUnique.mockResolvedValue(null);
      const createdApp = {
        id: applicationId,
        jobId,
        organizationId,
        candidateProfileId: profileId,
        identityUserId: userId,
        resumeId,
        resumeFileName: mockResume.fileName,
        resumeStorageKey: mockResume.storageKey,
        resumeStorageVersionId: mockResume.storageVersionId,
        coverLetter: "Hello",
        status: ApplicationStatus.DRAFT,
      };
      const fullApp = { ...createdApp, answers: [], statusHistory: [] };
      tx.application.create.mockResolvedValue(createdApp);
      tx.application.findUniqueOrThrow.mockResolvedValue(fullApp);

      const result = await service.createDraft(userId, accessToken, {
        jobId,
        resumeId,
        coverLetter: "Hello",
      });

      expect(jobClient.getPublicJob).toHaveBeenCalledWith(jobId);
      expect(candidateClient.getMyProfile).toHaveBeenCalledWith(accessToken);
      expect(candidateClient.getMyResumes).toHaveBeenCalledWith(accessToken);
      expect(tx.application.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          jobId,
          organizationId,
          candidateProfileId: profileId,
          identityUserId: userId,
          resumeId,
          resumeFileName: mockResume.fileName,
          resumeStorageKey: mockResume.storageKey,
          resumeStorageVersionId: mockResume.storageVersionId,
          coverLetter: "Hello",
          status: ApplicationStatus.DRAFT,
        }),
      });
      expect(tx.applicationStatusHistory.create).toHaveBeenCalledWith({
        data: {
          applicationId,
          fromStatus: null,
          toStatus: ApplicationStatus.DRAFT,
          changedByUserId: userId,
          note: "Application draft created",
        },
      });
      expect(tx.applicationAnswer.createMany).not.toHaveBeenCalled();
      expect(result).toEqual(fullApp);
    });

    it("2. persists initial screening answers when creating a draft", async () => {
      prisma.application.findUnique.mockResolvedValue(null);
      tx.application.create.mockResolvedValue({ id: applicationId });
      tx.application.findUniqueOrThrow.mockResolvedValue({
        id: applicationId,
        answers: [{ questionId: "q-1", answerText: "5 years", selectedOptionIds: [] }],
      });

      await service.createDraft(userId, accessToken, {
        jobId,
        answers: [
          { questionId: "q-1", answerText: "5 years" },
          { questionId: "q-2", selectedOptionIds: ["opt-1", "opt-2"] },
        ],
      });

      expect(tx.applicationAnswer.createMany).toHaveBeenCalledWith({
        data: [
          {
            applicationId,
            questionId: "q-1",
            answerText: "5 years",
            selectedOptionIds: [],
          },
          {
            applicationId,
            questionId: "q-2",
            answerText: undefined,
            selectedOptionIds: ["opt-1", "opt-2"],
          },
        ],
      });
    });

    it("3. rejects duplicate applications", async () => {
      prisma.application.findUnique.mockResolvedValue({ id: applicationId });

      await expect(
        service.createDraft(userId, accessToken, { jobId }),
      ).rejects.toThrow(ConflictException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it("4. rejects an invalid or foreign resume", async () => {
      prisma.application.findUnique.mockResolvedValue(null);
      candidateClient.getMyResumes.mockResolvedValue([mockResume]);

      await expect(
        service.createDraft(userId, accessToken, {
          jobId,
          resumeId: "foreign-resume-id",
        }),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe("getMyApplications", () => {
    it("5. lists only the authenticated candidate's applications", async () => {
      const apps = [{ id: applicationId, identityUserId: userId }];
      prisma.application.findMany.mockResolvedValue(apps);

      const result = await service.getMyApplications(userId);

      expect(prisma.application.findMany).toHaveBeenCalledWith({
        where: { identityUserId: userId },
        include: {
          answers: true,
          statusHistory: { orderBy: { createdAt: "desc" } },
        },
        orderBy: { updatedAt: "desc" },
      });
      expect(result).toEqual(apps);
    });
  });

  describe("getMyApplication", () => {
    it("6. retrieves an application belonging to the candidate", async () => {
      const app = { id: applicationId, identityUserId: userId };
      prisma.application.findFirst.mockResolvedValue(app);

      const result = await service.getMyApplication(userId, applicationId);

      expect(prisma.application.findFirst).toHaveBeenCalledWith({
        where: { id: applicationId, identityUserId: userId },
        include: {
          answers: true,
          statusHistory: { orderBy: { createdAt: "desc" } },
        },
      });
      expect(result).toEqual(app);
    });

    it("7. returns NotFoundException for another candidate's application", async () => {
      prisma.application.findFirst.mockResolvedValue(null);

      await expect(
        service.getMyApplication(userId, "other-app-id"),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe("updateDraft", () => {
    const existingDraft = {
      id: applicationId,
      identityUserId: userId,
      status: ApplicationStatus.DRAFT,
    };

    it("8. updates draft cover letter", async () => {
      prisma.application.findFirst.mockResolvedValue(existingDraft);
      tx.application.updateMany.mockResolvedValue({ count: 1 });
      const updated = { ...existingDraft, coverLetter: "Updated cover letter" };
      tx.application.findUniqueOrThrow.mockResolvedValue(updated);

      const result = await service.updateDraft(
        userId,
        accessToken,
        applicationId,
        { coverLetter: "Updated cover letter" },
      );

      expect(tx.application.updateMany).toHaveBeenCalledWith({
        where: {
          id: applicationId,
          identityUserId: userId,
          status: ApplicationStatus.DRAFT,
        },
        data: {
          coverLetter: "Updated cover letter",
        },
      });
      expect(result).toEqual(updated);
    });

    it("9. updates the selected resume and its storage snapshot", async () => {
      const newResume = {
        id: "resume-222",
        fileName: "updated.pdf",
        storageKey: "resumes/profile-111/updated.pdf",
        storageVersionId: "ver-2",
        isDefault: false,
      };
      prisma.application.findFirst.mockResolvedValue(existingDraft);
      candidateClient.getMyResumes.mockResolvedValue([mockResume, newResume]);
      tx.application.updateMany.mockResolvedValue({ count: 1 });
      tx.application.findUniqueOrThrow.mockResolvedValue({
        ...existingDraft,
        resumeId: newResume.id,
      });

      await service.updateDraft(userId, accessToken, applicationId, {
        resumeId: newResume.id,
      });

      expect(tx.application.updateMany).toHaveBeenCalledWith({
        where: {
          id: applicationId,
          identityUserId: userId,
          status: ApplicationStatus.DRAFT,
        },
        data: {
          resumeId: newResume.id,
          resumeFileName: newResume.fileName,
          resumeStorageKey: newResume.storageKey,
          resumeStorageVersionId: newResume.storageVersionId,
        },
      });
    });

    it("10. replaces screening answers when answers are provided", async () => {
      prisma.application.findFirst.mockResolvedValue(existingDraft);
      tx.application.updateMany.mockResolvedValue({ count: 1 });
      tx.application.findUniqueOrThrow.mockResolvedValue(existingDraft);

      await service.updateDraft(userId, accessToken, applicationId, {
        answers: [{ questionId: "q-1", answerText: "New answer" }],
      });

      expect(tx.applicationAnswer.deleteMany).toHaveBeenCalledWith({
        where: { applicationId },
      });
      expect(tx.applicationAnswer.createMany).toHaveBeenCalledWith({
        data: [
          {
            applicationId,
            questionId: "q-1",
            answerText: "New answer",
            selectedOptionIds: [],
          },
        ],
      });
    });

    it("11. preserves existing answers when answers are omitted", async () => {
      prisma.application.findFirst.mockResolvedValue(existingDraft);
      tx.application.updateMany.mockResolvedValue({ count: 1 });
      tx.application.findUniqueOrThrow.mockResolvedValue(existingDraft);

      await service.updateDraft(userId, accessToken, applicationId, {
        coverLetter: "Only cover letter",
      });

      expect(tx.applicationAnswer.deleteMany).not.toHaveBeenCalled();
      expect(tx.applicationAnswer.createMany).not.toHaveBeenCalled();
    });

    it("12. allows empty answers array to clear existing answers", async () => {
      prisma.application.findFirst.mockResolvedValue(existingDraft);
      tx.application.updateMany.mockResolvedValue({ count: 1 });
      tx.application.findUniqueOrThrow.mockResolvedValue(existingDraft);

      await service.updateDraft(userId, accessToken, applicationId, {
        answers: [],
      });

      expect(tx.applicationAnswer.deleteMany).toHaveBeenCalledWith({
        where: { applicationId },
      });
      expect(tx.applicationAnswer.createMany).not.toHaveBeenCalled();
    });

    it("13. rejects editing an application that is not in DRAFT status", async () => {
      prisma.application.findFirst.mockResolvedValue({
        ...existingDraft,
        status: ApplicationStatus.SUBMITTED,
      });

      await expect(
        service.updateDraft(userId, accessToken, applicationId, {
          coverLetter: "Too late",
        }),
      ).rejects.toThrow(ConflictException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it("rejects concurrent update if application ceased to be DRAFT before transaction", async () => {
      prisma.application.findFirst.mockResolvedValue(existingDraft);
      tx.application.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.updateDraft(userId, accessToken, applicationId, {
          answers: [{ questionId: "q-1", answerText: "Race" }],
        }),
      ).rejects.toThrow(ConflictException);
      expect(tx.applicationAnswer.deleteMany).not.toHaveBeenCalled();
    });
  });

  describe("submitApplication", () => {
    const baseDraft = {
      id: applicationId,
      jobId,
      organizationId,
      candidateProfileId: profileId,
      identityUserId: userId,
      resumeId,
      status: ApplicationStatus.DRAFT,
      answers: [
        {
          questionId: "q-text",
          answerText: "5 years of NestJS",
          selectedOptionIds: [],
        },
        {
          questionId: "q-num",
          answerText: "5",
          selectedOptionIds: [],
        },
        {
          questionId: "q-yn",
          answerText: "YES",
          selectedOptionIds: [],
        },
        {
          questionId: "q-single",
          answerText: null,
          selectedOptionIds: ["opt-1"],
        },
        {
          questionId: "q-multi",
          answerText: null,
          selectedOptionIds: ["opt-a", "opt-b"],
        },
      ],
    };

    const jobWithQuestions = {
      ...mockJob,
      screeningQuestions: [
        {
          id: "q-text",
          question: "Describe your experience",
          type: "TEXT" as const,
          isRequired: true,
          sortOrder: 1,
          options: [],
        },
        {
          id: "q-num",
          question: "Years of experience",
          type: "NUMBER" as const,
          isRequired: true,
          sortOrder: 2,
          options: [],
        },
        {
          id: "q-yn",
          question: "Are you willing to relocate?",
          type: "YES_NO" as const,
          isRequired: true,
          sortOrder: 3,
          options: [],
        },
        {
          id: "q-single",
          question: "Notice period",
          type: "SINGLE_CHOICE" as const,
          isRequired: true,
          sortOrder: 4,
          options: [
            { id: "opt-1", label: "Immediate", sortOrder: 1 },
            { id: "opt-2", label: "30 days", sortOrder: 2 },
          ],
        },
        {
          id: "q-multi",
          question: "Skills",
          type: "MULTIPLE_CHOICE" as const,
          isRequired: true,
          sortOrder: 5,
          options: [
            { id: "opt-a", label: "TypeScript", sortOrder: 1 },
            { id: "opt-b", label: "PostgreSQL", sortOrder: 2 },
          ],
        },
      ],
    };

    it("submits a valid draft application and records status history", async () => {
      prisma.application.findFirst.mockResolvedValue(baseDraft);
      jobClient.getPublicJob.mockResolvedValue(jobWithQuestions);
      tx.application.updateMany.mockResolvedValue({ count: 1 });
      const submittedApp = {
        ...baseDraft,
        status: ApplicationStatus.SUBMITTED,
        submittedAt: new Date(),
        statusHistory: [
          {
            fromStatus: ApplicationStatus.DRAFT,
            toStatus: ApplicationStatus.SUBMITTED,
            changedByUserId: userId,
          },
        ],
      };
      tx.application.findUniqueOrThrow.mockResolvedValue(submittedApp);

      const result = await service.submitApplication(
        userId,
        accessToken,
        applicationId,
      );

      expect(tx.application.updateMany).toHaveBeenCalledWith({
        where: {
          id: applicationId,
          identityUserId: userId,
          status: ApplicationStatus.DRAFT,
        },
        data: {
          status: ApplicationStatus.SUBMITTED,
          submittedAt: expect.any(Date),
        },
      });
      expect(tx.applicationStatusHistory.create).toHaveBeenCalledWith({
        data: {
          applicationId,
          fromStatus: ApplicationStatus.DRAFT,
          toStatus: ApplicationStatus.SUBMITTED,
          changedByUserId: userId,
          note: "Application submitted by candidate",
        },
      });
      expect(result).toEqual(submittedApp);
    });

    it("throws NotFoundException when application does not exist or belongs to another candidate", async () => {
      prisma.application.findFirst.mockResolvedValue(null);

      await expect(
        service.submitApplication(userId, accessToken, "missing-app-id"),
      ).rejects.toThrow(NotFoundException);
    });

    it("throws ConflictException when application is already submitted", async () => {
      prisma.application.findFirst.mockResolvedValue({
        ...baseDraft,
        status: ApplicationStatus.SUBMITTED,
      });

      await expect(
        service.submitApplication(userId, accessToken, applicationId),
      ).rejects.toThrow(ConflictException);
    });

    it("throws BadRequestException when job is not accepting applications or deadline passed", async () => {
      prisma.application.findFirst.mockResolvedValue(baseDraft);
      jobClient.getPublicJob.mockResolvedValue({
        ...mockJob,
        allowApplications: false,
      });

      await expect(
        service.submitApplication(userId, accessToken, applicationId),
      ).rejects.toThrow(BadRequestException);

      jobClient.getPublicJob.mockResolvedValue({
        ...mockJob,
        applicationDeadline: "2020-01-01T00:00:00.000Z",
      });

      await expect(
        service.submitApplication(userId, accessToken, applicationId),
      ).rejects.toThrow(BadRequestException);
    });

    it("throws BadRequestException when candidate profile is incomplete", async () => {
      prisma.application.findFirst.mockResolvedValue(baseDraft);
      candidateClient.getMyProfile.mockResolvedValue({
        ...mockProfile,
        headline: "   ",
      });

      await expect(
        service.submitApplication(userId, accessToken, applicationId),
      ).rejects.toThrow(BadRequestException);
    });

    it("throws BadRequestException when resume is missing", async () => {
      prisma.application.findFirst.mockResolvedValue({
        ...baseDraft,
        resumeId: null,
      });

      await expect(
        service.submitApplication(userId, accessToken, applicationId),
      ).rejects.toThrow(BadRequestException);
    });

    it("throws NotFoundException when resume is not owned by candidate", async () => {
      prisma.application.findFirst.mockResolvedValue(baseDraft);
      candidateClient.getMyResumes.mockResolvedValue([]);

      await expect(
        service.submitApplication(userId, accessToken, applicationId),
      ).rejects.toThrow(NotFoundException);
    });

    it("throws BadRequestException when a required screening answer is missing", async () => {
      prisma.application.findFirst.mockResolvedValue({
        ...baseDraft,
        answers: [],
      });
      jobClient.getPublicJob.mockResolvedValue(jobWithQuestions);

      await expect(
        service.submitApplication(userId, accessToken, applicationId),
      ).rejects.toThrow(BadRequestException);
    });

    it("throws BadRequestException when an answer has an invalid question ID", async () => {
      prisma.application.findFirst.mockResolvedValue({
        ...baseDraft,
        answers: [
          ...baseDraft.answers,
          { questionId: "unknown-q", answerText: "hi", selectedOptionIds: [] },
        ],
      });
      jobClient.getPublicJob.mockResolvedValue(jobWithQuestions);

      await expect(
        service.submitApplication(userId, accessToken, applicationId),
      ).rejects.toThrow(BadRequestException);
    });

    it("throws BadRequestException when an answer has an invalid selected option ID", async () => {
      prisma.application.findFirst.mockResolvedValue({
        ...baseDraft,
        answers: baseDraft.answers.map((a) =>
          a.questionId === "q-single"
            ? { ...a, selectedOptionIds: ["invalid-opt"] }
            : a,
        ),
      });
      jobClient.getPublicJob.mockResolvedValue(jobWithQuestions);

      await expect(
        service.submitApplication(userId, accessToken, applicationId),
      ).rejects.toThrow(BadRequestException);
    });

    it("protects against concurrent submission when updateMany affects 0 rows", async () => {
      prisma.application.findFirst.mockResolvedValue(baseDraft);
      jobClient.getPublicJob.mockResolvedValue(jobWithQuestions);
      tx.application.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.submitApplication(userId, accessToken, applicationId),
      ).rejects.toThrow(ConflictException);
      expect(tx.applicationStatusHistory.create).not.toHaveBeenCalled();
    });
  });

  describe("getApplicationsForJob (Recruiter)", () => {
    it("lists submitted applications for the recruiter's organization and excludes DRAFT", async () => {
      const expected = [
        {
          id: applicationId,
          jobId,
          organizationId,
          candidateProfileId: profileId,
          identityUserId: userId,
          resumeFileName: "resume.pdf",
          status: ApplicationStatus.SUBMITTED,
          submittedAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];
      prisma.application.findMany.mockResolvedValue(expected);

      const result = await service.getApplicationsForJob(accessToken, jobId);

      expect(organizationClient.getMyOrganization).toHaveBeenCalledWith(
        accessToken,
      );
      expect(prisma.application.findMany).toHaveBeenCalledWith({
        where: {
          jobId,
          organizationId,
          status: { not: ApplicationStatus.DRAFT },
        },
        select: {
          id: true,
          jobId: true,
          organizationId: true,
          candidateProfileId: true,
          identityUserId: true,
          resumeFileName: true,
          assignedRecruiterId: true,
          status: true,
          submittedAt: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: [{ submittedAt: "desc" }, { createdAt: "desc" }],
      });
      expect(result).toEqual([
        {
          ...expected[0],
          firstName: "Ajay",
          lastName: "Kumar",
          email: "ajay@example.com",
          headline: mockProfile.headline,
          location: mockProfile.location,
          professionalSummary: mockProfile.professionalSummary,
          skills: [{ id: "s1", skillName: "TypeScript" }],
          experience: [],
          education: [],
          certifications: [],
        },
      ]);
    });

    it("deduplicates candidateProfileIds and identityUserIds in batch calls", async () => {
      prisma.application.findMany.mockResolvedValue([
        {
          id: "app-1",
          jobId,
          organizationId,
          candidateProfileId: profileId,
          identityUserId: userId,
          resumeFileName: "resume.pdf",
          status: ApplicationStatus.SUBMITTED,
        },
        {
          id: "app-2",
          jobId,
          organizationId,
          candidateProfileId: profileId,
          identityUserId: userId,
          resumeFileName: "resume2.pdf",
          status: ApplicationStatus.UNDER_REVIEW,
        },
      ]);

      await service.getApplicationsForJob(accessToken, jobId);

      expect(candidateClient.getProfilesBatch).toHaveBeenCalledWith([profileId]);
      expect(identityClient.getUsersBatch).toHaveBeenCalledWith([userId]);
    });

    it("handles missing candidate profile or identity record gracefully", async () => {
      prisma.application.findMany.mockResolvedValue([
        {
          id: applicationId,
          jobId,
          organizationId,
          candidateProfileId: profileId,
          identityUserId: userId,
          resumeFileName: "resume.pdf",
          status: ApplicationStatus.SUBMITTED,
        },
      ]);
      candidateClient.getProfilesBatch.mockResolvedValue([]);
      identityClient.getUsersBatch.mockResolvedValue([]);

      const result = await service.getApplicationsForJob(accessToken, jobId);

      expect(result[0]).toMatchObject({
        id: applicationId,
        firstName: null,
        lastName: null,
        email: null,
        headline: null,
        skills: [],
        experience: [],
        education: [],
        certifications: [],
      });
    });

    it("propagates internal service failure when batch enrichment fails", async () => {
      prisma.application.findMany.mockResolvedValue([
        {
          id: applicationId,
          jobId,
          organizationId,
          candidateProfileId: profileId,
          identityUserId: userId,
          resumeFileName: "resume.pdf",
          status: ApplicationStatus.SUBMITTED,
        },
      ]);
      candidateClient.getProfilesBatch.mockRejectedValue(
        new ServiceUnavailableException("Candidate Service unavailable"),
      );

      await expect(
        service.getApplicationsForJob(accessToken, jobId),
      ).rejects.toThrow(ServiceUnavailableException);
    });

    it("enforces organization isolation using resolved organizationId", async () => {
      organizationClient.getMyOrganization.mockResolvedValue({
        id: "other-org-id",
      });
      prisma.application.findMany.mockResolvedValue([]);

      const result = await service.getApplicationsForJob(accessToken, jobId);

      expect(prisma.application.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            jobId,
            organizationId: "other-org-id",
            status: { not: ApplicationStatus.DRAFT },
          },
        }),
      );
      expect(result).toEqual([]);
    });

    it("returns empty array when no submitted applications exist without calling batch APIs", async () => {
      prisma.application.findMany.mockResolvedValue([]);

      const result = await service.getApplicationsForJob(accessToken, jobId);

      expect(result).toEqual([]);
      expect(candidateClient.getProfilesBatch).not.toHaveBeenCalled();
      expect(identityClient.getUsersBatch).not.toHaveBeenCalled();
    });

    it("propagates Organization Service unavailability", async () => {
      organizationClient.getMyOrganization.mockRejectedValue(
        new ServiceUnavailableException("Organization Service unavailable"),
      );

      await expect(
        service.getApplicationsForJob(accessToken, jobId),
      ).rejects.toThrow(ServiceUnavailableException);
      expect(prisma.application.findMany).not.toHaveBeenCalled();
    });

    it("propagates missing organization membership error", async () => {
      organizationClient.getMyOrganization.mockRejectedValue(
        new NotFoundException("Organization membership was not found"),
      );

      await expect(
        service.getApplicationsForJob(accessToken, jobId),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.application.findMany).not.toHaveBeenCalled();
    });

    it("CompanyUserGuard rejects non-company users", () => {
      const guard = new CompanyUserGuard();
      const context = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: { userId, accountType: "CANDIDATE" },
          }),
        }),
      } as unknown as ExecutionContext;

      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });
  });

  describe("getApplicationForRecruiter (Recruiter)", () => {
    it("retrieves an application belonging to the recruiter's organization with answers and statusHistory", async () => {
      const expected = {
        id: applicationId,
        jobId,
        organizationId,
        candidateProfileId: profileId,
        identityUserId: userId,
        resumeId,
        resumeFileName: "resume.pdf",
        coverLetter: "Cover letter",
        status: ApplicationStatus.SUBMITTED,
        currentStageId: null,
        submittedAt: new Date(),
        withdrawnAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        answers: [{ id: "ans-1", questionId: "q-1", answerText: "Yes", selectedOptionIds: [] }],
        statusHistory: [
          {
            id: "hist-1",
            fromStatus: null,
            toStatus: ApplicationStatus.DRAFT,
            createdAt: new Date("2026-12-01T10:00:00Z"),
          },
          {
            id: "hist-2",
            fromStatus: ApplicationStatus.DRAFT,
            toStatus: ApplicationStatus.SUBMITTED,
            createdAt: new Date("2026-12-01T11:00:00Z"),
          },
        ],
      };
      prisma.application.findFirst.mockResolvedValue(expected);

      const result = await service.getApplicationForRecruiter(
        accessToken,
        applicationId,
      );

      expect(organizationClient.getMyOrganization).toHaveBeenCalledWith(
        accessToken,
      );
      expect(prisma.application.findFirst).toHaveBeenCalledWith({
        where: {
          id: applicationId,
          organizationId,
          status: { not: ApplicationStatus.DRAFT },
        },
        select: {
          id: true,
          jobId: true,
          organizationId: true,
          candidateProfileId: true,
          identityUserId: true,
          resumeId: true,
          resumeFileName: true,
          coverLetter: true,
          status: true,
          currentStageId: true,
          submittedAt: true,
          withdrawnAt: true,
          createdAt: true,
          updatedAt: true,
          answers: true,
          statusHistory: { orderBy: { createdAt: "asc" } },
        },
      });
      expect(result).toEqual({
        ...expected,
        firstName: "Ajay",
        lastName: "Kumar",
        email: "ajay@example.com",
        headline: mockProfile.headline,
        location: mockProfile.location,
        professionalSummary: mockProfile.professionalSummary,
        skills: [{ id: "s1", skillName: "TypeScript" }],
        experience: [],
        education: [],
        certifications: [],
      });
      expect(result).not.toHaveProperty("resumeStorageKey");
      expect(result).not.toHaveProperty("resumeStorageVersionId");
    });

    it("throws NotFoundException when application belongs to another organization or is unknown", async () => {
      prisma.application.findFirst.mockResolvedValue(null);

      await expect(
        service.getApplicationForRecruiter(accessToken, "other-org-app-id"),
      ).rejects.toThrow(NotFoundException);
    });

    it("propagates Organization Service failure", async () => {
      organizationClient.getMyOrganization.mockRejectedValue(
        new ServiceUnavailableException("Organization Service unavailable"),
      );

      await expect(
        service.getApplicationForRecruiter(accessToken, applicationId),
      ).rejects.toThrow(ServiceUnavailableException);
      expect(prisma.application.findFirst).not.toHaveBeenCalled();
    });

    it("propagates missing organization membership", async () => {
      organizationClient.getMyOrganization.mockRejectedValue(
        new NotFoundException("Organization membership was not found"),
      );

      await expect(
        service.getApplicationForRecruiter(accessToken, applicationId),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.application.findFirst).not.toHaveBeenCalled();
    });
  });

  describe("getApplicationResumeDownloadUrl (Recruiter)", () => {
    it("returns signed downloadUrl, expiresAt, and fileName for authorized recruiter", async () => {
      prisma.application.findFirst.mockResolvedValue({
        id: applicationId,
        resumeFileName: "ajay-resume.pdf",
        resumeStorageKey: "resumes/profile-111/ajay-resume.pdf",
        resumeStorageVersionId: "ver-999",
      });

      const result = await service.getApplicationResumeDownloadUrl(
        accessToken,
        applicationId,
      );

      expect(organizationClient.getMyOrganization).toHaveBeenCalledWith(
        accessToken,
      );
      expect(prisma.application.findFirst).toHaveBeenCalledWith({
        where: {
          id: applicationId,
          organizationId,
          status: { not: ApplicationStatus.DRAFT },
        },
        select: {
          id: true,
          resumeFileName: true,
          resumeStorageKey: true,
          resumeStorageVersionId: true,
        },
      });
      expect(candidateClient.generateInternalDownloadUrl).toHaveBeenCalledWith(
        "resumes/profile-111/ajay-resume.pdf",
        "ver-999",
      );
      expect(result).toEqual({
        downloadUrl: "https://s3.example.com/signed-resume",
        expiresAt: "2026-12-10T11:00:00.000Z",
        fileName: "ajay-resume.pdf",
      });
      expect(result).not.toHaveProperty("resumeStorageKey");
      expect(result).not.toHaveProperty("resumeStorageVersionId");
    });

    it("throws NotFoundException when application is missing, foreign, or DRAFT", async () => {
      prisma.application.findFirst.mockResolvedValue(null);

      await expect(
        service.getApplicationResumeDownloadUrl(accessToken, applicationId),
      ).rejects.toThrow(NotFoundException);
      expect(candidateClient.generateInternalDownloadUrl).not.toHaveBeenCalled();
    });

    it("throws NotFoundException when application has no attached resume", async () => {
      prisma.application.findFirst.mockResolvedValue({
        id: applicationId,
        resumeFileName: null,
        resumeStorageKey: null,
        resumeStorageVersionId: null,
      });

      await expect(
        service.getApplicationResumeDownloadUrl(accessToken, applicationId),
      ).rejects.toThrow(NotFoundException);
      expect(candidateClient.generateInternalDownloadUrl).not.toHaveBeenCalled();
    });

    it("propagates Candidate Service failure", async () => {
      prisma.application.findFirst.mockResolvedValue({
        id: applicationId,
        resumeFileName: "resume.pdf",
        resumeStorageKey: "resumes/1.pdf",
        resumeStorageVersionId: "ver-1",
      });
      candidateClient.generateInternalDownloadUrl.mockRejectedValue(
        new ServiceUnavailableException("Candidate Service unavailable"),
      );

      await expect(
        service.getApplicationResumeDownloadUrl(accessToken, applicationId),
      ).rejects.toThrow(ServiceUnavailableException);
    });
  });

  describe("updateApplicationStatus", () => {
    const accessToken = "Bearer token";
    const actorUserId = "actor-user-1";

    it("transitions status atomically, validates stage, and records history for OWNER/ADMIN", async () => {
      organizationClient.getMyOrganization.mockResolvedValue({
        id: organizationId,
        membership: { role: "OWNER", isActive: true },
      });
      tx.application.findFirst = vi.fn().mockResolvedValue({
        id: applicationId,
        jobId,
        status: ApplicationStatus.SUBMITTED,
        currentStageId: null,
        assignedRecruiterId: null,
      });
      jobClient.getInternalJobStages = vi.fn().mockResolvedValue({
        id: jobId,
        organizationId,
        status: "PUBLISHED",
        hiringStages: [{ id: "stage-1", name: "Screening", sortOrder: 1 }],
      });
      tx.application.updateMany = vi.fn().mockResolvedValue({ count: 1 });
      tx.application.findUniqueOrThrow = vi.fn().mockResolvedValue({
        id: applicationId,
        status: ApplicationStatus.UNDER_REVIEW,
        currentStageId: "stage-1",
        updatedAt: new Date(),
      });

      const res = await service.updateApplicationStatus(
        accessToken,
        actorUserId,
        applicationId,
        {
          status: ApplicationStatus.UNDER_REVIEW,
          stageId: "stage-1",
          note: "Initial screening completed",
        },
      );

      expect(res.status).toBe(ApplicationStatus.UNDER_REVIEW);
      expect(tx.applicationStatusHistory.create).toHaveBeenCalledWith({
        data: {
          applicationId,
          fromStatus: ApplicationStatus.SUBMITTED,
          toStatus: ApplicationStatus.UNDER_REVIEW,
          fromStageId: null,
          toStageId: "stage-1",
          changedByUserId: actorUserId,
          note: "Initial screening completed",
        },
      });
    });

    it("rejects transitions from DRAFT, REJECTED, WITHDRAWN, and invalid transitions", async () => {
      organizationClient.getMyOrganization.mockResolvedValue({
        id: organizationId,
        membership: { role: "ADMIN", isActive: true },
      });

      for (const status of [
        ApplicationStatus.DRAFT,
        ApplicationStatus.REJECTED,
        ApplicationStatus.WITHDRAWN,
      ]) {
        tx.application.findFirst = vi.fn().mockResolvedValueOnce({
          id: applicationId,
          jobId,
          status,
          currentStageId: null,
          assignedRecruiterId: null,
        });
        await expect(
          service.updateApplicationStatus(accessToken, actorUserId, applicationId, {
            status: ApplicationStatus.UNDER_REVIEW,
          }),
        ).rejects.toThrow(BadRequestException);
      }

      tx.application.findFirst = vi.fn().mockResolvedValueOnce({
        id: applicationId,
        jobId,
        status: ApplicationStatus.OFFERED,
        currentStageId: null,
        assignedRecruiterId: null,
      });
      await expect(
        service.updateApplicationStatus(accessToken, actorUserId, applicationId, {
          status: ApplicationStatus.UNDER_REVIEW,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it("rejects invalid or cross-job stageId", async () => {
      organizationClient.getMyOrganization.mockResolvedValue({
        id: organizationId,
        membership: { role: "OWNER", isActive: true },
      });
      tx.application.findFirst = vi.fn().mockResolvedValue({
        id: applicationId,
        jobId,
        status: ApplicationStatus.SUBMITTED,
        currentStageId: null,
        assignedRecruiterId: null,
      });
      jobClient.getInternalJobStages = vi.fn().mockResolvedValue({
        id: jobId,
        organizationId,
        status: "PUBLISHED",
        hiringStages: [{ id: "other-job-stage", name: "Tech", sortOrder: 1 }],
      });

      await expect(
        service.updateApplicationStatus(accessToken, actorUserId, applicationId, {
          status: ApplicationStatus.UNDER_REVIEW,
          stageId: "stage-not-in-job",
        }),
      ).rejects.toThrow(BadRequestException);
      expect(tx.application.updateMany).not.toHaveBeenCalled();
    });

    it("allows RECRUITER to update assigned application and rejects unassigned", async () => {
      organizationClient.getMyOrganization.mockResolvedValue({
        id: organizationId,
        membership: { role: "RECRUITER", isActive: true },
      });
      tx.application.findFirst = vi.fn().mockResolvedValueOnce({
        id: applicationId,
        jobId,
        status: ApplicationStatus.SUBMITTED,
        currentStageId: null,
        assignedRecruiterId: "other-recruiter",
      });

      await expect(
        service.updateApplicationStatus(accessToken, actorUserId, applicationId, {
          status: ApplicationStatus.UNDER_REVIEW,
        }),
      ).rejects.toThrow(ForbiddenException);

      tx.application.findFirst = vi.fn().mockResolvedValueOnce({
        id: applicationId,
        jobId,
        status: ApplicationStatus.SUBMITTED,
        currentStageId: null,
        assignedRecruiterId: actorUserId,
      });
      tx.application.updateMany = vi.fn().mockResolvedValueOnce({ count: 1 });
      tx.application.findUniqueOrThrow = vi.fn().mockResolvedValueOnce({
        id: applicationId,
        status: ApplicationStatus.UNDER_REVIEW,
        currentStageId: null,
        updatedAt: new Date(),
      });

      const res = await service.updateApplicationStatus(
        accessToken,
        actorUserId,
        applicationId,
        { status: ApplicationStatus.UNDER_REVIEW },
      );
      expect(res.status).toBe(ApplicationStatus.UNDER_REVIEW);
    });

    it("throws ConflictException on concurrent status update without creating history", async () => {
      organizationClient.getMyOrganization.mockResolvedValue({
        id: organizationId,
        membership: { role: "OWNER", isActive: true },
      });
      tx.application.findFirst = vi.fn().mockResolvedValue({
        id: applicationId,
        jobId,
        status: ApplicationStatus.SUBMITTED,
        currentStageId: null,
        assignedRecruiterId: null,
      });
      tx.application.updateMany = vi.fn().mockResolvedValue({ count: 0 });

      await expect(
        service.updateApplicationStatus(accessToken, actorUserId, applicationId, {
          status: ApplicationStatus.UNDER_REVIEW,
        }),
      ).rejects.toThrow(ConflictException);
      expect(tx.applicationStatusHistory.create).not.toHaveBeenCalled();
    });

    it("validates stages for CLOSED and PAUSED jobs and preserves currentStageId when stageId is omitted", async () => {
      organizationClient.getMyOrganization.mockResolvedValue({
        id: organizationId,
        membership: { role: "OWNER", isActive: true },
      });

      for (const jobStatus of ["CLOSED", "PAUSED"]) {
        tx.application.findFirst = vi.fn().mockResolvedValueOnce({
          id: applicationId,
          jobId,
          status: ApplicationStatus.SUBMITTED,
          currentStageId: null,
          assignedRecruiterId: null,
        });
        jobClient.getInternalJobStages = vi.fn().mockResolvedValueOnce({
          id: jobId,
          organizationId,
          status: jobStatus,
          hiringStages: [{ id: "stage-1", name: "Screening", sortOrder: 1 }],
        });
        tx.application.updateMany = vi.fn().mockResolvedValueOnce({ count: 1 });
        tx.application.findUniqueOrThrow = vi.fn().mockResolvedValueOnce({
          id: applicationId,
          status: ApplicationStatus.UNDER_REVIEW,
          currentStageId: "stage-1",
          updatedAt: new Date(),
        });

        const res = await service.updateApplicationStatus(
          accessToken,
          actorUserId,
          applicationId,
          { status: ApplicationStatus.UNDER_REVIEW, stageId: "stage-1" },
        );
        expect(res.currentStageId).toBe("stage-1");
      }

      // Omitting stageId preserves existing currentStageId
      tx.application.findFirst = vi.fn().mockResolvedValueOnce({
        id: applicationId,
        jobId,
        status: ApplicationStatus.UNDER_REVIEW,
        currentStageId: "existing-stage",
        assignedRecruiterId: null,
      });
      tx.application.updateMany = vi.fn().mockResolvedValueOnce({ count: 1 });
      tx.application.findUniqueOrThrow = vi.fn().mockResolvedValueOnce({
        id: applicationId,
        status: ApplicationStatus.SHORTLISTED,
        currentStageId: "existing-stage",
        updatedAt: new Date(),
      });

      const res = await service.updateApplicationStatus(
        accessToken,
        actorUserId,
        applicationId,
        { status: ApplicationStatus.SHORTLISTED },
      );
      expect(res.currentStageId).toBe("existing-stage");
      expect(tx.applicationStatusHistory.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          fromStageId: "existing-stage",
          toStageId: "existing-stage",
        }),
      });
    });
  });

  describe("withdrawApplication", () => {
    it("withdraws an eligible application, sets withdrawnAt, and records history", async () => {
      for (const status of [
        ApplicationStatus.SUBMITTED,
        ApplicationStatus.UNDER_REVIEW,
        ApplicationStatus.SHORTLISTED,
        ApplicationStatus.INTERVIEW,
        ApplicationStatus.OFFERED,
      ]) {
        tx.application.findUnique = vi.fn().mockResolvedValueOnce({
          id: applicationId,
          identityUserId: userId,
          status,
          currentStageId: "stage-1",
        });
        tx.application.updateMany = vi.fn().mockResolvedValueOnce({ count: 1 });
        tx.application.findUniqueOrThrow = vi.fn().mockResolvedValueOnce({
          id: applicationId,
          status: ApplicationStatus.WITHDRAWN,
          withdrawnAt: new Date(),
          updatedAt: new Date(),
        });

        const res = await service.withdrawApplication(
          userId,
          applicationId,
          "Accepted another offer",
        );
        expect(res.status).toBe(ApplicationStatus.WITHDRAWN);
        expect(res.withdrawnAt).toBeInstanceOf(Date);
        expect(tx.applicationStatusHistory.create).toHaveBeenCalledWith({
          data: {
            applicationId,
            fromStatus: status,
            toStatus: ApplicationStatus.WITHDRAWN,
            fromStageId: "stage-1",
            toStageId: null,
            changedByUserId: userId,
            note: "Accepted another offer",
          },
        });
      }
    });

    it("throws NotFoundException when application is missing or owned by another candidate", async () => {
      tx.application.findUnique = vi.fn().mockResolvedValueOnce(null);
      await expect(
        service.withdrawApplication(userId, applicationId),
      ).rejects.toThrow(NotFoundException);

      tx.application.findUnique = vi.fn().mockResolvedValueOnce({
        id: applicationId,
        identityUserId: "other-user",
        status: ApplicationStatus.SUBMITTED,
        currentStageId: null,
      });
      await expect(
        service.withdrawApplication(userId, applicationId),
      ).rejects.toThrow(NotFoundException);
    });

    it("rejects withdrawal for DRAFT, REJECTED, and already WITHDRAWN applications", async () => {
      for (const status of [
        ApplicationStatus.DRAFT,
        ApplicationStatus.REJECTED,
        ApplicationStatus.WITHDRAWN,
      ]) {
        tx.application.findUnique = vi.fn().mockResolvedValueOnce({
          id: applicationId,
          identityUserId: userId,
          status,
          currentStageId: null,
        });
        await expect(
          service.withdrawApplication(userId, applicationId),
        ).rejects.toThrow(BadRequestException);
      }
    });

    it("throws ConflictException on concurrent withdrawal and rolls back if history creation fails", async () => {
      tx.application.findUnique = vi.fn().mockResolvedValueOnce({
        id: applicationId,
        identityUserId: userId,
        status: ApplicationStatus.SUBMITTED,
        currentStageId: null,
      });
      tx.application.updateMany = vi.fn().mockResolvedValueOnce({ count: 0 });
      await expect(
        service.withdrawApplication(userId, applicationId),
      ).rejects.toThrow(ConflictException);

      tx.application.findUnique = vi.fn().mockResolvedValueOnce({
        id: applicationId,
        identityUserId: userId,
        status: ApplicationStatus.SUBMITTED,
        currentStageId: null,
      });
      tx.application.updateMany = vi.fn().mockResolvedValueOnce({ count: 1 });
      tx.applicationStatusHistory.create = vi
        .fn()
        .mockRejectedValueOnce(new Error("History insert failed"));
      await expect(
        service.withdrawApplication(userId, applicationId),
      ).rejects.toThrow("History insert failed");
    });
  });

  describe("getApplicationResumeDownloadUrl (Recruiter Authorization)", () => {
    const accessToken = "Bearer token";

    it("allows OWNER and ADMIN without restricting by assignedRecruiterId", async () => {
      for (const role of ["OWNER", "ADMIN"]) {
        organizationClient.getMyOrganization.mockResolvedValueOnce({
          id: organizationId,
          membership: { role, isActive: true },
        });
        prisma.application.findFirst.mockResolvedValueOnce({
          id: applicationId,
          resumeFileName: "resume.pdf",
          resumeStorageKey: "resumes/1.pdf",
          resumeStorageVersionId: "ver-1",
        });
        candidateClient.generateInternalDownloadUrl.mockResolvedValueOnce({
          downloadUrl: "https://signed-url",
          expiresAt: "2026-12-15T12:00:00Z",
        });

        const res = await service.getApplicationResumeDownloadUrl(
          accessToken,
          applicationId,
          "owner-or-admin-id",
        );
        expect(res.downloadUrl).toBe("https://signed-url");
        expect(prisma.application.findFirst).toHaveBeenCalledWith(
          expect.objectContaining({
            where: {
              id: applicationId,
              organizationId,
              status: { not: ApplicationStatus.DRAFT },
            },
          }),
        );
      }
    });

    it("allows RECRUITER when assigned and rejects unassigned/other-recruiter/cross-org/DRAFT", async () => {
      organizationClient.getMyOrganization.mockResolvedValueOnce({
        id: organizationId,
        membership: { role: "RECRUITER", isActive: true },
      });
      prisma.application.findFirst.mockResolvedValueOnce({
        id: applicationId,
        resumeFileName: "resume.pdf",
        resumeStorageKey: "resumes/1.pdf",
        resumeStorageVersionId: "ver-1",
      });
      candidateClient.generateInternalDownloadUrl.mockResolvedValueOnce({
        downloadUrl: "https://signed-url",
        expiresAt: "2026-12-15T12:00:00Z",
      });

      const res = await service.getApplicationResumeDownloadUrl(
        accessToken,
        applicationId,
        "recruiter-1",
      );
      expect(res.downloadUrl).toBe("https://signed-url");
      expect(prisma.application.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: applicationId,
            organizationId,
            assignedRecruiterId: "recruiter-1",
            status: { not: ApplicationStatus.DRAFT },
          },
        }),
      );

      organizationClient.getMyOrganization.mockResolvedValueOnce({
        id: organizationId,
        membership: { role: "RECRUITER", isActive: true },
      });
      prisma.application.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.getApplicationResumeDownloadUrl(
          accessToken,
          applicationId,
          "recruiter-1",
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
