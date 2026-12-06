import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from "class-validator";

import { EmploymentType } from "../../generated/prisma/enums.js";

export class CreateExperienceDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/, { message: "Company cannot contain only whitespace" })
  @MaxLength(180)
  company: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/\S/, { message: "Position cannot contain only whitespace" })
  @MaxLength(160)
  position: string;

  @IsOptional()
  @IsEnum(EmploymentType)
  employmentType?: EmploymentType;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  location?: string;

  @IsDateString()
  startDate: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsBoolean()
  currentlyWorking?: boolean;

  @IsOptional()
  @IsString()
  description?: string;
}
