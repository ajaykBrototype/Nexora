import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { IntegrationsModule } from "../integrations/integrations.module.js";
import { ApplicationsController } from "./applications.controller.js";
import { InternalApplicationsController } from "./internal-applications.controller.js";
import { ApplicationsService } from "./applications.service.js";

@Module({
  imports: [AuthModule, IntegrationsModule],
  controllers: [ApplicationsController, InternalApplicationsController],
  providers: [ApplicationsService],
})
export class ApplicationsModule {}