import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import type { Request } from "express";
import { CandidateRoleGuard } from "../auth/guards/candidate-role.guard.js";
import { CompanyUserGuard } from "../auth/guards/company-user.guard.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import type { AuthenticatedUser } from "../auth/interfaces/jwt-payload.interface.js";
import { ListInterviewsQueryDto } from "./dto/list-interviews-query.dto.js";
import { ScheduleInterviewDto } from "./dto/schedule-interview.dto.js";
import { InterviewsService } from "./interviews.service.js";

interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
}

@Controller("interviews")
@UseGuards(JwtAuthGuard)
export class InterviewsController {
  constructor(private readonly interviewsService: InterviewsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(CompanyUserGuard)
  scheduleInterview(
    @Req() request: AuthenticatedRequest,
    @Body() dto: ScheduleInterviewDto,
  ) {
    return this.interviewsService.scheduleInterview(
      request.headers.authorization ?? "",
      request.user,
      dto,
    );
  }

  @Get("my")
  @UseGuards(CompanyUserGuard)
  listMyInterviews(
    @Req() request: AuthenticatedRequest,
    @Query() query: ListInterviewsQueryDto,
  ) {
    return this.interviewsService.listMyInterviews(
      request.headers.authorization ?? "",
      request.user,
      query,
    );
  }

  @Get("candidate/my")
  @UseGuards(CandidateRoleGuard)
  listCandidateInterviews(
    @Req() request: AuthenticatedRequest,
    @Query() query: ListInterviewsQueryDto,
  ) {
    return this.interviewsService.listCandidateInterviews(request.user, query);
  }

  @Get()
  @UseGuards(CompanyUserGuard)
  listInterviews(
    @Req() request: AuthenticatedRequest,
    @Query() query: ListInterviewsQueryDto,
  ) {
    return this.interviewsService.listInterviews(
      request.headers.authorization ?? "",
      request.user,
      query,
    );
  }

  @Get(":id")
  getInterviewById(
    @Req() request: AuthenticatedRequest,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.interviewsService.getInterviewById(
      request.headers.authorization ?? "",
      request.user,
      id,
    );
  }
}
