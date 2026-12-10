import { Module } from "@nestjs/common";
import { InternalServiceGuard } from "../auth/guards/internal-service.guard.js";
import { InternalUsersController } from "./internal-users.controller.js";
import { InternalUsersService } from "./internal-users.service.js";

@Module({
  controllers: [InternalUsersController],
  providers: [InternalUsersService, InternalServiceGuard],
})
export class InternalModule {}
