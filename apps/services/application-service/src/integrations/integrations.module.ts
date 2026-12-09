
import { Module } from "@nestjs/common";
import { JobClientService } from "./job-client.service.js";
import { CandidateClientService } from "./candidate-client.service.js";

@Module({
  providers: [JobClientService, CandidateClientService],
  exports: [JobClientService, CandidateClientService],
})
export class IntegrationsModule {}
