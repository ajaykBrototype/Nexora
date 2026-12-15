import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../../database/prisma.service.js';
import {
  OrganizationInvitationStatus,
  OrganizationMemberRole,
  OutboxStatus,
} from '../../generated/prisma/enums.js';
import type { InviteRecruiterDto } from './dto/invite-recruiter.dto.js';
import { deriveOutboxKey, encryptOutboxPayload } from './outbox-crypto.util.js';
import { TeamEmailClient } from './team-email.client.js';

const INVITATION_EXPIRY_DAYS = 7;

const INVITATION_SELECT = {
  id: true,
  organizationId: true,
  name: true,
  email: true,
  status: true,
  invitedByIdentityUserId: true,
  expiresAt: true,
  acceptedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class TeamService {
  private readonly logger = new Logger(TeamService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    @Optional() private readonly teamEmailClient?: TeamEmailClient,
  ) {}

  private getOutboxEncryptionKey(): Buffer {
    const secret =
      this.configService.get<string>('OUTBOX_ENCRYPTION_KEY')?.trim() ||
      this.configService.get<string>('INTERNAL_SERVICE_SECRET')?.trim() ||
      this.configService.get<string>('JWT_ACCESS_SECRET')?.trim() ||
      'nexora-dev-outbox-key';
    return deriveOutboxKey(secret);
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private generateTokenPair(): { rawToken: string; tokenHash: string } {
    const rawToken = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');
    return { rawToken, tokenHash };
  }

  private buildInviteUrl(rawToken: string): string {
    const frontendUrl = (
      this.configService.get<string>('FRONTEND_URL') ?? 'http://localhost:5173'
    ).replace(/\/+$/, '');
    return `${frontendUrl}/company/invitations/accept?token=${encodeURIComponent(rawToken)}`;
  }

  private getExpiryDate(): Date {
    return new Date(
      Date.now() + INVITATION_EXPIRY_DAYS * 24 * 60 * 60 * 1000,
    );
  }

  async inviteRecruiter(
    organizationId: string,
    invitedByIdentityUserId: string,
    dto: InviteRecruiterDto,
  ) {
    const normalizedEmail = this.normalizeEmail(dto.email);
    const trimmedName = dto.name.trim();

    if (!trimmedName) {
      throw new BadRequestException('Recruiter name is required');
    }

    const organization = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: { displayName: true, legalName: true },
    });

    const { rawToken, tokenHash } = this.generateTokenPair();
    const expiresAt = this.getExpiryDate();
    const organizationName =
      organization?.displayName || organization?.legalName || 'your company';
    const encryptedPayload = encryptOutboxPayload(
      this.buildInviteUrl(rawToken),
      this.getOutboxEncryptionKey(),
    );

    let invitation;
    try {
      invitation = await this.prisma.$transaction(async (tx) => {
        const existingPending = await tx.organizationInvitation.findFirst({
          where: {
            organizationId,
            email: normalizedEmail,
            status: OrganizationInvitationStatus.PENDING,
          },
          select: { id: true, expiresAt: true },
        });

        if (existingPending && existingPending.expiresAt > new Date()) {
          throw new ConflictException(
            'A pending invitation already exists for this email address',
          );
        }

        if (existingPending && existingPending.expiresAt <= new Date()) {
          await tx.organizationInvitation.update({
            where: { id: existingPending.id },
            data: { status: OrganizationInvitationStatus.EXPIRED },
          });
        }

        const created = await tx.organizationInvitation.create({
          data: {
            organizationId,
            name: trimmedName,
            email: normalizedEmail,
            tokenHash,
            status: OrganizationInvitationStatus.PENDING,
            invitedByIdentityUserId,
            expiresAt,
          },
          select: INVITATION_SELECT,
        });

        await tx.recruiterInviteOutbox.create({
          data: {
            invitationId: created.id,
            organizationId,
            tokenHash,
            recipientEmail: normalizedEmail,
            recipientName: trimmedName,
            organizationName,
            encryptedPayload,
            status: OutboxStatus.PENDING,
          },
        });

        return created;
      });
    } catch (err) {
      if (
        err instanceof ConflictException ||
        (typeof err === 'object' &&
          err !== null &&
          'code' in err &&
          (err as { code?: string }).code === 'P2002')
      ) {
        throw new ConflictException(
          'A pending invitation already exists for this email address',
        );
      }
      throw err;
    }

    return {
      ...invitation,
      invitedAt: invitation.createdAt,
    };
  }

  async listInvitations(organizationId: string) {
    const invitations = await this.prisma.organizationInvitation.findMany({
      where: { organizationId },
      select: INVITATION_SELECT,
      orderBy: { createdAt: 'desc' },
    });

    return invitations.map((inv) => ({
      ...inv,
      invitedAt: inv.createdAt,
    }));
  }

  async resendInvitation(organizationId: string, invitationId: string) {
    const existing = await this.prisma.organizationInvitation.findFirst({
      where: {
        id: invitationId,
        organizationId,
      },
      select: {
        id: true,
        name: true,
        email: true,
        status: true,
      },
    });

    if (!existing) {
      throw new NotFoundException('Invitation not found');
    }

    if (existing.status !== OrganizationInvitationStatus.PENDING) {
      throw new BadRequestException(
        `Cannot resend invitation with status '${existing.status}'`,
      );
    }

    const organization = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: { displayName: true, legalName: true },
    });

    const { rawToken, tokenHash } = this.generateTokenPair();
    const expiresAt = this.getExpiryDate();
    const organizationName =
      organization?.displayName || organization?.legalName || 'your company';
    const encryptedPayload = encryptOutboxPayload(
      this.buildInviteUrl(rawToken),
      this.getOutboxEncryptionKey(),
    );

    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.organizationInvitation.updateMany({
        where: {
          id: existing.id,
          organizationId,
          status: OrganizationInvitationStatus.PENDING,
        },
        data: {
          tokenHash,
          expiresAt,
        },
      });

      if (result.count === 0) {
        throw new BadRequestException(
          'Invitation is no longer in PENDING status',
        );
      }

      await tx.recruiterInviteOutbox.updateMany({
        where: {
          invitationId: existing.id,
          status: OutboxStatus.PENDING,
        },
        data: {
          status: OutboxStatus.FAILED,
          lastError: 'Superseded by resend',
        },
      });

      await tx.recruiterInviteOutbox.create({
        data: {
          invitationId: existing.id,
          organizationId,
          tokenHash,
          recipientEmail: existing.email,
          recipientName: existing.name,
          organizationName,
          encryptedPayload,
          status: OutboxStatus.PENDING,
        },
      });

      return tx.organizationInvitation.findUniqueOrThrow({
        where: { id: existing.id },
        select: INVITATION_SELECT,
      });
    });

    return {
      ...updated,
      invitedAt: updated.createdAt,
    };
  }

  async revokeInvitation(organizationId: string, invitationId: string) {
    const existing = await this.prisma.organizationInvitation.findFirst({
      where: {
        id: invitationId,
        organizationId,
      },
      select: {
        id: true,
        status: true,
      },
    });

    if (!existing) {
      throw new NotFoundException('Invitation not found');
    }

    if (existing.status !== OrganizationInvitationStatus.PENDING) {
      throw new BadRequestException(
        `Cannot revoke invitation with status '${existing.status}'`,
      );
    }

    const updated = await this.prisma.organizationInvitation.update({
      where: { id: existing.id },
      data: {
        status: OrganizationInvitationStatus.REVOKED,
      },
      select: INVITATION_SELECT,
    });

    return {
      ...updated,
      invitedAt: updated.createdAt,
    };
  }

  private hashToken(rawToken: string): string {
    return createHash('sha256').update(rawToken.trim()).digest('hex');
  }

  private verifyTokenHash(storedHash: string, candidateHash: string): boolean {
    const a = Buffer.from(storedHash, 'hex');
    const b = Buffer.from(candidateHash, 'hex');
    if (a.length !== b.length || a.length === 0) {
      return false;
    }
    return timingSafeEqual(a, b);
  }

  async getInvitationDetails(rawToken: string) {
    const tokenHash = this.hashToken(rawToken);
    const invitation = await this.prisma.organizationInvitation.findUnique({
      where: { tokenHash },
      select: {
        email: true,
        tokenHash: true,
        status: true,
        expiresAt: true,
        organization: {
          select: {
            displayName: true,
            legalName: true,
          },
        },
      },
    });

    if (!invitation || !this.verifyTokenHash(invitation.tokenHash, tokenHash)) {
      throw new NotFoundException('Invitation not found or invalid');
    }

    const isExpired =
      invitation.status === OrganizationInvitationStatus.PENDING &&
      invitation.expiresAt.getTime() <= Date.now();

    return {
      organizationName:
        invitation.organization.displayName || invitation.organization.legalName,
      email: invitation.email,
      status: isExpired
        ? OrganizationInvitationStatus.EXPIRED
        : invitation.status,
      expiresAt: invitation.expiresAt,
    };
  }

  async acceptInvitation(
    rawToken: string,
    user: { userId: string; email: string },
  ) {
    const tokenHash = this.hashToken(rawToken);
    const now = new Date();

    const result = await this.prisma.$transaction(async (tx) => {
      const invitation = await tx.organizationInvitation.findUnique({
        where: { tokenHash },
        select: {
          id: true,
          organizationId: true,
          name: true,
          email: true,
          tokenHash: true,
          status: true,
          expiresAt: true,
          invitedByIdentityUserId: true,
          organization: {
            select: {
              displayName: true,
              legalName: true,
            },
          },
        },
      });

      if (
        !invitation ||
        !this.verifyTokenHash(invitation.tokenHash, tokenHash)
      ) {
        throw new NotFoundException('Invitation not found or invalid');
      }

      if (invitation.status !== OrganizationInvitationStatus.PENDING) {
        throw new BadRequestException(
          `Invitation has already been ${invitation.status.toLowerCase()}`,
        );
      }

      if (invitation.expiresAt.getTime() <= now.getTime()) {
        await tx.organizationInvitation.updateMany({
          where: {
            id: invitation.id,
            status: OrganizationInvitationStatus.PENDING,
          },
          data: { status: OrganizationInvitationStatus.EXPIRED },
        });
        throw new BadRequestException('Invitation has expired');
      }

      if (
        user.email.trim().toLowerCase() !==
        invitation.email.trim().toLowerCase()
      ) {
        throw new ForbiddenException(
          'This invitation was sent to a different email address',
        );
      }

      const claimed = await tx.organizationInvitation.updateMany({
        where: {
          id: invitation.id,
          status: OrganizationInvitationStatus.PENDING,
          expiresAt: { gt: now },
        },
        data: {
          status: OrganizationInvitationStatus.ACCEPTED,
          acceptedAt: now,
        },
      });

      if (claimed.count === 0) {
        throw new ConflictException('Invitation is no longer pending');
      }

      const existingMember = await tx.organizationMember.findUnique({
        where: {
          organizationId_identityUserId: {
            organizationId: invitation.organizationId,
            identityUserId: user.userId,
          },
        },
        select: { id: true },
      });

      if (existingMember) {
        throw new ConflictException(
          'User is already a member of this organization',
        );
      }

      await tx.organizationMember.create({
        data: {
          organizationId: invitation.organizationId,
          identityUserId: user.userId,
          role: OrganizationMemberRole.RECRUITER,
          isActive: true,
        },
      });

      return {
        organizationId: invitation.organizationId,
        organizationName:
          invitation.organization.displayName ||
          invitation.organization.legalName ||
          'Nexora Organization',
        role: OrganizationMemberRole.RECRUITER,
        status: OrganizationInvitationStatus.ACCEPTED,
        recruiterName: invitation.name,
        recruiterEmail: invitation.email,
        invitedByIdentityUserId: invitation.invitedByIdentityUserId,
      };
    });

    void this.notifyAdminOfInvitationResponse({
      invitedByIdentityUserId: result.invitedByIdentityUserId,
      recruiterName: result.recruiterName,
      recruiterEmail: result.recruiterEmail,
      organizationName: result.organizationName,
      decision: 'ACCEPTED',
    });

    return {
      organizationId: result.organizationId,
      organizationName: result.organizationName,
      role: result.role,
      status: result.status,
    };
  }

  async acceptInvitationWithPassword(rawToken: string, password: string) {
    const tokenHash = this.hashToken(rawToken);
    const now = new Date();

    const invitation = await this.prisma.organizationInvitation.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        organizationId: true,
        name: true,
        email: true,
        tokenHash: true,
        status: true,
        expiresAt: true,
      },
    });

    if (!invitation || !this.verifyTokenHash(invitation.tokenHash, tokenHash)) {
      throw new NotFoundException('Invitation not found or invalid');
    }

    if (invitation.status !== OrganizationInvitationStatus.PENDING) {
      throw new BadRequestException(
        `Invitation has already been ${invitation.status.toLowerCase()}`,
      );
    }

    if (invitation.expiresAt.getTime() <= now.getTime()) {
      await this.prisma.organizationInvitation.updateMany({
        where: {
          id: invitation.id,
          status: OrganizationInvitationStatus.PENDING,
        },
        data: { status: OrganizationInvitationStatus.EXPIRED },
      });
      throw new BadRequestException('Invitation has expired');
    }

    if (!this.teamEmailClient) {
      throw new BadRequestException('Identity client is not configured');
    }

    const createdUser = await this.teamEmailClient.createRecruiterUser({
      email: invitation.email,
      name: invitation.name,
      password,
    });

    return this.acceptInvitation(rawToken, {
      userId: createdUser.id,
      email: createdUser.email,
    });
  }

  async declineInvitation(rawToken: string) {
    const tokenHash = this.hashToken(rawToken);
    const now = new Date();

    const result = await this.prisma.$transaction(async (tx) => {
      const invitation = await tx.organizationInvitation.findUnique({
        where: { tokenHash },
        select: {
          id: true,
          name: true,
          email: true,
          tokenHash: true,
          status: true,
          expiresAt: true,
          invitedByIdentityUserId: true,
          organization: {
            select: {
              displayName: true,
              legalName: true,
            },
          },
        },
      });

      if (
        !invitation ||
        !this.verifyTokenHash(invitation.tokenHash, tokenHash)
      ) {
        throw new NotFoundException('Invitation not found or invalid');
      }

      if (invitation.status !== OrganizationInvitationStatus.PENDING) {
        throw new BadRequestException(
          `Invitation has already been ${invitation.status.toLowerCase()}`,
        );
      }

      if (invitation.expiresAt.getTime() <= now.getTime()) {
        await tx.organizationInvitation.updateMany({
          where: {
            id: invitation.id,
            status: OrganizationInvitationStatus.PENDING,
          },
          data: { status: OrganizationInvitationStatus.EXPIRED },
        });
        throw new BadRequestException('Invitation has expired');
      }

      const declined = await tx.organizationInvitation.updateMany({
        where: {
          id: invitation.id,
          status: OrganizationInvitationStatus.PENDING,
          expiresAt: { gt: now },
        },
        data: {
          status: OrganizationInvitationStatus.DECLINED,
        },
      });

      if (declined.count === 0) {
        throw new ConflictException('Invitation is no longer pending');
      }

      return {
        status: OrganizationInvitationStatus.DECLINED,
        recruiterName: invitation.name,
        recruiterEmail: invitation.email,
        organizationName:
          invitation.organization.displayName ||
          invitation.organization.legalName ||
          'Nexora Organization',
        invitedByIdentityUserId: invitation.invitedByIdentityUserId,
      };
    });

    void this.notifyAdminOfInvitationResponse({
      invitedByIdentityUserId: result.invitedByIdentityUserId,
      recruiterName: result.recruiterName,
      recruiterEmail: result.recruiterEmail,
      organizationName: result.organizationName,
      decision: 'DECLINED',
    });

    return {
      status: result.status,
    };
  }

  async listMembers(organizationId: string) {
    const members = await this.prisma.organizationMember.findMany({
      where: { organizationId },
      select: {
        id: true,
        identityUserId: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (members.length === 0) {
      return [];
    }

    const userIds = Array.from(new Set(members.map((m) => m.identityUserId)));
    const users = this.teamEmailClient
      ? await this.teamEmailClient.getUsersBatch(userIds)
      : [];
    const userMap = new Map(users.map((u) => [u.id, u]));

    return members.map((member) => {
      const user = userMap.get(member.identityUserId);
      const fullName = [user?.firstName, user?.lastName]
        .filter((part): part is string => Boolean(part?.trim()))
        .join(' ');
      return {
        id: member.id,
        identityUserId: member.identityUserId,
        name: fullName || user?.email || 'Team Member',
        email: user?.email ?? '',
        role: member.role,
        status: member.isActive ? 'ACTIVE' : 'SUSPENDED',
        joinedAt: member.createdAt,
      };
    });
  }

  async suspendMember(
    organizationId: string,
    actorUserId: string,
    memberId: string,
  ) {
    const member = await this.prisma.organizationMember.findFirst({
      where: { id: memberId, organizationId },
      select: {
        id: true,
        identityUserId: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });
    if (!member) {
      throw new NotFoundException('Team member not found');
    }
    if (
      member.role === OrganizationMemberRole.OWNER ||
      member.identityUserId === actorUserId
    ) {
      throw new BadRequestException('Cannot suspend organization owner');
    }
    const updated = await this.prisma.organizationMember.update({
      where: { id: member.id },
      data: { isActive: false },
      select: {
        id: true,
        identityUserId: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });
    return {
      id: updated.id,
      identityUserId: updated.identityUserId,
      name: 'Team Member',
      email: '',
      role: updated.role,
      status: updated.isActive ? 'ACTIVE' : 'SUSPENDED',
      joinedAt: updated.createdAt,
    };
  }

  async reactivateMember(organizationId: string, memberId: string) {
    const member = await this.prisma.organizationMember.findFirst({
      where: { id: memberId, organizationId },
      select: { id: true },
    });
    if (!member) {
      throw new NotFoundException('Team member not found');
    }
    const updated = await this.prisma.organizationMember.update({
      where: { id: member.id },
      data: { isActive: true },
      select: {
        id: true,
        identityUserId: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });
    return {
      id: updated.id,
      identityUserId: updated.identityUserId,
      name: 'Team Member',
      email: '',
      role: updated.role,
      status: updated.isActive ? 'ACTIVE' : 'SUSPENDED',
      joinedAt: updated.createdAt,
    };
  }

  async removeMember(
    organizationId: string,
    actorUserId: string,
    memberId: string,
  ) {
    const member = await this.prisma.organizationMember.findFirst({
      where: { id: memberId, organizationId },
      select: { id: true, identityUserId: true, role: true },
    });
    if (!member) {
      throw new NotFoundException('Team member not found');
    }
    if (
      member.role === OrganizationMemberRole.OWNER ||
      member.identityUserId === actorUserId
    ) {
      throw new BadRequestException('Cannot remove organization owner');
    }
    await this.prisma.organizationMember.delete({
      where: { id: member.id },
    });
    return { removed: true };
  }

  async validateMembers(organizationId: string, userIds: string[]) {
    const uniqueIds = Array.from(new Set(userIds));
    const activeMembers = await this.prisma.organizationMember.findMany({
      where: {
        organizationId,
        identityUserId: { in: uniqueIds },
        isActive: true,
      },
      select: {
        identityUserId: true,
        role: true,
      },
    });

    const validSet = new Set(activeMembers.map((m) => m.identityUserId));
    const validUserIds = uniqueIds.filter((id) => validSet.has(id));
    const invalidUserIds = uniqueIds.filter((id) => !validSet.has(id));

    return { validUserIds, invalidUserIds };
  }

  private async notifyAdminOfInvitationResponse(params: {
    invitedByIdentityUserId: string;
    recruiterName: string;
    recruiterEmail: string;
    organizationName: string;
    decision: 'ACCEPTED' | 'DECLINED';
  }): Promise<void> {
    if (!this.teamEmailClient) {
      return;
    }
    try {
      await this.teamEmailClient.notifyAdminOfInvitationResponse(params);
    } catch (err) {
      this.logger.warn(
        `Failed to notify admin of recruiter invitation ${params.decision}: ${err instanceof Error ? err.message : 'unknown error'}`,
      );
    }
  }
}
