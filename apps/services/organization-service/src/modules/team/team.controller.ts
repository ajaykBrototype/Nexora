import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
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

  @Get('members')
  listMembers(@Req() req: RequestWithOrganizationContext) {
    return this.teamService.listMembers(req.organizationId!);
  }

  @Patch('members/:memberId/suspend')
  suspendMember(
    @Req() req: RequestWithOrganizationContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('memberId', ParseUUIDPipe) memberId: string,
  ) {
    return this.teamService.suspendMember(
      req.organizationId!,
      user.userId,
      memberId,
    );
  }

  @Patch('members/:memberId/reactivate')
  reactivateMember(
    @Req() req: RequestWithOrganizationContext,
    @Param('memberId', ParseUUIDPipe) memberId: string,
  ) {
    return this.teamService.reactivateMember(req.organizationId!, memberId);
  }

  @Delete('members/:memberId')
  removeMember(
    @Req() req: RequestWithOrganizationContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('memberId', ParseUUIDPipe) memberId: string,
  ) {
    return this.teamService.removeMember(
      req.organizationId!,
      user.userId,
      memberId,
    );
  }

  @Get('invitations')
  listInvitations(@Req() req: RequestWithOrganizationContext) {
    return this.teamService.listInvitations(req.organizationId!);
  }

  @Post('invitations/:invitationId/resend')
  resendInvitation(
    @Req() req: RequestWithOrganizationContext,
    @Param('invitationId', ParseUUIDPipe) invitationId: string,
  ) {
    return this.teamService.resendInvitation(req.organizationId!, invitationId);
  }

  @Delete('invitations/:invitationId')
  revokeInvitation(
    @Req() req: RequestWithOrganizationContext,
    @Param('invitationId', ParseUUIDPipe) invitationId: string,
  ) {
    return this.teamService.revokeInvitation(req.organizationId!, invitationId);
  }
}
