import {
  BadGatewayException,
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
} from '../../generated/prisma/enums.js';
import { TeamController } from './team.controller.js';
import type { TeamEmailClient } from './team-email.client.js';
import { TeamService } from './team.service.js';

describe('TeamModule (Recruiter Invitations)', () => {
  let service: TeamService;
  let prisma: {
    organizationInvitation: {
      findFirst: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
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
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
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
      get: vi.fn().mockReturnValue('http://localhost:5173'),
    };
    teamEmailClient = {
      sendRecruiterInvitationEmail: vi.fn().mockResolvedValue(undefined),
    };

    service = new TeamService(
      prisma as unknown as PrismaService,
      configService as unknown as ConfigService,
      teamEmailClient as unknown as TeamEmailClient,
    );
  });

  it('creates an invitation with normalized email, SHA-256 tokenHash, 7-day expiry, and sends email', async () => {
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
    expect(teamEmailClient.sendRecruiterInvitationEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'priya@example.com',
        name: 'Priya Nair',
        organizationName: 'Nexora Corp',
      }),
    );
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

  it('rotates tokenHash and expiry when resending a PENDING invitation', async () => {
    prisma.organizationInvitation.findFirst.mockResolvedValue({
      id: invId,
      name: 'Priya',
      email: 'priya@example.com',
      status: OrganizationInvitationStatus.PENDING,
    });
    prisma.organizationInvitation.update.mockResolvedValue({
      id: invId,
      status: OrganizationInvitationStatus.PENDING,
      createdAt: new Date(),
    });

    await service.resendInvitation(orgId, invId);

    const updateCall = prisma.organizationInvitation.update.mock.calls[0]?.[0];
    expect(updateCall.data.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(updateCall.data.expiresAt).toBeInstanceOf(Date);
    expect(teamEmailClient.sendRecruiterInvitationEmail).toHaveBeenCalled();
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
    prisma.organizationInvitation.findFirst.mockResolvedValue({
      id: invId,
      name: 'Priya',
      email: 'priya@example.com',
      status: OrganizationInvitationStatus.PENDING,
    });
    prisma.organizationInvitation.update.mockResolvedValue({
      id: invId,
      status: OrganizationInvitationStatus.PENDING,
      createdAt: new Date(),
    });

    await service.resendInvitation(orgId, invId);

    const updateCall = prisma.organizationInvitation.update.mock.calls[0]?.[0];
    expect(updateCall.data.expiresAt.getTime()).toBeGreaterThan(Date.now());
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

  it('propagates email failure after invitation creation or token rotation', async () => {
    prisma.organizationInvitation.findFirst.mockResolvedValue(null);
    prisma.organizationInvitation.create.mockResolvedValue({
      id: invId,
      status: OrganizationInvitationStatus.PENDING,
      createdAt: new Date(),
    });
    teamEmailClient.sendRecruiterInvitationEmail.mockRejectedValueOnce(
      new ServiceUnavailableException('Identity Service unavailable'),
    );

    await expect(
      service.inviteRecruiter(orgId, userId, {
        name: 'Priya',
        email: 'priya@example.com',
      }),
    ).rejects.toThrow(ServiceUnavailableException);

    prisma.organizationInvitation.findFirst.mockResolvedValue({
      id: invId,
      name: 'Priya',
      email: 'priya@example.com',
      status: OrganizationInvitationStatus.PENDING,
    });
    prisma.organizationInvitation.update.mockResolvedValue({
      id: invId,
      status: OrganizationInvitationStatus.PENDING,
      createdAt: new Date(),
    });
    teamEmailClient.sendRecruiterInvitationEmail.mockRejectedValueOnce(
      new BadGatewayException('Email delivery failed'),
    );

    await expect(service.resendInvitation(orgId, invId)).rejects.toThrow(
      BadGatewayException,
    );
  });
});
