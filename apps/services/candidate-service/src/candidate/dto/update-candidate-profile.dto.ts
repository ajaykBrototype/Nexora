import { PartialType } from "@nestjs/mapped-types";
import { CreateCandidateProfileDto } from "./create-candidate-profile.dto.js";

export class UpdateCandidateProfileDto extends PartialType(CreateCandidateProfileDto) {}
