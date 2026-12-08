import { Transform } from "class-transformer";
import {
  Equals,
  IsInt,
  IsNotEmpty,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from "class-validator";

import { MAX_UPLOAD_FILE_SIZE_BYTES } from "../../storage/storage.constants.js";

export class InitiateResumeUploadDto {
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/, { message: "File name cannot contain only whitespace" })
  @MaxLength(255)
  fileName: string;

  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @Equals("application/pdf", {
    message: "Only application/pdf files are allowed",
  })
  mimeType: string;

  @IsInt()
  @Min(1)
  @Max(MAX_UPLOAD_FILE_SIZE_BYTES)
  fileSize: number;
}
