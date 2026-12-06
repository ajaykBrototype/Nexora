import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  Matches,
} from "class-validator";

import { ProficiencyLevel } from "../../generated/prisma/enums.js";

export class CreateCandidateSkillDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/, { message: "Skill name cannot contain only whitespace" })
  @MaxLength(100)
  name: string;

  @IsOptional()
  @IsEnum(ProficiencyLevel)
  proficiency?: ProficiencyLevel;

  @IsOptional()
  @IsNumber()
  @Min(0)
  yearsOfExperience?: number;
}