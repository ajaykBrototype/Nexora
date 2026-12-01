import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class AdminRejectOrganizationDto {
  @IsNotEmpty({ message: 'Rejection reason is required' })
  @IsString()
  @MaxLength(2000, { message: 'Rejection reason cannot exceed 2000 characters' })
  reason!: string;
}

export class AdminRequestResubmissionDto {
  @IsNotEmpty({ message: 'Explanation of requested corrections is required' })
  @IsString()
  @MaxLength(2000, { message: 'Explanation cannot exceed 2000 characters' })
  comments!: string;
}
