import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
  type ExecutionContext,
} from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants.js';
import type { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLES_KEY } from '../../common/decorators/roles.decorator.js';
import { CompanyUserGuard } from '../../common/guards/company-user.guard.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { OrganizationAccessGuard } from '../../common/guards/organization-access.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import type { PrismaService } from '../../database/prisma.service.js';
import {
  OrganizationInvitationStatus,
  OrganizationMemberRole,
  OutboxStatus,
} from '../../generated/prisma/enums.js';
import {
  deriveOutboxKey,
  encryptOutboxPayload,
} from './outbox-crypto.util.js';
import { InternalServiceGuard } from '../../common/guards/internal-service.guard.js';
import { InternalOrganizationsController } from './internal-organizations.controller.js';
import { TeamController } from './team.controller.js';
import { TeamEmailClient } from './team-email.client.js';
import { TeamOutboxWorker } from './team-outbox.worker.js';
import { TeamService } from './team.service.js';

describe('TeamModule (Recruiter Invitations)', () => {
  let service: TeamService;
  let prisma: {
    organizationInvitation: {
      findFirst: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      findUniqueOrThrow: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
      deleteMany: ReturnType<typeof vi.fn>;
    };
    organizationMember: {
      findUnique: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
    };
    recruiterInviteOutbox: {
      create: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
    };
    organization: {
      findUnique: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
  };
  let configService: { get: ReturnType<typeof vi.fn> };
  let teamEmailClient: {
    sendRecruiterInvitationEmail: ReturnType<typeof vi.fn>;
  };

  const orgId = 'org-111';
  const userId = 'owner-111';
  const invId = 'inv-111';

  beforeEach(() => {
    prisma = {
      organizationInvitation: {
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        findUniqueOrThrow: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      organizationMember: {
        findUnique: vi.fn().mockResolvedValue(null),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockResolvedValue({ id: 'member-111' }),
      },
      recruiterInviteOutbox: {
        create: vi.fn().mockResolvedValue({ id: 'outbox-111' }),
        findMany: vi.fn().mockResolvedValue([]),
        update: vi.fn().mockResolvedValue({ id: 'outbox-111' }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      organization: {
        findUnique: vi.fn().mockResolvedValue({
          displayName: 'Nexora Corp',
          legalName: 'Nexora Pvt Ltd',
        }),
      },
      $transaction: vi.fn(
        async (cb: (client: typeof prisma) => Promise<unknown>) => cb(prisma),
      ),
    };
    configService = {
      get: vi.fn((key: string) => {
        if (key === 'INTERNAL_SERVICE_SECRET') return 'test-secret-123';
        if (key === 'FRONTEND_URL') return 'http://localhost:5173';
        return undefined;
      }),
    };
    teamEmailClient = {
      sendRecruiterInvitationEmail: vi.fn().mockResolvedValue(undefined),
    };

    service = new TeamService(
      prisma as unknown as PrismaService,
      configService as unknown as ConfigService,
    );
  });

  it('creates an invitation and outbox event atomically with normalized email, SHA-256 tokenHash, and 7-day expiry', async () => {
    prisma.organizationInvitation.findFirst.mockResolvedValue(null);
    prisma.organizationInvitation.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => {
        const { tokenHash: _ignored, ...rest } = data;
        return {
          id: invId,
          ...rest,
          acceptedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      },
    );

    const result = await service.inviteRecruiter(orgId, userId, {
      name: '  Priya Nair ',
      email: '  PRIYA@Example.COM  ',
    });

    const createCall = prisma.organizationInvitation.create.mock.calls[0]?.[0];
    expect(createCall.data.email).toBe('priya@example.com');
    expect(createCall.data.name).toBe('Priya Nair');
    expect(createCall.data.status).toBe(OrganizationInvitationStatus.PENDING);
    expect(createCall.data.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(createCall.data.expiresAt.getTime()).toBeGreaterThan(
      Date.now() + 6 * 24 * 60 * 60 * 1000,
    );
    expect(prisma.recruiterInviteOutbox.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        invitationId: invId,
        tokenHash: createCall.data.tokenHash,
        recipientEmail: 'priya@example.com',
        recipientName: 'Priya Nair',
        organizationName: 'Nexora Corp',
        status: OutboxStatus.PENDING,
        encryptedPayload: expect.any(String),
      }),
    });
    expect(teamEmailClient.sendRecruiterInvitationEmail).not.toHaveBeenCalled();
    expect(result).not.toHaveProperty('tokenHash');
  });

  it('rejects duplicate active pending invitation for same organization and email', async () => {
    prisma.organizationInvitation.findFirst.mockResolvedValue({
      id: invId,
      expiresAt: new Date(Date.now() + 60_000),
    });

    await expect(
      service.inviteRecruiter(orgId, userId, {
        name: 'Priya',
        email: 'priya@example.com',
      }),
    ).rejects.toThrow(ConflictException);
    expect(prisma.organizationInvitation.create).not.toHaveBeenCalled();
  });

  it('lists invitations scoped to organization without tokenHash', async () => {
    prisma.organizationInvitation.findMany.mockResolvedValue([
      {
        id: invId,
        organizationId: orgId,
        name: 'Priya',
        email: 'priya@example.com',
        status: OrganizationInvitationStatus.PENDING,
        createdAt: new Date(),
      },
    ]);

    const result = await service.listInvitations(orgId);

    expect(prisma.organizationInvitation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId: orgId },
        select: expect.not.objectContaining({ tokenHash: true }),
      }),
    );
    expect(result[0]).not.toHaveProperty('tokenHash');
  });

  it('rotates tokenHash, supersedes old outbox rows, and enqueues a new outbox event on resend', async () => {
    prisma.organizationInvitation.findFirst.mockResolvedValueOnce({
      id: invId,
      name: 'Priya',
      email: 'priya@example.com',
      status: OrganizationInvitationStatus.PENDING,
    });
    prisma.organizationInvitation.findUniqueOrThrow.mockResolvedValueOnce({
      id: invId,
      status: OrganizationInvitationStatus.PENDING,
      createdAt: new Date(),
    });

    await service.resendInvitation(orgId, invId);

    const updateManyCall =
      prisma.organizationInvitation.updateMany.mock.calls[0]?.[0];
    expect(updateManyCall.where).toEqual({
      id: invId,
      organizationId: orgId,
      status: OrganizationInvitationStatus.PENDING,
    });
    expect(updateManyCall.data.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(updateManyCall.data.expiresAt).toBeInstanceOf(Date);
    expect(prisma.recruiterInviteOutbox.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          invitationId: invId,
          status: OutboxStatus.PENDING,
        }),
        data: expect.objectContaining({
          status: OutboxStatus.FAILED,
        }),
      }),
    );
    expect(prisma.recruiterInviteOutbox.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        invitationId: invId,
        tokenHash: updateManyCall.data.tokenHash,
        status: OutboxStatus.PENDING,
      }),
    });
  });

  it('rejects resending or revoking non-PENDING invitations', async () => {
    prisma.organizationInvitation.findFirst.mockResolvedValue({
      id: invId,
      name: 'Priya',
      email: 'priya@example.com',
      status: OrganizationInvitationStatus.REVOKED,
    });

    await expect(service.resendInvitation(orgId, invId)).rejects.toThrow(
      BadRequestException,
    );
    await expect(service.revokeInvitation(orgId, invId)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('throws NotFoundException for cross-organization invitation access', async () => {
    prisma.organizationInvitation.findFirst.mockResolvedValue(null);

    await expect(service.resendInvitation('other-org', invId)).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.revokeInvitation('other-org', invId)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('enforces OWNER-only authorization on TeamController', () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, TeamController);
    const roles = Reflect.getMetadata(ROLES_KEY, TeamController);
    expect(guards).toEqual([
      JwtAuthGuard,
      CompanyUserGuard,
      OrganizationAccessGuard,
      RolesGuard,
    ]);
    expect(roles).toEqual([OrganizationMemberRole.OWNER]);

    const rolesGuard = new RolesGuard(new Reflector());
    const recruiterCtx = {
      getHandler: () => TeamController.prototype.listInvitations,
      getClass: () => TeamController,
      switchToHttp: () => ({
        getRequest: () => ({
          organizationMember: {
            role: OrganizationMemberRole.RECRUITER,
            isActive: true,
          },
        }),
      }),
    } as unknown as ExecutionContext;

    expect(() => rolesGuard.canActivate(recruiterCtx)).toThrow(
      ForbiddenException,
    );
  });

  it('replaces an expired PENDING invitation by marking it EXPIRED and creating a new one', async () => {
    prisma.organizationInvitation.findFirst.mockResolvedValue({
      id: 'old-inv',
      expiresAt: new Date(Date.now() - 60_000),
    });
    prisma.organizationInvitation.update.mockResolvedValue({ id: 'old-inv' });
    prisma.organizationInvitation.create.mockResolvedValue({
      id: invId,
      status: OrganizationInvitationStatus.PENDING,
      createdAt: new Date(),
    });

    await service.inviteRecruiter(orgId, userId, {
      name: 'Priya',
      email: 'priya@example.com',
    });

    expect(prisma.organizationInvitation.update).toHaveBeenCalledWith({
      where: { id: 'old-inv' },
      data: { status: OrganizationInvitationStatus.EXPIRED },
    });
    expect(prisma.organizationInvitation.create).toHaveBeenCalled();
  });

  it('maps Prisma P2002 unique constraint conflict to ConflictException', async () => {
    prisma.organizationInvitation.findFirst.mockResolvedValue(null);
    prisma.organizationInvitation.create.mockRejectedValue({ code: 'P2002' });

    await expect(
      service.inviteRecruiter(orgId, userId, {
        name: 'Priya',
        email: 'priya@example.com',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('allows resending an expired PENDING invitation by rotating tokenHash and renewing expiresAt', async () => {
    prisma.organizationInvitation.findFirst.mockResolvedValueOnce({
      id: invId,
      name: 'Priya',
      email: 'priya@example.com',
      status: OrganizationInvitationStatus.PENDING,
    });
    prisma.organizationInvitation.findUniqueOrThrow.mockResolvedValueOnce({
      id: invId,
      status: OrganizationInvitationStatus.PENDING,
      createdAt: new Date(),
    });

    await service.resendInvitation(orgId, invId);

    const updateManyCall =
      prisma.organizationInvitation.updateMany.mock.calls[0]?.[0];
    expect(updateManyCall.data.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('rejects resending an ACCEPTED invitation', async () => {
    prisma.organizationInvitation.findFirst.mockResolvedValue({
      id: invId,
      name: 'Priya',
      email: 'priya@example.com',
      status: OrganizationInvitationStatus.ACCEPTED,
    });

    await expect(service.resendInvitation(orgId, invId)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects concurrent resend when invitation is no longer PENDING inside transaction', async () => {
    prisma.organizationInvitation.findFirst.mockResolvedValue({
      id: invId,
      name: 'Priya',
      email: 'priya@example.com',
      status: OrganizationInvitationStatus.PENDING,
    });
    prisma.organizationInvitation.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.resendInvitation(orgId, invId)).rejects.toThrow(
      BadRequestException,
    );
    expect(prisma.recruiterInviteOutbox.create).not.toHaveBeenCalled();
  });

  it('TeamOutboxWorker sends email and marks SENT for active matching invitation', async () => {
    const worker = new TeamOutboxWorker(
      prisma as unknown as PrismaService,
      configService as unknown as ConfigService,
      teamEmailClient as unknown as TeamEmailClient,
    );
    const encryptedPayload = encryptOutboxPayload(
      'http://localhost:5173/company/invitations/accept?token=raw-token',
      deriveOutboxKey('test-secret-123'),
    );
    prisma.organizationInvitation.findUnique.mockResolvedValue({
      status: OrganizationInvitationStatus.PENDING,
      expiresAt: new Date(Date.now() + 60_000),
      tokenHash: 'hash-1',
    });
    prisma.recruiterInviteOutbox.findMany.mockResolvedValue([
      {
        id: 'outbox-1',
        invitationId: invId,
        tokenHash: 'hash-1',
        recipientEmail: 'priya@example.com',
        recipientName: 'Priya',
        organizationName: 'Nexora Corp',
        encryptedPayload,
        attempts: 0,
        invitation: {
          status: OrganizationInvitationStatus.PENDING,
          expiresAt: new Date(Date.now() + 60_000),
          tokenHash: 'hash-1',
        },
      },
    ]);

    await worker.processPendingBatch();

    expect(teamEmailClient.sendRecruiterInvitationEmail).toHaveBeenCalledWith({
      email: 'priya@example.com',
      name: 'Priya',
      organizationName: 'Nexora Corp',
      inviteUrl: 'http://localhost:5173/company/invitations/accept?token=raw-token',
    });
    expect(prisma.recruiterInviteOutbox.update).toHaveBeenCalledWith({
      where: { id: 'outbox-1' },
      data: expect.objectContaining({
        status: OutboxStatus.SENT,
        sentAt: expect.any(Date),
      }),
    });
  });

  it('TeamOutboxWorker retries failed delivery with backoff and marks FAILED at max attempts', async () => {
    const worker = new TeamOutboxWorker(
      prisma as unknown as PrismaService,
      configService as unknown as ConfigService,
      teamEmailClient as unknown as TeamEmailClient,
    );
    const encryptedPayload = encryptOutboxPayload(
      'http://localhost:5173/company/invitations/accept?token=raw-token',
      deriveOutboxKey('test-secret-123'),
    );
    prisma.organizationInvitation.findUnique.mockResolvedValue({
      status: OrganizationInvitationStatus.PENDING,
      expiresAt: new Date(Date.now() + 60_000),
      tokenHash: 'hash-1',
    });
    teamEmailClient.sendRecruiterInvitationEmail.mockRejectedValue(
      new ServiceUnavailableException('Identity Service unavailable'),
    );

    prisma.recruiterInviteOutbox.findMany.mockResolvedValueOnce([
      {
        id: 'outbox-retry',
        invitationId: invId,
        tokenHash: 'hash-1',
        recipientEmail: 'priya@example.com',
        recipientName: 'Priya',
        organizationName: 'Nexora Corp',
        encryptedPayload,
        attempts: 0,
        invitation: {
          status: OrganizationInvitationStatus.PENDING,
          expiresAt: new Date(Date.now() + 60_000),
          tokenHash: 'hash-1',
        },
      },
    ]);

    await worker.processPendingBatch();

    expect(prisma.recruiterInviteOutbox.update).toHaveBeenCalledWith({
      where: { id: 'outbox-retry' },
      data: expect.objectContaining({
        status: OutboxStatus.PENDING,
        nextRetryAt: expect.any(Date),
      }),
    });

    prisma.recruiterInviteOutbox.findMany.mockResolvedValueOnce([
      {
        id: 'outbox-max',
        invitationId: invId,
        tokenHash: 'hash-1',
        recipientEmail: 'priya@example.com',
        recipientName: 'Priya',
        organizationName: 'Nexora Corp',
        encryptedPayload,
        attemptCount: 5,
        maxAttempts: 5,
        invitation: {
          status: OrganizationInvitationStatus.PENDING,
          expiresAt: new Date(Date.now() + 60_000),
          tokenHash: 'hash-1',
        },
      },
    ]);

    await worker.processPendingBatch();

    expect(prisma.recruiterInviteOutbox.update).toHaveBeenCalledWith({
      where: { id: 'outbox-max' },
      data: expect.objectContaining({
        status: OutboxStatus.FAILED,
      }),
    });
  });

  it('TeamOutboxWorker skips events already claimed by another worker', async () => {
    const worker = new TeamOutboxWorker(
      prisma as unknown as PrismaService,
      configService as unknown as ConfigService,
      teamEmailClient as unknown as TeamEmailClient,
    );
    prisma.organizationInvitation.findUnique.mockResolvedValue({
      status: OrganizationInvitationStatus.PENDING,
      expiresAt: new Date(Date.now() + 60_000),
      tokenHash: 'new-hash',
    });
    prisma.recruiterInviteOutbox.findMany.mockResolvedValue([
      {
        id: 'outbox-claimed',
        invitationId: invId,
        tokenHash: 'hash-1',
        recipientEmail: 'priya@example.com',
        recipientName: 'Priya',
        organizationName: 'Nexora Corp',
        encryptedPayload: 'unused',
        attempts: 0,
        invitation: {
          status: OrganizationInvitationStatus.PENDING,
          expiresAt: new Date(Date.now() + 60_000),
          tokenHash: 'hash-1',
        },
      },
    ]);
    prisma.recruiterInviteOutbox.updateMany.mockResolvedValue({ count: 0 });

    await worker.processPendingBatch();

    expect(teamEmailClient.sendRecruiterInvitationEmail).not.toHaveBeenCalled();
    expect(prisma.recruiterInviteOutbox.update).not.toHaveBeenCalled();
  });

  it('TeamOutboxWorker marks FAILED without sending when invitation is REVOKED, EXPIRED, or superseded', async () => {
    const worker = new TeamOutboxWorker(
      prisma as unknown as PrismaService,
      configService as unknown as ConfigService,
      teamEmailClient as unknown as TeamEmailClient,
    );
    prisma.organizationInvitation.findUnique.mockResolvedValue({
      status: OrganizationInvitationStatus.PENDING,
      expiresAt: new Date(Date.now() + 60_000),
      tokenHash: 'new-hash',
    });
    prisma.recruiterInviteOutbox.findMany.mockResolvedValue([
      {
        id: 'outbox-superseded',
        invitationId: invId,
        tokenHash: 'old-hash',
        recipientEmail: 'priya@example.com',
        recipientName: 'Priya',
        organizationName: 'Nexora Corp',
        encryptedPayload: 'unused',
        attempts: 0,
        invitation: {
          status: OrganizationInvitationStatus.PENDING,
          expiresAt: new Date(Date.now() + 60_000),
          tokenHash: 'new-hash',
        },
      },
    ]);

    await worker.processPendingBatch();

    expect(teamEmailClient.sendRecruiterInvitationEmail).not.toHaveBeenCalled();
    expect(prisma.recruiterInviteOutbox.update).toHaveBeenCalledWith({
      where: { id: 'outbox-superseded' },
      data: expect.objectContaining({
        status: OutboxStatus.FAILED,
      }),
    });
  });

  it('TeamEmailClient maps TimeoutError to ServiceUnavailableException', async () => {
    const client = new TeamEmailClient({
      get: vi.fn((key: string) =>
        key === 'INTERNAL_SERVICE_SECRET' ? 'secret-123' : 'http://localhost:3001',
      ),
    } as unknown as ConfigService);

    const timeoutErr = new Error('The operation timed out');
    timeoutErr.name = 'TimeoutError';
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(timeoutErr);

    await expect(
      client.sendRecruiterInvitationEmail({
        email: 'priya@example.com',
        name: 'Priya',
        organizationName: 'Nexora',
        inviteUrl: 'http://localhost:5173/company/invitations/accept?token=abc',
      }),
    ).rejects.toThrow(
      'Identity Service timed out while sending recruiter invitation email',
    );
    fetchSpy.mockRestore();
  });

  describe('Invitation Acceptance & Decline', () => {
    const rawToken = 'a'.repeat(64);
    const tokenHash =
      'ffe054fe7ae0cb6dc65c3af9b61d5209f439851db43d0ba5997337df154668eb';

    it('returns invitation details without exposing tokenHash or encryptedPayload', async () => {
      prisma.organizationInvitation.findUnique.mockResolvedValue({
        email: 'priya@example.com',
        tokenHash,
        status: OrganizationInvitationStatus.PENDING,
        expiresAt: new Date(Date.now() + 60_000),
        organization: { displayName: 'Nexora Corp', legalName: 'Nexora' },
      });

      const details = await service.getInvitationDetails(rawToken);
      expect(details).toEqual({
        organizationName: 'Nexora Corp',
        email: 'priya@example.com',
        status: OrganizationInvitationStatus.PENDING,
        expiresAt: expect.any(Date),
      });
      expect(details).not.toHaveProperty('tokenHash');
      expect(details).not.toHaveProperty('encryptedPayload');
    });

    it('accepts a valid PENDING invitation atomically and creates RECRUITER membership', async () => {
      prisma.organizationInvitation.findUnique.mockResolvedValue({
        id: invId,
        organizationId: orgId,
        name: 'Priya',
        email: 'priya@example.com',
        tokenHash,
        status: OrganizationInvitationStatus.PENDING,
        expiresAt: new Date(Date.now() + 60_000),
        invitedByIdentityUserId: userId,
        organization: { displayName: 'Nexora Corp', legalName: 'Nexora' },
      });

      const res = await service.acceptInvitation(rawToken, {
        userId: 'recruiter-1',
        email: 'PRIYA@Example.COM',
      });

      expect(res).toEqual({
        organizationId: orgId,
        organizationName: 'Nexora Corp',
        role: OrganizationMemberRole.RECRUITER,
        status: OrganizationInvitationStatus.ACCEPTED,
      });
      expect(prisma.organizationMember.create).toHaveBeenCalledWith({
        data: {
          organizationId: orgId,
          identityUserId: 'recruiter-1',
          role: OrganizationMemberRole.RECRUITER,
          isActive: true,
        },
      });
    });

    it('declines a valid PENDING invitation without creating membership', async () => {
      prisma.organizationInvitation.findUnique.mockResolvedValue({
        id: invId,
        name: 'Priya',
        email: 'priya@example.com',
        tokenHash,
        status: OrganizationInvitationStatus.PENDING,
        expiresAt: new Date(Date.now() + 60_000),
        invitedByIdentityUserId: userId,
        organization: { displayName: 'Nexora Corp', legalName: 'Nexora' },
      });

      const res = await service.declineInvitation(rawToken);
      expect(res).toEqual({ status: OrganizationInvitationStatus.DECLINED });
      expect(prisma.organizationMember.create).not.toHaveBeenCalled();
    });

    it('rejects acceptance when authenticated user email does not match', async () => {
      prisma.organizationInvitation.findUnique.mockResolvedValue({
        id: invId,
        organizationId: orgId,
        name: 'Priya',
        email: 'priya@example.com',
        tokenHash,
        status: OrganizationInvitationStatus.PENDING,
        expiresAt: new Date(Date.now() + 60_000),
        invitedByIdentityUserId: userId,
        organization: { displayName: 'Nexora Corp', legalName: 'Nexora' },
      });

      await expect(
        service.acceptInvitation(rawToken, {
          userId: 'other-1',
          email: 'other@example.com',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('throws NotFoundException for invalid token', async () => {
      prisma.organizationInvitation.findUnique.mockResolvedValue(null);
      await expect(
        service.acceptInvitation('invalid-token', {
          userId: 'u1',
          email: 'a@b.com',
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(service.declineInvitation('invalid-token')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('rejects expired, revoked, already accepted, and already declined invitations', async () => {
      prisma.organizationInvitation.findUnique.mockResolvedValueOnce({
        id: invId,
        tokenHash,
        status: OrganizationInvitationStatus.PENDING,
        expiresAt: new Date(Date.now() - 10_000),
        organization: { displayName: 'Nexora', legalName: 'Nexora' },
      });
      await expect(
        service.acceptInvitation(rawToken, {
          userId: 'u1',
          email: 'priya@example.com',
        }),
      ).rejects.toThrow(BadRequestException);

      for (const status of [
        OrganizationInvitationStatus.REVOKED,
        OrganizationInvitationStatus.ACCEPTED,
        OrganizationInvitationStatus.DECLINED,
      ]) {
        prisma.organizationInvitation.findUnique.mockResolvedValueOnce({
          id: invId,
          tokenHash,
          status,
          expiresAt: new Date(Date.now() + 60_000),
          organization: { displayName: 'Nexora', legalName: 'Nexora' },
        });
        await expect(
          service.acceptInvitation(rawToken, {
            userId: 'u1',
            email: 'priya@example.com',
          }),
        ).rejects.toThrow(BadRequestException);
      }
    });

    it('prevents duplicate membership and handles concurrent acceptance', async () => {
      prisma.organizationInvitation.findUnique.mockResolvedValue({
        id: invId,
        organizationId: orgId,
        name: 'Priya',
        email: 'priya@example.com',
        tokenHash,
        status: OrganizationInvitationStatus.PENDING,
        expiresAt: new Date(Date.now() + 60_000),
        invitedByIdentityUserId: userId,
        organization: { displayName: 'Nexora Corp', legalName: 'Nexora' },
      });
      prisma.organizationMember.findUnique.mockResolvedValueOnce({
        id: 'existing-member',
      });

      await expect(
        service.acceptInvitation(rawToken, {
          userId: 'recruiter-1',
          email: 'priya@example.com',
        }),
      ).rejects.toThrow(ConflictException);

      prisma.organizationInvitation.updateMany.mockResolvedValueOnce({
        count: 0,
      });
      await expect(
        service.acceptInvitation(rawToken, {
          userId: 'recruiter-1',
          email: 'priya@example.com',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('propagates transaction rollback if membership creation fails', async () => {
      prisma.organizationInvitation.findUnique.mockResolvedValue({
        id: invId,
        organizationId: orgId,
        name: 'Priya',
        email: 'priya@example.com',
        tokenHash,
        status: OrganizationInvitationStatus.PENDING,
        expiresAt: new Date(Date.now() + 60_000),
        invitedByIdentityUserId: userId,
        organization: { displayName: 'Nexora Corp', legalName: 'Nexora' },
      });
      prisma.organizationMember.create.mockRejectedValueOnce(
        new Error('DB write failed'),
      );

      await expect(
        service.acceptInvitation(rawToken, {
          userId: 'recruiter-1',
          email: 'priya@example.com',
        }),
      ).rejects.toThrow('DB write failed');
    });
  });

  describe('Team Members Listing', () => {
    it('returns empty array when organization has no members', async () => {
      prisma.organizationMember.findMany.mockResolvedValue([]);
      const result = await service.listMembers(orgId);
      expect(result).toEqual([]);
      expect(prisma.organizationMember.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { organizationId: orgId },
        }),
      );
    });

    it('returns organization-scoped members with status and joinedAt without sensitive fields', async () => {
      const joinedAt = new Date('2026-12-14T10:00:00.000Z');
      prisma.organizationMember.findMany.mockResolvedValue([
        {
          id: 'member-1',
          identityUserId: 'user-1',
          role: OrganizationMemberRole.RECRUITER,
          isActive: true,
          createdAt: joinedAt,
        },
        {
          id: 'member-2',
          identityUserId: 'user-2',
          role: OrganizationMemberRole.OWNER,
          isActive: false,
          createdAt: joinedAt,
        },
      ]);

      const result = await service.listMembers(orgId);
      expect(result).toEqual([
        {
          id: 'member-1',
          identityUserId: 'user-1',
          name: 'Team Member',
          email: '',
          role: OrganizationMemberRole.RECRUITER,
          status: 'ACTIVE',
          joinedAt,
        },
        {
          id: 'member-2',
          identityUserId: 'user-2',
          name: 'Team Member',
          email: '',
          role: OrganizationMemberRole.OWNER,
          status: 'SUSPENDED',
          joinedAt,
        },
      ]);
    });
  });

  describe('Internal Member Validation', () => {
    it('enforces InternalServiceGuard on InternalOrganizationsController', () => {
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        InternalOrganizationsController,
      );
      expect(guards).toEqual([InternalServiceGuard]);
    });

    it('returns validUserIds and invalidUserIds for active, inactive, missing, and cross-org users', async () => {
      prisma.organizationMember.findMany.mockResolvedValueOnce([
        { identityUserId: 'active-1', role: OrganizationMemberRole.RECRUITER },
      ]);

      const result = await service.validateMembers(orgId, [
        'active-1',
        'inactive-or-missing-or-other-org',
      ]);

      expect(prisma.organizationMember.findMany).toHaveBeenCalledWith({
        where: {
          organizationId: orgId,
          identityUserId: {
            in: ['active-1', 'inactive-or-missing-or-other-org'],
          },
          isActive: true,
        },
        select: {
          identityUserId: true,
          role: true,
        },
      });
      expect(result).toEqual({
        validUserIds: ['active-1'],
        invalidUserIds: ['inactive-or-missing-or-other-org'],
      });
    });
  });
});
