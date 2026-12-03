-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'PAUSED', 'CLOSED', 'EXPIRED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "EmploymentType" AS ENUM ('FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP', 'TEMPORARY');

-- CreateEnum
CREATE TYPE "WorkMode" AS ENUM ('ONSITE', 'REMOTE', 'HYBRID');

-- CreateEnum
CREATE TYPE "ExperienceLevel" AS ENUM ('ENTRY_LEVEL', 'JUNIOR', 'MID_LEVEL', 'SENIOR', 'LEAD', 'EXECUTIVE');

-- CreateEnum
CREATE TYPE "SalaryPeriod" AS ENUM ('YEARLY', 'MONTHLY', 'HOURLY');

-- CreateEnum
CREATE TYPE "SkillRequirementType" AS ENUM ('REQUIRED', 'PREFERRED');

-- CreateEnum
CREATE TYPE "SkillProficiency" AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT');

-- CreateEnum
CREATE TYPE "QualificationType" AS ENUM ('MINIMUM', 'PREFERRED');

-- CreateEnum
CREATE TYPE "ScreeningQuestionType" AS ENUM ('TEXT', 'SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'YES_NO', 'NUMBER');

-- CreateEnum
CREATE TYPE "JobReportStatus" AS ENUM ('PENDING', 'UNDER_REVIEW', 'RESOLVED', 'DISMISSED');

-- CreateTable
CREATE TABLE "job_categories" (
    "id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "slug" VARCHAR(120) NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "job_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jobs" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "created_by" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "slug" VARCHAR(220) NOT NULL,
    "summary" VARCHAR(500) NOT NULL,
    "description" TEXT NOT NULL,
    "department" VARCHAR(120),
    "employment_type" "EmploymentType" NOT NULL,
    "work_mode" "WorkMode" NOT NULL,
    "experience_level" "ExperienceLevel" NOT NULL,
    "min_experience" INTEGER,
    "max_experience" INTEGER,
    "number_of_openings" INTEGER NOT NULL DEFAULT 1,
    "min_salary" DECIMAL(12,2),
    "max_salary" DECIMAL(12,2),
    "currency" VARCHAR(3) DEFAULT 'INR',
    "salary_period" "SalaryPeriod",
    "is_salary_visible" BOOLEAN NOT NULL DEFAULT true,
    "role_overview" TEXT,
    "expected_outcomes" TEXT,
    "application_deadline" TIMESTAMPTZ(3),
    "max_applications" INTEGER,
    "allow_applications" BOOLEAN NOT NULL DEFAULT true,
    "status" "JobStatus" NOT NULL DEFAULT 'DRAFT',
    "published_at" TIMESTAMPTZ(3),
    "closed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_locations" (
    "id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "city" VARCHAR(100) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_skills" (
    "id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "requirement_type" "SkillRequirementType" NOT NULL DEFAULT 'REQUIRED',
    "proficiency" "SkillProficiency",

    CONSTRAINT "job_skills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_responsibilities" (
    "id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "description" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "job_responsibilities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_qualifications" (
    "id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "type" "QualificationType" NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "description" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "job_qualifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_benefits" (
    "id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "job_benefits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_hiring_stages" (
    "id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" TEXT,
    "sort_order" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "job_hiring_stages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_screening_questions" (
    "id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "question" TEXT NOT NULL,
    "description" TEXT,
    "type" "ScreeningQuestionType" NOT NULL,
    "is_required" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "job_screening_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_screening_question_options" (
    "id" UUID NOT NULL,
    "question_id" UUID NOT NULL,
    "label" VARCHAR(180) NOT NULL,
    "value" VARCHAR(180) NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "job_screening_question_options_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_attachments" (
    "id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "original_name" VARCHAR(255) NOT NULL,
    "storage_key" VARCHAR(500) NOT NULL,
    "mime_type" VARCHAR(120) NOT NULL,
    "file_size" BIGINT NOT NULL,
    "uploaded_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_reports" (
    "id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "reporter_id" UUID NOT NULL,
    "reason" VARCHAR(180) NOT NULL,
    "description" TEXT,
    "status" "JobReportStatus" NOT NULL DEFAULT 'PENDING',
    "reviewed_by" UUID,
    "review_remarks" TEXT,
    "reviewed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "job_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_audit_logs" (
    "id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "action" VARCHAR(100) NOT NULL,
    "entity_type" VARCHAR(100) NOT NULL,
    "entity_id" UUID,
    "old_values" JSONB,
    "new_values" JSONB,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "job_categories_name_key" ON "job_categories"("name");

-- CreateIndex
CREATE UNIQUE INDEX "job_categories_slug_key" ON "job_categories"("slug");

-- CreateIndex
CREATE INDEX "jobs_organization_id_status_idx" ON "jobs"("organization_id", "status");

-- CreateIndex
CREATE INDEX "jobs_category_id_status_idx" ON "jobs"("category_id", "status");

-- CreateIndex
CREATE INDEX "jobs_status_published_at_idx" ON "jobs"("status", "published_at");

-- CreateIndex
CREATE INDEX "jobs_application_deadline_idx" ON "jobs"("application_deadline");

-- CreateIndex
CREATE INDEX "jobs_created_by_idx" ON "jobs"("created_by");

-- CreateIndex
CREATE UNIQUE INDEX "jobs_organization_id_slug_key" ON "jobs"("organization_id", "slug");

-- CreateIndex
CREATE INDEX "job_locations_job_id_idx" ON "job_locations"("job_id");

-- CreateIndex
CREATE INDEX "job_locations_city_idx" ON "job_locations"("city");

-- CreateIndex
CREATE INDEX "job_skills_job_id_idx" ON "job_skills"("job_id");

-- CreateIndex
CREATE INDEX "job_skills_name_idx" ON "job_skills"("name");

-- CreateIndex
CREATE INDEX "job_responsibilities_job_id_idx" ON "job_responsibilities"("job_id");

-- CreateIndex
CREATE INDEX "job_qualifications_job_id_idx" ON "job_qualifications"("job_id");

-- CreateIndex
CREATE INDEX "job_benefits_job_id_idx" ON "job_benefits"("job_id");

-- CreateIndex
CREATE INDEX "job_hiring_stages_job_id_idx" ON "job_hiring_stages"("job_id");

-- CreateIndex
CREATE UNIQUE INDEX "job_hiring_stages_job_id_sort_order_key" ON "job_hiring_stages"("job_id", "sort_order");

-- CreateIndex
CREATE INDEX "job_screening_questions_job_id_idx" ON "job_screening_questions"("job_id");

-- CreateIndex
CREATE INDEX "job_screening_question_options_question_id_idx" ON "job_screening_question_options"("question_id");

-- CreateIndex
CREATE UNIQUE INDEX "job_screening_question_options_question_id_sort_order_key" ON "job_screening_question_options"("question_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "job_attachments_storage_key_key" ON "job_attachments"("storage_key");

-- CreateIndex
CREATE INDEX "job_attachments_job_id_idx" ON "job_attachments"("job_id");

-- CreateIndex
CREATE INDEX "job_attachments_uploaded_by_idx" ON "job_attachments"("uploaded_by");

-- CreateIndex
CREATE INDEX "job_reports_job_id_status_idx" ON "job_reports"("job_id", "status");

-- CreateIndex
CREATE INDEX "job_reports_reporter_id_idx" ON "job_reports"("reporter_id");

-- CreateIndex
CREATE INDEX "job_audit_logs_job_id_created_at_idx" ON "job_audit_logs"("job_id", "created_at");

-- CreateIndex
CREATE INDEX "job_audit_logs_actor_id_idx" ON "job_audit_logs"("actor_id");

-- CreateIndex
CREATE INDEX "job_audit_logs_action_idx" ON "job_audit_logs"("action");

-- AddForeignKey
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "job_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_locations" ADD CONSTRAINT "job_locations_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_skills" ADD CONSTRAINT "job_skills_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_responsibilities" ADD CONSTRAINT "job_responsibilities_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_qualifications" ADD CONSTRAINT "job_qualifications_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_benefits" ADD CONSTRAINT "job_benefits_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_hiring_stages" ADD CONSTRAINT "job_hiring_stages_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_screening_questions" ADD CONSTRAINT "job_screening_questions_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_screening_question_options" ADD CONSTRAINT "job_screening_question_options_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "job_screening_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_attachments" ADD CONSTRAINT "job_attachments_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_reports" ADD CONSTRAINT "job_reports_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_audit_logs" ADD CONSTRAINT "job_audit_logs_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
