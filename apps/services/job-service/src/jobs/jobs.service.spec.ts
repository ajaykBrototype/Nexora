import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../database/prisma.service.js';
import { JobsService } from './jobs.service.js';

describe('JobsService', () => {
  const orgId = 'org-123';
  const jobId = 'job-123';

  let jobsService: JobsService;
  let prisma: {
    job: {
      findFirst: ReturnType<typeof vi.fn>;
    };
  };

  beforeEach(() => {
    prisma = {
      job: {
        findFirst: vi.fn(),
      },
    };
    jobsService = new JobsService(prisma as unknown as PrismaService);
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
