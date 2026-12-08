-- AlterTable
ALTER TABLE "candidate_resumes" ADD COLUMN     "storageVersionId" VARCHAR(1024);

-- AlterTable
ALTER TABLE "resume_upload_sessions" ADD COLUMN     "stagingVersionId" VARCHAR(1024);
