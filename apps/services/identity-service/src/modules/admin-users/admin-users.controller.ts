import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseGuards,
} from "@nestjs/common";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import { SuperAdminGuard } from "../auth/guards/super-admin.guard.js";
import { AdminUsersService } from "./admin-users.service.js";
import { ListAdminUsersDto } from "./dto/list-admin-users.dto.js";

@Controller("admin/users")
@UseGuards(JwtAuthGuard, SuperAdminGuard)
export class AdminUsersController {
  constructor(private readonly adminUsersService: AdminUsersService) {}

  @Get()
  listCandidates(@Query() query: ListAdminUsersDto) {
    return this.adminUsersService.listCandidates(query);
  }

  @Patch(":userId/deactivate")
  deactivateCandidate(@Param("userId", ParseUUIDPipe) userId: string) {
    return this.adminUsersService.deactivateCandidate(userId);
  }

  @Patch(":userId/activate")
  activateCandidate(@Param("userId", ParseUUIDPipe) userId: string) {
    return this.adminUsersService.activateCandidate(userId);
  }
}
