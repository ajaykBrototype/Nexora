import { Module } from "@nestjs/common";
import { SuperAdminGuard } from "../auth/guards/super-admin.guard.js";
import { AdminUsersController } from "./admin-users.controller.js";
import { AdminUsersService } from "./admin-users.service.js";

@Module({
  controllers: [AdminUsersController],
  providers: [AdminUsersService, SuperAdminGuard],
})
export class AdminUsersModule {}
