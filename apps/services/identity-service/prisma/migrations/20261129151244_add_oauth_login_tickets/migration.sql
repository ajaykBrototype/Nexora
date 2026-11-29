-- CreateTable
CREATE TABLE "oauth_login_tickets" (
    "id" UUID NOT NULL,
    "code_hash" VARCHAR(64) NOT NULL,
    "user_id" UUID NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "used_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "oauth_login_tickets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "oauth_login_tickets_code_hash_key" ON "oauth_login_tickets"("code_hash");

-- CreateIndex
CREATE INDEX "oauth_login_tickets_expires_at_idx" ON "oauth_login_tickets"("expires_at");

-- CreateIndex
CREATE INDEX "oauth_login_tickets_user_id_idx" ON "oauth_login_tickets"("user_id");

-- CreateIndex
CREATE INDEX "users_email_idx" ON "users"("email");

-- AddForeignKey
ALTER TABLE "oauth_login_tickets" ADD CONSTRAINT "oauth_login_tickets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
