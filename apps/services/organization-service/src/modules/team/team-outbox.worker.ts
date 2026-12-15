import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service.js';
import {
  OrganizationInvitationStatus,
  OutboxStatus,
} from '../../generated/prisma/enums.js';
import {
  decryptOutboxPayload,
  deriveOutboxKey,
} from './outbox-crypto.util.js';
import { TeamEmailClient } from './team-email.client.js';

const POLL_INTERVAL_MS = 5000;
const MAX_ATTEMPTS = 5;

@Injectable()
export class TeamOutboxWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TeamOutboxWorker.name);
  private intervalRef: ReturnType<typeof setInterval> | null = null;
  private isProcessing = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly teamEmailClient: TeamEmailClient,
  ) {}

  onModuleInit(): void {
    this.intervalRef = setInterval(() => {
      void this.processPendingBatch().catch((err) => {
        this.logger.error(
          `Outbox worker cycle failed: ${err instanceof Error ? err.message : 'Unknown error'}`,
        );
      });
    }, POLL_INTERVAL_MS);
    this.intervalRef.unref();
  }

  onModuleDestroy(): void {
    if (this.intervalRef) {
      clearInterval(this.intervalRef);
      this.intervalRef = null;
    }
  }

  private getEncryptionKey(): Buffer {
    const secret =
      this.configService.get<string>('OUTBOX_ENCRYPTION_KEY')?.trim() ||
      this.configService.get<string>('INTERNAL_SERVICE_SECRET')?.trim() ||
      this.configService.get<string>('JWT_ACCESS_SECRET')?.trim() ||
      'nexora-dev-outbox-key';
    return deriveOutboxKey(secret);
  }

  async processPendingBatch(batchSize = 20): Promise<void> {
    if (this.isProcessing) return;
    this.isProcessing = true;

    try {
      const now = new Date();
      const events = await this.prisma.recruiterInviteOutbox.findMany({
        where: {
          status: OutboxStatus.PENDING,
          nextRetryAt: { lte: now },
        },
        orderBy: { createdAt: 'asc' },
        take: batchSize,
      });

      const key = this.getEncryptionKey();

      for (const event of events) {
        const claimed = await this.prisma.recruiterInviteOutbox.updateMany({
          where: {
            id: event.id,
            status: OutboxStatus.PENDING,
          },
          data: {
            status: OutboxStatus.PROCESSING,
            attemptCount: { increment: 1 },
          },
        });

        if (claimed.count === 0) {
          continue;
        }

        const nextAttemptCount = event.attemptCount + 1;

        try {
          const invitation =
            await this.prisma.organizationInvitation.findUnique({
              where: { id: event.invitationId },
              select: {
                status: true,
                expiresAt: true,
                tokenHash: true,
              },
            });

          if (
            !invitation ||
            invitation.status !== OrganizationInvitationStatus.PENDING ||
            invitation.expiresAt <= new Date() ||
            invitation.tokenHash !== event.tokenHash
          ) {
            await this.prisma.recruiterInviteOutbox.update({
              where: { id: event.id },
              data: {
                status: OutboxStatus.FAILED,
                lastError:
                  'Invitation is no longer active or token was superseded',
              },
            });
            continue;
          }

          const inviteUrl = decryptOutboxPayload(event.encryptedPayload, key);

          await this.teamEmailClient.sendRecruiterInvitationEmail({
            email: event.recipientEmail,
            name: event.recipientName,
            organizationName: event.organizationName,
            inviteUrl,
          });

          await this.prisma.recruiterInviteOutbox.update({
            where: { id: event.id },
            data: {
              status: OutboxStatus.SENT,
              sentAt: new Date(),
              lastError: null,
            },
          });
        } catch (err) {
          const errorMessage =
            err instanceof Error ? err.message : 'Unknown delivery error';
          const isTerminal = nextAttemptCount >= MAX_ATTEMPTS;

          await this.prisma.recruiterInviteOutbox.update({
            where: { id: event.id },
            data: {
              status: isTerminal ? OutboxStatus.FAILED : OutboxStatus.PENDING,
              lastError: errorMessage,
              nextRetryAt: isTerminal
                ? event.nextRetryAt
                : new Date(Date.now() + 2 ** nextAttemptCount * 5000),
            },
          });
        }
      }
    } finally {
      this.isProcessing = false;
    }
  }
}
