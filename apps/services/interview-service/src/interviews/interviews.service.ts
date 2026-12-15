import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../database/prisma.service.js";
import {
  InterviewMode,
  InterviewStatus,
  InterviewerRole,
} from "../generated/prisma/enums.js";
import { ApplicationClientService } from "../integrations/application-client.service.js";
import { OrganizationClientService } from "../integrations/organization-client.service.js";
import type { ListInterviewsQueryDto } from "./dto/list-interviews-query.dto.js";
import type { ScheduleInterviewDto } from "./dto/schedule-interview.dto.js";

@Injectable()
export class InterviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizationClient: OrganizationClientService,
    private readonly applicationClient: ApplicationClientService,
  ) {}

  async scheduleInterview(
    accessToken: string,
    user: { userId: string; accountType?: string },
    dto: ScheduleInterviewDto,
  ) {
    try {
      Intl.DateTimeFormat(undefined, { timeZone: dto.timezone });
    } catch {
      throw new BadRequestException(`Invalid IANA timezone: '${dto.timezone}'`);
    }

    if (dto.mode === InterviewMode.VIDEO && !dto.meetingLink?.trim()) {
      throw new BadRequestException(
        "Meeting link is required for VIDEO interviews",
      );
    }

    if (dto.mode === InterviewMode.ONSITE && !dto.location?.trim()) {
      throw new BadRequestException(
        "Location is required for ONSITE interviews",
      );
    }

    const uniqueInterviewers = Array.from(new Set(dto.interviewerUserIds));
    if (
      uniqueInterviewers.length === 0 ||
      uniqueInterviewers.length !== dto.interviewerUserIds.length
    ) {
      throw new BadRequestException(
        "interviewerUserIds must be a non-empty array of unique user IDs",
      );
    }

    const organization =
      await this.organizationClient.getMyOrganization(accessToken);
    const orgRole = organization.membership?.role;

    if (!orgRole || !["OWNER", "ADMIN", "RECRUITER"].includes(orgRole)) {
      throw new ForbiddenException(
        "You do not have permission to schedule interviews",
      );
    }

    const application = await this.applicationClient.getInternalApplication(
      dto.applicationId,
      organization.id,
    );

    if (application.status !== "INTERVIEW") {
      throw new BadRequestException(
        `Interview can only be scheduled for applications in 'INTERVIEW' status (current: '${application.status}')`,
      );
    }

    this.applicationClient.validateForScheduling(application, user, orgRole);

    const validation = await this.organizationClient.validateMembers(
      organization.id,
      uniqueInterviewers,
    );
    if (validation.invalidUserIds.length > 0) {
      throw new BadRequestException(
        `Invalid or inactive organization interviewers: ${validation.invalidUserIds.join(", ")}`,
      );
    }

    const scheduledAtUtc = new Date(dto.scheduledAt);
    if (Number.isNaN(scheduledAtUtc.getTime())) {
      throw new BadRequestException("Invalid scheduledAt datetime");
    }

    return this.prisma.$transaction(async (tx) => {
      const existingRound = await tx.interview.findFirst({
        where: {
          applicationId: dto.applicationId,
          roundNumber: dto.roundNumber,
        },
        select: { id: true },
      });

      if (existingRound) {
        throw new ConflictException(
          `Interview round ${dto.roundNumber} already exists for this application`,
        );
      }

      const created = await tx.interview.create({
        data: {
          applicationId: application.id,
          jobId: application.jobId,
          organizationId: organization.id,
          candidateUserId: application.identityUserId,
          stageId: application.currentStageId,
          roundName: dto.roundName.trim(),
          roundNumber: dto.roundNumber,
          roundType: dto.roundType,
          mode: dto.mode,
          status: InterviewStatus.SCHEDULED,
          scheduledAt: scheduledAtUtc,
          timezone: dto.timezone.trim(),
          durationMinutes: dto.durationMinutes,
          meetingLink: dto.meetingLink?.trim() || null,
          location: dto.location?.trim() || null,
          instructions: dto.instructions?.trim() || null,
          scheduledByUserId: user.userId,
        },
        select: { id: true },
      });

      await tx.interviewInterviewer.createMany({
        data: uniqueInterviewers.map((interviewerUserId, idx) => ({
          interviewId: created.id,
          interviewerUserId,
          role: idx === 0 ? InterviewerRole.LEAD : InterviewerRole.PANELIST,
        })),
      });

      return tx.interview.findUniqueOrThrow({
        where: { id: created.id },
        include: { interviewers: true },
      });
    });
  }

  private buildDateFilter(from?: string, to?: string) {
    if (!from && !to) return undefined;
    return {
      ...(from ? { gte: new Date(from) } : {}),
      ...(to ? { lte: new Date(to) } : {}),
    };
  }

  async listInterviews(
    accessToken: string,
    user: { userId: string },
    query: ListInterviewsQueryDto,
  ) {
    const organization =
      await this.organizationClient.getMyOrganization(accessToken);
    const orgRole = organization.membership?.role;

    if (!orgRole || !["OWNER", "ADMIN", "RECRUITER"].includes(orgRole)) {
      throw new ForbiddenException("Access denied");
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const scheduledAtFilter = this.buildDateFilter(query.from, query.to);

    const assignedApplicationIds =
      orgRole === "RECRUITER"
        ? await this.applicationClient.getAssignedApplicationIds(
            organization.id,
            user.userId,
          )
        : [];

    const where = {
      organizationId: organization.id,
      ...(query.status ? { status: query.status } : {}),
      ...(query.applicationId ? { applicationId: query.applicationId } : {}),
      ...(query.jobId ? { jobId: query.jobId } : {}),
      ...(scheduledAtFilter ? { scheduledAt: scheduledAtFilter } : {}),
      ...(orgRole === "RECRUITER"
        ? {
            OR: [
              { scheduledByUserId: user.userId },
              {
                interviewers: {
                  some: { interviewerUserId: user.userId },
                },
              },
              ...(assignedApplicationIds.length > 0
                ? [{ applicationId: { in: assignedApplicationIds } }]
                : []),
            ],
          }
        : {}),
    };

    const [data, total] = await Promise.all([
      this.prisma.interview.findMany({
        where,
        include: { interviewers: true },
        orderBy: { scheduledAt: "asc" },
        skip,
        take: limit,
      }),
      this.prisma.interview.count({ where }),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async listMyInterviews(
    accessToken: string,
    user: { userId: string },
    query: ListInterviewsQueryDto,
  ) {
    const organization =
      await this.organizationClient.getMyOrganization(accessToken);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const scheduledAtFilter = this.buildDateFilter(query.from, query.to);

    const where = {
      organizationId: organization.id,
      interviewers: {
        some: { interviewerUserId: user.userId },
      },
      ...(query.status ? { status: query.status } : {}),
      ...(query.applicationId ? { applicationId: query.applicationId } : {}),
      ...(query.jobId ? { jobId: query.jobId } : {}),
      ...(scheduledAtFilter ? { scheduledAt: scheduledAtFilter } : {}),
    };

    const [data, total] = await Promise.all([
      this.prisma.interview.findMany({
        where,
        include: { interviewers: true },
        orderBy: { scheduledAt: "asc" },
        skip,
        take: limit,
      }),
      this.prisma.interview.count({ where }),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async listCandidateInterviews(
    user: { userId: string },
    query: ListInterviewsQueryDto,
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where = {
      candidateUserId: user.userId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.applicationId ? { applicationId: query.applicationId } : {}),
    };

    const [data, total] = await Promise.all([
      this.prisma.interview.findMany({
        where,
        select: {
          id: true,
          applicationId: true,
          jobId: true,
          organizationId: true,
          stageId: true,
          roundName: true,
          roundNumber: true,
          roundType: true,
          mode: true,
          status: true,
          scheduledAt: true,
          timezone: true,
          durationMinutes: true,
          meetingLink: true,
          location: true,
          instructions: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { scheduledAt: "asc" },
        skip,
        take: limit,
      }),
      this.prisma.interview.count({ where }),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getInterviewById(
    accessToken: string,
    user: { userId: string; accountType?: string },
    id: string,
  ) {
    if (user.accountType === "CANDIDATE") {
      const interview = await this.prisma.interview.findFirst({
        where: { id, candidateUserId: user.userId },
        select: {
          id: true,
          applicationId: true,
          jobId: true,
          organizationId: true,
          stageId: true,
          roundName: true,
          roundNumber: true,
          roundType: true,
          mode: true,
          status: true,
          scheduledAt: true,
          timezone: true,
          durationMinutes: true,
          meetingLink: true,
          location: true,
          instructions: true,
          createdAt: true,
          updatedAt: true,
        },
      });
      if (!interview) {
        throw new NotFoundException("Interview not found");
      }
      return interview;
    }

    const organization =
      await this.organizationClient.getMyOrganization(accessToken);
    const orgRole = organization.membership?.role;

    const interview = await this.prisma.interview.findFirst({
      where: { id, organizationId: organization.id },
      include: {
        interviewers: true,
        feedbacks: true,
        scheduleHistory: { orderBy: { createdAt: "asc" } },
      },
    });

    if (!interview) {
      throw new NotFoundException("Interview not found");
    }

    if (orgRole === "RECRUITER") {
      const isInterviewer = interview.interviewers.some(
        (i) => i.interviewerUserId === user.userId,
      );
      if (interview.scheduledByUserId !== user.userId && !isInterviewer) {
        const application = await this.applicationClient.getInternalApplication(
          interview.applicationId,
          organization.id,
        );
        if (application.assignedRecruiterId !== user.userId) {
          throw new NotFoundException("Interview not found");
        }
      }
    }

    return interview;
  }
}
