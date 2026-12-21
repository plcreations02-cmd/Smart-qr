-- Additive migration for Sales Executive portal, multi-business sites, locked-field change requests,
-- logo/banner metadata, 6 QR landing-page themes, and tokenVersion session invalidation.
-- Zero destructive operations. Do NOT execute on production without explicit approval.

ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'SALES_EXECUTIVE';

DO $$ BEGIN
  CREATE TYPE "RegistrationApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "QrTheme" AS ENUM ('MODERN_BUSINESS', 'PREMIUM', 'MINIMAL', 'CREATIVE', 'CORPORATE', 'ELEGANT');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "ChangeRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "fullName" TEXT,
  ADD COLUMN IF NOT EXISTS "phone" TEXT,
  ADD COLUMN IF NOT EXISTS "tokenVersion" INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS "users_role_idx" ON "users"("role");

ALTER TABLE "member_profiles"
  ADD COLUMN IF NOT EXISTS "logoMeta" JSONB,
  ADD COLUMN IF NOT EXISTS "bannerUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "bannerMeta" JSONB,
  ADD COLUMN IF NOT EXISTS "qrTheme" "QrTheme" NOT NULL DEFAULT 'MODERN_BUSINESS',
  ADD COLUMN IF NOT EXISTS "createdBySalesId" TEXT,
  ADD COLUMN IF NOT EXISTS "registrationApprovalStatus" "RegistrationApprovalStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN IF NOT EXISTS "registrationDecisionNote" TEXT,
  ADD COLUMN IF NOT EXISTS "registrationReviewedById" TEXT,
  ADD COLUMN IF NOT EXISTS "registrationReviewedAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "member_profiles_createdBySalesId_idx" ON "member_profiles"("createdBySalesId");
CREATE INDEX IF NOT EXISTS "member_profiles_registrationApprovalStatus_idx" ON "member_profiles"("registrationApprovalStatus");

DO $$ BEGIN
  ALTER TABLE "member_profiles"
    ADD CONSTRAINT "member_profiles_createdBySalesId_fkey"
    FOREIGN KEY ("createdBySalesId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS "business_sites" (
  "id" TEXT NOT NULL,
  "memberUserId" TEXT NOT NULL,
  "createdBySalesId" TEXT,
  "businessName" TEXT NOT NULL,
  "ownerName" TEXT NOT NULL,
  "category" TEXT NOT NULL DEFAULT 'General',
  "logoUrl" TEXT,
  "logoMeta" JSONB,
  "bannerUrl" TEXT,
  "bannerMeta" JSONB,
  "description" TEXT,
  "websiteUrl" TEXT,
  "googleReviewUrl" TEXT,
  "whatsappNumber" TEXT,
  "contactPhone" TEXT,
  "locationUrl" TEXT,
  "address" TEXT,
  "socialLinks" JSONB,
  "openingHours" TEXT,
  "productsServices" TEXT,
  "feedbackEnabled" BOOLEAN NOT NULL DEFAULT true,
  "qrTheme" "QrTheme" NOT NULL DEFAULT 'MODERN_BUSINESS',
  "qrSelectedFields" JSONB,
  "qrConfigConfirmed" BOOLEAN NOT NULL DEFAULT false,
  "qrConfigConfirmedAt" TIMESTAMP(3),
  "uniqueCode" TEXT NOT NULL,
  "publicUrl" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "scanCount" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "business_sites_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "business_sites_memberUserId_fkey" FOREIGN KEY ("memberUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "business_sites_createdBySalesId_fkey" FOREIGN KEY ("createdBySalesId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "business_sites_uniqueCode_key" ON "business_sites"("uniqueCode");
CREATE UNIQUE INDEX IF NOT EXISTS "business_sites_publicUrl_key" ON "business_sites"("publicUrl");
CREATE INDEX IF NOT EXISTS "business_sites_memberUserId_idx" ON "business_sites"("memberUserId");
CREATE INDEX IF NOT EXISTS "business_sites_createdBySalesId_idx" ON "business_sites"("createdBySalesId");

CREATE TABLE IF NOT EXISTS "profile_change_requests" (
  "id" TEXT NOT NULL,
  "memberProfileId" TEXT NOT NULL,
  "requestedById" TEXT NOT NULL,
  "fieldName" TEXT NOT NULL,
  "currentValue" TEXT,
  "requestedValue" TEXT NOT NULL,
  "reason" TEXT,
  "status" "ChangeRequestStatus" NOT NULL DEFAULT 'PENDING',
  "resolvedById" TEXT,
  "resolutionNote" TEXT,
  "resolvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "profile_change_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "profile_change_requests_memberProfileId_fkey" FOREIGN KEY ("memberProfileId") REFERENCES "member_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "profile_change_requests_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "profile_change_requests_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "profile_change_requests_memberProfileId_idx" ON "profile_change_requests"("memberProfileId");
CREATE INDEX IF NOT EXISTS "profile_change_requests_status_idx" ON "profile_change_requests"("status");
