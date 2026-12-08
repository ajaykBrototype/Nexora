-- DropForeignKey
ALTER TABLE "candidate_resumes" DROP CONSTRAINT "candidate_resumes_uploadSessionId_fkey";

-- CreateIndex
CREATE UNIQUE INDEX "candidate_resumes_uploadSessionId_profileId_key" ON "candidate_resumes"("uploadSessionId", "profileId");

-- CreateIndex
CREATE UNIQUE INDEX "resume_upload_sessions_id_profileId_key" ON "resume_upload_sessions"("id", "profileId");

-- AddForeignKey
ALTER TABLE "candidate_resumes" ADD CONSTRAINT "candidate_resumes_uploadSessionId_profileId_fkey" FOREIGN KEY ("uploadSessionId", "profileId") REFERENCES "resume_upload_sessions"("id", "profileId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- StrengthenCheckConstraint
ALTER TABLE "resume_upload_sessions"
  DROP CONSTRAINT "resume_upload_sessions_completed_at_check",
  ADD CONSTRAINT "resume_upload_sessions_completed_at_check" CHECK (
    ("status" = 'COMPLETED' AND "completedAt" IS NOT NULL)
    OR ("status" <> 'COMPLETED' AND "completedAt" IS NULL)
  );
