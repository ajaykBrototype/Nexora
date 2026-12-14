import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class InviteRecruiterDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  name!: string;

  @IsEmail()
  @MaxLength(255)
  email!: string;
}
