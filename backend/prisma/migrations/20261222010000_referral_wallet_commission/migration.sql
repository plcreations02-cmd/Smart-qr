-- Additive migration: Referral & Rewards System (Member ₹20 referral, 50-referral Free Website milestone,
-- Sales Executive ₹20 commission, Wallet accounts & idempotent transaction ledger).
-- Zero destructive operations. Preserve all existing data.

DO $$ BEGIN
  CREATE TYPE "WalletTransactionType" AS ENUM ('MEMBER_REFERRAL_REWARD', 'SALES_COMMISSION', 'ADMIN_CREDIT', 'ADMIN_DEBIT');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "WalletTransactionStatus" AS ENUM ('PENDING', 'CREDITED', 'REVERSED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "WebsiteRewardStatus" AS ENUM ('LOCKED', 'ELIGIBLE', 'IN_PROGRESS', 'DELIVERED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "member_profiles"
  ADD COLUMN IF NOT EXISTS "referralCode" TEXT,
  ADD COLUMN IF NOT EXISTS "referredByMemberProfileId" TEXT,
  ADD COLUMN IF NOT EXISTS "websiteRewardStatus" "WebsiteRewardStatus" NOT NULL DEFAULT 'LOCKED',
  ADD COLUMN IF NOT EXISTS "websiteRewardUnlockedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "websiteRewardNote" TEXT,
  ADD COLUMN IF NOT EXISTS "websiteRewardUpdatedById" TEXT,
  ADD COLUMN IF NOT EXISTS "websiteRewardUpdatedAt" TIMESTAMP(3);

CREATE UNIQUE INDEX IF NOT EXISTS "member_profiles_referralCode_key" ON "member_profiles"("referralCode");
CREATE INDEX IF NOT EXISTS "member_profiles_referredByMemberProfileId_idx" ON "member_profiles"("referredByMemberProfileId");

DO $$ BEGIN
  ALTER TABLE "member_profiles"
    ADD CONSTRAINT "member_profiles_referredByMemberProfileId_fkey"
    FOREIGN KEY ("referredByMemberProfileId") REFERENCES "member_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS "wallet_accounts" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "balanceInr" INTEGER NOT NULL DEFAULT 0,
  "totalEarnedInr" INTEGER NOT NULL DEFAULT 0,
  "pendingInr" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "wallet_accounts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "wallet_accounts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "wallet_accounts_userId_key" ON "wallet_accounts"("userId");

CREATE TABLE IF NOT EXISTS "wallet_transactions" (
  "id" TEXT NOT NULL,
  "walletId" TEXT NOT NULL,
  "type" "WalletTransactionType" NOT NULL,
  "status" "WalletTransactionStatus" NOT NULL DEFAULT 'CREDITED',
  "amountInr" INTEGER NOT NULL,
  "description" TEXT NOT NULL,
  "idempotencyKey" TEXT NOT NULL,
  "sourceMemberProfileId" TEXT,
  "actorId" TEXT,
  "reason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "wallet_transactions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "wallet_transactions_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "wallet_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "wallet_transactions_idempotencyKey_key" ON "wallet_transactions"("idempotencyKey");
CREATE INDEX IF NOT EXISTS "wallet_transactions_walletId_createdAt_idx" ON "wallet_transactions"("walletId", "createdAt");
CREATE INDEX IF NOT EXISTS "wallet_transactions_type_idx" ON "wallet_transactions"("type");
CREATE INDEX IF NOT EXISTS "wallet_transactions_status_idx" ON "wallet_transactions"("status");
CREATE INDEX IF NOT EXISTS "wallet_transactions_sourceMemberProfileId_idx" ON "wallet_transactions"("sourceMemberProfileId");

CREATE TABLE IF NOT EXISTS "member_referrals" (
  "id" TEXT NOT NULL,
  "referrerMemberProfileId" TEXT NOT NULL,
  "referredMemberProfileId" TEXT NOT NULL,
  "referralCodeUsed" TEXT NOT NULL,
  "rewardAmountInr" INTEGER NOT NULL DEFAULT 20,
  "status" "WalletTransactionStatus" NOT NULL DEFAULT 'PENDING',
  "creditedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "member_referrals_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "member_referrals_referrerMemberProfileId_fkey" FOREIGN KEY ("referrerMemberProfileId") REFERENCES "member_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "member_referrals_referredMemberProfileId_fkey" FOREIGN KEY ("referredMemberProfileId") REFERENCES "member_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "member_referrals_referredMemberProfileId_key" ON "member_referrals"("referredMemberProfileId");
CREATE INDEX IF NOT EXISTS "member_referrals_referrerMemberProfileId_status_idx" ON "member_referrals"("referrerMemberProfileId", "status");
