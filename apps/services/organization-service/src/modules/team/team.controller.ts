import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { CompanyUserGuard } from '../../common/guards/company-user.guard.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import {
  OrganizationAccessGuard,
  type RequestWithOrganizationContext,
} from '../../common/guards/organization-access.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface.js';
import { OrganizationMemberRole } from '../../generated/prisma/enums.js';
import { InviteRecruiterDto } from './dto/invite-recruiter.dto.js';
import { TeamService } from './team.service.js';

@Controller('organizations/team')
@UseGuards(JwtAuthGuard, CompanyUserGuard, OrganizationAccessGuard, RolesGuard)
@Roles(OrganizationMemberRole.OWNER)
export class TeamController {
  constructor(private readonly teamService: TeamService) {}

  @Post('invitations')
  inviteRecruiter(
    @Req() req: RequestWithOrganizationContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: InviteRecruiterDto,
  ) {
    return this.teamService.inviteRecruiter(
      req.organizationId!,
      user.userId,
      dto,
    );
  }

  @Get('invitations')
  listInvitations(@Req() req: RequestWithOrganizationContext) {
    return this.teamService.listInvitations(req.organizationId!);
  }

  @Post('invitations/:id/resend')
  resendInvitation(
    @Req() req: RequestWithOrganizationContext,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.teamService.resendInvitation(req.organizationId!, id);
  }

  @Delete('invitations/:id')
  revokeInvitation(
    @Req() req: RequestWithOrganizationContext,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.teamService.revokeInvitation(req.organizationId!, id);
  }
}
