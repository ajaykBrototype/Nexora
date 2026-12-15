import { IsOptional, IsString, MaxLength } from "class-validator";

export class WithdrawApplicationDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}
