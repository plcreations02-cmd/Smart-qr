-- CreateTable
CREATE TABLE IF NOT EXISTS "feedbacks" (
    "id" TEXT NOT NULL,
    "memberProfileId" TEXT NOT NULL,
    "qrCodeId" TEXT,
    "customerName" TEXT,
    "rating" INTEGER NOT NULL,
    "message" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "feedbacks_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "feedbacks_rating_check" CHECK ("rating" >= 1 AND "rating" <= 5)
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "feedbacks_memberProfileId_createdAt_idx" ON "feedbacks"("memberProfileId", "createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "feedbacks_rating_idx" ON "feedbacks"("rating");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "feedbacks_createdAt_idx" ON "feedbacks"("createdAt");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'feedbacks_memberProfileId_fkey'
  ) THEN
    ALTER TABLE "feedbacks" ADD CONSTRAINT "feedbacks_memberProfileId_fkey"
      FOREIGN KEY ("memberProfileId") REFERENCES "member_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'feedbacks_qrCodeId_fkey'
  ) THEN
    ALTER TABLE "feedbacks" ADD CONSTRAINT "feedbacks_qrCodeId_fkey"
      FOREIGN KEY ("qrCodeId") REFERENCES "qr_codes"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;