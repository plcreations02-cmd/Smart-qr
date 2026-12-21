import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AccountStatus,
  ApplicationStatus,
  ChangeRequestStatus,
  PaymentStatus,
  Prisma,
  QrTheme,
  RegistrationApprovalStatus,
  UserRole,
  WalletTransactionStatus,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { AdminAuditService } from '../admin/admin-audit.service';
import {
  SAFE_MEMBER_PROFILE_SELECT,
  SAFE_PAYMENT_SELECT,
  SAFE_QR_CODE_SELECT,
} from '../common/serializers/safe-serializers';
import { ValidatedEnv } from '../config/env.config';
import { SocialLinksDto } from '../members/dto/update-profile.dto';
import {
  SAFE_BUSINESS_SITE_SELECT,
  SAFE_CHANGE_REQUEST_SELECT,
} from '../members/members.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  ALLOWED_QR_FIELDS,
  ALLOWED_QR_FIELD_SET,
  AllowedQrField,
  MANDATORY_QR_FIELDS,
} from '../qr/qr-fields.constants';
import { MEMBER_REFERRAL_REWARD_INR } from '../rewards/rewards.constants';
import { RewardsService } from '../rewards/rewards.service';
import { CreateBusinessSiteDto, UpdateBusinessSiteDto } from './dto/business-site.dto';
import { CreateSalesMemberDto } from './dto/create-sales-member.dto';
import { ResolveChangeRequestDto } from './dto/resolve-change-request.dto';
import { UpdateFullBusinessProfileDto } from './dto/update-sales-member.dto';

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

function sanitizeQrSelectedFields(raw?: string[]): Prisma.InputJsonValue | undefined {
  if (raw === undefined) {
    return undefined;
  }
  const invalid = raw.filter((f) => typeof f !== 'string' || !ALLOWED_QR_FIELD_SET.has(f));
  if (invalid.length > 0) {
    throw new BadRequestException(`Unknown QR field(s): ${invalid.join(', ')}`);
  }
  const selected = new Set<AllowedQrField>(raw as AllowedQrField[]);
  for (const mandatory of MANDATORY_QR_FIELDS) {
    selected.add(mandatory);
  }
  return ALLOWED_QR_FIELDS.filter((key) => selected.has(key));
}

function toJsonInputOrNull(
  value: Record<string, unknown> | null | undefined,
): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (value === null) {
    return Prisma.JsonNull;
  }
  return value as Prisma.InputJsonValue;
}

export function buildChangeRequestProfileUpdate(
  fieldName: string,
  requestedValue: string,
): Prisma.MemberProfileUpdateInput {
  const trimmed = requestedValue.trim();

  switch (fieldName) {
    case 'logoUrl':
      return { logoUrl: trimmed || null };
    case 'bannerUrl':
      return { bannerUrl: trimmed || null };
    case 'description':
      return { description: trimmed || null };
    case 'websiteUrl':
      return { websiteUrl: trimmed || null };
    case 'googleReviewUrl':
      return { googleReviewUrl: trimmed || null };
    case 'feedbackUrl':
      return { feedbackUrl: trimmed || null };
    case 'address':
      return { address: trimmed || null };
    case 'mobile':
      return { mobile: trimmed || null };
    case 'qrTheme': {
      const validThemes = Object.values(QrTheme) as string[];
      if (!validThemes.includes(trimmed)) {
        throw new BadRequestException(`Invalid qrTheme value: ${trimmed}`);
      }
      return { qrTheme: trimmed as QrTheme };
    }
    case 'socialLinks': {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          return { socialLinks: Prisma.JsonNull };
        }
        return {
          socialLinks: sanitizeSocialLinks(parsed as SocialLinksDto) ?? Prisma.JsonNull,
        };
      } catch {
        throw new BadRequestException('socialLinks requestedValue must be valid JSON.');
      }
    }
    default:
      throw new BadRequestException(`Unsupported change request field: ${fieldName}`);
  }
}

