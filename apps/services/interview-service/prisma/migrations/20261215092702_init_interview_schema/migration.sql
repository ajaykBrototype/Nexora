-- CreateEnum
CREATE TYPE "InterviewStatus" AS ENUM ('SCHEDULED', 'COMPLETED', 'CANCELLED', 'NO_SHOW');

-- CreateEnum
CREATE TYPE "InterviewMode" AS ENUM ('VIDEO', 'PHONE', 'ONSITE');

-- CreateEnum
CREATE TYPE "InterviewRoundType" AS ENUM ('TECHNICAL', 'HR', 'MANAGERIAL', 'OTHER');

-- CreateEnum
CREATE TYPE "InterviewerRole" AS ENUM ('LEAD', 'PANELIST');

-- CreateEnum
CREATE TYPE "InterviewRecommendation" AS ENUM ('STRONG_YES', 'YES', 'HOLD', 'NO', 'STRONG_NO');

-- CreateTable
CREATE TABLE "interviews" (
    "id" UUID NOT NULL,
    "application_id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "candidate_user_id" UUID NOT NULL,
    "stage_id" UUID,
    "round_name" VARCHAR(160) NOT NULL,
    "round_number" INTEGER NOT NULL,
    "round_type" "InterviewRoundType" NOT NULL,
    "mode" "InterviewMode" NOT NULL,
    "status" "InterviewStatus" NOT NULL DEFAULT 'SCHEDULED',
    "scheduled_at" TIMESTAMPTZ(3) NOT NULL,
    "timezone" VARCHAR(64) NOT NULL,
    "duration_minutes" INTEGER NOT NULL,
    "meeting_link" VARCHAR(1000),
    "location" VARCHAR(500),
    "instructions" TEXT,
    "scheduled_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "interviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "interview_interviewers" (
    "id" UUID NOT NULL,
    "interview_id" UUID NOT NULL,
    "interviewer_user_id" UUID NOT NULL,
    "role" "InterviewerRole" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "interview_interviewers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "interview_feedbacks" (
    "id" UUID NOT NULL,
    "interview_id" UUID NOT NULL,
    "reviewer_user_id" UUID NOT NULL,
    "technical_rating" INTEGER,
    "communication_rating" INTEGER,
    "problem_solving_rating" INTEGER,
    "overall_rating" INTEGER NOT NULL,
    "recommendation" "InterviewRecommendation" NOT NULL,
    "comments" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "interview_feedbacks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "interview_schedule_history" (
    "id" UUID NOT NULL,
    "interview_id" UUID NOT NULL,
    "previous_scheduled_at" TIMESTAMPTZ(3) NOT NULL,
    "new_scheduled_at" TIMESTAMPTZ(3) NOT NULL,
    "changed_by_user_id" UUID NOT NULL,
    "reason" VARCHAR(1000),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "interview_schedule_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "interviews_application_id_idx" ON "interviews"("application_id");

-- CreateIndex
CREATE INDEX "interviews_organization_id_idx" ON "interviews"("organization_id");

-- CreateIndex
CREATE INDEX "interviews_candidate_user_id_idx" ON "interviews"("candidate_user_id");

-- CreateIndex
CREATE INDEX "interviews_scheduled_at_idx" ON "interviews"("scheduled_at");

-- CreateIndex
CREATE INDEX "interviews_status_idx" ON "interviews"("status");

-- CreateIndex
CREATE INDEX "interviews_organization_id_scheduled_at_idx" ON "interviews"("organization_id", "scheduled_at");

-- CreateIndex
CREATE INDEX "interview_interviewers_interviewer_user_id_idx" ON "interview_interviewers"("interviewer_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "interview_interviewers_interview_id_interviewer_user_id_key" ON "interview_interviewers"("interview_id", "interviewer_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "interview_feedbacks_interview_id_reviewer_user_id_key" ON "interview_feedbacks"("interview_id", "reviewer_user_id");

-- CreateIndex
CREATE INDEX "interview_schedule_history_interview_id_created_at_idx" ON "interview_schedule_history"("interview_id", "created_at");

-- AddForeignKey
ALTER TABLE "interview_interviewers" ADD CONSTRAINT "interview_interviewers_interview_id_fkey" FOREIGN KEY ("interview_id") REFERENCES "interviews"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interview_feedbacks" ADD CONSTRAINT "interview_feedbacks_interview_id_fkey" FOREIGN KEY ("interview_id") REFERENCES "interviews"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interview_schedule_history" ADD CONSTRAINT "interview_schedule_history_interview_id_fkey" FOREIGN KEY ("interview_id") REFERENCES "interviews"("id") ON DELETE CASCADE ON UPDATE CASCADE;
