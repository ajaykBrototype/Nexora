import { IsEmail, IsString, Matches, MaxLength } from 'class-validator';

export class VerifyPasswordResetOtpDto {
  @IsEmail({}, { message: 'Please provide a valid email address' })
  @MaxLength(255)
  email: string;

  @IsString()
  @Matches(/^\d{6}$/, {
    message: 'OTP must be exactly 6 digits',
  })
  otp: string;
}
