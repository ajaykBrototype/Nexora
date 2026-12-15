import { Module } from "@nestjs/common";
import { InternalServiceGuard } from "../auth/guards/internal-service.guard.js";
import { EmailModule } from "../email/email.module.js";
import { InternalUsersController } from "./internal-users.controller.js";
import { InternalUsersService } from "./internal-users.service.js";

@Module({
  imports: [EmailModule],
  controllers: [InternalUsersController],
  providers: [InternalUsersService, InternalServiceGuard],
})
export class InternalModule {}
