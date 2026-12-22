import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AccountStatus,
  ApplicationStatus,
  PaymentStatus,
  Prisma,
  UserRole,
} from '@prisma/client';
import {
  SAFE_MEMBER_PROFILE_SELECT,
  SAFE_PAYMENT_SELECT,
  SAFE_QR_CODE_SELECT,
  SafeMemberProfile,
  SafePayment,
  SafeQrCode,
} from '../common/serializers/safe-serializers';
import { PrismaService } from '../prisma/prisma.service';
import { AdminAuditService } from './admin-audit.service';
import { DecisionDto } from './dto/decision.dto';
import { ListAuditLogsQueryDto } from './dto/list-audit-logs-query.dto';
import { ListMembersQueryDto } from './dto/list-members-query.dto';
import { ListPaymentsQueryDto } from './dto/list-payments-query.dto';
import { ListQrCodesQueryDto } from './dto/list-qr-codes-query.dto';
import { ListRegistrationsQueryDto } from './dto/list-registrations-query.dto';
import { REPORT_TYPES, ReportQueryDto, ReportType } from './dto/report-query.dto';
import { UpdateMemberStatusDto } from './dto/update-member-status.dto';
import { UpdateQrStatusDto } from './dto/update-qr-status.dto';
import { UpdateSettingsDto } from './dto/update-settings.dto';

export interface RegistrationTrendPoint {
  date: string;
  count: number;
}

export interface ScanTrendPoint {
  date: string;
  qrCount: number;
  scans: number;
}

export interface RatingDistribution {
  1: number;
  2: number;
  3: number;
  4: number;
  5: number;
}

export interface AccountStatusBreakdown {
  ACTIVE: number;
  SUSPENDED: number;
  DEACTIVATED: number;
}

export interface AdminStatsResponse {
  totalRegistrations: number;
  pendingApprovals: number;
  activeMembers: number;
  rejectedCount: number;
  qrGenerated: number;
  suspendedMembers: number;
  deactivatedMembers: number;
  totalQrScans: number;
  totalFeedback: number;
  averageRating: number;
  verifiedPayments: number;
  registrationTrends: RegistrationTrendPoint[];
  scanTrends: ScanTrendPoint[];
  ratingDistribution: RatingDistribution;
  accountStatusBreakdown: AccountStatusBreakdown;
}

export interface AdminRegistrationListItem extends SafeMemberProfile {
  user: {
    id: string;
    email: string;
    username: string | null;
    isActive: boolean;
    accountStatus: AccountStatus;
    createdAt: Date;
  };
  latestPayment: Pick<
    SafePayment,
    'id' | 'amountInr' | 'status' | 'paymentMethod' | 'transactionRef' | 'submittedAt'
  > | null;
}

