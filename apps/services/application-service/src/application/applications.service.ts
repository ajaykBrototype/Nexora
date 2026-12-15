
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { PrismaService } from "../database/prisma.service.js";
import { JobClientService } from "../integrations/job-client.service.js";
import { CandidateClientService } from "../integrations/candidate-client.service.js";
import { OrganizationClientService } from "../integrations/organization-client.service.js";
import { IdentityClientService } from "../integrations/identity-client.service.js";

import type { JobScreeningQuestion } from "../integrations/job-client.service.js";
import type { CandidateResumeResponse } from "../integrations/candidate-client.service.js";

import { ApplicationStatus } from "../generated/prisma/enums.js";

import type { CreateApplicationDto } from "./dto/create-application.dto.js";
import type { UpdateApplicationDto } from "./dto/update-application.dto.js";
import type { UpdateApplicationStatusDto } from "./dto/update-application-status.dto.js";

const ALLOWED_STATUS_TRANSITIONS: Record<
  ApplicationStatus,
  ApplicationStatus[]
> = {
  [ApplicationStatus.DRAFT]: [],
  [ApplicationStatus.SUBMITTED]: [
    ApplicationStatus.UNDER_REVIEW,
    ApplicationStatus.SHORTLISTED,
    ApplicationStatus.INTERVIEW,
    ApplicationStatus.OFFERED,
    ApplicationStatus.REJECTED,
  ],
  [ApplicationStatus.UNDER_REVIEW]: [
    ApplicationStatus.SHORTLISTED,
    ApplicationStatus.INTERVIEW,
    ApplicationStatus.OFFERED,
    ApplicationStatus.REJECTED,
  ],
  [ApplicationStatus.SHORTLISTED]: [
    ApplicationStatus.INTERVIEW,
    ApplicationStatus.OFFERED,
    ApplicationStatus.REJECTED,
  ],
  [ApplicationStatus.INTERVIEW]: [
    ApplicationStatus.SHORTLISTED,
    ApplicationStatus.OFFERED,
    ApplicationStatus.REJECTED,
  ],
  [ApplicationStatus.OFFERED]: [ApplicationStatus.REJECTED],
  [ApplicationStatus.REJECTED]: [],
  [ApplicationStatus.WITHDRAWN]: [],
};

