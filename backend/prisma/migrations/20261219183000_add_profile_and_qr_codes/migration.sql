-- AlterTable
ALTER TABLE "member_profiles"
  ADD COLUMN IF NOT EXISTS "logoUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "description" TEXT,
  ADD COLUMN IF NOT EXISTS "feedbackUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "socialLinks" JSONB;

-- CreateTable
CREATE TABLE IF NOT EXISTS "qr_codes" (
    "id" TEXT NOT NULL,
    "memberProfileId" TEXT NOT NULL,
    "uniqueCode" TEXT NOT NULL,
    "publicUrl" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "scanCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "qr_codes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "qr_codes_memberProfileId_key" ON "qr_codes"("memberProfileId");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "qr_codes_uniqueCode_key" ON "qr_codes"("uniqueCode");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "qr_codes_publicUrl_key" ON "qr_codes"("publicUrl");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'qr_codes_memberProfileId_fkey'
  ) THEN
    ALTER TABLE "qr_codes" ADD CONSTRAINT "qr_codes_memberProfileId_fkey"
      FOREIGN KEY ("memberProfileId") REFERENCES "member_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;