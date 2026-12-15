
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { JobStatus, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../database/prisma.service.js';
import { CreateJobDto } from './dto/create-job.dto.js';
import { JobQueryDto } from './dto/job-query.dto.js';
import { PublicJobQueryDto } from './dto/public-job-query.dto.js';
import { UpdateJobDto } from './dto/update-job.dto.js';

@Injectable()
export class JobsService {
  constructor(private readonly prisma: PrismaService) {}

  private generateSlug(title: string): string {
    return title
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  }

  private async generateUniqueSlug(
    organizationId: string,
    title: string,
  ): Promise<string> {
    const baseSlug = this.generateSlug(title);

    if (!baseSlug) {
      throw new BadRequestException('Unable to generate job slug');
    }

    let slug = baseSlug;
    let counter = 1;

    while (
      await this.prisma.job.findUnique({
        where: {
          organizationId_slug: {
            organizationId,
            slug,
          },
        },
        select: { id: true },
      })
    ) {
      counter++;
      slug = `${baseSlug}-${counter}`;
    }

    return slug;
  }

  async create(
    dto: CreateJobDto,
    organizationId: string,
    createdBy: string,
  ) {
    const category = await this.prisma.jobCategory.findFirst({
      where: {
        id: dto.categoryId,
        isActive: true,
      },
      select: { id: true },
    });

    if (!category) {
      throw new NotFoundException(
        'Job category not found or inactive',
      );
    }

    if (
      dto.minSalary !== undefined &&
      dto.maxSalary !== undefined &&
      dto.minSalary > dto.maxSalary
    ) {
      throw new BadRequestException(
        'Minimum salary cannot exceed maximum salary',
      );
    }

    if (
      dto.minExperience !== undefined &&
      dto.maxExperience !== undefined &&
      dto.minExperience > dto.maxExperience
    ) {
      throw new BadRequestException(
        'Minimum experience cannot exceed maximum experience',
      );
    }

    for (const question of dto.screeningQuestions ?? []) {
      const choiceQuestion =
        question.type === 'SINGLE_CHOICE' ||
        question.type === 'MULTIPLE_CHOICE';

      if (
        choiceQuestion &&
        (!question.options || question.options.length === 0)
      ) {
        throw new BadRequestException(
          `Screening question "${question.question}" requires options`,
        );
      }
    }

    const slug = await this.generateUniqueSlug(
      organizationId,
      dto.title,
    );

    return this.prisma.$transaction(async (tx) => {
      return tx.job.create({
        data: {
          organizationId,
          createdBy,
          category: {
            connect: { id: category.id },
          },

          title: dto.title,
          slug,
          summary: dto.summary,
          description: dto.description,
          department: dto.department,

          employmentType: dto.employmentType,
          workMode: dto.workMode,
          experienceLevel: dto.experienceLevel,

          minExperience: dto.minExperience,
          maxExperience: dto.maxExperience,
          numberOfOpenings: dto.numberOfOpenings,

          minSalary: dto.minSalary,
          maxSalary: dto.maxSalary,
          currency: dto.currency ?? 'INR',
          salaryPeriod: dto.salaryPeriod,
          isSalaryVisible: dto.isSalaryVisible ?? true,

          roleOverview: dto.roleOverview,
          expectedOutcomes: dto.expectedOutcomes,

          applicationDeadline: dto.applicationDeadline
            ? new Date(dto.applicationDeadline)
            : undefined,

          maxApplications: dto.maxApplications,
          allowApplications: dto.allowApplications ?? true,

          status: JobStatus.DRAFT,

          locations: {
            create: dto.locations.map((location) => ({
              city: location.city,
            })),
          },

          ...(dto.skills?.length && {
            skills: {
              create: dto.skills.map((skill) => ({
                name: skill.name,
                requirementType: skill.requirementType,
                proficiency: skill.proficiency,
              })),
            },
          }),

          ...(dto.responsibilities?.length && {
            responsibilities: {
              create: dto.responsibilities.map(
                (responsibility, index) => ({
                  description: responsibility.description,
                  sortOrder: responsibility.sortOrder ?? index,
                }),
              ),
            },
          }),

          ...(dto.qualifications?.length && {
            qualifications: {
              create: dto.qualifications.map(
                (qualification, index) => ({
                  type: qualification.type,
                  title: qualification.title,
                  description: qualification.description,
                  sortOrder: qualification.sortOrder ?? index,
                }),
              ),
            },
          }),

          ...(dto.benefits?.length && {
            benefits: {
              create: dto.benefits.map((benefit, index) => ({
                name: benefit.name,
                sortOrder: benefit.sortOrder ?? index,
              })),
            },
          }),

          ...(dto.hiringStages?.length && {
            hiringStages: {
              create: dto.hiringStages.map((stage, index) => ({
                name: stage.name,
                description: stage.description,
                sortOrder: stage.sortOrder ?? index,
              })),
            },
          }),

          ...(dto.screeningQuestions?.length && {
            screeningQuestions: {
              create: dto.screeningQuestions.map(
                (question, index) => ({
                  question: question.question,
                  description: question.description,
                  type: question.type,
                  isRequired: question.isRequired ?? false,
                  sortOrder: question.sortOrder ?? index,

                  ...(question.options?.length && {
                    options: {
                      create: question.options.map(
                        (option, optionIndex) => ({
                          label: option.label,
                          value: option.value,
                          sortOrder:
                            option.sortOrder ?? optionIndex,
                        }),
                      ),
                    },
                  }),
                }),
              ),
            },
          }),
        },
        include: {
          category: true,
          locations: true,
          skills: true,
          responsibilities: true,
          qualifications: true,
          benefits: true,
          hiringStages: true,
          screeningQuestions: {
            include: {
              options: true,
            },
          },
        },
      });
    });
  }

  async findCompanyJobs(
    organizationId: string,
    query: JobQueryDto,
    allowedJobIds?: string[],
  ) {
    if (allowedJobIds && allowedJobIds.length === 0) {
      const page = query.page ?? 1;
      const limit = query.limit ?? 10;
      return {
        data: [],
        meta: {
          total: 0,
          page,
          limit,
          totalPages: 0,
        },
      };
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: Prisma.JobWhereInput = {
      organizationId,
      ...(allowedJobIds ? { id: { in: allowedJobIds } } : {}),
    };

    if (query.status) {
      where.status = query.status;
    }

    if (query.categoryId) {
      where.categoryId = query.categoryId;
    }

    if (query.employmentType) {
      where.employmentType = query.employmentType;
    }

    if (query.search?.trim()) {
      const searchTerm = query.search.trim();
      where.OR = [
        { title: { contains: searchTerm, mode: 'insensitive' } },
        { summary: { contains: searchTerm, mode: 'insensitive' } },
      ];
    }

    const orderBy: Prisma.JobOrderByWithRelationInput = {
      createdAt: query.sortBy === 'oldest' ? 'asc' : 'desc',
    };

    const [total, data] = await Promise.all([
      this.prisma.job.count({ where }),
      this.prisma.job.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          category: true,
          locations: true,
          skills: true,
        },
      }),
    ]);

    return {
      data,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  async findCompanyJobById(
    organizationId: string,
    jobId: string,
    allowedJobIds?: string[],
  ) {
    if (allowedJobIds && !allowedJobIds.includes(jobId)) {
      throw new NotFoundException('Job not found');
    }

    const job = await this.prisma.job.findFirst({
      where: {
        id: jobId,
        organizationId,
      },
      include: {
        category: true,
        locations: true,
        skills: true,
        responsibilities: { orderBy: { sortOrder: 'asc' } },
        qualifications: { orderBy: { sortOrder: 'asc' } },
        benefits: { orderBy: { sortOrder: 'asc' } },
        hiringStages: { orderBy: { sortOrder: 'asc' } },
        screeningQuestions: {
          orderBy: { sortOrder: 'asc' },
          include: {
            options: { orderBy: { sortOrder: 'asc' } },
          },
        },
      },
    });

    if (!job) {
      throw new NotFoundException('Job not found');
    }

    return job;
  }

  async updateJob(organizationId: string, jobId: string, dto: UpdateJobDto) {
    const existing = await this.prisma.job.findFirst({
      where: { id: jobId, organizationId },
    });

    if (!existing) {
      throw new NotFoundException('Job not found');
    }

    const nextMinExp = dto.minExperience ?? existing.minExperience;
    const nextMaxExp = dto.maxExperience ?? existing.maxExperience;
    if (
      nextMinExp !== null &&
      nextMaxExp !== null &&
      nextMinExp !== undefined &&
      nextMaxExp !== undefined &&
      nextMinExp > nextMaxExp
    ) {
      throw new BadRequestException(
        'Minimum experience cannot be greater than maximum experience',
      );
    }

    const nextMinSal =
      dto.minSalary !== undefined
        ? dto.minSalary
        : existing.minSalary !== null
          ? Number(existing.minSalary)
          : null;
    const nextMaxSal =
      dto.maxSalary !== undefined
        ? dto.maxSalary
        : existing.maxSalary !== null
          ? Number(existing.maxSalary)
          : null;
    if (
      nextMinSal !== null &&
      nextMaxSal !== null &&
      nextMinSal > nextMaxSal
    ) {
      throw new BadRequestException(
        'Minimum salary cannot be greater than maximum salary',
      );
    }

    if (dto.categoryId) {
      const category = await this.prisma.jobCategory.findFirst({
        where: { id: dto.categoryId, isActive: true },
        select: { id: true },
      });
      if (!category) {
        throw new NotFoundException('Job category not found or inactive');
      }
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.locations) {
        await tx.jobLocation.deleteMany({ where: { jobId } });
      }
      if (dto.skills) {
        await tx.jobSkill.deleteMany({ where: { jobId } });
      }
      if (dto.responsibilities) {
        await tx.jobResponsibility.deleteMany({ where: { jobId } });
      }
      if (dto.qualifications) {
        await tx.jobQualification.deleteMany({ where: { jobId } });
      }
      if (dto.benefits) {
        await tx.jobBenefit.deleteMany({ where: { jobId } });
      }
      if (dto.hiringStages) {
        await tx.jobHiringStage.deleteMany({ where: { jobId } });
      }
      if (dto.screeningQuestions) {
        await tx.jobScreeningQuestion.deleteMany({ where: { jobId } });
      }

      return tx.job.update({
        where: { id: jobId },
        data: {
          ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId } : {}),
          ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
          ...(dto.summary !== undefined ? { summary: dto.summary.trim() } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description.trim() }
            : {}),
          ...(dto.department !== undefined
            ? { department: dto.department.trim() || null }
            : {}),
          ...(dto.employmentType !== undefined
            ? { employmentType: dto.employmentType }
            : {}),
          ...(dto.workMode !== undefined ? { workMode: dto.workMode } : {}),
          ...(dto.experienceLevel !== undefined
            ? { experienceLevel: dto.experienceLevel }
            : {}),
          ...(dto.minExperience !== undefined
            ? { minExperience: dto.minExperience }
            : {}),
          ...(dto.maxExperience !== undefined
            ? { maxExperience: dto.maxExperience }
            : {}),
          ...(dto.numberOfOpenings !== undefined
            ? { numberOfOpenings: dto.numberOfOpenings }
            : {}),
          ...(dto.minSalary !== undefined ? { minSalary: dto.minSalary } : {}),
          ...(dto.maxSalary !== undefined ? { maxSalary: dto.maxSalary } : {}),
          ...(dto.currency !== undefined ? { currency: dto.currency } : {}),
          ...(dto.salaryPeriod !== undefined
            ? { salaryPeriod: dto.salaryPeriod }
            : {}),
          ...(dto.isSalaryVisible !== undefined
            ? { isSalaryVisible: dto.isSalaryVisible }
            : {}),
          ...(dto.roleOverview !== undefined
            ? { roleOverview: dto.roleOverview.trim() || null }
            : {}),
          ...(dto.expectedOutcomes !== undefined
            ? { expectedOutcomes: dto.expectedOutcomes.trim() || null }
            : {}),
          ...(dto.applicationDeadline !== undefined
            ? {
                applicationDeadline: dto.applicationDeadline
                  ? new Date(dto.applicationDeadline)
                  : null,
              }
            : {}),
          ...(dto.maxApplications !== undefined
            ? { maxApplications: dto.maxApplications }
            : {}),
          ...(dto.allowApplications !== undefined
            ? { allowApplications: dto.allowApplications }
            : {}),
          ...(dto.locations
            ? {
                locations: {
                  create: dto.locations.map((loc) => ({ city: loc.city.trim() })),
                },
              }
            : {}),
          ...(dto.skills
            ? {
                skills: {
                  create: dto.skills.map((s) => ({
                    name: s.name.trim(),
                    requirementType: s.requirementType,
                    proficiency: s.proficiency,
                  })),
                },
              }
            : {}),
          ...(dto.responsibilities
            ? {
                responsibilities: {
                  create: dto.responsibilities.map((r, idx) => ({
                    description: r.description.trim(),
                    sortOrder: r.sortOrder ?? idx,
                  })),
                },
              }
            : {}),
          ...(dto.qualifications
            ? {
                qualifications: {
                  create: dto.qualifications.map((q, idx) => ({
                    type: q.type,
                    title: q.title.trim(),
                    description: q.description?.trim(),
                    sortOrder: q.sortOrder ?? idx,
                  })),
                },
              }
            : {}),
          ...(dto.benefits
            ? {
                benefits: {
                  create: dto.benefits.map((b, idx) => ({
                    name: b.name.trim(),
                    sortOrder: b.sortOrder ?? idx,
                  })),
                },
              }
            : {}),
          ...(dto.hiringStages
            ? {
                hiringStages: {
                  create: dto.hiringStages.map((s, idx) => ({
                    name: s.name.trim(),
                    description: s.description?.trim(),
                    sortOrder: s.sortOrder ?? idx,
                  })),
                },
              }
            : {}),
          ...(dto.screeningQuestions
            ? {
                screeningQuestions: {
                  create: dto.screeningQuestions.map((q, idx) => ({
                    question: q.question.trim(),
                    description: q.description?.trim(),
                    type: q.type,
                    isRequired: q.isRequired ?? true,
                    sortOrder: q.sortOrder ?? idx,
                    ...(q.options?.length
                      ? {
                          options: {
                            create: q.options.map((opt, optIdx) => ({
                              label: opt.label.trim(),
                              value: opt.value.trim(),
                              sortOrder: opt.sortOrder ?? optIdx,
                            })),
                          },
                        }
                      : {}),
                  })),
                },
              }
            : {}),
        },
        include: {
          category: true,
          locations: true,
          skills: true,
          responsibilities: { orderBy: { sortOrder: 'asc' } },
          qualifications: { orderBy: { sortOrder: 'asc' } },
          benefits: { orderBy: { sortOrder: 'asc' } },
          hiringStages: { orderBy: { sortOrder: 'asc' } },
          screeningQuestions: {
            orderBy: { sortOrder: 'asc' },
            include: { options: { orderBy: { sortOrder: 'asc' } } },
          },
        },
      });
    });
  }

  async publishJob(organizationId: string, jobId: string) {
    const job = await this.prisma.job.findFirst({
      where: { id: jobId, organizationId },
      include: { locations: true },
    });

    if (!job) {
      throw new NotFoundException('Job not found');
    }

    if (
      job.status !== JobStatus.DRAFT &&
      job.status !== JobStatus.PAUSED
    ) {
      throw new BadRequestException(
        `Cannot publish job from status '${job.status}'. Only DRAFT or PAUSED jobs can be published.`,
      );
    }

    if (!job.title?.trim() || !job.summary?.trim() || !job.description?.trim()) {
      throw new BadRequestException(
        'Job must have title, summary, and description before publishing',
      );
    }

    if (!job.locations || job.locations.length === 0) {
      throw new BadRequestException(
        'Job must have at least one location before publishing',
      );
    }

    if (
      job.applicationDeadline &&
      new Date(job.applicationDeadline).getTime() <= Date.now()
    ) {
      throw new BadRequestException(
        'Cannot publish a job with an application deadline in the past',
      );
    }

    return this.prisma.job.update({
      where: { id: jobId },
      data: {
        status: JobStatus.PUBLISHED,
        publishedAt: job.publishedAt ?? new Date(),
      },
      include: {
        category: true,
        locations: true,
        skills: true,
      },
    });
  }

  async pauseJob(organizationId: string, jobId: string) {
    const job = await this.prisma.job.findFirst({
      where: { id: jobId, organizationId },
    });

    if (!job) {
      throw new NotFoundException('Job not found');
    }

    if (job.status !== JobStatus.PUBLISHED) {
      throw new BadRequestException(
        `Cannot pause job from status '${job.status}'. Only PUBLISHED jobs can be paused.`,
      );
    }

    return this.prisma.job.update({
      where: { id: jobId },
      data: {
        status: JobStatus.PAUSED,
      },
      include: {
        category: true,
        locations: true,
        skills: true,
      },
    });
  }

  async deleteJob(organizationId: string, jobId: string) {
    const job = await this.prisma.job.findFirst({
      where: { id: jobId, organizationId },
    });

    if (!job) {
      throw new NotFoundException('Job not found');
    }

    await this.prisma.job.delete({
      where: { id: jobId },
    });

    return { deleted: true, id: jobId };
  }

  async findPublicJobs(query: PublicJobQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;
    const now = new Date();

    const andConditions: Prisma.JobWhereInput[] = [
      { status: JobStatus.PUBLISHED },
      { allowApplications: true },
      {
        OR: [
          { applicationDeadline: null },
          { applicationDeadline: { gt: now } },
        ],
      },
    ];

    if (query.categoryId) {
      andConditions.push({ categoryId: query.categoryId });
    }
    if (query.employmentType) {
      andConditions.push({ employmentType: query.employmentType });
    }
    if (query.workMode) {
      andConditions.push({ workMode: query.workMode });
    }
    if (query.experienceLevel) {
      andConditions.push({ experienceLevel: query.experienceLevel });
    }
    if (query.location?.trim()) {
      andConditions.push({
        locations: {
          some: {
            city: { contains: query.location.trim(), mode: 'insensitive' },
          },
        },
      });
    }
    if (query.search?.trim()) {
      const term = query.search.trim();
      andConditions.push({
        OR: [
          { title: { contains: term, mode: 'insensitive' } },
          { summary: { contains: term, mode: 'insensitive' } },
          { description: { contains: term, mode: 'insensitive' } },
        ],
      });
    }

    const where: Prisma.JobWhereInput = { AND: andConditions };
    const orderBy: Prisma.JobOrderByWithRelationInput = {
      publishedAt: query.sortBy === 'oldest' ? 'asc' : 'desc',
    };

    const [total, data] = await Promise.all([
      this.prisma.job.count({ where }),
      this.prisma.job.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          category: true,
          locations: true,
          skills: true,
        },
      }),
    ]);

    return {
      data: data.map((job) => ({
        ...job,
        minSalary: job.isSalaryVisible ? job.minSalary : null,
        maxSalary: job.isSalaryVisible ? job.maxSalary : null,
      })),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  async getInternalJobStages(jobId: string, organizationId?: string) {
    const job = await this.prisma.job.findFirst({
      where: {
        id: jobId,
        ...(organizationId ? { organizationId } : {}),
      },
      select: {
        id: true,
        organizationId: true,
        status: true,
        hiringStages: {
          select: {
            id: true,
            name: true,
            sortOrder: true,
          },
          orderBy: { sortOrder: 'asc' },
        },
      },
    });

    if (!job) {
      throw new NotFoundException('Job not found');
    }

    return job;
  }

  async findPublicJobById(jobId: string) {
    const now = new Date();
    const job = await this.prisma.job.findFirst({
      where: {
        id: jobId,
        status: JobStatus.PUBLISHED,
        allowApplications: true,
        OR: [
          { applicationDeadline: null },
          { applicationDeadline: { gt: now } },
        ],
      },
      include: {
        category: true,
        locations: true,
        skills: true,
        responsibilities: { orderBy: { sortOrder: 'asc' } },
        qualifications: { orderBy: { sortOrder: 'asc' } },
        benefits: { orderBy: { sortOrder: 'asc' } },
        hiringStages: { orderBy: { sortOrder: 'asc' } },
        screeningQuestions: {
          orderBy: { sortOrder: 'asc' },
          include: { options: { orderBy: { sortOrder: 'asc' } } },
        },
      },
    });

    if (!job) {
      throw new NotFoundException('Published job not found');
    }

    return {
      ...job,
      minSalary: job.isSalaryVisible ? job.minSalary : null,
      maxSalary: job.isSalaryVisible ? job.maxSalary : null,
    };
  }
}
