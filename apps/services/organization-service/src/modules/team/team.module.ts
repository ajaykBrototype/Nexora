import { Module } from '@nestjs/common';
import { TeamController } from './team.controller.js';
import { TeamEmailClient } from './team-email.client.js';
import { TeamInvitationActionsController } from './team-invitation-actions.controller.js';
import { TeamOutboxWorker } from './team-outbox.worker.js';
import { TeamService } from './team.service.js';

@Module({
  controllers: [TeamController, TeamInvitationActionsController],
  providers: [TeamService, TeamEmailClient, TeamOutboxWorker],
})
export class TeamModule {}
