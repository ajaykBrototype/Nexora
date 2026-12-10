import { IsNotEmpty, IsString, MaxLength } from "class-validator";

export class GenerateInternalDownloadUrlDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  storageKey!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(1024)
  storageVersionId!: string;
}