export interface AdminRegistrationDetail extends SafeMemberProfile {
  user: {
    id: string;
    email: string;
    username: string | null;
    isActive: boolean;
    accountStatus: AccountStatus;
    createdAt: Date;
  };
  payments: SafePayment[];
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AdminPaymentListItem extends SafePayment {
  memberProfile: {
    id: string;
    businessName: string;
    ownerName: string;
    mobile: string | null;
    applicationStatus: ApplicationStatus;
    user: {
      id: string;
      email: string;
      username: string | null;
      accountStatus: AccountStatus;
    };
  };
}

export interface AdminPaymentsResponse extends PaginatedResponse<AdminPaymentListItem> {
  summary: {
    totalRegistrations: number;
    pendingApprovals: number;
    verifiedPayments: number;
    totalVerifiedAmountInr: number;
  };
}

export interface AdminMemberListItem extends SafeMemberProfile {
  user: {
    id: string;
    email: string;
    isActive: boolean;
    accountStatus: AccountStatus;
    statusReason: string | null;
    statusChangedAt: Date | null;
    statusChangedById: string | null;
    createdAt: Date;
  };
  qrCode: Pick<SafeQrCode, 'id' | 'uniqueCode' | 'publicUrl' | 'isActive' | 'scanCount'> | null;
  createdBySales: {
    id: string;
    fullName: string | null;
    email: string;
    username: string | null;
  } | null;
  latestPayment: Pick<
    SafePayment,
    'id' | 'amountInr' | 'status' | 'paymentMethod' | 'transactionRef' | 'submittedAt'
  > | null;
}

export interface AdminMemberDetail extends SafeMemberProfile {
  user: {
    id: string;
    email: string;
    isActive: boolean;
    accountStatus: AccountStatus;
    statusReason: string | null;
    statusChangedAt: Date | null;
    statusChangedById: string | null;
    createdAt: Date;
    updatedAt: Date;
  };
  createdBySales: {
    id: string;
    fullName: string | null;
    email: string;
    username: string | null;
  } | null;
  qrCode: SafeQrCode | null;
  payments: SafePayment[];
}

export interface AdminQrCodeListItem extends SafeQrCode {
  memberProfile: {
    id: string;
    businessName: string;
    ownerName: string;
    mobile: string | null;
    category: string;
    applicationStatus: ApplicationStatus;
    user: {
      id: string;
      email: string;
      isActive: boolean;
      accountStatus: AccountStatus;
    };
  };
}

export interface AdminReportResponse {
  type: ReportType;
  generatedAt: string;
  count: number;
  rows: Record<string, unknown>[];
}

export interface PlatformSettingsResponse {
  id: string;
  platformName: string;
  supportEmail: string;
  supportPhone: string | null;
  registrationFeeInr: number;
  maintenanceMode: boolean;
  defaultQrActive: boolean;
  sessionTimeoutMinutes: number;
  updatedById: string | null;
  updatedAt: Date;
}

export interface AuditLogListItem {
  id: string;
  actorId: string | null;
  actor: {
    id: string;
    email: string;
    role: UserRole;
  } | null;
  action: string;
  entityType: string;
  entityId: string;
  details: Prisma.JsonValue;
  createdAt: Date;
}

const ADMIN_REGISTRATION_USER_SELECT = {
  id: true,
  email: true,
  username: true,
  isActive: true,
  accountStatus: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

const ADMIN_MEMBER_USER_SELECT = {
  id: true,
  email: true,
  isActive: true,
  accountStatus: true,
  statusReason: true,
  statusChangedAt: true,
  statusChangedById: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

const DEFAULT_SETTINGS_ID = 'default';

function toUtcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function buildDateRangeFilter(from?: string, to?: string): Prisma.DateTimeFilter | undefined {
  if (!from && !to) {
    return undefined;
  }

  const filter: Prisma.DateTimeFilter = {};
  if (from) {
    filter.gte = new Date(from);
  }
  if (to) {
    const endDate = new Date(to);
    if (/^\d{4}-\d{2}-\d{2}$/.test(to.trim())) {
      endDate.setUTCHours(23, 59, 59, 999);
    }
    filter.lte = endDate;
  }
  return filter;
}

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }

  let str: string;
  if (value instanceof Date) {
    str = value.toISOString();
  } else if (typeof value === 'object') {
    str = JSON.stringify(value);
  } else {
    str = String(value);
  }

  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function serializeRowsToCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) {
    return '';
  }
  const headers = Object.keys(rows[0]);
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => headers.map((header) => escapeCsvCell(row[header])).join(','));
  return [headerLine, ...dataLines].join('\r\n');
}

