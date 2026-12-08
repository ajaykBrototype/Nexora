import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from "class-validator";

import { WorkMode } from "../../generated/prisma/enums.js";

export class UpsertPreferencesDto {
  @IsOptional()
  @IsString()
  @MaxLength(160)
  desiredJobTitle?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  preferredLocation?: string | null;

  @IsOptional()
  @IsEnum(WorkMode)
  workMode?: WorkMode;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  expectedSalaryMin?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  expectedSalaryMax?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  noticePeriodDays?: number | null;

  @IsOptional()
  @IsBoolean()
  availableToWork?: boolean;
}
