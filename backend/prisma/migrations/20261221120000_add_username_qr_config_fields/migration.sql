-- Additive migration: add username, paymentDate, openingHours, productsServices, and QR content selection fields.
-- Zero destructive operations (no DROP, TRUNCATE, DELETE, or ALTER existing column types).

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "username" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "users_username_key" ON "users"("username");

ALTER TABLE "member_profiles"
  ADD COLUMN IF NOT EXISTS "openingHours" TEXT,
  ADD COLUMN IF NOT EXISTS "productsServices" TEXT,
  ADD COLUMN IF NOT EXISTS "qrSelectedFields" JSONB,
  ADD COLUMN IF NOT EXISTS "qrConfigConfirmed" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "qrConfigConfirmedAt" TIMESTAMP(3);

ALTER TABLE "payment_submissions"
  ADD COLUMN IF NOT EXISTS "paymentDate" TIMESTAMP(3);
