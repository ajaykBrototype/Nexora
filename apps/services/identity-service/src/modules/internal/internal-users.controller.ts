import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from "@nestjs/common";
import { InternalServiceGuard } from "../auth/guards/internal-service.guard.js";
import { BatchUsersDto } from "./dto/batch-users.dto.js";
import { InternalUsersService } from "./internal-users.service.js";

@Controller("internal/users")
@UseGuards(InternalServiceGuard)
export class InternalUsersController {
  constructor(private readonly internalUsersService: InternalUsersService) {}

  @Post("batch")
  @HttpCode(HttpStatus.OK)
  getUsersBatch(@Body() dto: BatchUsersDto) {
    return this.internalUsersService.getUsersBatch(dto.userIds);
  }
}
