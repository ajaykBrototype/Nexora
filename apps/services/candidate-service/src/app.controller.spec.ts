import { describe, expect, it, vi } from 'vitest';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import type { PrismaService } from './database/prisma.service.js';

describe('AppController', () => {
  it('should return health status', async () => {
    const mockPrisma = {
      $queryRaw: vi.fn().mockResolvedValue([{ '?column?': 1 }]),
    } as unknown as PrismaService;
    const appService = new AppService(mockPrisma);
    const appController = new AppController(appService);

    const result = await appController.getHealth();

    expect(result.service).toBe('candidate-service');
    expect(result.status).toBe('ok');
    expect(result.database).toBe('connected');
    expect(typeof result.timestamp).toBe('string');
  });
});
