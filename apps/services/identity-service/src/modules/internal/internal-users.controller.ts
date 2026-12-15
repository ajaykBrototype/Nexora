import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from "@nestjs/common";
import { InternalServiceGuard } from "../auth/guards/internal-service.guard.js";
import { EmailService } from "../email/email.service.js";
import { BatchUsersDto } from "./dto/batch-users.dto.js";
import { CreateRecruiterUserDto } from "./dto/create-recruiter-user.dto.js";
import { SendRecruiterInviteDto } from "./dto/send-recruiter-invite.dto.js";
import { SendRecruiterResponseDto } from "./dto/send-recruiter-response.dto.js";
import { InternalUsersService } from "./internal-users.service.js";

@Controller("internal/users")
@UseGuards(InternalServiceGuard)
export class InternalUsersController {
  constructor(
    private readonly internalUsersService: InternalUsersService,
    private readonly emailService: EmailService,
  ) {}

  @Post("batch")
  @HttpCode(HttpStatus.OK)
  getUsersBatch(@Body() dto: BatchUsersDto) {
    return this.internalUsersService.getUsersBatch(dto.userIds);
  }

  @Post("create-recruiter")
  @HttpCode(HttpStatus.CREATED)
  createRecruiter(@Body() dto: CreateRecruiterUserDto) {
    return this.internalUsersService.createRecruiterUser(dto);
  }

  @Post("send-recruiter-invite")
  @HttpCode(HttpStatus.OK)
  async sendRecruiterInvite(@Body() dto: SendRecruiterInviteDto) {
    await this.emailService.sendRecruiterInvitationEmail(dto);
    return { sent: true };
  }

  @Post("send-recruiter-response")
  @HttpCode(HttpStatus.OK)
  async sendRecruiterResponse(@Body() dto: SendRecruiterResponseDto) {
    await this.emailService.sendRecruiterResponseEmail(dto);
    return { sent: true };
  }
}
