-- CreateTable
CREATE TABLE "saved_jobs" (
    "id" UUID NOT NULL,
    "profileId" UUID NOT NULL,
    "jobId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saved_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "saved_jobs_profileId_createdAt_idx" ON "saved_jobs"("profileId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "saved_jobs_profileId_jobId_key" ON "saved_jobs"("profileId", "jobId");

-- AddForeignKey
ALTER TABLE "saved_jobs" ADD CONSTRAINT "saved_jobs_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "candidate_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
