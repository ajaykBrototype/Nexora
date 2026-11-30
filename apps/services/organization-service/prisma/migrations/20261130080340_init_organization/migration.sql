-- CreateEnum
CREATE TYPE "OrganizationEntityType" AS ENUM ('PRIVATE_LIMITED', 'PUBLIC_LIMITED', 'LLP', 'PARTNERSHIP', 'SOLE_PROPRIETORSHIP', 'CORPORATION', 'NON_PROFIT', 'OTHER');

-- CreateEnum
CREATE TYPE "OrganizationStatus" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'RESUBMISSION_REQUIRED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "OrganizationMemberRole" AS ENUM ('OWNER', 'ADMIN', 'MEMBER');

-- CreateEnum
CREATE TYPE "OrganizationDocumentType" AS ENUM ('BUSINESS_REGISTRATION_CERTIFICATE', 'TAX_REGISTRATION_CERTIFICATE', 'COMPANY_ADDRESS_PROOF', 'AUTHORIZED_SIGNATORY_DOCUMENT');

-- CreateEnum
CREATE TYPE "OrganizationDocumentStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'REPLACEMENT_REQUIRED');

-- CreateEnum
CREATE TYPE "OrganizationReviewDecision" AS ENUM ('APPROVED', 'REJECTED', 'RESUBMISSION_REQUIRED', 'SUSPENDED', 'REINSTATED');

-- CreateTable
CREATE TABLE "organizations" (
    "id" UUID NOT NULL,
    "legal_name" VARCHAR(255),
    "display_name" VARCHAR(255),
    "website" VARCHAR(500),
    "logo_url" VARCHAR(1000),
    "company_size" VARCHAR(50),
    "industry" VARCHAR(100),
    "status" "OrganizationStatus" NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_members" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "identity_user_id" UUID NOT NULL,
    "role" "OrganizationMemberRole" NOT NULL DEFAULT 'OWNER',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "organization_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_legal_details" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "country_code" VARCHAR(2) NOT NULL,
    "entity_type" "OrganizationEntityType" NOT NULL,
    "registration_number" VARCHAR(150),
    "cin" VARCHAR(25),
    "llpin" VARCHAR(25),
    "gstin" VARCHAR(20),
    "tax_identifier" VARCHAR(100),
    "incorporation_date" DATE,
    "registered_address_line1" VARCHAR(255),
    "registered_address_line2" VARCHAR(255),
    "city" VARCHAR(100),
    "state_province" VARCHAR(100),
    "postal_code" VARCHAR(20),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "organization_legal_details_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_documents" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "document_type" "OrganizationDocumentType" NOT NULL,
    "status" "OrganizationDocumentStatus" NOT NULL DEFAULT 'PENDING',
    "original_name" VARCHAR(255) NOT NULL,
    "storage_key" VARCHAR(1000) NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "file_size" BIGINT NOT NULL,
    "uploaded_by" UUID NOT NULL,
    "rejection_reason" VARCHAR(1000),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "organization_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_reviews" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "reviewer_id" UUID NOT NULL,
    "decision" "OrganizationReviewDecision" NOT NULL,
    "remarks" VARCHAR(2000),
    "reviewed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organization_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_audit_logs" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "action" VARCHAR(100) NOT NULL,
    "entity_type" VARCHAR(100),
    "entity_id" VARCHAR(100),
    "old_values" JSONB,
    "new_values" JSONB,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organization_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "organizations_status_idx" ON "organizations"("status");

-- CreateIndex
CREATE INDEX "organizations_legal_name_idx" ON "organizations"("legal_name");

-- CreateIndex
CREATE INDEX "organization_members_identity_user_id_is_active_idx" ON "organization_members"("identity_user_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "organization_members_organization_id_identity_user_id_key" ON "organization_members"("organization_id", "identity_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "organization_legal_details_organization_id_key" ON "organization_legal_details"("organization_id");

-- CreateIndex
CREATE INDEX "organization_legal_details_country_code_registration_number_idx" ON "organization_legal_details"("country_code", "registration_number");

-- CreateIndex
CREATE UNIQUE INDEX "organization_documents_storage_key_key" ON "organization_documents"("storage_key");

-- CreateIndex
CREATE INDEX "organization_documents_organization_id_document_type_idx" ON "organization_documents"("organization_id", "document_type");

-- CreateIndex
CREATE INDEX "organization_documents_organization_id_status_idx" ON "organization_documents"("organization_id", "status");

-- CreateIndex
CREATE INDEX "organization_reviews_organization_id_reviewed_at_idx" ON "organization_reviews"("organization_id", "reviewed_at");

-- CreateIndex
CREATE INDEX "organization_reviews_reviewer_id_idx" ON "organization_reviews"("reviewer_id");

-- CreateIndex
CREATE INDEX "organization_audit_logs_organization_id_created_at_idx" ON "organization_audit_logs"("organization_id", "created_at");

-- CreateIndex
CREATE INDEX "organization_audit_logs_actor_id_idx" ON "organization_audit_logs"("actor_id");

-- CreateIndex
CREATE INDEX "organization_audit_logs_action_idx" ON "organization_audit_logs"("action");

-- AddForeignKey
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_legal_details" ADD CONSTRAINT "organization_legal_details_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_documents" ADD CONSTRAINT "organization_documents_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_reviews" ADD CONSTRAINT "organization_reviews_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_audit_logs" ADD CONSTRAINT "organization_audit_logs_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
