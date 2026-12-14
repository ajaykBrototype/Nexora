import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../../database/prisma.service.js';
import { OrganizationInvitationStatus } from '../../generated/prisma/enums.js';
import type { InviteRecruiterDto } from './dto/invite-recruiter.dto.js';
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
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly teamEmailClient: TeamEmailClient,
  ) {}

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

        return tx.organizationInvitation.create({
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

    await this.teamEmailClient.sendRecruiterInvitationEmail({
      email: normalizedEmail,
      name: trimmedName,
      organizationName:
        organization?.displayName || organization?.legalName || 'your company',
      inviteUrl: this.buildInviteUrl(rawToken),
    });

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

    const updated = await this.prisma.organizationInvitation.update({
      where: { id: existing.id },
      data: {
        tokenHash,
        expiresAt,
      },
      select: INVITATION_SELECT,
    });

    await this.teamEmailClient.sendRecruiterInvitationEmail({
      email: existing.email,
      name: existing.name,
      organizationName:
        organization?.displayName || organization?.legalName || 'your company',
      inviteUrl: this.buildInviteUrl(rawToken),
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
}
