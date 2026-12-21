import { randomBytes, randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AccountStatus,
  ApplicationStatus,
  Prisma,
  UserRole,
  WalletTransactionStatus,
  WalletTransactionType,
  WebsiteRewardStatus,
} from '@prisma/client';
import { AdminAuditService } from '../admin/admin-audit.service';
import { ValidatedEnv } from '../config/env.config';
import { PrismaService } from '../prisma/prisma.service';
import {
  AdminAdjustWalletDto,
  AdminCommissionsQueryDto,
  AdminMilestonesQueryDto,
  AdminReferralsQueryDto,
  UpdateMilestoneStatusDto,
} from './dto/rewards.dto';
import {
  MEMBER_REFERRAL_REWARD_INR,
  REFERRAL_CODE_PREFIX,
  SALES_COMMISSION_REWARD_INR,
  WEBSITE_MILESTONE_THRESHOLD,
} from './rewards.constants';

const MAX_REFERRAL_CODE_ATTEMPTS = 10;

export interface QualificationRewardResult {
  memberReferralCredited: boolean;
  salesCommissionCredited: boolean;
  milestoneUnlocked: boolean;
}

function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  const raw = value instanceof Date ? value.toISOString() : String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(formulaSafe)) {
    return `"${formulaSafe.replace(/"/g, '""')}"`;
  }
  return formulaSafe;
}

function toCsv(headers: string[], rows: Array<Record<string, unknown>>): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => headers.map((header) => escapeCsvCell(row[header])).join(','));
  return [headerLine, ...dataLines].join('\n');
}

function parseDateRange(from?: string, to?: string): Prisma.DateTimeFilter | undefined {
  if (!from && !to) {
    return undefined;
  }
  const filter: Prisma.DateTimeFilter = {};
  if (from) {
    const start = new Date(from);
    if (!Number.isNaN(start.getTime())) {
      filter.gte = start;
    }
  }
  if (to) {
    const end = new Date(to);
    if (!Number.isNaN(end.getTime())) {
      if (to.length === 10) {
        end.setUTCHours(23, 59, 59, 999);
      }
      filter.lte = end;
    }
  }
  return Object.keys(filter).length > 0 ? filter : undefined;
}

