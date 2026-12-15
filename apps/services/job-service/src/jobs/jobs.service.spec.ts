import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CategoriesService } from '../categories/categories.service.js';
import type { PrismaService } from '../database/prisma.service.js';
import type { CreateJobDto } from './dto/create-job.dto.js';
import type { UpdateJobDto } from './dto/update-job.dto.js';
import { JobsService } from './jobs.service.js';

describe('JobsService', () => {
  let jobsService: JobsService;
  let categoriesService: CategoriesService;
  let prisma: {
    jobCategory: {
      findFirst: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
    job: {
      findUnique: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
      deleteMany: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
  };
  let tx: {
    job: {
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      findUniqueOrThrow: ReturnType<typeof vi.fn>;
    };
  };

  const orgId = 'org-111';
  const userId = 'user-111';
  const jobId = 'job-111';
  const activeCatId = 'cat-active';
  const inactiveCatId = 'cat-inactive';
  const missingCatId = 'cat-missing';

  beforeEach(() => {
    tx = {
      job: {
        create: vi.fn().mockResolvedValue({ id: jobId }),
        update: vi.fn().mockResolvedValue({ id: jobId }),
        findUniqueOrThrow: vi.fn().mockResolvedValue({ id: jobId }),
      },
    };

    prisma = {
      jobCategory: {
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      job: {
        findUnique: vi.fn().mockResolvedValue(null),
        findFirst: vi.fn(),
        update: vi.fn().mockResolvedValue({ id: jobId, status: 'PUBLISHED' }),
        updateMany: vi.fn(),
        deleteMany: vi.fn(),
      },
      $transaction: vi.fn(async (cb: (client: typeof tx) => Promise<unknown>) =>
        cb(tx),
      ),
    };

    jobsService = new JobsService(prisma as unknown as PrismaService);
    categoriesService = new CategoriesService(
      prisma as unknown as PrismaService,
    );
  });

  it('1. creates a job successfully when the category is active', async () => {
    prisma.jobCategory.findFirst.mockResolvedValue({ id: activeCatId });

    const dto = {
      title: 'Backend Engineer',
      categoryId: activeCatId,
      summary: 'Build scalable APIs',
      description: 'Detailed backend engineering role description.',
      employmentType: 'FULL_TIME',
      workMode: 'HYBRID',
      experienceLevel: 'MID_LEVEL',
      numberOfOpenings: 2,
      locations: [{ city: 'Bengaluru' }],
    } as CreateJobDto;

    const result = await jobsService.create(dto, orgId, userId);

    expect(tx.job.create).toHaveBeenCalled();
    expect(result).toEqual({ id: jobId });
  });

  it('2. rejects creating a job with an inactive category and does not create a job', async () => {
    prisma.jobCategory.findFirst.mockResolvedValue(null);

    const dto = {
      title: 'Backend Engineer',
      categoryId: inactiveCatId,
      summary: 'Build scalable APIs',
      description: 'Detailed backend engineering role description.',
      employmentType: 'FULL_TIME',
      workMode: 'HYBRID',
      experienceLevel: 'MID_LEVEL',
      numberOfOpenings: 1,
      locations: [{ city: 'Bengaluru' }],
    } as CreateJobDto;

    await expect(jobsService.create(dto, orgId, userId)).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(tx.job.create).not.toHaveBeenCalled();
  });

  it('3. rejects creating a job with a nonexistent category and does not create a job', async () => {
    prisma.jobCategory.findFirst.mockResolvedValue(null);

    const dto = {
      title: 'Backend Engineer',
      categoryId: missingCatId,
      summary: 'Build scalable APIs',
      description: 'Detailed backend engineering role description.',
      employmentType: 'FULL_TIME',
      workMode: 'HYBRID',
      experienceLevel: 'MID_LEVEL',
      numberOfOpenings: 1,
      locations: [{ city: 'Bengaluru' }],
    } as CreateJobDto;

    await expect(jobsService.create(dto, orgId, userId)).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(tx.job.create).not.toHaveBeenCalled();
  });

  it('4. allows updating an existing job without changing its category even if that category is now inactive', async () => {
    prisma.job.findFirst.mockResolvedValue({
      id: jobId,
      organizationId: orgId,
      categoryId: inactiveCatId,
      minExperience: 2,
      maxExperience: 5,
      minSalary: null,
      maxSalary: null,
    });

    const dto: UpdateJobDto = {
      title: 'Updated Backend Engineer',
    };

    const result = await jobsService.updateJob(orgId, jobId, dto);

    expect(tx.job.update).toHaveBeenCalled();
    expect(result).toEqual({ id: jobId });
  });

  it('5. allows changing a job to another active category', async () => {
    prisma.job.findFirst.mockResolvedValue({
      id: jobId,
      organizationId: orgId,
      categoryId: inactiveCatId,
      minExperience: 2,
      maxExperience: 5,
      minSalary: null,
      maxSalary: null,
    });
    prisma.jobCategory.findFirst.mockResolvedValue({ id: activeCatId });

    const dto: UpdateJobDto = {
      categoryId: activeCatId,
    };

    const result = await jobsService.updateJob(orgId, jobId, dto);

    expect(tx.job.update).toHaveBeenCalled();
    expect(result).toEqual({ id: jobId });
  });

  it('6. rejects changing a job to an inactive category and does not update the job', async () => {
    prisma.job.findFirst.mockResolvedValue({
      id: jobId,
      organizationId: orgId,
      categoryId: activeCatId,
      minExperience: 2,
      maxExperience: 5,
      minSalary: null,
      maxSalary: null,
    });
    prisma.jobCategory.findFirst.mockResolvedValue(null);

    const dto: UpdateJobDto = {
      categoryId: inactiveCatId,
    };

    await expect(jobsService.updateJob(orgId, jobId, dto)).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(tx.job.update).not.toHaveBeenCalled();
  });

  it('7. deactivating a category does not unpublish, delete, or modify existing jobs', async () => {
    prisma.jobCategory.findUnique.mockResolvedValue({
      id: activeCatId,
      isActive: true,
    });
    prisma.jobCategory.update.mockResolvedValue({
      id: activeCatId,
      isActive: false,
    });

    await categoriesService.setActive(activeCatId, false);

    expect(prisma.jobCategory.update).toHaveBeenCalledWith({
      where: { id: activeCatId },
      data: { isActive: false },
    });
    expect(prisma.job.updateMany).not.toHaveBeenCalled();
    expect(prisma.job.deleteMany).not.toHaveBeenCalled();
  });

  it('8. rejects publishing a job whose applicationDeadline is in the past', async () => {
    prisma.job.findFirst.mockResolvedValue({
      id: jobId,
      organizationId: orgId,
      status: 'DRAFT',
      title: 'Backend Engineer',
      summary: 'Build scalable APIs',
      description: 'Detailed backend engineering role description.',
      applicationDeadline: new Date('2020-01-01T00:00:00.000Z'),
      locations: [{ id: 'loc-1', city: 'Bengaluru' }],
    });

    await expect(jobsService.publishJob(orgId, jobId)).rejects.toThrow(
      BadRequestException,
    );
    expect(prisma.job.update).not.toHaveBeenCalled();
  });

  it('9. publishes a job when applicationDeadline is in the future', async () => {
    prisma.job.findFirst.mockResolvedValue({
      id: jobId,
      organizationId: orgId,
      status: 'DRAFT',
      title: 'Backend Engineer',
      summary: 'Build scalable APIs',
      description: 'Detailed backend engineering role description.',
      applicationDeadline: new Date(Date.now() + 86_400_000),
      locations: [{ id: 'loc-1', city: 'Bengaluru' }],
    });

    const result = await jobsService.publishJob(orgId, jobId);

    expect(prisma.job.update).toHaveBeenCalled();
    expect(result).toEqual({ id: jobId, status: 'PUBLISHED' });
  });

  it('10. publishes a job when applicationDeadline is null', async () => {
    prisma.job.findFirst.mockResolvedValue({
      id: jobId,
      organizationId: orgId,
      status: 'DRAFT',
      title: 'Backend Engineer',
      summary: 'Build scalable APIs',
      description: 'Detailed backend engineering role description.',
      applicationDeadline: null,
      locations: [{ id: 'loc-1', city: 'Bengaluru' }],
    });

    const result = await jobsService.publishJob(orgId, jobId);

    expect(prisma.job.update).toHaveBeenCalled();
    expect(result).toEqual({ id: jobId, status: 'PUBLISHED' });
  });

  it('11. rejects publishing a job when applicationDeadline equals the current time', async () => {
    const now = new Date('2026-12-10T12:00:00.000Z');
    vi.useFakeTimers();
    vi.setSystemTime(now);

    try {
      prisma.job.findFirst.mockResolvedValue({
        id: jobId,
        organizationId: orgId,
        status: 'DRAFT',
        title: 'Backend Engineer',
        summary: 'Build scalable APIs',
        description: 'Detailed backend engineering role description.',
        applicationDeadline: now,
        locations: [{ id: 'loc-1', city: 'Bengaluru' }],
      });

      await expect(jobsService.publishJob(orgId, jobId)).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.job.update).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  describe('getInternalJobStages', () => {
    it('returns hiring stages for PUBLISHED, CLOSED, and PAUSED jobs scoped to organization', async () => {
      for (const status of ['PUBLISHED', 'CLOSED', 'PAUSED']) {
        const expected = {
          id: jobId,
          organizationId: orgId,
          status,
          hiringStages: [
            { id: 'stage-1', name: 'Resume Screening', sortOrder: 1 },
            { id: 'stage-2', name: 'Technical Interview', sortOrder: 2 },
          ],
        };
        prisma.job.findFirst.mockResolvedValueOnce(expected);

        const result = await jobsService.getInternalJobStages(jobId, orgId);

        expect(result).toEqual(expected);
        expect(prisma.job.findFirst).toHaveBeenCalledWith({
          where: { id: jobId, organizationId: orgId },
          select: {
            id: true,
            organizationId: true,
            status: true,
            hiringStages: {
              select: { id: true, name: true, sortOrder: true },
              orderBy: { sortOrder: 'asc' },
            },
          },
        });
      }
    });

    it('throws NotFoundException when job is not found or organization does not match', async () => {
      prisma.job.findFirst.mockResolvedValueOnce(null);

      await expect(
        jobsService.getInternalJobStages(jobId, 'other-org-id'),
      ).rejects.toThrow('Job not found');
    });
  });
});
