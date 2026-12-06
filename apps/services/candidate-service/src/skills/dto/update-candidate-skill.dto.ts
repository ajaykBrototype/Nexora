
import { PartialType } from "@nestjs/mapped-types";

import { CreateCandidateSkillDto } from "./create-candidate-skill.dto.js";

export class UpdateCandidateSkillDto extends PartialType(
  CreateCandidateSkillDto,
) {}
