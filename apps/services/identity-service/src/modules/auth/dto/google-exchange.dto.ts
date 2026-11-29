import { IsString, IsNotEmpty, MaxLength } from 'class-validator';

export class GoogleExchangeDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  code: string;
}