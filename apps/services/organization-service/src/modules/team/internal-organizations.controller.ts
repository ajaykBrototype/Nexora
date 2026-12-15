import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { InternalServiceGuard } from '../../common/guards/internal-service.guard.js';
import { ValidateMembersDto } from './dto/validate-members.dto.js';
import { TeamService } from './team.service.js';

@Controller('internal/organizations')
@UseGuards(InternalServiceGuard)
export class InternalOrganizationsController {
  constructor(private readonly teamService: TeamService) {}

  @Post(':organizationId/members/validate')
  @HttpCode(HttpStatus.OK)
  validateMembers(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() dto: ValidateMembersDto,
  ) {
    return this.teamService.validateMembers(organizationId, dto.userIds);
  }
}
