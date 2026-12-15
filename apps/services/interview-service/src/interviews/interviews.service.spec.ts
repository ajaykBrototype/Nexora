import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PrismaService } from "../database/prisma.service.js";
import {
  InterviewMode,
  InterviewRoundType,
  InterviewStatus,
} from "../generated/prisma/enums.js";
import type { ApplicationClientService } from "../integrations/application-client.service.js";
import type { OrganizationClientService } from "../integrations/organization-client.service.js";
import { InterviewsService } from "./interviews.service.js";

describe("InterviewsService", () => {
  let service: InterviewsService;
  let tx: {
    interview: {
      findFirst: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      findUniqueOrThrow: ReturnType<typeof vi.fn>;
    };
    interviewInterviewer: {
      createMany: ReturnType<typeof vi.fn>;
    };
  };
  let prisma: {
    $transaction: ReturnType<typeof vi.fn>;
    interview: {
      findMany: ReturnType<typeof vi.fn>;
      count: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
    };
  };
  let organizationClient: {
    getMyOrganization: ReturnType<typeof vi.fn>;
    validateMembers: ReturnType<typeof vi.fn>;
  };
  let applicationClient: {
    getInternalApplication: ReturnType<typeof vi.fn>;
    getAssignedApplicationIds: ReturnType<typeof vi.fn>;
    validateForScheduling: ReturnType<typeof vi.fn>;
  };

  const accessToken = "Bearer token";
  const user = { userId: "rec-1", accountType: "COMPANY" };
  const validDto = {
    applicationId: "app-1",
    roundName: "Technical Round 1",
    roundNumber: 1,
    roundType: InterviewRoundType.TECHNICAL,
    mode: InterviewMode.VIDEO,
    scheduledAt: "2026-12-20T10:00:00.000Z",
    timezone: "Asia/Kolkata",
    durationMinutes: 60,
    meetingLink: "https://meet.google.com/abc-defg-hij",
    interviewerUserIds: ["int-1", "int-2"],
  };

  const validApp = {
    id: "app-1",
    organizationId: "org-1",
    jobId: "job-1",
    identityUserId: "cand-1",
    status: "INTERVIEW",
    currentStageId: "stage-1",
    assignedRecruiterId: "rec-1",
  };

  beforeEach(() => {
    tx = {
      interview: {
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({ id: "int-record-1" }),
        findUniqueOrThrow: vi.fn().mockResolvedValue({
          id: "int-record-1",
          applicationId: "app-1",
          status: InterviewStatus.SCHEDULED,
          interviewers: [
            { interviewerUserId: "int-1", role: "LEAD" },
            { interviewerUserId: "int-2", role: "PANELIST" },
          ],
        }),
      },
      interviewInterviewer: {
        createMany: vi.fn().mockResolvedValue({ count: 2 }),
      },
    };
    prisma = {
      $transaction: vi.fn(async (cb: (client: typeof tx) => Promise<unknown>) =>
        cb(tx),
      ),
      interview: {
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
        findFirst: vi.fn().mockResolvedValue(null),
      },
    };
    organizationClient = {
      getMyOrganization: vi.fn().mockResolvedValue({
        id: "org-1",
        membership: { role: "OWNER", isActive: true },
      }),
      validateMembers: vi.fn().mockResolvedValue({
        validUserIds: ["int-1", "int-2"],
        invalidUserIds: [],
      }),
    };
    applicationClient = {
      getInternalApplication: vi.fn().mockResolvedValue(validApp),
      getAssignedApplicationIds: vi.fn().mockResolvedValue(["app-1"]),
      validateForScheduling: vi.fn(),
    };

    service = new InterviewsService(
      prisma as unknown as PrismaService,
      organizationClient as unknown as OrganizationClientService,
      applicationClient as unknown as ApplicationClientService,
    );
  });

  it("schedules an interview atomically with interviewers", async () => {
    const res = await service.scheduleInterview(accessToken, user, validDto);
    expect(res.id).toBe("int-record-1");
    expect(res.status).toBe(InterviewStatus.SCHEDULED);
    expect(tx.interview.create).toHaveBeenCalled();
    expect(tx.interviewInterviewer.createMany).toHaveBeenCalledWith({
      data: [
        { interviewId: "int-record-1", interviewerUserId: "int-1", role: "LEAD" },
        {
          interviewId: "int-record-1",
          interviewerUserId: "int-2",
          role: "PANELIST",
        },
      ],
    });
  });

  it("propagates NotFoundException when application is not found", async () => {
    applicationClient.getInternalApplication.mockRejectedValueOnce(
      new NotFoundException("Application not found"),
    );

    await expect(
      service.scheduleInterview(accessToken, user, validDto),
    ).rejects.toThrow(NotFoundException);
  });

  it("rejects scheduling when application status is not INTERVIEW", async () => {
    applicationClient.getInternalApplication.mockResolvedValueOnce({
      ...validApp,
      status: "SHORTLISTED",
    });

    await expect(
      service.scheduleInterview(accessToken, user, validDto),
    ).rejects.toThrow(BadRequestException);
  });

  it("rejects RECRUITER who is not assigned to the application", async () => {
    organizationClient.getMyOrganization.mockResolvedValueOnce({
      id: "org-1",
      membership: { role: "RECRUITER", isActive: true },
    });
    applicationClient.validateForScheduling.mockImplementationOnce(() => {
      throw new ForbiddenException("You are not assigned to this application");
    });

    await expect(
      service.scheduleInterview(accessToken, user, validDto),
    ).rejects.toThrow(ForbiddenException);
  });

  it("rejects duplicate roundNumber for the same application", async () => {
    tx.interview.findFirst.mockResolvedValueOnce({ id: "existing-int" });

    await expect(
      service.scheduleInterview(accessToken, user, validDto),
    ).rejects.toThrow(ConflictException);
    expect(tx.interview.create).not.toHaveBeenCalled();
  });

  it("rejects invalid or duplicate interviewerUserIds", async () => {
    await expect(
      service.scheduleInterview(accessToken, user, {
        ...validDto,
        interviewerUserIds: [],
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.scheduleInterview(accessToken, user, {
        ...validDto,
        interviewerUserIds: ["int-1", "int-1"],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it("propagates database transaction failure", async () => {
    tx.interviewInterviewer.createMany.mockRejectedValueOnce(
      new Error("DB write failed"),
    );

    await expect(
      service.scheduleInterview(accessToken, user, validDto),
    ).rejects.toThrow("DB write failed");
  });

  it("rejects scheduling when any interviewer is inactive, missing, or belongs to another organization", async () => {
    organizationClient.validateMembers.mockResolvedValueOnce({
      validUserIds: ["int-1"],
      invalidUserIds: ["int-2"],
    });

    await expect(
      service.scheduleInterview(accessToken, user, validDto),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(tx.interview.create).not.toHaveBeenCalled();
  });

  it("propagates ServiceUnavailableException when Organization Service is unavailable during member validation", async () => {
    organizationClient.validateMembers.mockRejectedValueOnce(
      new ServiceUnavailableException("Organization Service is currently unavailable"),
    );

    await expect(
      service.scheduleInterview(accessToken, user, validDto),
    ).rejects.toThrow(ServiceUnavailableException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  describe("Listing and Details", () => {
    it("listInterviews scopes OWNER to org and RECRUITER to scheduled/assigned interviews with pagination", async () => {
      prisma.interview.findMany.mockResolvedValueOnce([{ id: "int-1" }]);
      prisma.interview.count.mockResolvedValueOnce(1);

      const ownerRes = await service.listInterviews(accessToken, user, {
        page: 1,
        limit: 20,
        status: InterviewStatus.SCHEDULED,
      });
      expect(ownerRes.meta).toEqual({
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
      });

      organizationClient.getMyOrganization.mockResolvedValueOnce({
        id: "org-1",
        membership: { role: "RECRUITER", isActive: true },
      });
      prisma.interview.findMany.mockResolvedValueOnce([]);
      prisma.interview.count.mockResolvedValueOnce(0);

      await service.listInterviews(accessToken, user, { page: 1, limit: 10 });
      expect(prisma.interview.findMany).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            organizationId: "org-1",
            OR: expect.any(Array),
          }),
          orderBy: { scheduledAt: "asc" },
          skip: 0,
          take: 10,
        }),
      );
    });

    it("listMyInterviews filters by interviewerUserId", async () => {
      prisma.interview.findMany.mockResolvedValueOnce([{ id: "int-1" }]);
      prisma.interview.count.mockResolvedValueOnce(1);

      const res = await service.listMyInterviews(accessToken, user, {});
      expect(res.data).toHaveLength(1);
      expect(prisma.interview.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            organizationId: "org-1",
            interviewers: { some: { interviewerUserId: user.userId } },
          }),
        }),
      );
    });

    it("listCandidateInterviews scopes to candidateUserId and excludes feedbacks", async () => {
      prisma.interview.findMany.mockResolvedValueOnce([
        { id: "int-1", roundName: "Tech" },
      ]);
      prisma.interview.count.mockResolvedValueOnce(1);

      const res = await service.listCandidateInterviews(
        { userId: "cand-1" },
        {},
      );
      expect(res.data).toEqual([{ id: "int-1", roundName: "Tech" }]);
      expect(prisma.interview.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { candidateUserId: "cand-1" },
          select: expect.not.objectContaining({ feedbacks: true }),
        }),
      );
    });

    it("getInterviewById enforces OWNER, RECRUITER, and CANDIDATE access and throws 404 otherwise", async () => {
      prisma.interview.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.getInterviewById(
          accessToken,
          { userId: "cand-1", accountType: "CANDIDATE" },
          "int-missing",
        ),
      ).rejects.toThrow(NotFoundException);

      organizationClient.getMyOrganization.mockResolvedValueOnce({
        id: "org-1",
        membership: { role: "RECRUITER", isActive: true },
      });
      prisma.interview.findFirst.mockResolvedValueOnce({
        id: "int-1",
        applicationId: "app-1",
        organizationId: "org-1",
        scheduledByUserId: "other-rec",
        interviewers: [{ interviewerUserId: "other-int" }],
      });
      applicationClient.getInternalApplication.mockResolvedValueOnce({
        ...validApp,
        assignedRecruiterId: "other-rec",
      });

      await expect(
        service.getInterviewById(accessToken, user, "int-1"),
      ).rejects.toThrow(NotFoundException);

      organizationClient.getMyOrganization.mockResolvedValueOnce({
        id: "org-1",
        membership: { role: "RECRUITER", isActive: true },
      });
      prisma.interview.findFirst.mockResolvedValueOnce({
        id: "int-1",
        applicationId: "app-1",
        organizationId: "org-1",
        scheduledByUserId: "other-rec",
        interviewers: [{ interviewerUserId: "other-int" }],
      });
      applicationClient.getInternalApplication.mockResolvedValueOnce({
        ...validApp,
        assignedRecruiterId: user.userId,
      });

      const assignedRes = await service.getInterviewById(
        accessToken,
        user,
        "int-1",
      );
      expect(assignedRes.id).toBe("int-1");

      organizationClient.getMyOrganization.mockResolvedValueOnce({
        id: "org-1",
        membership: { role: "RECRUITER", isActive: true },
      });
      applicationClient.getAssignedApplicationIds.mockRejectedValueOnce(
        new ServiceUnavailableException("Application Service unavailable"),
      );

      await expect(
        service.listInterviews(accessToken, user, {}),
      ).rejects.toThrow(ServiceUnavailableException);
    });
  });
});
