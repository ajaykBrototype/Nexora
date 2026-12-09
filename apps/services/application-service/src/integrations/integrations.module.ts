
import { Module } from "@nestjs/common";
import { JobClientService } from "./job-client.service.js";
import { CandidateClientService } from "./candidate-client.service.js";
import { OrganizationClientService } from "./organization-client.service.js";

@Module({
  providers: [
    JobClientService,
    CandidateClientService,
    OrganizationClientService,
  ],
  exports: [
    JobClientService,
    CandidateClientService,
    OrganizationClientService,
  ],
})
export class IntegrationsModule {}
