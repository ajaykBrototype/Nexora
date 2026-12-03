
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { JobStatus } from '../generated/prisma/client.js';
import { PrismaService } from '../database/prisma.service.js';
import { CreateJobDto } from './dto/create-job.dto.js';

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
}