@Injectable()
export class ApplicationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jobClient: JobClientService,
    private readonly candidateClient: CandidateClientService,
    private readonly organizationClient: OrganizationClientService,
    private readonly identityClient: IdentityClientService,
  ) {}


  async createDraft(
    userId: string,
    accessToken: string,
    dto: CreateApplicationDto,
  ) {
    const job = await this.jobClient.getPublicJob(dto.jobId);

    const profile = await this.candidateClient.getMyProfile(accessToken);

    if (profile.identityUserId !== userId) {
      throw new NotFoundException("Candidate profile not found");
    }

    const existing = await this.prisma.application.findUnique({
      where: {
        jobId_candidateProfileId: {
          jobId: job.id,
          candidateProfileId: profile.id,
        },
      },
    });

    if (existing) {
      throw new ConflictException(
        "You have already created an application for this job",
      );
    }

    let selectedResume: CandidateResumeResponse | undefined;

    if (dto.resumeId) {
      const resumes = await this.candidateClient.getMyResumes(accessToken);

      selectedResume = resumes.find(
        (resume) => resume.id === dto.resumeId,
      );

      if (!selectedResume) {
        throw new NotFoundException(
          "Selected resume does not belong to this candidate",
        );
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const application = await tx.application.create({
        data: {
          jobId: job.id,
          organizationId: job.organizationId,
          candidateProfileId: profile.id,
          identityUserId: userId,

          resumeId: selectedResume?.id,
          resumeFileName: selectedResume?.fileName,
          resumeStorageKey: selectedResume?.storageKey,
          resumeStorageVersionId: selectedResume?.storageVersionId,

          coverLetter: dto.coverLetter,
          status: ApplicationStatus.DRAFT,
        },
      });

      // Save initial screening answers.
      if (dto.answers && dto.answers.length > 0) {
        await tx.applicationAnswer.createMany({
          data: dto.answers.map((answer) => ({
            applicationId: application.id,
            questionId: answer.questionId,
            answerText: answer.answerText,
            selectedOptionIds: answer.selectedOptionIds ?? [],
          })),
        });
      }

      // Record initial application status.
      await tx.applicationStatusHistory.create({
        data: {
          applicationId: application.id,
          fromStatus: null,
          toStatus: ApplicationStatus.DRAFT,
          changedByUserId: userId,
          note: "Application draft created",
        },
      });

      return tx.application.findUniqueOrThrow({
        where: { id: application.id },
        include: {
          answers: true,
          statusHistory: true,
        },
      });
    });
  }


  async getMyApplications(userId: string) {
    return this.prisma.application.findMany({
      where: {
        identityUserId: userId,
      },
      include: {
        answers: true,
        statusHistory: {
          orderBy: {
            createdAt: "desc",
          },
        },
      },
      orderBy: {
        updatedAt: "desc",
      },
    });
  }


  async getMyApplication(userId: string, applicationId: string) {
    const application = await this.prisma.application.findFirst({
      where: {
        id: applicationId,
        identityUserId: userId,
      },
      include: {
        answers: true,
        statusHistory: {
          orderBy: {
            createdAt: "desc",
          },
        },
      },
    });

    if (!application) {
      throw new NotFoundException("Application not found");
    }

    return application;
  }

  async updateDraft(
    userId: string,
    accessToken: string,
    applicationId: string,
    dto: UpdateApplicationDto,
  ) {
    const existing = await this.prisma.application.findFirst({
      where: {
        id: applicationId,
        identityUserId: userId,
      },
    });

    if (!existing) {
      throw new NotFoundException("Application not found");
    }

    if (existing.status !== ApplicationStatus.DRAFT) {
      throw new ConflictException(
        "Only draft applications can be edited",
      );
    }

    let selectedResume: CandidateResumeResponse | undefined;

    if (dto.resumeId !== undefined) {
      const resumes = await this.candidateClient.getMyResumes(accessToken);

      selectedResume = resumes.find(
        (resume) => resume.id === dto.resumeId,
      );

      if (!selectedResume) {
        throw new NotFoundException(
          "Selected resume was not found",
        );
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.application.updateMany({
        where: {
          id: applicationId,
          identityUserId: userId,
          status: ApplicationStatus.DRAFT,
        },
        data: {
          ...(dto.coverLetter !== undefined && {
            coverLetter: dto.coverLetter,
          }),

          ...(dto.resumeId !== undefined && {
            resumeId: selectedResume?.id ?? null,
            resumeFileName: selectedResume?.fileName ?? null,
            resumeStorageKey: selectedResume?.storageKey ?? null,
            resumeStorageVersionId:
              selectedResume?.storageVersionId ?? null,
          }),
        },
      });

      if (updated.count === 0) {
        throw new ConflictException(
          "Only draft applications can be edited",
        );
      }

      // Replace answers only when answers are supplied.
      if (dto.answers !== undefined) {
        await tx.applicationAnswer.deleteMany({
          where: {
            applicationId,
          },
        });

        if (dto.answers.length > 0) {
          await tx.applicationAnswer.createMany({
            data: dto.answers.map((answer) => ({
              applicationId,
              questionId: answer.questionId,
              answerText: answer.answerText,
              selectedOptionIds: answer.selectedOptionIds ?? [],
            })),
          });
        }
      }

      return tx.application.findUniqueOrThrow({
        where: {
          id: applicationId,
        },
        include: {
          answers: true,
          statusHistory: {
            orderBy: {
              createdAt: "desc",
            },
          },
        },
      });
    });
  }

  async submitApplication(
    userId: string,
    accessToken: string,
    applicationId: string,
  ) {
    const existing = await this.prisma.application.findFirst({
      where: {
        id: applicationId,
        identityUserId: userId,
      },
      include: {
        answers: true,
      },
    });

    if (!existing) {
      throw new NotFoundException("Application not found");
    }

    if (existing.status !== ApplicationStatus.DRAFT) {
      throw new ConflictException(
        "Only draft applications can be submitted",
      );
    }

    const job = await this.jobClient.getPublicJob(existing.jobId);

    if (job.status !== "PUBLISHED" || !job.allowApplications) {
      throw new BadRequestException(
        "This job is no longer accepting applications",
      );
    }

    if (
      job.applicationDeadline &&
      new Date(job.applicationDeadline).getTime() < Date.now()
    ) {
      throw new BadRequestException(
        "The application deadline for this job has passed",
      );
    }

    if (job.maxApplications !== null) {
      const submittedCount = await this.prisma.application.count({
        where: {
          jobId: job.id,
          status: {
            notIn: [ApplicationStatus.DRAFT, ApplicationStatus.WITHDRAWN],
          },
        },
      });

      if (submittedCount >= job.maxApplications) {
        throw new BadRequestException(
          "This job has reached its maximum number of applications",
        );
      }
    }

    const profile = await this.candidateClient.getMyProfile(accessToken);

    if (profile.identityUserId !== userId) {
      throw new NotFoundException("Candidate profile not found");
    }

    const missingProfileFields: string[] = [];
    if (!profile.headline?.trim()) missingProfileFields.push("headline");
    if (!profile.location?.trim()) missingProfileFields.push("location");
    if (!profile.phone?.trim()) missingProfileFields.push("phone");
    if (!profile.professionalSummary?.trim()) {
      missingProfileFields.push("professionalSummary");
    }

    if (missingProfileFields.length > 0) {
      throw new BadRequestException(
        `Please complete your candidate profile before submitting: ${missingProfileFields.join(", ")}`,
      );
    }

    if (!existing.resumeId) {
      throw new BadRequestException(
        "A resume must be selected before submitting the application",
      );
    }

    const resumes = await this.candidateClient.getMyResumes(accessToken);
    const ownedResume = resumes.find(
      (resume) => resume.id === existing.resumeId,
    );

    if (!ownedResume) {
      throw new NotFoundException(
        "Selected resume does not belong to this candidate",
      );
    }

    this.validateScreeningAnswersForSubmission(
      job.screeningQuestions ?? [],
      existing.answers,
    );

    const submittedAt = new Date();

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.application.updateMany({
        where: {
          id: applicationId,
          identityUserId: userId,
          status: ApplicationStatus.DRAFT,
        },
        data: {
          status: ApplicationStatus.SUBMITTED,
          submittedAt,
        },
      });

      if (updated.count === 0) {
        throw new ConflictException(
          "Only draft applications can be submitted",
        );
      }

      await tx.applicationStatusHistory.create({
        data: {
          applicationId,
          fromStatus: ApplicationStatus.DRAFT,
          toStatus: ApplicationStatus.SUBMITTED,
          changedByUserId: userId,
          note: "Application submitted by candidate",
        },
      });

      return tx.application.findUniqueOrThrow({
        where: {
          id: applicationId,
        },
        include: {
          answers: true,
          statusHistory: {
            orderBy: {
              createdAt: "desc",
            },
          },
        },
      });
    });
  }

  async withdrawApplication(
    userId: string,
    applicationId: string,
    note?: string,
  ) {
    const now = new Date();
    const eligibleStatuses: ApplicationStatus[] = [
      ApplicationStatus.SUBMITTED,
      ApplicationStatus.UNDER_REVIEW,
      ApplicationStatus.SHORTLISTED,
      ApplicationStatus.INTERVIEW,
      ApplicationStatus.OFFERED,
    ];

    return this.prisma.$transaction(async (tx) => {
      const application = await tx.application.findUnique({
        where: { id: applicationId },
        select: {
          id: true,
          identityUserId: true,
          status: true,
          currentStageId: true,
        },
      });

      if (!application || application.identityUserId !== userId) {
        throw new NotFoundException("Application not found");
      }

      if (!eligibleStatuses.includes(application.status)) {
        throw new BadRequestException(
          `Cannot withdraw application with status '${application.status}'`,
        );
      }

      const updated = await tx.application.updateMany({
        where: {
          id: application.id,
          identityUserId: userId,
          status: application.status,
        },
        data: {
          status: ApplicationStatus.WITHDRAWN,
          withdrawnAt: now,
        },
      });

      if (updated.count === 0) {
        throw new ConflictException(
          "Application status was modified concurrently; please retry",
        );
      }

      await tx.applicationStatusHistory.create({
        data: {
          applicationId: application.id,
          fromStatus: application.status,
          toStatus: ApplicationStatus.WITHDRAWN,
          fromStageId: application.currentStageId,
          toStageId: null,
          changedByUserId: userId,
          note: note?.trim() || null,
        },
      });

      return tx.application.findUniqueOrThrow({
        where: { id: application.id },
        select: {
          id: true,
          status: true,
          withdrawnAt: true,
          updatedAt: true,
        },
      });
    });
  }

  async updateApplicationStatus(
    accessToken: string,
    userId: string,
    applicationId: string,
    dto: UpdateApplicationStatusDto,
  ) {
    const organization =
      await this.organizationClient.getMyOrganization(accessToken);
    const isRecruiter = organization.membership?.role === "RECRUITER";

    return this.prisma.$transaction(async (tx) => {
      const application = await tx.application.findFirst({
        where: {
          id: applicationId,
          organizationId: organization.id,
        },
        select: {
          id: true,
          jobId: true,
          status: true,
          currentStageId: true,
          assignedRecruiterId: true,
        },
      });

      if (!application) {
        throw new NotFoundException("Application not found");
      }

      if (isRecruiter && application.assignedRecruiterId !== userId) {
        throw new ForbiddenException(
          "You are not assigned to this application",
        );
      }

      const allowed = ALLOWED_STATUS_TRANSITIONS[application.status] ?? [];
      if (!allowed.includes(dto.status)) {
        throw new BadRequestException(
          `Cannot transition application from ${application.status} to ${dto.status}`,
        );
      }

      if (dto.stageId) {
        const job = await this.jobClient.getInternalJobStages(
          application.jobId,
          organization.id,
        );
        const stageExists = (job.hiringStages ?? []).some(
          (stage) => stage.id === dto.stageId,
        );
        if (!stageExists) {
          throw new BadRequestException(
            "Invalid hiring stage for this job",
          );
        }
      }

      const updated = await tx.application.updateMany({
        where: {
          id: application.id,
          status: application.status,
        },
        data: {
          status: dto.status,
          ...(dto.stageId ? { currentStageId: dto.stageId } : {}),
        },
      });

      if (updated.count === 0) {
        throw new ConflictException(
          "Application status was modified concurrently; please retry",
        );
      }

      const toStageId = dto.stageId ?? application.currentStageId ?? null;
      await tx.applicationStatusHistory.create({
        data: {
          applicationId: application.id,
          fromStatus: application.status,
          toStatus: dto.status,
          fromStageId: application.currentStageId,
          toStageId,
          changedByUserId: userId,
          note: dto.note?.trim() || null,
        },
      });

      return tx.application.findUniqueOrThrow({
        where: { id: application.id },
        select: {
          id: true,
          status: true,
          currentStageId: true,
          updatedAt: true,
        },
      });
    });
  }

  async getInternalApplication(
    applicationId: string,
    organizationId?: string,
  ) {
    const application = await this.prisma.application.findFirst({
      where: {
        id: applicationId,
        ...(organizationId ? { organizationId } : {}),
      },
      select: {
        id: true,
        organizationId: true,
        jobId: true,
        identityUserId: true,
        status: true,
        currentStageId: true,
        assignedRecruiterId: true,
      },
    });

    if (!application) {
      throw new NotFoundException("Application not found");
    }

    return application;
  }

  async getAssignedApplicationIdsForRecruiter(
    organizationId: string,
    recruiterId: string,
  ): Promise<string[]> {
    const rows = await this.prisma.application.findMany({
      where: {
        organizationId,
        assignedRecruiterId: recruiterId,
        status: { not: ApplicationStatus.DRAFT },
      },
      select: { id: true },
    });
    return rows.map((r) => r.id);
  }

  async getAssignedJobIdsForRecruiter(
    organizationId: string,
    recruiterId: string,
  ): Promise<string[]> {
    const rows = await this.prisma.application.findMany({
      where: {
        organizationId,
        assignedRecruiterId: recruiterId,
        status: { not: ApplicationStatus.DRAFT },
      },
      select: { jobId: true },
      distinct: ["jobId"],
    });
    return rows.map((r) => r.jobId);
  }

  async assignRecruiter(
    accessToken: string,
    applicationId: string,
    recruiterId: string | null,
  ) {
    const organization =
      await this.organizationClient.getMyOrganization(accessToken);

    if (organization.membership?.role === "RECRUITER") {
      throw new ForbiddenException(
        "Recruiters are not permitted to assign applications",
      );
    }

    const existing = await this.prisma.application.findFirst({
      where: {
        id: applicationId,
        organizationId: organization.id,
        status: { not: ApplicationStatus.DRAFT },
      },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException("Application not found");
    }

    return this.prisma.application.update({
      where: { id: existing.id },
      data: { assignedRecruiterId: recruiterId },
      select: {
        id: true,
        assignedRecruiterId: true,
      },
    });
  }

  async getApplicationsForJob(
    accessToken: string,
    jobId: string,
    userId?: string,
  ) {
    const organization =
      await this.organizationClient.getMyOrganization(accessToken);
    const isRecruiter = organization.membership?.role === "RECRUITER";

    const applications = await this.prisma.application.findMany({
      where: {
        jobId,
        organizationId: organization.id,
        ...(isRecruiter && userId ? { assignedRecruiterId: userId } : {}),
        status: {
          not: ApplicationStatus.DRAFT,
        },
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

    if (applications.length === 0) {
      return [];
    }

    const profileIds = Array.from(
      new Set(applications.map((app) => app.candidateProfileId)),
    );
    const userIds = Array.from(
      new Set(applications.map((app) => app.identityUserId)),
    );

    const [profiles, users] = await Promise.all([
      this.candidateClient.getProfilesBatch(profileIds),
      this.identityClient.getUsersBatch(userIds),
    ]);

    const profileMap = new Map(
      profiles.map((p) => [p.candidateProfileId, p]),
    );
    const userMap = new Map(users.map((u) => [u.id, u]));

    return applications.map((app) => {
      const profile = profileMap.get(app.candidateProfileId);
      const user = userMap.get(app.identityUserId);

      return {
        ...app,
        firstName: user?.firstName ?? null,
        lastName: user?.lastName ?? null,
        email: user?.email ?? null,
        headline: profile?.headline ?? null,
        location: profile?.location ?? null,
        professionalSummary: profile?.professionalSummary ?? null,
        skills: profile?.skills ?? [],
        experience: profile?.experience ?? [],
        education: profile?.education ?? [],
        certifications: profile?.certifications ?? [],
      };
    });
  }

  async getApplicationForRecruiter(
    accessToken: string,
    applicationId: string,
    userId?: string,
  ) {
    const organization =
      await this.organizationClient.getMyOrganization(accessToken);
    const isRecruiter = organization.membership?.role === "RECRUITER";

    const application = await this.prisma.application.findFirst({
      where: {
        id: applicationId,
        organizationId: organization.id,
        ...(isRecruiter && userId ? { assignedRecruiterId: userId } : {}),
        status: {
          not: ApplicationStatus.DRAFT,
        },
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
        statusHistory: {
          orderBy: {
            createdAt: "asc",
          },
        },
      },
    });

    if (!application) {
      throw new NotFoundException("Application not found");
    }

    const [profiles, users] = await Promise.all([
      this.candidateClient.getProfilesBatch([application.candidateProfileId]),
      this.identityClient.getUsersBatch([application.identityUserId]),
    ]);

    const profile = profiles.find(
      (p) => p.candidateProfileId === application.candidateProfileId,
    );
    const user = users.find((u) => u.id === application.identityUserId);

    return {
      ...application,
      firstName: user?.firstName ?? null,
      lastName: user?.lastName ?? null,
      email: user?.email ?? null,
      headline: profile?.headline ?? null,
      location: profile?.location ?? null,
      professionalSummary: profile?.professionalSummary ?? null,
      skills: profile?.skills ?? [],
      experience: profile?.experience ?? [],
      education: profile?.education ?? [],
      certifications: profile?.certifications ?? [],
    };
  }

  async getApplicationResumeDownloadUrl(
    accessToken: string,
    applicationId: string,
    userId?: string,
  ) {
    const organization =
      await this.organizationClient.getMyOrganization(accessToken);
    const isRecruiter = organization.membership?.role === "RECRUITER";

    const application = await this.prisma.application.findFirst({
      where: {
        id: applicationId,
        organizationId: organization.id,
        ...(isRecruiter && userId ? { assignedRecruiterId: userId } : {}),
        status: {
          not: ApplicationStatus.DRAFT,
        },
      },
      select: {
        id: true,
        resumeFileName: true,
        resumeStorageKey: true,
        resumeStorageVersionId: true,
      },
    });

    if (!application) {
      throw new NotFoundException("Application not found");
    }

    if (
      !application.resumeStorageKey ||
      !application.resumeStorageVersionId
    ) {
      throw new NotFoundException(
        "No resume is attached to this application",
      );
    }

    const { downloadUrl, expiresAt } =
      await this.candidateClient.generateInternalDownloadUrl(
        application.resumeStorageKey,
        application.resumeStorageVersionId,
      );

    return {
      downloadUrl,
      expiresAt,
      fileName: application.resumeFileName ?? "resume.pdf",
    };
  }

  private validateScreeningAnswersForSubmission(
    questions: JobScreeningQuestion[],
    answers: Array<{
      questionId: string;
      answerText: string | null;
      selectedOptionIds: string[];
    }>,
  ): void {
    const questionMap = new Map(questions.map((q) => [q.id, q]));
    const answerMap = new Map(answers.map((a) => [a.questionId, a]));

    for (const answer of answers) {
      if (!questionMap.has(answer.questionId)) {
        throw new BadRequestException(
          `Invalid screening question ID: ${answer.questionId}`,
        );
      }
    }

    for (const question of questions) {
      const answer = answerMap.get(question.id);
      const validOptionIds = new Set(question.options.map((o) => o.id));

      if (answer) {
        for (const optId of answer.selectedOptionIds) {
          if (!validOptionIds.has(optId)) {
            throw new BadRequestException(
              `Invalid option ID "${optId}" for question "${question.question}"`,
            );
          }
        }
      }

      const hasText = Boolean(answer?.answerText?.trim());
      const hasOptions = (answer?.selectedOptionIds.length ?? 0) > 0;
      const isAnswered =
        question.type === "SINGLE_CHOICE" || question.type === "MULTIPLE_CHOICE"
          ? hasOptions
          : hasText;

      if (question.isRequired && !isAnswered) {
        throw new BadRequestException(
          `Missing required answer for question: "${question.question}"`,
        );
      }

      if (!isAnswered) {
        continue;
      }

      if (question.type === "NUMBER") {
        const num = Number(answer?.answerText?.trim());
        if (Number.isNaN(num)) {
          throw new BadRequestException(
            `Answer for "${question.question}" must be a valid number`,
          );
        }
      } else if (question.type === "YES_NO") {
        const val = answer?.answerText?.trim().toUpperCase();
        if (val !== "YES" && val !== "NO") {
          throw new BadRequestException(
            `Answer for "${question.question}" must be YES or NO`,
          );
        }
      } else if (
        question.type === "SINGLE_CHOICE" &&
        (answer?.selectedOptionIds.length ?? 0) !== 1
      ) {
        throw new BadRequestException(
          `Question "${question.question}" requires exactly one selected option`,
        );
      }
    }
  }
}
