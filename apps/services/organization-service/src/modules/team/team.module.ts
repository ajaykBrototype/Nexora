import { Module } from '@nestjs/common';
import { TeamController } from './team.controller.js';
import { TeamEmailClient } from './team-email.client.js';
import { TeamService } from './team.service.js';

@Module({
  controllers: [TeamController],
  providers: [TeamService, TeamEmailClient],
})
export class TeamModule {}
