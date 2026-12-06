import {
  IsBoolean,
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from "class-validator";

export class CreateEducationDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/, { message: "Institution name cannot contain only whitespace" })
  @MaxLength(180)
  institution: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/\S/, { message: "Degree cannot contain only whitespace" })
  @MaxLength(120)
  degree: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  fieldOfStudy?: string;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsBoolean()
  currentlyStudying?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  grade?: string;

  @IsOptional()
  @IsString()
  description?: string;
}
