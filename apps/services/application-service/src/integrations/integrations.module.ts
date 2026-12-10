
import { Module } from "@nestjs/common";
import { JobClientService } from "./job-client.service.js";
import { CandidateClientService } from "./candidate-client.service.js";
import { OrganizationClientService } from "./organization-client.service.js";
import { IdentityClientService } from "./identity-client.service.js";

@Module({
  providers: [
    JobClientService,
    CandidateClientService,
    OrganizationClientService,
    IdentityClientService,
  ],
  exports: [
    JobClientService,
    CandidateClientService,
    OrganizationClientService,
    IdentityClientService,
  ],
})
export class IntegrationsModule {}
