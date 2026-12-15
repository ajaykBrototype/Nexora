import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class InvitationTokenDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(256)
  token!: string;
}
