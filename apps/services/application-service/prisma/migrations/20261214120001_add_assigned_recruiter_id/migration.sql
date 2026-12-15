-- AlterTable
ALTER TABLE "applications" ADD COLUMN     "assignedRecruiterId" UUID;

-- CreateIndex
CREATE INDEX "applications_organizationId_assignedRecruiterId_idx" ON "applications"("organizationId", "assignedRecruiterId");
