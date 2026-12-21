import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AccountStatus,
  ApplicationStatus,
  Prisma,
  QrTheme,
  RegistrationApprovalStatus,
  SalesLeadStatus,
  UserRole,
  WalletTransactionStatus,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { AdminAuditService } from '../admin/admin-audit.service';
import { SAFE_MEMBER_PROFILE_SELECT } from '../common/serializers/safe-serializers';
import { SocialLinksDto } from '../members/dto/update-profile.dto';
import { PrismaService } from '../prisma/prisma.service';
import { MEMBER_REFERRAL_REWARD_INR } from '../rewards/rewards.constants';
import { RewardsService } from '../rewards/rewards.service';
import {
  AdminSalesLeadQueryDto,
  AdminUpdateSalesLeadDto,
  ConvertSalesLeadDto,
  CreateSalesLeadDto,
  SalesLeadQueryDto,
  UpdateSalesLeadDto,
} from './dto/sales-lead.dto';

const SAFE_SALES_USER_SELECT = {
  id: true,
  fullName: true,
  email: true,
  username: true,
  phone: true,
  role: true,
  isActive: true,
  accountStatus: true,
} satisfies Prisma.UserSelect;

const LEAD_BASE_SELECT = {
  id: true,
  createdBySalesId: true,
  assignedSalesId: true,
  contactName: true,
  businessName: true,
  mobile: true,
  whatsappNumber: true,
  email: true,
  category: true,
  address: true,
  locationUrl: true,
  websiteUrl: true,
  socialLinks: true,
  requirements: true,
  notes: true,
  postponeReason: true,
  followUpDate: true,
  followUpTime: true,
  status: true,
  referralCode: true,
  convertedMemberProfileId: true,
  convertedAt: true,
  createdAt: true,
  updatedAt: true,
  createdBySales: {
    select: SAFE_SALES_USER_SELECT,
  },
  assignedSales: {
    select: SAFE_SALES_USER_SELECT,
  },
  convertedMemberProfile: {
    select: {
      id: true,
      businessName: true,
      ownerName: true,
      applicationStatus: true,
      registrationApprovalStatus: true,
      createdAt: true,
    },
  },
} satisfies Prisma.SalesLeadSelect;

const ADMIN_LEAD_SELECT = {
  ...LEAD_BASE_SELECT,
  internalAdminNotes: true,
} satisfies Prisma.SalesLeadSelect;

function sanitizeSocialLinks(
  socialLinks: SocialLinksDto | null | undefined,
): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput | undefined {
  if (socialLinks === undefined) {
    return undefined;
  }
  if (socialLinks === null) {
    return Prisma.JsonNull;
  }
  const sanitized: Record<string, string> = {};
  const allowedKeys = ['instagram', 'facebook', 'youtube', 'linkedin', 'twitter'] as const;
  for (const key of allowedKeys) {
    const val = socialLinks[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      sanitized[key] = val.trim();
    }
  }
  return Object.keys(sanitized).length > 0 ? sanitized : Prisma.JsonNull;
}

function parseSingleDayRange(dateStr: string): Prisma.DateTimeFilter | undefined {
  const start = new Date(dateStr);
  if (Number.isNaN(start.getTime())) {
    return undefined;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const end = new Date(dateStr);
    end.setUTCHours(23, 59, 59, 999);
    return { gte: start, lte: end };
  }
  const dayStart = new Date(start);
  dayStart.setUTCHours(0, 0, 0, 0);
  const dayEnd = new Date(start);
  dayEnd.setUTCHours(23, 59, 59, 999);
  return { gte: dayStart, lte: dayEnd };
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
      if (/^\d{4}-\d{2}-\d{2}$/.test(to)) {
        end.setUTCHours(23, 59, 59, 999);
      }
      filter.lte = end;
    }
  }
  return Object.keys(filter).length > 0 ? filter : undefined;
}

function normalizeEmail(value?: string | null): string | null | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (value === null) {
    return null;
  }
  const trimmed = value.trim().toLowerCase();
  return trimmed === '' ? null : trimmed;
}

function normalizeText(value?: string | null): string | null | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

function parseFollowUpDate(value?: string | null): Date | null | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (value === null) {
    return null;
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException('Invalid followUpDate value.');
  }
  return parsed;
}

