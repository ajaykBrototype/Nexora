import {
  ArrayUnique,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from "class-validator";

export class ApplicationAnswerDto {
  @IsUUID()
  questionId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(10000)
  answerText?: string;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsUUID("all", { each: true })
  selectedOptionIds?: string[];
}