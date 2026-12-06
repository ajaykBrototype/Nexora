import { Transform } from "class-transformer";
import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
} from "class-validator";

export class CreateCertificationDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/, { message: "Certification name cannot contain only whitespace" })
  @MaxLength(180)
  name: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/\S/, {
    message: "Issuing organization cannot contain only whitespace",
  })
  @MaxLength(180)
  issuingOrganization: string;

  @IsOptional()
  @IsDateString()
  issueDate?: string | null;

  @IsOptional()
  @IsDateString()
  expiryDate?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  credentialId?: string | null;

  @IsOptional()
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsUrl()
  credentialUrl?: string | null;
}