function assertNotDirectConvertStatus(status?: SalesLeadStatus): void {
  if (status === SalesLeadStatus.CONVERTED) {
    throw new BadRequestException(
      'status cannot be set to CONVERTED directly; use the convert endpoint instead.',
    );
  }
}

@Injectable()
export class SalesLeadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AdminAuditService,
    private readonly rewardsService: RewardsService,
  ) {}

  private buildSearchFilter(search?: string): Prisma.SalesLeadWhereInput[] | undefined {
    const q = search?.trim();
    if (!q) {
      return undefined;
    }
    return [
      { contactName: { contains: q, mode: 'insensitive' } },
      { businessName: { contains: q, mode: 'insensitive' } },
      { mobile: { contains: q, mode: 'insensitive' } },
      { whatsappNumber: { contains: q, mode: 'insensitive' } },
      { email: { contains: q, mode: 'insensitive' } },
      { category: { contains: q, mode: 'insensitive' } },
    ];
  }

  private assertSalesOwnership(
    lead: { createdBySalesId: string; assignedSalesId: string | null },
    salesUserId: string,
  ): void {
    if (lead.createdBySalesId !== salesUserId && lead.assignedSalesId !== salesUserId) {
      throw new ForbiddenException('You do not have access to this sales lead.');
    }
  }

  async createDraft(salesUserId: string, dto: CreateSalesLeadDto) {
    assertNotDirectConvertStatus(dto.status);

    return this.prisma.salesLead.create({
      data: {
        createdBySalesId: salesUserId,
        assignedSalesId: salesUserId,
        contactName: normalizeText(dto.contactName),
        businessName: normalizeText(dto.businessName),
        mobile: normalizeText(dto.mobile),
        whatsappNumber: normalizeText(dto.whatsappNumber),
        email: normalizeEmail(dto.email),
        category: normalizeText(dto.category),
        address: normalizeText(dto.address),
        locationUrl: normalizeText(dto.locationUrl),
        websiteUrl: normalizeText(dto.websiteUrl),
        socialLinks: sanitizeSocialLinks(dto.socialLinks),
        requirements: normalizeText(dto.requirements),
        notes: normalizeText(dto.notes),
        postponeReason: normalizeText(dto.postponeReason),
        followUpDate: parseFollowUpDate(dto.followUpDate),
        followUpTime: normalizeText(dto.followUpTime),
        status: dto.status ?? SalesLeadStatus.NEW,
        referralCode: dto.referralCode ? dto.referralCode.trim().toUpperCase() : null,
      },
      select: LEAD_BASE_SELECT,
    });
  }

  async listSalesLeads(salesUserId: string, query: SalesLeadQueryDto) {
    const andConditions: Prisma.SalesLeadWhereInput[] = [
      {
        OR: [{ createdBySalesId: salesUserId }, { assignedSalesId: salesUserId }],
      },
    ];

    const searchFilter = this.buildSearchFilter(query.search);
    if (searchFilter) {
      andConditions.push({ OR: searchFilter });
    }

    if (query.status) {
      andConditions.push({ status: query.status });
    }

    if (query.followUpDate) {
      const range = parseSingleDayRange(query.followUpDate);
      if (range) {
        andConditions.push({ followUpDate: range });
      }
    }

    const leads = await this.prisma.salesLead.findMany({
      where: { AND: andConditions },
      orderBy: [{ followUpDate: 'asc' }, { updatedAt: 'desc' }],
      select: LEAD_BASE_SELECT,
    });

    return { items: leads, total: leads.length };
  }

  async getSalesLead(salesUserId: string, id: string) {
    const lead = await this.prisma.salesLead.findUnique({
      where: { id },
      select: LEAD_BASE_SELECT,
    });

    if (!lead) {
      throw new NotFoundException('Sales lead not found.');
    }

    this.assertSalesOwnership(lead, salesUserId);
    return lead;
  }

  async updateSalesLead(salesUserId: string, id: string, dto: UpdateSalesLeadDto) {
    assertNotDirectConvertStatus(dto.status);

    const existing = await this.prisma.salesLead.findUnique({
      where: { id },
      select: {
        id: true,
        createdBySalesId: true,
        assignedSalesId: true,
        status: true,
        convertedMemberProfileId: true,
      },
    });

    if (!existing) {
      throw new NotFoundException('Sales lead not found.');
    }

    this.assertSalesOwnership(existing, salesUserId);

    if (existing.status === SalesLeadStatus.CONVERTED || existing.convertedMemberProfileId) {
      throw new ConflictException('Converted leads cannot be edited.');
    }

    return this.prisma.salesLead.update({
      where: { id },
      data: {
        contactName: normalizeText(dto.contactName),
        businessName: normalizeText(dto.businessName),
        mobile: normalizeText(dto.mobile),
        whatsappNumber: normalizeText(dto.whatsappNumber),
        email: normalizeEmail(dto.email),
        category: normalizeText(dto.category),
        address: normalizeText(dto.address),
        locationUrl: normalizeText(dto.locationUrl),
        websiteUrl: normalizeText(dto.websiteUrl),
        socialLinks: sanitizeSocialLinks(dto.socialLinks),
        requirements: normalizeText(dto.requirements),
        notes: normalizeText(dto.notes),
        postponeReason: normalizeText(dto.postponeReason),
        followUpDate: parseFollowUpDate(dto.followUpDate),
        followUpTime: normalizeText(dto.followUpTime),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.referralCode !== undefined
          ? { referralCode: dto.referralCode ? dto.referralCode.trim().toUpperCase() : null }
          : {}),
      },
      select: LEAD_BASE_SELECT,
    });
  }

  async listAdminLeads(query: AdminSalesLeadQueryDto) {
    const andConditions: Prisma.SalesLeadWhereInput[] = [];

    const searchFilter = this.buildSearchFilter(query.search);
    if (searchFilter) {
      andConditions.push({ OR: searchFilter });
    }

    if (query.status) {
      andConditions.push({ status: query.status });
    }

    if (query.salesId) {
      andConditions.push({
        OR: [{ createdBySalesId: query.salesId }, { assignedSalesId: query.salesId }],
      });
    }

    if (query.followUpDate) {
      const range = parseSingleDayRange(query.followUpDate);
      if (range) {
        andConditions.push({ followUpDate: range });
      }
    }

    const createdRange = parseDateRange(query.from, query.to);
    if (createdRange) {
      andConditions.push({ createdAt: createdRange });
    }

    const where: Prisma.SalesLeadWhereInput =
      andConditions.length > 0 ? { AND: andConditions } : {};

    const [items, grouped] = await Promise.all([
      this.prisma.salesLead.findMany({
        where,
        orderBy: [{ followUpDate: 'asc' }, { updatedAt: 'desc' }],
        select: ADMIN_LEAD_SELECT,
      }),
      this.prisma.salesLead.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
    ]);

    const statusCounts = new Map<SalesLeadStatus, number>();
    let total = 0;
    for (const row of grouped) {
      statusCounts.set(row.status, row._count._all);
      total += row._count._all;
    }

    return {
      items,
      summary: {
        total,
        newCount: statusCounts.get(SalesLeadStatus.NEW) ?? 0,
        followUpRequired: statusCounts.get(SalesLeadStatus.FOLLOW_UP_REQUIRED) ?? 0,
        contacted: statusCounts.get(SalesLeadStatus.CONTACTED) ?? 0,
        interested: statusCounts.get(SalesLeadStatus.INTERESTED) ?? 0,
        waitingForPayment: statusCounts.get(SalesLeadStatus.WAITING_FOR_PAYMENT) ?? 0,
        converted: statusCounts.get(SalesLeadStatus.CONVERTED) ?? 0,
        notInterested: statusCounts.get(SalesLeadStatus.NOT_INTERESTED) ?? 0,
      },
    };
  }

  async getAdminLead(id: string) {
    const lead = await this.prisma.salesLead.findUnique({
      where: { id },
      select: ADMIN_LEAD_SELECT,
    });

    if (!lead) {
      throw new NotFoundException('Sales lead not found.');
    }

    return lead;
  }

  async updateAdminLead(adminUserId: string, id: string, dto: AdminUpdateSalesLeadDto) {
    assertNotDirectConvertStatus(dto.status);

    const existing = await this.prisma.salesLead.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        assignedSalesId: true,
        convertedMemberProfileId: true,
      },
    });

    if (!existing) {
      throw new NotFoundException('Sales lead not found.');
    }

    if (dto.assignedSalesId !== undefined && dto.assignedSalesId !== null) {
      const targetSales = await this.prisma.user.findUnique({
        where: { id: dto.assignedSalesId },
        select: { id: true, role: true },
      });

      if (!targetSales) {
        throw new NotFoundException('Assigned Sales Executive not found.');
      }

      if (targetSales.role !== UserRole.SALES_EXECUTIVE) {
        throw new BadRequestException('Leads can only be assigned to a SALES_EXECUTIVE user.');
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.salesLead.update({
        where: { id },
        data: {
          contactName: normalizeText(dto.contactName),
          businessName: normalizeText(dto.businessName),
          mobile: normalizeText(dto.mobile),
          whatsappNumber: normalizeText(dto.whatsappNumber),
          email: normalizeEmail(dto.email),
          category: normalizeText(dto.category),
          address: normalizeText(dto.address),
          locationUrl: normalizeText(dto.locationUrl),
          websiteUrl: normalizeText(dto.websiteUrl),
          socialLinks: sanitizeSocialLinks(dto.socialLinks),
          requirements: normalizeText(dto.requirements),
          notes: normalizeText(dto.notes),
          postponeReason: normalizeText(dto.postponeReason),
          followUpDate: parseFollowUpDate(dto.followUpDate),
          followUpTime: normalizeText(dto.followUpTime),
          internalAdminNotes: normalizeText(dto.internalAdminNotes),
          ...(dto.assignedSalesId !== undefined ? { assignedSalesId: dto.assignedSalesId } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.referralCode !== undefined
            ? { referralCode: dto.referralCode ? dto.referralCode.trim().toUpperCase() : null }
            : {}),
        },
        select: ADMIN_LEAD_SELECT,
      });

      await this.auditService.record(tx, {
        actorId: adminUserId,
        action: 'SALES_LEAD_UPDATED',
        entityType: 'SalesLead',
        entityId: id,
        details: {
          status: updated.status,
          assignedSalesId: updated.assignedSalesId,
          previousAssignedSalesId: existing.assignedSalesId,
          previousStatus: existing.status,
        },
      });

      return updated;
    });
  }

  async convertLead(
    actorUserId: string,
    actorRole: UserRole,
    id: string,
    dto: ConvertSalesLeadDto,
  ) {
    const email = dto.email.trim().toLowerCase();
    const username = dto.username?.trim().toLowerCase() || null;
    const mobile = dto.mobile?.trim() || null;
    const passwordHash = await bcrypt.hash(dto.password, 12);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const lead = await tx.salesLead.findUnique({
          where: { id },
          select: {
            id: true,
            createdBySalesId: true,
            assignedSalesId: true,
            status: true,
            convertedMemberProfileId: true,
            category: true,
            address: true,
            mobile: true,
            whatsappNumber: true,
            locationUrl: true,
            websiteUrl: true,
            socialLinks: true,
            referralCode: true,
          },
        });

        if (!lead) {
          throw new NotFoundException('Sales lead not found.');
        }

        if (actorRole === UserRole.SALES_EXECUTIVE) {
          this.assertSalesOwnership(lead, actorUserId);
        }

        if (lead.status === SalesLeadStatus.CONVERTED || lead.convertedMemberProfileId) {
          throw new ConflictException('This sales lead has already been converted to a member.');
        }

        const [existingEmail, existingUsername, existingMobile] = await Promise.all([
          tx.user.findUnique({ where: { email }, select: { id: true } }),
          username ? tx.user.findUnique({ where: { username }, select: { id: true } }) : null,
          mobile ? tx.memberProfile.findUnique({ where: { mobile }, select: { id: true } }) : null,
        ]);

        if (existingEmail) {
          throw new ConflictException(
            'A user account with this email address already exists. Please use a different email.',
          );
        }

        if (existingUsername) {
          throw new ConflictException(
            'A user account with this username already exists. Please choose a different username.',
          );
        }

        if (existingMobile) {
          throw new ConflictException(
            'A member profile with this mobile number already exists. Please verify the mobile number.',
          );
        }

        const referralCodeToUse = dto.referralCode ?? lead.referralCode ?? undefined;
        const referrer = referralCodeToUse
          ? await this.rewardsService.resolveReferrerByCode(tx, referralCodeToUse)
          : null;
        const memberReferralCode = await this.rewardsService.generateUniqueReferralCode(tx);

        const user = await tx.user.create({
          data: {
            email,
            username,
            fullName: dto.ownerName.trim(),
            phone: mobile,
            passwordHash,
            role: UserRole.MEMBER,
            isActive: false,
            accountStatus: AccountStatus.ACTIVE,
          },
          select: {
            id: true,
            email: true,
            username: true,
            isActive: true,
            accountStatus: true,
            createdAt: true,
          },
        });

        const resolvedSocialLinks =
          dto.socialLinks !== undefined
            ? sanitizeSocialLinks(dto.socialLinks)
            : lead.socialLinks === null
              ? undefined
              : (lead.socialLinks as Prisma.InputJsonValue);

        const profile = await tx.memberProfile.create({
          data: {
            userId: user.id,
            createdBySalesId: lead.createdBySalesId,
            businessName: dto.businessName.trim(),
            ownerName: dto.ownerName.trim(),
            mobile,
            category: dto.category?.trim() || lead.category || 'General',
            address: dto.address !== undefined ? normalizeText(dto.address) : lead.address,
            whatsappNumber:
              dto.whatsappNumber !== undefined
                ? normalizeText(dto.whatsappNumber)
                : lead.whatsappNumber,
            contactPhone: normalizeText(dto.contactPhone),
            locationUrl:
              dto.locationUrl !== undefined ? normalizeText(dto.locationUrl) : lead.locationUrl,
            websiteUrl:
              dto.websiteUrl !== undefined ? normalizeText(dto.websiteUrl) : lead.websiteUrl,
            description: normalizeText(dto.description),
            openingHours: normalizeText(dto.openingHours),
            productsServices: normalizeText(dto.productsServices),
            logoUrl: normalizeText(dto.logoUrl),
            bannerUrl: normalizeText(dto.bannerUrl),
            qrTheme: dto.qrTheme ?? QrTheme.MODERN_BUSINESS,
            socialLinks: resolvedSocialLinks,
            referralCode: memberReferralCode,
            referredByMemberProfileId: referrer?.id ?? null,
            registrationApprovalStatus: RegistrationApprovalStatus.PENDING,
            applicationStatus: ApplicationStatus.PENDING_PAYMENT,
          },
          select: SAFE_MEMBER_PROFILE_SELECT,
        });

        if (referrer) {
          await tx.memberReferral.create({
            data: {
              referrerMemberProfileId: referrer.id,
              referredMemberProfileId: profile.id,
              referralCodeUsed: referrer.referralCode,
              rewardAmountInr: MEMBER_REFERRAL_REWARD_INR,
              status: WalletTransactionStatus.PENDING,
            },
          });
        }

        const now = new Date();
        const convertedResult = await tx.salesLead.updateMany({
          where: {
            id,
            status: { not: SalesLeadStatus.CONVERTED },
            convertedMemberProfileId: null,
          },
          data: {
            status: SalesLeadStatus.CONVERTED,
            convertedMemberProfileId: profile.id,
            convertedAt: now,
          },
        });

        if (convertedResult.count !== 1) {
          throw new ConflictException('This sales lead has already been converted to a member.');
        }

        const updatedLead = await tx.salesLead.findUnique({
          where: { id },
          select: actorRole === UserRole.SUPER_ADMIN ? ADMIN_LEAD_SELECT : LEAD_BASE_SELECT,
        });

        await this.auditService.record(tx, {
          actorId: actorUserId,
          action: 'SALES_LEAD_CONVERTED',
          entityType: 'SalesLead',
          entityId: id,
          details: {
            convertedMemberProfileId: profile.id,
            createdBySalesId: lead.createdBySalesId,
            businessName: profile.businessName,
            email,
            referralCodeUsed: referrer?.referralCode ?? null,
            actorRole,
          },
        });

        return {
          lead: updatedLead,
          member: { ...profile, user },
        };
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(
          'A user with this email, username, or mobile number already exists.',
        );
      }
      throw error;
    }
  }
}
