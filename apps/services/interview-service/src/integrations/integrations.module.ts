import { Global, Module } from "@nestjs/common";
import { ApplicationClientService } from "./application-client.service.js";
import { OrganizationClientService } from "./organization-client.service.js";

@Global()
@Module({
  providers: [OrganizationClientService, ApplicationClientService],
  exports: [OrganizationClientService, ApplicationClientService],
})
export class IntegrationsModule {}