@Injectable()
export class RewardsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AdminAuditService,
    private readonly configService: ConfigService<ValidatedEnv, true>,
  ) {}

  private buildCandidateCode(): string {
    return `${REFERRAL_CODE_PREFIX}${randomBytes(4).toString('hex').toUpperCase()}`;
  }

  private buildReferralUrl(referralCode: string): string {
    const origin = this.configService.get('FRONTEND_ORIGIN', { infer: true }).replace(/\/+$/, '');
    return `${origin}/register?ref=${encodeURIComponent(referralCode)}`;
  }

  async generateUniqueReferralCode(tx: Prisma.TransactionClient): Promise<string> {
    for (let attempt = 1; attempt <= MAX_REFERRAL_CODE_ATTEMPTS; attempt++) {
      const candidate = this.buildCandidateCode();
      const existing = await tx.memberProfile.findUnique({
        where: { referralCode: candidate },
        select: { id: true },
      });
      if (!existing) {
        return candidate;
      }
    }
    throw new InternalServerErrorException('Unable to generate a unique referral code.');
  }

  async ensureReferralCode(
    memberProfileId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<string> {
    const db = tx ?? this.prisma;

    const current = await db.memberProfile.findUnique({
      where: { id: memberProfileId },
      select: { id: true, referralCode: true },
    });

    if (!current) {
      throw new NotFoundException('Member profile not found.');
    }

    if (current.referralCode) {
      return current.referralCode;
    }

    for (let attempt = 1; attempt <= MAX_REFERRAL_CODE_ATTEMPTS; attempt++) {
      const candidate = this.buildCandidateCode();
      try {
        const updated = await db.memberProfile.updateMany({
          where: {
            id: memberProfileId,
            referralCode: null,
          },
          data: {
            referralCode: candidate,
          },
        });

        if (updated.count === 1) {
          return candidate;
        }

        const refreshed = await db.memberProfile.findUnique({
          where: { id: memberProfileId },
          select: { referralCode: true },
        });
        if (refreshed?.referralCode) {
          return refreshed.referralCode;
        }
      } catch (error) {
        if (isUniqueConstraintError(error) && attempt < MAX_REFERRAL_CODE_ATTEMPTS) {
          continue;
        }
        throw error;
      }
    }

    throw new InternalServerErrorException('Failed to assign a unique referral code.');
  }

  async resolveReferrerByCode(
    tx: Prisma.TransactionClient,
    referralCode: string,
    excludeMemberProfileId?: string,
  ): Promise<{
    id: string;
    userId: string;
    businessName: string;
    ownerName: string;
    referralCode: string;
  }> {
    const normalized = referralCode.trim().toUpperCase();
    if (!normalized) {
      throw new BadRequestException('Invalid referral code.');
    }

    const referrer = await tx.memberProfile.findUnique({
      where: { referralCode: normalized },
      select: {
        id: true,
        userId: true,
        businessName: true,
        ownerName: true,
        referralCode: true,
      },
    });

    if (!referrer || !referrer.referralCode) {
      throw new BadRequestException('Invalid referral code.');
    }

    if (excludeMemberProfileId && referrer.id === excludeMemberProfileId) {
      throw new BadRequestException('Self-referral is not allowed.');
    }

    return {
      ...referrer,
      referralCode: referrer.referralCode,
    };
  }

  async processQualificationRewards(
    referredMemberProfileId: string,
  ): Promise<QualificationRewardResult> {
    const memberProfile = await this.prisma.memberProfile.findUnique({
      where: { id: referredMemberProfileId },
      select: {
        id: true,
        businessName: true,
        ownerName: true,
        applicationStatus: true,
        referredByMemberProfileId: true,
        createdBySalesId: true,
        user: {
          select: {
            id: true,
            isActive: true,
          },
        },
        qrCode: {
          select: {
            id: true,
            isActive: true,
          },
        },
        referredBy: {
          select: {
            id: true,
            userId: true,
            referralCode: true,
            websiteRewardStatus: true,
          },
        },
      },
    });

    if (
      !memberProfile ||
      memberProfile.applicationStatus !== ApplicationStatus.APPROVED ||
      !memberProfile.user.isActive ||
      !memberProfile.qrCode?.isActive
    ) {
      return {
        memberReferralCredited: false,
        salesCommissionCredited: false,
        milestoneUnlocked: false,
      };
    }

    let memberReferralCredited = false;
    let milestoneUnlocked = false;
    let salesCommissionCredited = false;

    // 1. Member Referral Reward (₹20) — isolated transaction for P2002 safety
    if (
      memberProfile.referredByMemberProfileId &&
      memberProfile.referredByMemberProfileId !== memberProfile.id &&
      memberProfile.referredBy
    ) {
      const referrer = memberProfile.referredBy;
      const idempotencyKey = `member_ref_reward:${memberProfile.id}`;

      try {
        const result = await this.prisma.$transaction(async (tx) => {
          const wallet = await tx.walletAccount.upsert({
            where: { userId: referrer.userId },
            create: { userId: referrer.userId },
            update: {},
            select: { id: true },
          });

          const now = new Date();

          const walletTx = await tx.walletTransaction.create({
            data: {
              walletId: wallet.id,
              type: WalletTransactionType.MEMBER_REFERRAL_REWARD,
              status: WalletTransactionStatus.CREDITED,
              amountInr: MEMBER_REFERRAL_REWARD_INR,
              description: `Referral reward for ${memberProfile.businessName}`,
              idempotencyKey,
              sourceMemberProfileId: memberProfile.id,
            },
            select: { id: true },
          });

          await tx.walletAccount.update({
            where: { id: wallet.id },
            data: {
              balanceInr: { increment: MEMBER_REFERRAL_REWARD_INR },
              totalEarnedInr: { increment: MEMBER_REFERRAL_REWARD_INR },
            },
          });

          const updatedReferral = await tx.memberReferral.updateMany({
            where: { referredMemberProfileId: memberProfile.id },
            data: {
              status: WalletTransactionStatus.CREDITED,
              creditedAt: now,
            },
          });

          if (updatedReferral.count === 0) {
            await tx.memberReferral.create({
              data: {
                referrerMemberProfileId: referrer.id,
                referredMemberProfileId: memberProfile.id,
                referralCodeUsed: referrer.referralCode ?? 'UNKNOWN',
                rewardAmountInr: MEMBER_REFERRAL_REWARD_INR,
                status: WalletTransactionStatus.CREDITED,
                creditedAt: now,
              },
            });
          }

          await this.auditService.record(tx, {
            actorId: null,
            action: 'MEMBER_REFERRAL_REWARD_CREDITED',
            entityType: 'WalletTransaction',
            entityId: walletTx.id,
            details: {
              referrerMemberProfileId: referrer.id,
              referredMemberProfileId: memberProfile.id,
              amountInr: MEMBER_REFERRAL_REWARD_INR,
              idempotencyKey,
            },
          });

          const creditedCount = await tx.memberReferral.count({
            where: {
              referrerMemberProfileId: referrer.id,
              status: WalletTransactionStatus.CREDITED,
            },
          });

          let unlocked = false;
          if (
            creditedCount >= WEBSITE_MILESTONE_THRESHOLD &&
            referrer.websiteRewardStatus === WebsiteRewardStatus.LOCKED
          ) {
            const milestoneFlip = await tx.memberProfile.updateMany({
              where: {
                id: referrer.id,
                websiteRewardStatus: WebsiteRewardStatus.LOCKED,
              },
              data: {
                websiteRewardStatus: WebsiteRewardStatus.ELIGIBLE,
                websiteRewardUnlockedAt: now,
              },
            });

            if (milestoneFlip.count === 1) {
              unlocked = true;
              await this.auditService.record(tx, {
                actorId: null,
                action: 'WEBSITE_MILESTONE_UNLOCKED',
                entityType: 'MemberProfile',
                entityId: referrer.id,
                details: {
                  creditedReferrals: creditedCount,
                  threshold: WEBSITE_MILESTONE_THRESHOLD,
                },
              });
            }
          }

          return { credited: true, unlocked };
        });

        memberReferralCredited = result.credited;
        milestoneUnlocked = result.unlocked;
      } catch (error) {
        if (!isUniqueConstraintError(error)) {
          throw error;
        }
      }
    }

    // 2. Sales Executive Commission (₹20) — 100% independent of member referral
    if (memberProfile.createdBySalesId) {
      const salesUserId = memberProfile.createdBySalesId;
      const idempotencyKey = `sales_comm_reward:${memberProfile.id}`;

      try {
        await this.prisma.$transaction(async (tx) => {
          const wallet = await tx.walletAccount.upsert({
            where: { userId: salesUserId },
            create: { userId: salesUserId },
            update: {},
            select: { id: true },
          });

          const walletTx = await tx.walletTransaction.create({
            data: {
              walletId: wallet.id,
              type: WalletTransactionType.SALES_COMMISSION,
              status: WalletTransactionStatus.CREDITED,
              amountInr: SALES_COMMISSION_REWARD_INR,
              description: `Sales commission for ${memberProfile.businessName}`,
              idempotencyKey,
              sourceMemberProfileId: memberProfile.id,
            },
            select: { id: true },
          });

          await tx.walletAccount.update({
            where: { id: wallet.id },
            data: {
              balanceInr: { increment: SALES_COMMISSION_REWARD_INR },
              totalEarnedInr: { increment: SALES_COMMISSION_REWARD_INR },
            },
          });

          await this.auditService.record(tx, {
            actorId: null,
            action: 'SALES_COMMISSION_CREDITED',
            entityType: 'WalletTransaction',
            entityId: walletTx.id,
            details: {
              salesUserId,
              memberProfileId: memberProfile.id,
              amountInr: SALES_COMMISSION_REWARD_INR,
              idempotencyKey,
            },
          });
        });

        salesCommissionCredited = true;
      } catch (error) {
        if (!isUniqueConstraintError(error)) {
          throw error;
        }
      }
    }

    return {
      memberReferralCredited,
      salesCommissionCredited,
      milestoneUnlocked,
    };
  }

  async getMemberWallet(userId: string) {
    const profile = await this.prisma.memberProfile.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (!profile) {
      throw new NotFoundException('Member profile not found.');
    }

    const [wallet, successfulReferrals, pendingReferrals] = await Promise.all([
      this.prisma.walletAccount.findUnique({
        where: { userId },
        select: {
          balanceInr: true,
          totalEarnedInr: true,
          transactions: {
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              type: true,
              status: true,
              amountInr: true,
              description: true,
              sourceMemberProfileId: true,
              reason: true,
              createdAt: true,
            },
          },
        },
      }),
      this.prisma.memberReferral.count({
        where: {
          referrerMemberProfileId: profile.id,
          status: WalletTransactionStatus.CREDITED,
        },
      }),
      this.prisma.memberReferral.count({
        where: {
          referrerMemberProfileId: profile.id,
          status: WalletTransactionStatus.PENDING,
        },
      }),
    ]);

    return {
      balanceInr: wallet?.balanceInr ?? 0,
      totalEarnedInr: wallet?.totalEarnedInr ?? 0,
      pendingInr: pendingReferrals * MEMBER_REFERRAL_REWARD_INR,
      successfulReferrals,
      pendingReferrals,
      transactions: wallet?.transactions ?? [],
    };
  }

  async getMemberReferrals(userId: string) {
    const profile = await this.prisma.memberProfile.findUnique({
      where: { userId },
      select: {
        id: true,
        referralCode: true,
        websiteRewardStatus: true,
        websiteRewardUnlockedAt: true,
        websiteRewardNote: true,
      },
    });

    if (!profile) {
      throw new NotFoundException('Member profile not found.');
    }

    const referralCode = profile.referralCode ?? (await this.ensureReferralCode(profile.id));

    const referrals = await this.prisma.memberReferral.findMany({
      where: { referrerMemberProfileId: profile.id },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        referralCodeUsed: true,
        rewardAmountInr: true,
        status: true,
        creditedAt: true,
        createdAt: true,
        referred: {
          select: {
            id: true,
            businessName: true,
            ownerName: true,
            applicationStatus: true,
            createdAt: true,
            qrCode: {
              select: {
                isActive: true,
              },
            },
            user: {
              select: {
                isActive: true,
              },
            },
          },
        },
      },
    });

    let successfulReferrals = 0;
    let pendingReferrals = 0;
    for (const r of referrals) {
      if (r.status === WalletTransactionStatus.CREDITED) {
        successfulReferrals++;
      } else if (r.status === WalletTransactionStatus.PENDING) {
        pendingReferrals++;
      }
    }

    return {
      referralCode,
      referralUrl: this.buildReferralUrl(referralCode),
      successfulReferrals,
      pendingReferrals,
      milestoneTarget: WEBSITE_MILESTONE_THRESHOLD,
      websiteRewardStatus: profile.websiteRewardStatus,
      websiteRewardUnlockedAt: profile.websiteRewardUnlockedAt,
      websiteRewardNote: profile.websiteRewardNote,
      referrals: referrals.map((r) => ({
        id: r.id,
        referralCodeUsed: r.referralCodeUsed,
        rewardAmountInr: r.rewardAmountInr,
        status: r.status,
        creditedAt: r.creditedAt,
        createdAt: r.createdAt,
        referredMember: {
          id: r.referred.id,
          businessName: r.referred.businessName,
          ownerName: r.referred.ownerName,
          applicationStatus: r.referred.applicationStatus,
          isUserActive: r.referred.user.isActive,
          hasActiveQr: Boolean(r.referred.qrCode?.isActive),
          joinedAt: r.referred.createdAt,
        },
      })),
    };
  }

  async getSalesWallet(salesUserId: string) {
    const [wallet, ownedMembers] = await Promise.all([
      this.prisma.walletAccount.findUnique({
        where: { userId: salesUserId },
        select: {
          balanceInr: true,
          totalEarnedInr: true,
          transactions: {
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              type: true,
              status: true,
              amountInr: true,
              description: true,
              sourceMemberProfileId: true,
              reason: true,
              createdAt: true,
            },
          },
        },
      }),
      this.prisma.memberProfile.findMany({
        where: {
          createdBySalesId: salesUserId,
          applicationStatus: { not: ApplicationStatus.REJECTED },
          user: { accountStatus: AccountStatus.ACTIVE },
        },
        select: { id: true },
      }),
    ]);

    const transactions = wallet?.transactions ?? [];
    const creditedMemberIds = new Set(
      transactions
        .filter(
          (t) =>
            t.type === WalletTransactionType.SALES_COMMISSION &&
            t.status === WalletTransactionStatus.CREDITED &&
            t.sourceMemberProfileId,
        )
        .map((t) => t.sourceMemberProfileId as string),
    );

    const successfulRegistrations = creditedMemberIds.size;
    const pendingRegistrations = ownedMembers.filter((m) => !creditedMemberIds.has(m.id)).length;

    return {
      balanceInr: wallet?.balanceInr ?? 0,
      totalEarnedInr: wallet?.totalEarnedInr ?? 0,
      pendingInr: pendingRegistrations * SALES_COMMISSION_REWARD_INR,
      successfulRegistrations,
      pendingRegistrations,
      transactions,
    };
  }

  async getAdminSummary() {
    const [
      totalReferrals,
      creditedReferrals,
      pendingReferrals,
      memberRewardAgg,
      salesCommissionAgg,
      walletBalanceAgg,
      milestoneCounts,
    ] = await Promise.all([
      this.prisma.memberReferral.count(),
      this.prisma.memberReferral.count({
        where: { status: WalletTransactionStatus.CREDITED },
      }),
      this.prisma.memberReferral.count({
        where: { status: WalletTransactionStatus.PENDING },
      }),
      this.prisma.walletTransaction.aggregate({
        where: {
          type: WalletTransactionType.MEMBER_REFERRAL_REWARD,
          status: WalletTransactionStatus.CREDITED,
        },
        _sum: { amountInr: true },
        _count: { id: true },
      }),
      this.prisma.walletTransaction.aggregate({
        where: {
          type: WalletTransactionType.SALES_COMMISSION,
          status: WalletTransactionStatus.CREDITED,
        },
        _sum: { amountInr: true },
        _count: { id: true },
      }),
      this.prisma.walletAccount.aggregate({
        _sum: { balanceInr: true, totalEarnedInr: true },
      }),
      this.prisma.memberProfile.groupBy({
        by: ['websiteRewardStatus'],
        _count: { id: true },
      }),
    ]);

    const milestonesByStatus: Record<WebsiteRewardStatus, number> = {
      LOCKED: 0,
      ELIGIBLE: 0,
      IN_PROGRESS: 0,
      DELIVERED: 0,
    };
    for (const row of milestoneCounts) {
      milestonesByStatus[row.websiteRewardStatus] = row._count.id;
    }

    return {
      totalReferrals,
      creditedReferrals,
      pendingReferrals,
      totalMemberReferralPayoutInr: memberRewardAgg._sum.amountInr ?? 0,
      totalMemberReferralCredits: memberRewardAgg._count.id,
      totalSalesCommissionPayoutInr: salesCommissionAgg._sum.amountInr ?? 0,
      totalSalesCommissionCredits: salesCommissionAgg._count.id,
      totalWalletBalanceInr: walletBalanceAgg._sum.balanceInr ?? 0,
      totalWalletEarnedInr: walletBalanceAgg._sum.totalEarnedInr ?? 0,
      milestoneThreshold: WEBSITE_MILESTONE_THRESHOLD,
      milestonesByStatus,
    };
  }

  async listAdminReferrals(query: AdminReferralsQueryDto) {
    const where: Prisma.MemberReferralWhereInput = {};

    if (query.status) {
      where.status = query.status as WalletTransactionStatus;
    }

    const createdAt = parseDateRange(query.from, query.to);
    if (createdAt) {
      where.createdAt = createdAt;
    }

    const search = query.search?.trim();
    if (search) {
      where.OR = [
        { referralCodeUsed: { contains: search, mode: 'insensitive' } },
        { referrer: { businessName: { contains: search, mode: 'insensitive' } } },
        { referrer: { ownerName: { contains: search, mode: 'insensitive' } } },
        { referrer: { user: { email: { contains: search, mode: 'insensitive' } } } },
        { referred: { businessName: { contains: search, mode: 'insensitive' } } },
        { referred: { ownerName: { contains: search, mode: 'insensitive' } } },
        { referred: { user: { email: { contains: search, mode: 'insensitive' } } } },
      ];
    }

    const rows = await this.prisma.memberReferral.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        referralCodeUsed: true,
        rewardAmountInr: true,
        status: true,
        creditedAt: true,
        createdAt: true,
        referrer: {
          select: {
            id: true,
            businessName: true,
            ownerName: true,
            referralCode: true,
            user: {
              select: {
                id: true,
                email: true,
              },
            },
          },
        },
        referred: {
          select: {
            id: true,
            businessName: true,
            ownerName: true,
            applicationStatus: true,
            user: {
              select: {
                id: true,
                email: true,
                isActive: true,
              },
            },
            qrCode: {
              select: {
                isActive: true,
              },
            },
          },
        },
      },
    });

    return rows.map((row) => ({
      id: row.id,
      referralCodeUsed: row.referralCodeUsed,
      rewardAmountInr: row.rewardAmountInr,
      status: row.status,
      creditedAt: row.creditedAt,
      createdAt: row.createdAt,
      referrer: {
        memberProfileId: row.referrer.id,
        userId: row.referrer.user.id,
        businessName: row.referrer.businessName,
        ownerName: row.referrer.ownerName,
        email: row.referrer.user.email,
        referralCode: row.referrer.referralCode,
      },
      referred: {
        memberProfileId: row.referred.id,
        userId: row.referred.user.id,
        businessName: row.referred.businessName,
        ownerName: row.referred.ownerName,
        email: row.referred.user.email,
        applicationStatus: row.referred.applicationStatus,
        isUserActive: row.referred.user.isActive,
        hasActiveQr: Boolean(row.referred.qrCode?.isActive),
      },
    }));
  }

  async listAdminCommissions(query: AdminCommissionsQueryDto) {
    const where: Prisma.WalletTransactionWhereInput = {
      type: WalletTransactionType.SALES_COMMISSION,
    };

    if (query.status) {
      where.status = query.status as WalletTransactionStatus;
    }

    if (query.salesId?.trim()) {
      where.wallet = { userId: query.salesId.trim() };
    }

    const createdAt = parseDateRange(query.from, query.to);
    if (createdAt) {
      where.createdAt = createdAt;
    }

    const search = query.search?.trim();
    if (search) {
      where.OR = [
        { description: { contains: search, mode: 'insensitive' } },
        { wallet: { user: { email: { contains: search, mode: 'insensitive' } } } },
        { wallet: { user: { fullName: { contains: search, mode: 'insensitive' } } } },
      ];
    }

    const txs = await this.prisma.walletTransaction.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        amountInr: true,
        status: true,
        description: true,
        sourceMemberProfileId: true,
        idempotencyKey: true,
        createdAt: true,
        wallet: {
          select: {
            id: true,
            balanceInr: true,
            totalEarnedInr: true,
            user: {
              select: {
                id: true,
                email: true,
                fullName: true,
                username: true,
              },
            },
          },
        },
      },
    });

    const sourceIds = txs
      .map((t) => t.sourceMemberProfileId)
      .filter((id): id is string => Boolean(id));

    const sourceProfiles = sourceIds.length
      ? await this.prisma.memberProfile.findMany({
          where: { id: { in: sourceIds } },
          select: {
            id: true,
            businessName: true,
            ownerName: true,
            applicationStatus: true,
            user: { select: { email: true } },
          },
        })
      : [];

    const sourceMap = new Map(sourceProfiles.map((p) => [p.id, p]));

    return txs.map((t) => {
      const source = t.sourceMemberProfileId ? sourceMap.get(t.sourceMemberProfileId) : null;
      return {
        id: t.id,
        amountInr: t.amountInr,
        status: t.status,
        description: t.description,
        sourceMemberProfileId: t.sourceMemberProfileId,
        createdAt: t.createdAt,
        salesExecutive: {
          userId: t.wallet.user.id,
          email: t.wallet.user.email,
          fullName: t.wallet.user.fullName,
          username: t.wallet.user.username,
          walletBalanceInr: t.wallet.balanceInr,
          walletTotalEarnedInr: t.wallet.totalEarnedInr,
        },
        member: source
          ? {
              memberProfileId: source.id,
              businessName: source.businessName,
              ownerName: source.ownerName,
              email: source.user.email,
              applicationStatus: source.applicationStatus,
            }
          : null,
      };
    });
  }

  async listAdminMilestones(query: AdminMilestonesQueryDto) {
    const where: Prisma.MemberProfileWhereInput = {};

    if (query.status) {
      where.websiteRewardStatus = query.status;
    }

    const search = query.search?.trim();
    if (search) {
      where.OR = [
        { businessName: { contains: search, mode: 'insensitive' } },
        { ownerName: { contains: search, mode: 'insensitive' } },
        { referralCode: { contains: search, mode: 'insensitive' } },
        { user: { email: { contains: search, mode: 'insensitive' } } },
      ];
    } else if (!query.status) {
      // By default include members who have made at least one referral or unlocked a milestone
      where.OR = [
        { websiteRewardStatus: { not: WebsiteRewardStatus.LOCKED } },
        { referralsMade: { some: {} } },
      ];
    }

    const members = await this.prisma.memberProfile.findMany({
      where,
      orderBy: [{ websiteRewardUnlockedAt: 'desc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        userId: true,
        businessName: true,
        ownerName: true,
        referralCode: true,
        websiteRewardStatus: true,
        websiteRewardUnlockedAt: true,
        websiteRewardNote: true,
        websiteRewardUpdatedAt: true,
        user: {
          select: {
            email: true,
            walletAccount: {
              select: {
                balanceInr: true,
                totalEarnedInr: true,
              },
            },
          },
        },
        _count: {
          select: {
            referralsMade: true,
          },
        },
        referralsMade: {
          where: { status: WalletTransactionStatus.CREDITED },
          select: { id: true },
        },
      },
    });

    return members
      .map((m) => ({
        memberProfileId: m.id,
        userId: m.userId,
        businessName: m.businessName,
        ownerName: m.ownerName,
        email: m.user.email,
        referralCode: m.referralCode,
        totalReferrals: m._count.referralsMade,
        successfulReferrals: m.referralsMade.length,
        milestoneTarget: WEBSITE_MILESTONE_THRESHOLD,
        websiteRewardStatus: m.websiteRewardStatus,
        websiteRewardUnlockedAt: m.websiteRewardUnlockedAt,
        websiteRewardNote: m.websiteRewardNote,
        websiteRewardUpdatedAt: m.websiteRewardUpdatedAt,
        walletBalanceInr: m.user.walletAccount?.balanceInr ?? 0,
        walletTotalEarnedInr: m.user.walletAccount?.totalEarnedInr ?? 0,
      }))
      .sort((a, b) => b.successfulReferrals - a.successfulReferrals);
  }

  async updateMilestoneStatus(
    adminUserId: string,
    memberProfileId: string,
    dto: UpdateMilestoneStatusDto,
  ) {
    const existing = await this.prisma.memberProfile.findUnique({
      where: { id: memberProfileId },
      select: {
        id: true,
        websiteRewardStatus: true,
        websiteRewardUnlockedAt: true,
        websiteRewardNote: true,
      },
    });

    if (!existing) {
      throw new NotFoundException('Member profile not found.');
    }

    const now = new Date();
    const note = dto.note !== undefined ? dto.note || null : existing.websiteRewardNote;
    const shouldSetUnlockedAt =
      existing.websiteRewardStatus === WebsiteRewardStatus.LOCKED &&
      dto.status !== WebsiteRewardStatus.LOCKED &&
      !existing.websiteRewardUnlockedAt;

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.memberProfile.update({
        where: { id: memberProfileId },
        data: {
          websiteRewardStatus: dto.status,
          websiteRewardNote: note,
          websiteRewardUpdatedById: adminUserId,
          websiteRewardUpdatedAt: now,
          ...(shouldSetUnlockedAt ? { websiteRewardUnlockedAt: now } : {}),
        },
        select: {
          id: true,
          businessName: true,
          ownerName: true,
          referralCode: true,
          websiteRewardStatus: true,
          websiteRewardUnlockedAt: true,
          websiteRewardNote: true,
          websiteRewardUpdatedById: true,
          websiteRewardUpdatedAt: true,
        },
      });

      await this.auditService.record(tx, {
        actorId: adminUserId,
        action: 'WEBSITE_MILESTONE_STATUS_UPDATED',
        entityType: 'MemberProfile',
        entityId: memberProfileId,
        details: {
          previousStatus: existing.websiteRewardStatus,
          nextStatus: dto.status,
          note,
        },
      });

      return updated;
    });
  }

  async adjustWallet(adminUserId: string, targetUserId: string, dto: AdminAdjustWalletDto) {
    const targetUser = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, email: true, role: true },
    });

    if (!targetUser) {
      throw new NotFoundException('Target user not found.');
    }

    if (
      targetUser.role !== UserRole.MEMBER &&
      targetUser.role !== UserRole.SALES_EXECUTIVE
    ) {
      throw new BadRequestException('Wallet adjustments are only allowed for members or sales executives.');
    }

    return this.prisma.$transaction(async (tx) => {
      const wallet = await tx.walletAccount.upsert({
        where: { userId: targetUserId },
        create: { userId: targetUserId },
        update: {},
        select: { id: true, balanceInr: true },
      });

      let updatedBalance: number;
      let txType: WalletTransactionType;

      if (dto.type === 'ADMIN_DEBIT') {
        const debitResult = await tx.walletAccount.updateMany({
          where: {
            id: wallet.id,
            balanceInr: { gte: dto.amountInr },
          },
          data: {
            balanceInr: { decrement: dto.amountInr },
          },
        });

        if (debitResult.count === 0) {
          throw new BadRequestException(
            'Insufficient wallet balance for debit adjustment.',
          );
        }

        const refreshed = await tx.walletAccount.findUnique({
          where: { id: wallet.id },
          select: { balanceInr: true },
        });
        updatedBalance = refreshed?.balanceInr ?? 0;
        txType = WalletTransactionType.ADMIN_DEBIT;
      } else {
        const refreshed = await tx.walletAccount.update({
          where: { id: wallet.id },
          data: {
            balanceInr: { increment: dto.amountInr },
            totalEarnedInr: { increment: dto.amountInr },
          },
          select: { balanceInr: true },
        });
        updatedBalance = refreshed.balanceInr;
        txType = WalletTransactionType.ADMIN_CREDIT;
      }

      const walletTx = await tx.walletTransaction.create({
        data: {
          walletId: wallet.id,
          type: txType,
          status: WalletTransactionStatus.CREDITED,
          amountInr: dto.amountInr,
          description:
            txType === WalletTransactionType.ADMIN_CREDIT
              ? `Admin credit: ${dto.reason}`
              : `Admin debit: ${dto.reason}`,
          idempotencyKey: `admin_adj:${randomUUID()}`,
          actorId: adminUserId,
          reason: dto.reason,
        },
        select: {
          id: true,
          type: true,
          status: true,
          amountInr: true,
          description: true,
          reason: true,
          createdAt: true,
        },
      });

      await this.auditService.record(tx, {
        actorId: adminUserId,
        action: 'ADMIN_WALLET_ADJUSTED',
        entityType: 'WalletAccount',
        entityId: wallet.id,
        details: {
          targetUserId,
          targetEmail: targetUser.email,
          type: txType,
          amountInr: dto.amountInr,
          reason: dto.reason,
          balanceAfterInr: updatedBalance,
          transactionId: walletTx.id,
        },
      });

      return {
        userId: targetUserId,
        walletId: wallet.id,
        balanceInr: updatedBalance,
        transaction: walletTx,
      };
    });
  }

  async exportAdminCsv(kind: string): Promise<{ csv: string; filename: string }> {
    if (kind === 'referrals') {
      const rows = await this.listAdminReferrals({});
      const headers = [
        'id',
        'referralCodeUsed',
        'status',
        'rewardAmountInr',
        'referrerBusiness',
        'referrerEmail',
        'referredBusiness',
        'referredEmail',
        'referredStatus',
        'creditedAt',
        'createdAt',
      ];
      const csv = toCsv(
        headers,
        rows.map((r) => ({
          id: r.id,
          referralCodeUsed: r.referralCodeUsed,
          status: r.status,
          rewardAmountInr: r.rewardAmountInr,
          referrerBusiness: r.referrer.businessName,
          referrerEmail: r.referrer.email,
          referredBusiness: r.referred.businessName,
          referredEmail: r.referred.email,
          referredStatus: r.referred.applicationStatus,
          creditedAt: r.creditedAt,
          createdAt: r.createdAt,
        })),
      );
      return { csv, filename: 'smartqr-referrals.csv' };
    }

    if (kind === 'commissions') {
      const rows = await this.listAdminCommissions({});
      const headers = [
        'id',
        'status',
        'amountInr',
        'salesEmail',
        'salesName',
        'memberBusiness',
        'memberEmail',
        'description',
        'createdAt',
      ];
      const csv = toCsv(
        headers,
        rows.map((r) => ({
          id: r.id,
          status: r.status,
          amountInr: r.amountInr,
          salesEmail: r.salesExecutive.email,
          salesName: r.salesExecutive.fullName ?? '',
          memberBusiness: r.member?.businessName ?? '',
          memberEmail: r.member?.email ?? '',
          description: r.description,
          createdAt: r.createdAt,
        })),
      );
      return { csv, filename: 'smartqr-commissions.csv' };
    }

    if (kind === 'milestones') {
      const rows = await this.listAdminMilestones({});
      const headers = [
        'memberProfileId',
        'businessName',
        'ownerName',
        'email',
        'referralCode',
        'successfulReferrals',
        'totalReferrals',
        'milestoneTarget',
        'websiteRewardStatus',
        'websiteRewardUnlockedAt',
        'websiteRewardNote',
      ];
      const csv = toCsv(
        headers,
        rows.map((r) => ({
          memberProfileId: r.memberProfileId,
          businessName: r.businessName,
          ownerName: r.ownerName,
          email: r.email,
          referralCode: r.referralCode ?? '',
          successfulReferrals: r.successfulReferrals,
          totalReferrals: r.totalReferrals,
          milestoneTarget: r.milestoneTarget,
          websiteRewardStatus: r.websiteRewardStatus,
          websiteRewardUnlockedAt: r.websiteRewardUnlockedAt,
          websiteRewardNote: r.websiteRewardNote ?? '',
        })),
      );
      return { csv, filename: 'smartqr-milestones.csv' };
    }

    throw new BadRequestException(
      'Invalid export kind. Supported values are: referrals, commissions, milestones.',
    );
  }
}