function isEnumValue<T extends Record<string, string>>(enumObj: T, value: string): value is T[keyof T] {
  return Object.values(enumObj).includes(value);
}

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AdminAuditService,
  ) {}

  async getStats(): Promise<AdminStatsResponse> {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setUTCDate(thirtyDaysAgo.getUTCDate() - 29);
    thirtyDaysAgo.setUTCHours(0, 0, 0, 0);

    const [
      totalRegistrations,
      pendingApprovals,
      activeMembers,
      rejectedCount,
      qrGenerated,
      suspendedMembers,
      deactivatedMembers,
      qrAggregate,
      feedbackAggregate,
      verifiedPayments,
      ratingGroups,
      recentRegistrations,
      allQrForTrends,
    ] = await Promise.all([
      this.prisma.memberProfile.count(),
      this.prisma.memberProfile.count({
        where: {
          applicationStatus: {
            in: [ApplicationStatus.PENDING_PAYMENT, ApplicationStatus.PAYMENT_SUBMITTED],
          },
        },
      }),
      this.prisma.memberProfile.count({
        where: {
          applicationStatus: ApplicationStatus.APPROVED,
          user: {
            isActive: true,
            accountStatus: AccountStatus.ACTIVE,
          },
        },
      }),
      this.prisma.memberProfile.count({
        where: {
          applicationStatus: ApplicationStatus.REJECTED,
        },
      }),
      this.prisma.qrCode.count(),
      this.prisma.memberProfile.count({
        where: {
          user: {
            accountStatus: AccountStatus.SUSPENDED,
          },
        },
      }),
      this.prisma.memberProfile.count({
        where: {
          user: {
            accountStatus: AccountStatus.DEACTIVATED,
          },
        },
      }),
      this.prisma.qrCode.aggregate({
        _sum: { scanCount: true },
      }),
      this.prisma.feedback.aggregate({
        _count: { _all: true },
        _avg: { rating: true },
      }),
      this.prisma.paymentSubmission.count({
        where: { status: PaymentStatus.VERIFIED },
      }),
      this.prisma.feedback.groupBy({
        by: ['rating'],
        _count: { _all: true },
      }),
      this.prisma.memberProfile.findMany({
        where: {
          createdAt: { gte: thirtyDaysAgo },
        },
        select: { createdAt: true },
      }),
      this.prisma.qrCode.findMany({
        select: {
          createdAt: true,
          scanCount: true,
        },
      }),
    ]);

    const activeAccountCount = await this.prisma.memberProfile.count({
      where: {
        user: {
          accountStatus: AccountStatus.ACTIVE,
        },
      },
    });

    const regCountsByDate = new Map<string, number>();
    for (const row of recentRegistrations) {
      const key = toUtcDateKey(row.createdAt);
      regCountsByDate.set(key, (regCountsByDate.get(key) ?? 0) + 1);
    }

    const registrationTrends: RegistrationTrendPoint[] = [];
    for (let offset = 0; offset < 30; offset++) {
      const day = new Date(thirtyDaysAgo);
      day.setUTCDate(thirtyDaysAgo.getUTCDate() + offset);
      const key = toUtcDateKey(day);
      registrationTrends.push({
        date: key,
        count: regCountsByDate.get(key) ?? 0,
      });
    }

    const scanMap = new Map<string, { qrCount: number; scans: number }>();
    for (const qr of allQrForTrends) {
      const key = toUtcDateKey(qr.createdAt);
      const existing = scanMap.get(key) ?? { qrCount: 0, scans: 0 };
      existing.qrCount += 1;
      existing.scans += qr.scanCount;
      scanMap.set(key, existing);
    }

    const scanTrends: ScanTrendPoint[] = Array.from(scanMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, stats]) => ({
        date,
        qrCount: stats.qrCount,
        scans: stats.scans,
      }));

    const ratingDistribution: RatingDistribution = {
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
    };
    for (const group of ratingGroups) {
      if (group.rating >= 1 && group.rating <= 5) {
        ratingDistribution[group.rating as keyof RatingDistribution] = group._count._all;
      }
    }

    const avgRating = feedbackAggregate._avg.rating;

    return {
      totalRegistrations,
      pendingApprovals,
      activeMembers,
      rejectedCount,
      qrGenerated,
      suspendedMembers,
      deactivatedMembers,
      totalQrScans: qrAggregate._sum.scanCount ?? 0,
      totalFeedback: feedbackAggregate._count._all,
      averageRating: avgRating !== null ? Number(avgRating.toFixed(2)) : 0,
      verifiedPayments,
      registrationTrends,
      scanTrends,
      ratingDistribution,
      accountStatusBreakdown: {
        ACTIVE: activeAccountCount,
        SUSPENDED: suspendedMembers,
        DEACTIVATED: deactivatedMembers,
      },
    };
  }

  async listRegistrations(query: ListRegistrationsQueryDto): Promise<AdminRegistrationListItem[]> {
    const where: Prisma.MemberProfileWhereInput = {};

    if (query.status) {
      where.applicationStatus = query.status;
    }

    const search = query.search?.trim();
    if (search) {
      where.OR = [
        { businessName: { contains: search, mode: 'insensitive' } },
        { ownerName: { contains: search, mode: 'insensitive' } },
        { mobile: { contains: search, mode: 'insensitive' } },
        { user: { email: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const rows = await this.prisma.memberProfile.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      select: {
        ...SAFE_MEMBER_PROFILE_SELECT,
        user: {
          select: ADMIN_REGISTRATION_USER_SELECT,
        },
        payments: {
          orderBy: { submittedAt: 'desc' },
          take: 1,
          select: {
            id: true,
            amountInr: true,
            status: true,
            paymentMethod: true,
            transactionRef: true,
            submittedAt: true,
          },
        },
      },
    });

    return rows.map(({ payments, ...rest }) => ({
      ...rest,
      latestPayment: payments[0] ?? null,
    }));
  }

  async getRegistrationById(id: string): Promise<AdminRegistrationDetail> {
    const record = await this.prisma.memberProfile.findUnique({
      where: { id },
      select: {
        ...SAFE_MEMBER_PROFILE_SELECT,
        user: {
          select: ADMIN_REGISTRATION_USER_SELECT,
        },
        payments: {
          orderBy: { submittedAt: 'desc' },
          select: SAFE_PAYMENT_SELECT,
        },
      },
    });

    if (!record) {
      throw new NotFoundException('Registration not found.');
    }

    return record;
  }

  async decideRegistration(
    id: string,
    adminUserId: string,
    dto: DecisionDto,
  ): Promise<AdminRegistrationDetail> {
    const isApprove = dto.decision === 'APPROVE';
    const nextApplicationStatus = isApprove
      ? ApplicationStatus.APPROVED
      : ApplicationStatus.REJECTED;
    const nextPaymentStatus = isApprove ? PaymentStatus.VERIFIED : PaymentStatus.REJECTED;
    const decisionNote = dto.decisionNote?.trim() || null;
    const reviewedAt = new Date();

    await this.prisma.$transaction(async (tx) => {
      const profile = await tx.memberProfile.findUnique({
        where: { id },
        select: {
          id: true,
          userId: true,
          businessName: true,
          applicationStatus: true,
          user: {
            select: {
              accountStatus: true,
            },
          },
          payments: {
            orderBy: { submittedAt: 'desc' },
            take: 1,
            select: {
              id: true,
              status: true,
            },
          },
        },
      });

      if (!profile) {
        throw new NotFoundException('Registration not found.');
      }

      const latestPayment = profile.payments[0];
      const hasSubmittedPayment = latestPayment?.status === PaymentStatus.SUBMITTED;
      const alreadyDecided =
        profile.applicationStatus === ApplicationStatus.APPROVED ||
        profile.applicationStatus === ApplicationStatus.REJECTED;

      const hasManualPaymentInput = !latestPayment && Boolean(dto.transactionRef?.trim());
      if (alreadyDecided && !hasSubmittedPayment && !hasManualPaymentInput) {
        throw new ConflictException('This registration has already been decided.');
      }

      await tx.memberProfile.update({
        where: { id: profile.id },
        data: {
          applicationStatus: nextApplicationStatus,
          decisionNote,
          reviewedById: adminUserId,
          reviewedAt,
        },
      });

      await tx.user.update({
        where: { id: profile.userId },
        data: {
          isActive: isApprove && profile.user.accountStatus === AccountStatus.ACTIVE,
        },
      });

      let decidedPaymentId: string | null = latestPayment?.id ?? null;

      if (latestPayment && latestPayment.status === PaymentStatus.SUBMITTED) {
        await tx.paymentSubmission.update({
          where: { id: latestPayment.id },
          data: {
            status: nextPaymentStatus,
            decisionNote,
            reviewedById: adminUserId,
            reviewedAt,
          },
        });
      } else if (!latestPayment && (dto.transactionRef?.trim() || !isApprove)) {
        const settings = await tx.platformSettings.findUnique({
          where: { id: 'default' },
          select: { registrationFeeInr: true },
        });
        const feeInr = settings?.registrationFeeInr ?? 100;
        const createdPayment = await tx.paymentSubmission.create({
          data: {
            memberProfileId: profile.id,
            amountInr: feeInr,
            transactionRef:
              dto.transactionRef?.trim() || `ADMIN-REJECTED-${profile.id.slice(-8).toUpperCase()}`,
            paymentMethod: dto.paymentMethod ?? 'UPI',
            proofNote: isApprove
              ? 'Recorded directly by Super Admin during payment verification'
              : 'Payment marked rejected by Super Admin',
            paymentDate: reviewedAt,
            status: nextPaymentStatus,
            decisionNote,
            reviewedById: adminUserId,
            submittedAt: reviewedAt,
            reviewedAt,
          },
          select: { id: true },
        });
        decidedPaymentId = createdPayment.id;
      }

      await this.auditService.record(tx, {
        actorId: adminUserId,
        action: isApprove ? 'REGISTRATION_APPROVED' : 'REGISTRATION_REJECTED',
        entityType: 'MemberProfile',
        entityId: profile.id,
        details: {
          businessName: profile.businessName,
          previousStatus: profile.applicationStatus,
          newStatus: nextApplicationStatus,
          decisionNote,
          paymentId: decidedPaymentId,
          manualPaymentRecorded: Boolean(!latestPayment && decidedPaymentId),
        },
      });
    });

    return this.getRegistrationById(id);
  }

  async listPayments(query: ListPaymentsQueryDto): Promise<AdminPaymentsResponse> {
    const where: Prisma.PaymentSubmissionWhereInput = {};

    if (query.status) {
      where.status = query.status;
    }

    const submittedAtFilter = buildDateRangeFilter(query.from, query.to);
    if (submittedAtFilter) {
      where.submittedAt = submittedAtFilter;
    }

    const search = query.search?.trim();
    if (search) {
      where.OR = [
        { transactionRef: { contains: search, mode: 'insensitive' } },
        { payerName: { contains: search, mode: 'insensitive' } },
        { memberProfile: { businessName: { contains: search, mode: 'insensitive' } } },
        { memberProfile: { ownerName: { contains: search, mode: 'insensitive' } } },
        { memberProfile: { mobile: { contains: search, mode: 'insensitive' } } },
        { memberProfile: { user: { email: { contains: search, mode: 'insensitive' } } } },
      ];
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const [items, total, totalRegistrations, pendingApprovals, verifiedAggregate] =
      await Promise.all([
        this.prisma.paymentSubmission.findMany({
          where,
          orderBy: { submittedAt: 'desc' },
          skip,
          take: limit,
          select: {
            ...SAFE_PAYMENT_SELECT,
            memberProfile: {
              select: {
                id: true,
                businessName: true,
                ownerName: true,
                mobile: true,
                applicationStatus: true,
                user: {
                  select: {
                    id: true,
                    email: true,
                    username: true,
                    accountStatus: true,
                  },
                },
              },
            },
          },
        }),
        this.prisma.paymentSubmission.count({ where }),
        this.prisma.memberProfile.count(),
        this.prisma.memberProfile.count({
          where: {
            applicationStatus: {
              in: [ApplicationStatus.PENDING_PAYMENT, ApplicationStatus.PAYMENT_SUBMITTED],
            },
          },
        }),
        this.prisma.paymentSubmission.aggregate({
          where: { status: PaymentStatus.VERIFIED },
          _count: { _all: true },
          _sum: { amountInr: true },
        }),
      ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
      summary: {
        totalRegistrations,
        pendingApprovals,
        verifiedPayments: verifiedAggregate._count._all,
        totalVerifiedAmountInr: verifiedAggregate._sum.amountInr ?? 0,
      },
    };
  }

  async listMembers(
    query: ListMembersQueryDto,
  ): Promise<PaginatedResponse<AdminMemberListItem>> {
    const where: Prisma.MemberProfileWhereInput = {};

    if (query.status) {
      where.user = { accountStatus: query.status };
    }

    const createdAtFilter = buildDateRangeFilter(query.from, query.to);
    if (createdAtFilter) {
      where.createdAt = createdAtFilter;
    }

    const search = query.search?.trim();
    if (search) {
      where.OR = [
        { ownerName: { contains: search, mode: 'insensitive' } },
        { businessName: { contains: search, mode: 'insensitive' } },
        { mobile: { contains: search, mode: 'insensitive' } },
        { user: { email: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    let total: number;
    let rows: Array<
      SafeMemberProfile & {
        user: AdminMemberListItem['user'];
        createdBySales: AdminMemberListItem['createdBySales'];
        qrCode: AdminMemberListItem['qrCode'];
        payments: Array<NonNullable<AdminMemberListItem['latestPayment']>>;
      }
    >;

    if (query.paymentStatus) {
      const candidates = await this.prisma.memberProfile.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          payments: {
            orderBy: { submittedAt: 'desc' },
            take: 1,
            select: { status: true },
          },
        },
      });

      const matchingIds = candidates
        .filter((candidate) => candidate.payments[0]?.status === query.paymentStatus)
        .map((candidate) => candidate.id);

      total = matchingIds.length;
      const pageIds = matchingIds.slice(skip, skip + limit);

      if (pageIds.length === 0) {
        rows = [];
      } else {
        const fetched = await this.prisma.memberProfile.findMany({
          where: { id: { in: pageIds } },
          orderBy: { createdAt: 'desc' },
          select: {
            ...SAFE_MEMBER_PROFILE_SELECT,
            user: { select: ADMIN_MEMBER_USER_SELECT },
            createdBySales: {
              select: { id: true, fullName: true, email: true, username: true },
            },
            qrCode: {
              select: {
                id: true,
                uniqueCode: true,
                publicUrl: true,
                isActive: true,
                scanCount: true,
              },
            },
            payments: {
              orderBy: { submittedAt: 'desc' },
              take: 1,
              select: {
                id: true,
                amountInr: true,
                status: true,
                paymentMethod: true,
                transactionRef: true,
                submittedAt: true,
              },
            },
          },
        });
        rows = fetched;
      }
    } else {
      const [fetched, count] = await Promise.all([
        this.prisma.memberProfile.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
          select: {
            ...SAFE_MEMBER_PROFILE_SELECT,
            user: { select: ADMIN_MEMBER_USER_SELECT },
            createdBySales: {
              select: { id: true, fullName: true, email: true, username: true },
            },
            qrCode: {
              select: {
                id: true,
                uniqueCode: true,
                publicUrl: true,
                isActive: true,
                scanCount: true,
              },
            },
            payments: {
              orderBy: { submittedAt: 'desc' },
              take: 1,
              select: {
                id: true,
                amountInr: true,
                status: true,
                paymentMethod: true,
                transactionRef: true,
                submittedAt: true,
              },
            },
          },
        }),
        this.prisma.memberProfile.count({ where }),
      ]);
      rows = fetched;
      total = count;
    }

    const items: AdminMemberListItem[] = rows.map(({ payments, ...rest }) => ({
      ...rest,
      latestPayment: payments[0] ?? null,
    }));

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  async getMemberById(id: string): Promise<AdminMemberDetail> {
    const member = await this.prisma.memberProfile.findUnique({
      where: { id },
      select: {
        ...SAFE_MEMBER_PROFILE_SELECT,
        user: {
          select: {
            ...ADMIN_MEMBER_USER_SELECT,
            updatedAt: true,
          },
        },
        createdBySales: {
          select: { id: true, fullName: true, email: true, username: true },
        },
        qrCode: {
          select: SAFE_QR_CODE_SELECT,
        },
        payments: {
          orderBy: { submittedAt: 'desc' },
          select: SAFE_PAYMENT_SELECT,
        },
      },
    });

    if (!member) {
      throw new NotFoundException('Member not found.');
    }

    return member;
  }

  async updateMemberStatus(
    id: string,
    adminUserId: string,
    dto: UpdateMemberStatusDto,
  ): Promise<AdminMemberDetail> {
    const reason = dto.reason.trim();
    if (reason.length < 3) {
      throw new BadRequestException('Reason must be at least 3 characters long.');
    }

    const actionByStatus: Record<AccountStatus, string> = {
      [AccountStatus.ACTIVE]: 'MEMBER_ACTIVATED',
      [AccountStatus.DEACTIVATED]: 'MEMBER_DEACTIVATED',
      [AccountStatus.SUSPENDED]: 'MEMBER_SUSPENDED',
    };

    await this.prisma.$transaction(async (tx) => {
      const profile = await tx.memberProfile.findUnique({
        where: { id },
        select: {
          id: true,
          userId: true,
          businessName: true,
          applicationStatus: true,
          user: {
            select: {
              accountStatus: true,
            },
          },
        },
      });

      if (!profile) {
        throw new NotFoundException('Member not found.');
      }

      const previousStatus = profile.user.accountStatus;
      const nextIsActive =
        dto.status === AccountStatus.ACTIVE &&
        profile.applicationStatus === ApplicationStatus.APPROVED;

      await tx.user.update({
        where: { id: profile.userId },
        data: {
          accountStatus: dto.status,
          isActive: nextIsActive,
          statusReason: reason,
          statusChangedAt: new Date(),
          statusChangedById: adminUserId,
        },
      });

      await this.auditService.record(tx, {
        actorId: adminUserId,
        action: actionByStatus[dto.status],
        entityType: 'MemberProfile',
        entityId: profile.id,
        details: {
          previousStatus,
          newStatus: dto.status,
          reason,
          businessName: profile.businessName,
        },
      });
    });

    return this.getMemberById(id);
  }

  async listQrCodes(
    query: ListQrCodesQueryDto,
  ): Promise<PaginatedResponse<AdminQrCodeListItem>> {
    const where: Prisma.QrCodeWhereInput = {};

    if (query.isActive === 'true') {
      where.isActive = true;
    } else if (query.isActive === 'false') {
      where.isActive = false;
    }

    const search = query.search?.trim();
    if (search) {
      where.OR = [
        { uniqueCode: { contains: search, mode: 'insensitive' } },
        { memberProfile: { businessName: { contains: search, mode: 'insensitive' } } },
        { memberProfile: { user: { email: { contains: search, mode: 'insensitive' } } } },
      ];
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      this.prisma.qrCode.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          ...SAFE_QR_CODE_SELECT,
          memberProfile: {
            select: {
              id: true,
              businessName: true,
              ownerName: true,
              mobile: true,
              category: true,
              applicationStatus: true,
              user: {
                select: {
                  id: true,
                  email: true,
                  isActive: true,
                  accountStatus: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.qrCode.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  async updateQrStatus(
    id: string,
    adminUserId: string,
    dto: UpdateQrStatusDto,
  ): Promise<AdminQrCodeListItem> {
    const reason = dto.reason?.trim() || null;

    await this.prisma.$transaction(async (tx) => {
      const existing = await tx.qrCode.findUnique({
        where: { id },
        select: {
          id: true,
          uniqueCode: true,
          isActive: true,
          memberProfile: {
            select: {
              businessName: true,
            },
          },
        },
      });

      if (!existing) {
        throw new NotFoundException('QR code not found.');
      }

      await tx.qrCode.update({
        where: { id: existing.id },
        data: {
          isActive: dto.isActive,
        },
      });

      await this.auditService.record(tx, {
        actorId: adminUserId,
        action: dto.isActive ? 'QR_ACTIVATED' : 'QR_DEACTIVATED',
        entityType: 'QrCode',
        entityId: existing.id,
        details: {
          uniqueCode: existing.uniqueCode,
          businessName: existing.memberProfile.businessName,
          previousIsActive: existing.isActive,
          newIsActive: dto.isActive,
          reason,
        },
      });
    });

    const updated = await this.prisma.qrCode.findUnique({
      where: { id },
      select: {
        ...SAFE_QR_CODE_SELECT,
        memberProfile: {
          select: {
            id: true,
            businessName: true,
            ownerName: true,
            mobile: true,
            category: true,
            applicationStatus: true,
            user: {
              select: {
                id: true,
                email: true,
                isActive: true,
                accountStatus: true,
              },
            },
          },
        },
      },
    });

    if (!updated) {
      throw new NotFoundException('QR code not found.');
    }

    return updated;
  }

  async getReport(type: string, query: ReportQueryDto): Promise<AdminReportResponse> {
    if (!(REPORT_TYPES as readonly string[]).includes(type)) {
      throw new BadRequestException(
        `Invalid report type "${type}". Allowed types: ${REPORT_TYPES.join(', ')}.`,
      );
    }

    const reportType = type as ReportType;
    const dateRange = buildDateRangeFilter(query.from, query.to);
    const search = query.search?.trim();
    const status = query.status?.trim().toUpperCase();
    let rows: Record<string, unknown>[] = [];

    if (reportType === 'members') {
      const where: Prisma.MemberProfileWhereInput = {};
      if (dateRange) {
        where.createdAt = dateRange;
      }
      if (status) {
        if (isEnumValue(AccountStatus, status)) {
          where.user = { accountStatus: status };
        } else if (isEnumValue(ApplicationStatus, status)) {
          where.applicationStatus = status;
        }
      }
      if (search) {
        where.OR = [
          { businessName: { contains: search, mode: 'insensitive' } },
          { ownerName: { contains: search, mode: 'insensitive' } },
          { mobile: { contains: search, mode: 'insensitive' } },
          { user: { email: { contains: search, mode: 'insensitive' } } },
        ];
      }

      const members = await this.prisma.memberProfile.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          businessName: true,
          ownerName: true,
          mobile: true,
          category: true,
          applicationStatus: true,
          createdAt: true,
          user: {
            select: {
              email: true,
              accountStatus: true,
              isActive: true,
            },
          },
          qrCode: {
            select: {
              uniqueCode: true,
              isActive: true,
              scanCount: true,
            },
          },
          payments: {
            orderBy: { submittedAt: 'desc' },
            take: 1,
            select: {
              amountInr: true,
              status: true,
              transactionRef: true,
            },
          },
        },
      });

      rows = members.map((member) => ({
        memberId: member.id,
        businessName: member.businessName,
        ownerName: member.ownerName,
        email: member.user.email,
        mobile: member.mobile,
        category: member.category,
        applicationStatus: member.applicationStatus,
        accountStatus: member.user.accountStatus,
        isActive: member.user.isActive,
        latestPaymentStatus: member.payments[0]?.status ?? '',
        latestPaymentAmountInr: member.payments[0]?.amountInr ?? '',
        latestTransactionRef: member.payments[0]?.transactionRef ?? '',
        qrCode: member.qrCode?.uniqueCode ?? '',
        qrActive: member.qrCode?.isActive ?? '',
        qrScans: member.qrCode?.scanCount ?? 0,
        registeredAt: member.createdAt.toISOString(),
      }));
    } else if (reportType === 'payments') {
      const where: Prisma.PaymentSubmissionWhereInput = {};
      if (dateRange) {
        where.submittedAt = dateRange;
      }
      if (status && isEnumValue(PaymentStatus, status)) {
        where.status = status;
      }
      if (search) {
        where.OR = [
          { transactionRef: { contains: search, mode: 'insensitive' } },
          { payerName: { contains: search, mode: 'insensitive' } },
          { memberProfile: { businessName: { contains: search, mode: 'insensitive' } } },
          { memberProfile: { user: { email: { contains: search, mode: 'insensitive' } } } },
        ];
      }

      const payments = await this.prisma.paymentSubmission.findMany({
        where,
        orderBy: { submittedAt: 'desc' },
        select: {
          id: true,
          amountInr: true,
          transactionRef: true,
          paymentMethod: true,
          payerName: true,
          status: true,
          decisionNote: true,
          submittedAt: true,
          reviewedAt: true,
          memberProfile: {
            select: {
              businessName: true,
              ownerName: true,
              mobile: true,
              user: { select: { email: true } },
            },
          },
        },
      });

      rows = payments.map((payment) => ({
        paymentId: payment.id,
        businessName: payment.memberProfile.businessName,
        ownerName: payment.memberProfile.ownerName,
        email: payment.memberProfile.user.email,
        mobile: payment.memberProfile.mobile,
        amountInr: payment.amountInr,
        transactionRef: payment.transactionRef,
        paymentMethod: payment.paymentMethod,
        payerName: payment.payerName ?? '',
        status: payment.status,
        decisionNote: payment.decisionNote ?? '',
        submittedAt: payment.submittedAt.toISOString(),
        reviewedAt: payment.reviewedAt ? payment.reviewedAt.toISOString() : '',
      }));
    } else if (reportType === 'qr-codes') {
      const where: Prisma.QrCodeWhereInput = {};
      if (dateRange) {
        where.createdAt = dateRange;
      }
      if (status === 'ACTIVE' || status === 'TRUE') {
        where.isActive = true;
      } else if (status === 'INACTIVE' || status === 'FALSE') {
        where.isActive = false;
      }
      if (search) {
        where.OR = [
          { uniqueCode: { contains: search, mode: 'insensitive' } },
          { memberProfile: { businessName: { contains: search, mode: 'insensitive' } } },
          { memberProfile: { user: { email: { contains: search, mode: 'insensitive' } } } },
        ];
      }

      const qrCodes = await this.prisma.qrCode.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          uniqueCode: true,
          publicUrl: true,
          isActive: true,
          scanCount: true,
          createdAt: true,
          memberProfile: {
            select: {
              businessName: true,
              ownerName: true,
              category: true,
              user: {
                select: {
                  email: true,
                  accountStatus: true,
                },
              },
            },
          },
        },
      });

      rows = qrCodes.map((qr) => ({
        qrId: qr.id,
        uniqueCode: qr.uniqueCode,
        publicUrl: qr.publicUrl,
        businessName: qr.memberProfile.businessName,
        ownerName: qr.memberProfile.ownerName,
        email: qr.memberProfile.user.email,
        category: qr.memberProfile.category,
        accountStatus: qr.memberProfile.user.accountStatus,
        isActive: qr.isActive,
        scanCount: qr.scanCount,
        createdAt: qr.createdAt.toISOString(),
      }));
    } else if (reportType === 'feedback') {
      const where: Prisma.FeedbackWhereInput = {};
      if (dateRange) {
        where.createdAt = dateRange;
      }
      if (status && /^[1-5]$/.test(status)) {
        where.rating = Number(status);
      }
      if (search) {
        where.OR = [
          { customerName: { contains: search, mode: 'insensitive' } },
          { message: { contains: search, mode: 'insensitive' } },
          { memberProfile: { businessName: { contains: search, mode: 'insensitive' } } },
        ];
      }

      const feedbacks = await this.prisma.feedback.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          customerName: true,
          rating: true,
          message: true,
          createdAt: true,
          memberProfile: {
            select: {
              businessName: true,
              ownerName: true,
              user: { select: { email: true } },
            },
          },
          qrCode: {
            select: { uniqueCode: true },
          },
        },
      });

      rows = feedbacks.map((fb) => ({
        feedbackId: fb.id,
        businessName: fb.memberProfile.businessName,
        ownerName: fb.memberProfile.ownerName,
        email: fb.memberProfile.user.email,
        qrCode: fb.qrCode?.uniqueCode ?? '',
        customerName: fb.customerName ?? 'Anonymous',
        rating: fb.rating,
        message: fb.message,
        createdAt: fb.createdAt.toISOString(),
      }));
    }

    return {
      type: reportType,
      generatedAt: new Date().toISOString(),
      count: rows.length,
      rows,
    };
  }

  async getSettings(): Promise<PlatformSettingsResponse> {
    return this.prisma.platformSettings.upsert({
      where: { id: DEFAULT_SETTINGS_ID },
      update: {},
      create: {
        id: DEFAULT_SETTINGS_ID,
      },
    });
  }

  async updateSettings(
    adminUserId: string,
    dto: UpdateSettingsDto,
  ): Promise<PlatformSettingsResponse> {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.platformSettings.upsert({
        where: { id: DEFAULT_SETTINGS_ID },
        update: {},
        create: {
          id: DEFAULT_SETTINGS_ID,
        },
      });

      const updateData: Prisma.PlatformSettingsUpdateInput = {
        updatedById: adminUserId,
      };
      const changes: Record<string, { before: unknown; after: unknown }> = {};

      if (dto.platformName !== undefined) {
        const value = dto.platformName.trim();
        if (value !== current.platformName) {
          changes.platformName = { before: current.platformName, after: value };
        }
        updateData.platformName = value;
      }

      if (dto.supportEmail !== undefined) {
        const value = dto.supportEmail.trim().toLowerCase();
        if (value !== current.supportEmail) {
          changes.supportEmail = { before: current.supportEmail, after: value };
        }
        updateData.supportEmail = value;
      }

      if (dto.supportPhone !== undefined) {
        const value = dto.supportPhone === null ? null : dto.supportPhone.trim() || null;
        if (value !== current.supportPhone) {
          changes.supportPhone = { before: current.supportPhone, after: value };
        }
        updateData.supportPhone = value;
      }

      if (dto.registrationFeeInr !== undefined) {
        if (dto.registrationFeeInr !== current.registrationFeeInr) {
          changes.registrationFeeInr = {
            before: current.registrationFeeInr,
            after: dto.registrationFeeInr,
          };
        }
        updateData.registrationFeeInr = dto.registrationFeeInr;
      }

      if (dto.maintenanceMode !== undefined) {
        if (dto.maintenanceMode !== current.maintenanceMode) {
          changes.maintenanceMode = { before: current.maintenanceMode, after: dto.maintenanceMode };
        }
        updateData.maintenanceMode = dto.maintenanceMode;
      }

      if (dto.defaultQrActive !== undefined) {
        if (dto.defaultQrActive !== current.defaultQrActive) {
          changes.defaultQrActive = { before: current.defaultQrActive, after: dto.defaultQrActive };
        }
        updateData.defaultQrActive = dto.defaultQrActive;
      }

      if (dto.sessionTimeoutMinutes !== undefined) {
        if (dto.sessionTimeoutMinutes !== current.sessionTimeoutMinutes) {
          changes.sessionTimeoutMinutes = {
            before: current.sessionTimeoutMinutes,
            after: dto.sessionTimeoutMinutes,
          };
        }
        updateData.sessionTimeoutMinutes = dto.sessionTimeoutMinutes;
      }

      const updated = await tx.platformSettings.update({
        where: { id: DEFAULT_SETTINGS_ID },
        data: updateData,
      });

      await this.auditService.record(tx, {
        actorId: adminUserId,
        action: 'SETTINGS_UPDATED',
        entityType: 'PlatformSettings',
        entityId: DEFAULT_SETTINGS_ID,
        details: {
          changedKeys: Object.keys(changes),
          changes,
        },
      });

      return updated;
    });
  }

  async listAuditLogs(
    query: ListAuditLogsQueryDto,
  ): Promise<PaginatedResponse<AuditLogListItem>> {
    const where: Prisma.AuditLogWhereInput = {};

    if (query.action) {
      where.action = query.action;
    }

    if (query.entityType) {
      where.entityType = query.entityType;
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          actorId: true,
          action: true,
          entityType: true,
          entityId: true,
          details: true,
          createdAt: true,
          actor: {
            select: {
              id: true,
              email: true,
              role: true,
            },
          },
        },
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }
}
