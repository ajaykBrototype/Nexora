import { GUARDS_METADATA } from '@nestjs/common/constants.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CategoriesController } from './categories.controller.js';
import { CategoriesService } from './categories.service.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { SuperAdminGuard } from '../common/guards/super-admin.guard.js';
import type { PrismaService } from '../database/prisma.service.js';

describe('CategoriesModule', () => {
  let prisma: {
    jobCategory: {
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
  };
  let service: CategoriesService;
  let controller: CategoriesController;

  beforeEach(() => {
    prisma = {
      jobCategory: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
    };
    service = new CategoriesService(prisma as unknown as PrismaService);
    controller = new CategoriesController(service);
  });

  it('applies JwtAuthGuard and SuperAdminGuard on findAllAdmin', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      CategoriesController.prototype.findAllAdmin,
    );
    expect(guards).toEqual([JwtAuthGuard, SuperAdminGuard]);
  });

  it('applies JwtAuthGuard and SuperAdminGuard on activate', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      CategoriesController.prototype.activate,
    );

    expect(guards).toEqual([JwtAuthGuard, SuperAdminGuard]);
  });

  it('findAllAdmin returns both active and inactive categories sorted by name', async () => {
    const allCategories = [
      { id: '1', name: 'Design', isActive: false },
      { id: '2', name: 'Engineering', isActive: true },
    ];
    prisma.jobCategory.findMany.mockResolvedValue(allCategories);

    const result = await controller.findAllAdmin();

    expect(result).toEqual(allCategories);
    expect(prisma.jobCategory.findMany).toHaveBeenCalledWith({
      orderBy: { name: 'asc' },
    });
  });

  it('findAll returns only active categories', async () => {
    const activeOnly = [{ id: '2', name: 'Engineering', isActive: true }];
    prisma.jobCategory.findMany.mockResolvedValue(activeOnly);

    const result = await controller.findAll();

    expect(result).toEqual(activeOnly);
    expect(prisma.jobCategory.findMany).toHaveBeenCalledWith({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  });

  it('preserves create, update, activate, and deactivate behavior', async () => {
    prisma.jobCategory.create.mockResolvedValue({ id: '1', name: 'AI' });
    await expect(
      controller.create({ name: 'AI', slug: 'ai' }),
    ).resolves.toEqual({ id: '1', name: 'AI' });

    prisma.jobCategory.findUnique.mockResolvedValue({ id: '1', name: 'AI' });
    prisma.jobCategory.update.mockResolvedValue({ id: '1', name: 'AI/ML' });
    await expect(
      controller.update('1', { name: 'AI/ML' }),
    ).resolves.toEqual({ id: '1', name: 'AI/ML' });

    await controller.activate('1');
    expect(prisma.jobCategory.update).toHaveBeenCalledWith({
      where: { id: '1' },
      data: { isActive: true },
    });

    await controller.deactivate('1');
    expect(prisma.jobCategory.update).toHaveBeenCalledWith({
      where: { id: '1' },
      data: { isActive: false },
    });
  });
});
