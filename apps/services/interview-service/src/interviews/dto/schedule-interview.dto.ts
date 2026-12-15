import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import {
  InterviewMode,
  InterviewRoundType,
} from "../../generated/prisma/enums.js";

export class ScheduleInterviewDto {
  @IsUUID()
  applicationId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  roundName!: string;

  @IsInt()
  @Min(1)
  roundNumber!: number;

  @IsEnum(InterviewRoundType)
  roundType!: InterviewRoundType;

  @IsEnum(InterviewMode)
  mode!: InterviewMode;

  @IsDateString()
  scheduledAt!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  timezone!: string;

  @IsInt()
  @Min(1)
  @Max(480)
  durationMinutes!: number;

  @IsOptional()
  @IsUrl()
  @MaxLength(1000)
  meetingLink?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  location?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  instructions?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  interviewerUserIds!: string[];
}
