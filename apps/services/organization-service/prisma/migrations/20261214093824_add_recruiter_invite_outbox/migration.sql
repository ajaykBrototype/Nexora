-- CreateEnum
CREATE TYPE "OutboxStatus" AS ENUM ('PENDING', 'PROCESSING', 'SENT', 'FAILED');

-- CreateTable
CREATE TABLE "recruiter_invite_outbox" (
    "id" UUID NOT NULL,
    "invitation_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "token_hash" VARCHAR(64) NOT NULL,
    "recipient_email" VARCHAR(255) NOT NULL,
    "recipient_name" VARCHAR(160) NOT NULL,
    "organization_name" VARCHAR(255) NOT NULL,
    "encrypted_payload" TEXT NOT NULL,
    "status" "OutboxStatus" NOT NULL DEFAULT 'PENDING',
    "attempt_count" INTEGER NOT NULL DEFAULT 0,
    "next_retry_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_error" TEXT,
    "sent_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "recruiter_invite_outbox_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "recruiter_invite_outbox_status_next_retry_at_idx" ON "recruiter_invite_outbox"("status", "next_retry_at");

-- CreateIndex
CREATE INDEX "recruiter_invite_outbox_invitation_id_status_idx" ON "recruiter_invite_outbox"("invitation_id", "status");

-- AddForeignKey
ALTER TABLE "recruiter_invite_outbox" ADD CONSTRAINT "recruiter_invite_outbox_invitation_id_fkey" FOREIGN KEY ("invitation_id") REFERENCES "organization_invitations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
