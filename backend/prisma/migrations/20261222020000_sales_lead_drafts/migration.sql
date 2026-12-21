-- Additive migration: Sales Executive Save as Draft & Super Admin Follow-up Leads
-- Zero destructive operations. Preserve all existing data.

DO $$ BEGIN
  CREATE TYPE "SalesLeadStatus" AS ENUM (
    'NEW',
    'FOLLOW_UP_REQUIRED',
    'CONTACTED',
    'INTERESTED',
    'WAITING_FOR_PAYMENT',
    'CONVERTED',
    'NOT_INTERESTED'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS "sales_leads" (
  "id" TEXT NOT NULL,
  "createdBySalesId" TEXT NOT NULL,
  "assignedSalesId" TEXT,
  "contactName" TEXT,
  "businessName" TEXT,
  "mobile" TEXT,
  "whatsappNumber" TEXT,
  "email" TEXT,
  "category" TEXT,
  "address" TEXT,
  "locationUrl" TEXT,
  "websiteUrl" TEXT,
  "socialLinks" JSONB,
  "requirements" TEXT,
  "notes" TEXT,
  "postponeReason" TEXT,
  "followUpDate" TIMESTAMP(3),
  "followUpTime" TEXT,
  "status" "SalesLeadStatus" NOT NULL DEFAULT 'NEW',
  "internalAdminNotes" TEXT,
  "referralCode" TEXT,
  "convertedMemberProfileId" TEXT,
  "convertedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "sales_leads_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "sales_leads_createdBySalesId_fkey" FOREIGN KEY ("createdBySalesId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "sales_leads_assignedSalesId_fkey" FOREIGN KEY ("assignedSalesId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "sales_leads_convertedMemberProfileId_fkey" FOREIGN KEY ("convertedMemberProfileId") REFERENCES "member_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "sales_leads_convertedMemberProfileId_key" ON "sales_leads"("convertedMemberProfileId");
CREATE INDEX IF NOT EXISTS "sales_leads_createdBySalesId_idx" ON "sales_leads"("createdBySalesId");
CREATE INDEX IF NOT EXISTS "sales_leads_assignedSalesId_idx" ON "sales_leads"("assignedSalesId");
CREATE INDEX IF NOT EXISTS "sales_leads_status_idx" ON "sales_leads"("status");
CREATE INDEX IF NOT EXISTS "sales_leads_followUpDate_idx" ON "sales_leads"("followUpDate");
CREATE INDEX IF NOT EXISTS "sales_leads_email_idx" ON "sales_leads"("email");
CREATE INDEX IF NOT EXISTS "sales_leads_mobile_idx" ON "sales_leads"("mobile");
