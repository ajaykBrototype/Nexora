import { Module } from '@nestjs/common';
import { InternalServiceGuard } from '../../common/guards/internal-service.guard.js';
import { InternalOrganizationsController } from './internal-organizations.controller.js';
import { TeamController } from './team.controller.js';
import { TeamEmailClient } from './team-email.client.js';
import { TeamInvitationActionsController } from './team-invitation-actions.controller.js';
import { TeamOutboxWorker } from './team-outbox.worker.js';
import { TeamService } from './team.service.js';

@Module({
  controllers: [TeamController, TeamInvitationActionsController, InternalOrganizationsController],
  providers: [TeamService, TeamEmailClient, TeamOutboxWorker, InternalServiceGuard],
})
export class TeamModule {}
