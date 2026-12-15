import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface.js';
import { AcceptInvitationWithPasswordDto } from './dto/accept-invitation-with-password.dto.js';
import { InvitationTokenDto } from './dto/invitation-token.dto.js';
import { TeamService } from './team.service.js';

@Controller('organizations/team/invitations')
export class TeamInvitationActionsController {
  constructor(private readonly teamService: TeamService) {}

  @Get('details')
  getInvitationDetails(@Query() query: InvitationTokenDto) {
    return this.teamService.getInvitationDetails(query.token);
  }

  @Post('accept')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  acceptInvitation(
    @Body() dto: InvitationTokenDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.teamService.acceptInvitation(dto.token, user);
  }

  @Post('accept-with-password')
  @HttpCode(HttpStatus.OK)
  acceptInvitationWithPassword(@Body() dto: AcceptInvitationWithPasswordDto) {
    return this.teamService.acceptInvitationWithPassword(
      dto.token,
      dto.password,
    );
  }

  @Post('decline')
  @HttpCode(HttpStatus.OK)
  declineInvitation(@Body() dto: InvitationTokenDto) {
    return this.teamService.declineInvitation(dto.token);
  }
}
