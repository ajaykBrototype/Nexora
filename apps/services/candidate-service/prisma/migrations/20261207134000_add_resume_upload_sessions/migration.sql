-- CreateEnum
CREATE TYPE "ResumeUploadStatus" AS ENUM ('PENDING', 'COMPLETED', 'EXPIRED', 'FAILED');

-- AlterTable
ALTER TABLE "candidate_resumes" ADD COLUMN     "uploadSessionId" UUID;

-- CreateTable
CREATE TABLE "resume_upload_sessions" (
    "id" UUID NOT NULL,
    "profileId" UUID NOT NULL,
    "fileName" VARCHAR(255) NOT NULL,
    "stagingKey" VARCHAR(512) NOT NULL,
    "mimeType" VARCHAR(100) NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "status" "ResumeUploadStatus" NOT NULL DEFAULT 'PENDING',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "resume_upload_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "resume_upload_sessions_stagingKey_key" ON "resume_upload_sessions"("stagingKey");

-- CreateIndex
CREATE INDEX "resume_upload_sessions_profileId_status_idx" ON "resume_upload_sessions"("profileId", "status");

-- CreateIndex
CREATE INDEX "resume_upload_sessions_status_expiresAt_idx" ON "resume_upload_sessions"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "resume_upload_sessions_profileId_createdAt_idx" ON "resume_upload_sessions"("profileId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "candidate_resumes_uploadSessionId_key" ON "candidate_resumes"("uploadSessionId");

-- CreateIndex
CREATE UNIQUE INDEX "candidate_resumes_storageKey_key" ON "candidate_resumes"("storageKey");

-- CreateIndex
CREATE INDEX "candidate_resumes_profileId_isDefault_idx" ON "candidate_resumes"("profileId", "isDefault");

-- AddForeignKey
ALTER TABLE "candidate_resumes" ADD CONSTRAINT "candidate_resumes_uploadSessionId_fkey" FOREIGN KEY ("uploadSessionId") REFERENCES "resume_upload_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resume_upload_sessions" ADD CONSTRAINT "resume_upload_sessions_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "candidate_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CheckConstraints
ALTER TABLE "candidate_resumes"
  ADD CONSTRAINT "candidate_resumes_file_size_check" CHECK ("fileSize" > 0 AND "fileSize" <= 5242880),
  ADD CONSTRAINT "candidate_resumes_mime_type_check" CHECK ("mimeType" = 'application/pdf');

CREATE UNIQUE INDEX "candidate_resumes_one_default_per_profile"
  ON "candidate_resumes" ("profileId")
  WHERE "isDefault" = true;

ALTER TABLE "resume_upload_sessions"
  ADD CONSTRAINT "resume_upload_sessions_file_size_check" CHECK ("fileSize" > 0 AND "fileSize" <= 5242880),
  ADD CONSTRAINT "resume_upload_sessions_mime_type_check" CHECK ("mimeType" = 'application/pdf'),
  ADD CONSTRAINT "resume_upload_sessions_expiry_check" CHECK ("expiresAt" > "createdAt"),
  ADD CONSTRAINT "resume_upload_sessions_completed_at_check" CHECK ("status" <> 'COMPLETED' OR "completedAt" IS NOT NULL);
