import { IsOptional, IsUUID } from 'class-validator';

export class AssignRecruiterDto {
  @IsOptional()
  @IsUUID()
  recruiterId?: string | null;
}
