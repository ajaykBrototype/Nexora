import {
  IsArray,
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  ValidateIf,
} from "class-validator";

export class CreateProjectDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/, { message: "Project title cannot contain only whitespace" })
  @MaxLength(160)
  title: string;

  @IsOptional()
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsUrl()
  projectUrl?: string | null;

  @IsOptional()
  @IsUrl()
  repositoryUrl?: string | null;

  @ValidateIf((_, value) => value !== undefined)
  @IsArray()
  @IsString({ each: true })
  technologies?: string[];

  @IsOptional()
  @IsDateString()
  startDate?: string | null;

  @IsOptional()
  @IsDateString()
  endDate?: string | null;
}
