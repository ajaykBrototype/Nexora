import { IsEmail, IsIn, IsNotEmpty, IsString, MaxLength } from "class-validator";

export class SendRecruiterResponseDto {
  @IsEmail()
  adminEmail!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  recruiterName!: string;

  @IsEmail()
  recruiterEmail!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  organizationName!: string;

  @IsIn(["ACCEPTED", "DECLINED"])
  decision!: "ACCEPTED" | "DECLINED";
}