@Injectable()
export class SalesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AdminAuditService,
    private readonly configService: ConfigService<ValidatedEnv, true>,
    private readonly rewardsService: RewardsService,
  ) {}

  private generateUniqueCode(): string {
    return randomBytes(9).toString('base64url');
  }

  private buildPublicUrl(uniqueCode: string): string {
    const origin = this.configService.get('FRONTEND_ORIGIN', { infer: true }).replace(/\/+$/, '');
    return `${origin}/q/${uniqueCode}`;
  }

  async getDashboard(salesUserId: string) {
    const [
      totalMembers,
      pendingRegistrations,
      approvedRegistrations,
      rejectedRegistrations,
      paymentPending,
      paymentApproved,
      businessSitesCount,
      recentRegistrations,
    ] = await Promise.all([
      this.prisma.memberProfile.count({ where: { createdBySalesId: salesUserId } }),
      this.prisma.memberProfile.count({
        where: {
          createdBySalesId: salesUserId,
          registrationApprovalStatus: RegistrationApprovalStatus.PENDING,
        },
      }),
      this.prisma.memberProfile.count({
        where: {
          createdBySalesId: salesUserId,
          registrationApprovalStatus: RegistrationApprovalStatus.APPROVED,
        },
      }),
      this.prisma.memberProfile.count({
        where: {
          createdBySalesId: salesUserId,
          registrationApprovalStatus: RegistrationApprovalStatus.REJECTED,
        },
      }),
      this.prisma.memberProfile.count({
        where: {
          createdBySalesId: salesUserId,
          applicationStatus: {
            in: [ApplicationStatus.PENDING_PAYMENT, ApplicationStatus.PAYMENT_SUBMITTED],
          },
        },
      }),
      this.prisma.memberProfile.count({
        where: {
          createdBySalesId: salesUserId,
          OR: [
            { applicationStatus: ApplicationStatus.APPROVED },
            { payments: { some: { status: PaymentStatus.VERIFIED } } },
          ],
        },
      }),
      this.prisma.businessSite.count({ where: { createdBySalesId: salesUserId } }),
      this.prisma.memberProfile.findMany({
        where: { createdBySalesId: salesUserId },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          businessName: true,
          ownerName: true,
          category: true,
          registrationApprovalStatus: true,
          applicationStatus: true,
          qrTheme: true,
          createdAt: true,
          user: {
            select: {
              id: true,
              email: true,
              isActive: true,
              accountStatus: true,
            },
          },
        },
      }),
    ]);

    return {
      totalMembers,
      pendingRegistrations,
      approvedRegistrations,
      rejectedRegistrations,
      paymentPending,
      paymentApproved,
      totalBusinessProfiles: totalMembers + businessSitesCount,
      recentRegistrations,
    };
  }

  async listMembers(salesUserId: string) {
    const members = await this.prisma.memberProfile.findMany({
      where: { createdBySalesId: salesUserId },
      orderBy: { createdAt: 'desc' },
      select: {
        ...SAFE_MEMBER_PROFILE_SELECT,
        user: {
          select: {
            id: true,
            email: true,
            username: true,
            isActive: true,
            accountStatus: true,
            createdAt: true,
            memberBusinessSites: {
              orderBy: { createdAt: 'desc' },
              select: SAFE_BUSINESS_SITE_SELECT,
            },
          },
        },
        qrCode: {
          select: SAFE_QR_CODE_SELECT,
        },
        payments: {
          orderBy: { submittedAt: 'desc' },
          take: 1,
          select: SAFE_PAYMENT_SELECT,
        },
        _count: {
          select: {
            changeRequests: {
              where: { status: ChangeRequestStatus.PENDING },
            },
          },
        },
      },
    });

    return members.map(({ user, payments, _count, ...profile }) => ({
      ...profile,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        isActive: user.isActive,
        accountStatus: user.accountStatus,
        createdAt: user.createdAt,
      },
      businessSites: user.memberBusinessSites,
      latestPayment: payments[0] ?? null,
      pendingChangeRequestCount: _count.changeRequests,
    }));
  }

  async createMember(salesUserId: string, dto: CreateSalesMemberDto) {
    const email = dto.email.trim().toLowerCase();
    const username = dto.username?.trim().toLowerCase() || null;
    const mobile = dto.mobile?.trim() || null;
    const passwordHash = await bcrypt.hash(dto.password, 12);

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const referrer = dto.referralCode
          ? await this.rewardsService.resolveReferrerByCode(tx, dto.referralCode)
          : null;
        const referralCode = await this.rewardsService.generateUniqueReferralCode(tx);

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

        const profile = await tx.memberProfile.create({
          data: {
            userId: user.id,
            createdBySalesId: salesUserId,
            businessName: dto.businessName.trim(),
            ownerName: dto.ownerName.trim(),
            mobile,
            category: dto.category?.trim() || 'General',
            logoUrl: dto.logoUrl?.trim() || null,
            logoMeta: toJsonInputOrNull(dto.logoMeta),
            bannerUrl: dto.bannerUrl?.trim() || null,
            bannerMeta: toJsonInputOrNull(dto.bannerMeta),
            description: dto.description?.trim() || null,
            websiteUrl: dto.websiteUrl?.trim() || null,
            googleReviewUrl: dto.googleReviewUrl?.trim() || null,
            feedbackUrl: dto.feedbackUrl?.trim() || null,
            whatsappNumber: dto.whatsappNumber?.trim() || null,
            contactPhone: dto.contactPhone?.trim() || null,
            locationUrl: dto.locationUrl?.trim() || null,
            socialLinks: sanitizeSocialLinks(dto.socialLinks),
            openingHours: dto.openingHours?.trim() || null,
            productsServices: dto.productsServices?.trim() || null,
            address: dto.address?.trim() || null,
            feedbackEnabled: dto.feedbackEnabled ?? true,
            qrTheme: dto.qrTheme ?? QrTheme.MODERN_BUSINESS,
            qrSelectedFields: sanitizeQrSelectedFields(dto.qrSelectedFields),
            referralCode,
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

        await this.auditService.record(tx, {
          actorId: salesUserId,
          action: 'SALES_MEMBER_CREATED',
          entityType: 'MemberProfile',
          entityId: profile.id,
          details: {
            businessName: profile.businessName,
            email,
          },
        });

        return { ...profile, user };
      });

      return created;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(
          'A user with this email, username, or mobile number already exists.',
        );
      }
      throw error;
    }
  }

  private async assertOwnedMemberProfile(salesUserId: string, memberProfileId: string) {
    const profile = await this.prisma.memberProfile.findUnique({
      where: { id: memberProfileId },
      select: {
        id: true,
        userId: true,
        createdBySalesId: true,
      },
    });

    if (!profile) {
      throw new NotFoundException('Member profile not found.');
    }

    if (profile.createdBySalesId !== salesUserId) {
      throw new ForbiddenException('You do not have access to this member profile.');
    }

    return profile;
  }

  async getMemberById(salesUserId: string, memberProfileId: string) {
    await this.assertOwnedMemberProfile(salesUserId, memberProfileId);

    const profile = await this.prisma.memberProfile.findUnique({
      where: { id: memberProfileId },
      select: {
        ...SAFE_MEMBER_PROFILE_SELECT,
        user: {
          select: {
            id: true,
            email: true,
            username: true,
            isActive: true,
            accountStatus: true,
            createdAt: true,
            memberBusinessSites: {
              orderBy: { createdAt: 'desc' },
              select: SAFE_BUSINESS_SITE_SELECT,
            },
          },
        },
        qrCode: {
          select: SAFE_QR_CODE_SELECT,
        },
        payments: {
          orderBy: { submittedAt: 'desc' },
          select: SAFE_PAYMENT_SELECT,
        },
        changeRequests: {
          orderBy: { createdAt: 'desc' },
          select: SAFE_CHANGE_REQUEST_SELECT,
        },
      },
    });

    if (!profile) {
      throw new NotFoundException('Member profile not found.');
    }

    const { user, ...rest } = profile;
    return {
      ...rest,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        isActive: user.isActive,
        accountStatus: user.accountStatus,
        createdAt: user.createdAt,
      },
      businessSites: user.memberBusinessSites,
    };
  }

  async updateMember(
    salesUserId: string,
    memberProfileId: string,
    dto: UpdateFullBusinessProfileDto,
  ) {
    await this.assertOwnedMemberProfile(salesUserId, memberProfileId);

    const data: Prisma.MemberProfileUpdateInput = {};

    if (dto.businessName !== undefined) data.businessName = dto.businessName.trim();
    if (dto.ownerName !== undefined) data.ownerName = dto.ownerName.trim();
    if (dto.mobile !== undefined) data.mobile = dto.mobile?.trim() || null;
    if (dto.category !== undefined) data.category = dto.category.trim();
    if (dto.logoUrl !== undefined) data.logoUrl = dto.logoUrl?.trim() || null;
    if (dto.logoMeta !== undefined) data.logoMeta = toJsonInputOrNull(dto.logoMeta);
    if (dto.bannerUrl !== undefined) data.bannerUrl = dto.bannerUrl?.trim() || null;
    if (dto.bannerMeta !== undefined) data.bannerMeta = toJsonInputOrNull(dto.bannerMeta);
    if (dto.description !== undefined) data.description = dto.description?.trim() || null;
    if (dto.websiteUrl !== undefined) data.websiteUrl = dto.websiteUrl?.trim() || null;
    if (dto.googleReviewUrl !== undefined) {
      data.googleReviewUrl = dto.googleReviewUrl?.trim() || null;
    }
    if (dto.feedbackUrl !== undefined) data.feedbackUrl = dto.feedbackUrl?.trim() || null;
    if (dto.whatsappNumber !== undefined) data.whatsappNumber = dto.whatsappNumber?.trim() || null;
    if (dto.contactPhone !== undefined) data.contactPhone = dto.contactPhone?.trim() || null;
    if (dto.locationUrl !== undefined) data.locationUrl = dto.locationUrl?.trim() || null;
    if (dto.socialLinks !== undefined) data.socialLinks = sanitizeSocialLinks(dto.socialLinks);
    if (dto.openingHours !== undefined) data.openingHours = dto.openingHours?.trim() || null;
    if (dto.productsServices !== undefined) {
      data.productsServices = dto.productsServices?.trim() || null;
    }
    if (dto.address !== undefined) data.address = dto.address?.trim() || null;
    if (dto.feedbackEnabled !== undefined) data.feedbackEnabled = dto.feedbackEnabled;
    if (dto.qrTheme !== undefined) data.qrTheme = dto.qrTheme;
    if (dto.qrSelectedFields !== undefined) {
      data.qrSelectedFields = sanitizeQrSelectedFields(dto.qrSelectedFields);
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.memberProfile.update({
          where: { id: memberProfileId },
          data,
        });

        await this.auditService.record(tx, {
          actorId: salesUserId,
          action: 'SALES_MEMBER_UPDATED',
          entityType: 'MemberProfile',
          entityId: memberProfileId,
          details: { updatedFields: Object.keys(data) },
        });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('That mobile number is already assigned to another member.');
      }
      throw error;
    }

    return this.getMemberById(salesUserId, memberProfileId);
  }

  async createBusinessSite(
    salesUserId: string,
    memberProfileId: string,
    dto: CreateBusinessSiteDto,
  ) {
    const owner = await this.assertOwnedMemberProfile(salesUserId, memberProfileId);

    for (let attempt = 1; attempt <= 3; attempt++) {
      const uniqueCode = this.generateUniqueCode();
      const publicUrl = this.buildPublicUrl(uniqueCode);

      const qrCollision = await this.prisma.qrCode.findUnique({
        where: { uniqueCode },
        select: { id: true },
      });
      if (qrCollision && attempt < 3) {
        continue;
      }

      try {
        return await this.prisma.$transaction(async (tx) => {
          const site = await tx.businessSite.create({
            data: {
              memberUserId: owner.userId,
              createdBySalesId: salesUserId,
              businessName: dto.businessName.trim(),
              ownerName: dto.ownerName.trim(),
              category: dto.category?.trim() || 'General',
              logoUrl: dto.logoUrl?.trim() || null,
              logoMeta: toJsonInputOrNull(dto.logoMeta),
              bannerUrl: dto.bannerUrl?.trim() || null,
              bannerMeta: toJsonInputOrNull(dto.bannerMeta),
              description: dto.description?.trim() || null,
              websiteUrl: dto.websiteUrl?.trim() || null,
              googleReviewUrl: dto.googleReviewUrl?.trim() || null,
              whatsappNumber: dto.whatsappNumber?.trim() || null,
              contactPhone: dto.contactPhone?.trim() || null,
              locationUrl: dto.locationUrl?.trim() || null,
              address: dto.address?.trim() || null,
              socialLinks: sanitizeSocialLinks(dto.socialLinks),
              openingHours: dto.openingHours?.trim() || null,
              productsServices: dto.productsServices?.trim() || null,
              feedbackEnabled: dto.feedbackEnabled ?? true,
              qrTheme: dto.qrTheme ?? QrTheme.MODERN_BUSINESS,
              qrSelectedFields: sanitizeQrSelectedFields(dto.qrSelectedFields),
              uniqueCode,
              publicUrl,
              isActive: true,
            },
            select: SAFE_BUSINESS_SITE_SELECT,
          });

          await this.auditService.record(tx, {
            actorId: salesUserId,
            action: 'BUSINESS_SITE_CREATED',
            entityType: 'BusinessSite',
            entityId: site.id,
            details: {
              memberProfileId,
              businessName: site.businessName,
              uniqueCode: site.uniqueCode,
            },
          });

          return site;
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002' &&
          attempt < 3
        ) {
          continue;
        }
        throw error;
      }
    }

    throw new ConflictException('Failed to generate a unique code for the business site.');
  }

  async updateBusinessSite(salesUserId: string, siteId: string, dto: UpdateBusinessSiteDto) {
    const existing = await this.prisma.businessSite.findUnique({
      where: { id: siteId },
      select: { id: true, createdBySalesId: true },
    });

    if (!existing) {
      throw new NotFoundException('Business site not found.');
    }

    if (existing.createdBySalesId !== salesUserId) {
      throw new ForbiddenException('You do not have access to this business site.');
    }

    const data: Prisma.BusinessSiteUpdateInput = {};

    if (dto.businessName !== undefined) data.businessName = dto.businessName.trim();
    if (dto.ownerName !== undefined) data.ownerName = dto.ownerName.trim();
    if (dto.category !== undefined) data.category = dto.category.trim();
    if (dto.logoUrl !== undefined) data.logoUrl = dto.logoUrl?.trim() || null;
    if (dto.logoMeta !== undefined) data.logoMeta = toJsonInputOrNull(dto.logoMeta);
    if (dto.bannerUrl !== undefined) data.bannerUrl = dto.bannerUrl?.trim() || null;
    if (dto.bannerMeta !== undefined) data.bannerMeta = toJsonInputOrNull(dto.bannerMeta);
    if (dto.description !== undefined) data.description = dto.description?.trim() || null;
    if (dto.websiteUrl !== undefined) data.websiteUrl = dto.websiteUrl?.trim() || null;
    if (dto.googleReviewUrl !== undefined) {
      data.googleReviewUrl = dto.googleReviewUrl?.trim() || null;
    }
    if (dto.whatsappNumber !== undefined) data.whatsappNumber = dto.whatsappNumber?.trim() || null;
    if (dto.contactPhone !== undefined) data.contactPhone = dto.contactPhone?.trim() || null;
    if (dto.locationUrl !== undefined) data.locationUrl = dto.locationUrl?.trim() || null;
    if (dto.address !== undefined) data.address = dto.address?.trim() || null;
    if (dto.socialLinks !== undefined) data.socialLinks = sanitizeSocialLinks(dto.socialLinks);
    if (dto.openingHours !== undefined) data.openingHours = dto.openingHours?.trim() || null;
    if (dto.productsServices !== undefined) {
      data.productsServices = dto.productsServices?.trim() || null;
    }
    if (dto.feedbackEnabled !== undefined) data.feedbackEnabled = dto.feedbackEnabled;
    if (dto.qrTheme !== undefined) data.qrTheme = dto.qrTheme;
    if (dto.qrSelectedFields !== undefined) {
      data.qrSelectedFields = sanitizeQrSelectedFields(dto.qrSelectedFields);
    }
    if (dto.isActive !== undefined) data.isActive = dto.isActive;

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.businessSite.update({
        where: { id: siteId },
        data,
        select: SAFE_BUSINESS_SITE_SELECT,
      });

      await this.auditService.record(tx, {
        actorId: salesUserId,
        action: 'BUSINESS_SITE_UPDATED',
        entityType: 'BusinessSite',
        entityId: siteId,
        details: { updatedFields: Object.keys(data) },
      });

      return updated;
    });
  }

  async listChangeRequests(salesUserId: string) {
    return this.prisma.profileChangeRequest.findMany({
      where: {
        memberProfile: {
          createdBySalesId: salesUserId,
        },
      },
      orderBy: { createdAt: 'desc' },
      select: {
        ...SAFE_CHANGE_REQUEST_SELECT,
        memberProfile: {
          select: {
            id: true,
            businessName: true,
            ownerName: true,
            user: {
              select: {
                id: true,
                email: true,
              },
            },
          },
        },
      },
    });
  }

  async resolveChangeRequest(
    salesUserId: string,
    requestId: string,
    dto: ResolveChangeRequestDto,
  ) {
    const request = await this.prisma.profileChangeRequest.findUnique({
      where: { id: requestId },
      select: {
        id: true,
        memberProfileId: true,
        fieldName: true,
        requestedValue: true,
        status: true,
        memberProfile: {
          select: {
            id: true,
            createdBySalesId: true,
          },
        },
      },
    });

    if (!request) {
      throw new NotFoundException('Change request not found.');
    }

    if (request.memberProfile.createdBySalesId !== salesUserId) {
      throw new ForbiddenException('You do not have access to this change request.');
    }

    if (request.status !== ChangeRequestStatus.PENDING) {
      throw new ConflictException('This change request has already been resolved.');
    }

    const nextStatus =
      dto.decision === 'APPROVED' ? ChangeRequestStatus.APPROVED : ChangeRequestStatus.REJECTED;
    const resolutionNote = dto.resolutionNote?.trim() || null;
    const resolvedAt = new Date();

    return this.prisma.$transaction(async (tx) => {
      if (nextStatus === ChangeRequestStatus.APPROVED) {
        const updateData = buildChangeRequestProfileUpdate(
          request.fieldName,
          request.requestedValue,
        );
        await tx.memberProfile.update({
          where: { id: request.memberProfileId },
          data: updateData,
        });
      }

      const updated = await tx.profileChangeRequest.update({
        where: { id: request.id },
        data: {
          status: nextStatus,
          resolvedById: salesUserId,
          resolutionNote,
          resolvedAt,
        },
        select: SAFE_CHANGE_REQUEST_SELECT,
      });

      await this.auditService.record(tx, {
        actorId: salesUserId,
        action:
          nextStatus === ChangeRequestStatus.APPROVED
            ? 'CHANGE_REQUEST_APPROVED'
            : 'CHANGE_REQUEST_REJECTED',
        entityType: 'ProfileChangeRequest',
        entityId: request.id,
        details: {
          memberProfileId: request.memberProfileId,
          fieldName: request.fieldName,
          resolutionNote,
        },
      });

      return updated;
    });
  }
}
