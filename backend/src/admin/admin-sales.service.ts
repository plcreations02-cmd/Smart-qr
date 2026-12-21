import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AccountStatus,
  ApplicationStatus,
  ChangeRequestStatus,
  PaymentStatus,
  Prisma,
  RegistrationApprovalStatus,
  UserRole,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { SAFE_MEMBER_PROFILE_SELECT } from '../common/serializers/safe-serializers';
import { SocialLinksDto } from '../members/dto/update-profile.dto';
import { SAFE_CHANGE_REQUEST_SELECT } from '../members/members.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  ALLOWED_QR_FIELDS,
  ALLOWED_QR_FIELD_SET,
  AllowedQrField,
  MANDATORY_QR_FIELDS,
} from '../qr/qr-fields.constants';
import { ResolveChangeRequestDto } from '../sales/dto/resolve-change-request.dto';
import { UpdateFullBusinessProfileDto } from '../sales/dto/update-sales-member.dto';
import { buildChangeRequestProfileUpdate } from '../sales/sales.service';
import { AdminAuditService } from './admin-audit.service';
import {
  CreateSalesExecutiveDto,
  RegistrationApprovalDecisionDto,
  ResetSalesPasswordDto,
  SalesReportQueryDto,
  UpdateSalesExecutiveDto,
  UpdateSalesExecutiveStatusDto,
} from './dto/sales-admin.dto';

const SAFE_SALES_EXEC_SELECT = {
  id: true,
  fullName: true,
  email: true,
  username: true,
  phone: true,
  role: true,
  isActive: true,
  accountStatus: true,
  statusReason: true,
  statusChangedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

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

function sanitizeSocialLinks(
  socialLinks: SocialLinksDto | null | undefined,
): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput | undefined {
  if (socialLinks === undefined) return undefined;
  if (socialLinks === null) return Prisma.JsonNull;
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
  if (raw === undefined) return undefined;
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
  if (value === undefined) return undefined;
  if (value === null) return Prisma.JsonNull;
  return value as Prisma.InputJsonValue;
}

@Injectable()
export class AdminSalesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AdminAuditService,
  ) {}

  async listSalesExecutives() {
    const executives = await this.prisma.user.findMany({
      where: { role: UserRole.SALES_EXECUTIVE },
      orderBy: { createdAt: 'desc' },
      select: {
        ...SAFE_SALES_EXEC_SELECT,
        createdMemberProfiles: {
          select: {
            registrationApprovalStatus: true,
            applicationStatus: true,
            payments: {
              select: { status: true },
            },
          },
        },
        _count: {
          select: {
            createdMemberProfiles: true,
            createdBusinessSites: true,
          },
        },
      },
    });

    return executives.map(({ createdMemberProfiles, _count, ...exec }) => {
      let pending = 0;
      let approved = 0;
      let rejected = 0;
      let paymentVerified = 0;

      for (const m of createdMemberProfiles) {
        if (m.registrationApprovalStatus === RegistrationApprovalStatus.PENDING) pending++;
        if (m.registrationApprovalStatus === RegistrationApprovalStatus.APPROVED) approved++;
        if (m.registrationApprovalStatus === RegistrationApprovalStatus.REJECTED) rejected++;
        if (
          m.applicationStatus === ApplicationStatus.APPROVED ||
          m.payments.some((p) => p.status === PaymentStatus.VERIFIED)
        ) {
          paymentVerified++;
        }
      }

      return {
        ...exec,
        counts: {
          totalMembers: _count.createdMemberProfiles,
          pendingRegistrations: pending,
          approvedRegistrations: approved,
          rejectedRegistrations: rejected,
          paymentVerified,
          businessSites: _count.createdBusinessSites,
        },
      };
    });
  }

  async createSalesExecutive(adminUserId: string, dto: CreateSalesExecutiveDto) {
    const email = dto.email.trim().toLowerCase();
    const username = dto.username?.trim().toLowerCase() || null;
    const passwordHash = await bcrypt.hash(dto.password, 12);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const exec = await tx.user.create({
          data: {
            fullName: dto.fullName.trim(),
            email,
            username,
            phone: dto.phone?.trim() || null,
            passwordHash,
            role: UserRole.SALES_EXECUTIVE,
            isActive: true,
            accountStatus: AccountStatus.ACTIVE,
          },
          select: SAFE_SALES_EXEC_SELECT,
        });

        await this.auditService.record(tx, {
          actorId: adminUserId,
          action: 'SALES_EXECUTIVE_CREATED',
          entityType: 'User',
          entityId: exec.id,
          details: { fullName: exec.fullName, email: exec.email },
        });

        return exec;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('A user with this email or username already exists.');
      }
      throw error;
    }
  }

  async updateSalesExecutive(adminUserId: string, id: string, dto: UpdateSalesExecutiveDto) {
    const existing = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true },
    });

    if (!existing || existing.role !== UserRole.SALES_EXECUTIVE) {
      throw new NotFoundException('Sales executive not found.');
    }

    const data: Prisma.UserUpdateInput = {};
    if (dto.fullName !== undefined) data.fullName = dto.fullName.trim();
    if (dto.email !== undefined) data.email = dto.email.trim().toLowerCase();
    if (dto.username !== undefined) data.username = dto.username?.trim().toLowerCase() || null;
    if (dto.phone !== undefined) data.phone = dto.phone?.trim() || null;

    try {
      return await this.prisma.$transaction(async (tx) => {
        const updated = await tx.user.update({
          where: { id },
          data,
          select: SAFE_SALES_EXEC_SELECT,
        });

        await this.auditService.record(tx, {
          actorId: adminUserId,
          action: 'SALES_EXECUTIVE_UPDATED',
          entityType: 'User',
          entityId: id,
          details: { updatedFields: Object.keys(data) },
        });

        return updated;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('That email or username is already in use.');
      }
      throw error;
    }
  }

  async updateSalesExecutiveStatus(
    adminUserId: string,
    id: string,
    dto: UpdateSalesExecutiveStatusDto,
  ) {
    const existing = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true, isActive: true, accountStatus: true },
    });

    if (!existing || existing.role !== UserRole.SALES_EXECUTIVE) {
      throw new NotFoundException('Sales executive not found.');
    }

    const nextStatus = dto.isActive ? AccountStatus.ACTIVE : AccountStatus.DEACTIVATED;
    const reason = dto.reason?.trim() || null;

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id },
        data: {
          isActive: dto.isActive,
          accountStatus: nextStatus,
          statusReason: reason,
          statusChangedAt: new Date(),
          statusChangedById: adminUserId,
          ...(dto.isActive ? {} : { tokenVersion: { increment: 1 } }),
        },
        select: SAFE_SALES_EXEC_SELECT,
      });

      await this.auditService.record(tx, {
        actorId: adminUserId,
        action: dto.isActive ? 'SALES_EXECUTIVE_ACTIVATED' : 'SALES_EXECUTIVE_DEACTIVATED',
        entityType: 'User',
        entityId: id,
        details: { reason, previousStatus: existing.accountStatus, newStatus: nextStatus },
      });

      return updated;
    });
  }

  async resetSalesExecutivePassword(
    adminUserId: string,
    id: string,
    dto: ResetSalesPasswordDto,
  ) {
    const existing = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true, email: true },
    });

    if (!existing || existing.role !== UserRole.SALES_EXECUTIVE) {
      throw new NotFoundException('Sales executive not found.');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 12);

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: {
          passwordHash,
          tokenVersion: { increment: 1 },
        },
      });

      await this.auditService.record(tx, {
        actorId: adminUserId,
        action: 'SALES_EXECUTIVE_PASSWORD_RESET',
        entityType: 'User',
        entityId: id,
        details: { email: existing.email },
      });
    });

    return { message: 'Sales executive password reset successfully.' };
  }

  async getSalesReports(query: SalesReportQueryDto) {
    const dateFilter = buildDateRangeFilter(query.from, query.to);
    const search = query.search?.trim();

    const userWhere: Prisma.UserWhereInput = { role: UserRole.SALES_EXECUTIVE };
    if (search) {
      userWhere.OR = [
        { fullName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { username: { contains: search, mode: 'insensitive' } },
      ];
    }

    const memberWhere: Prisma.MemberProfileWhereInput = dateFilter
      ? { createdAt: dateFilter }
      : {};
    const siteWhere: Prisma.BusinessSiteWhereInput = dateFilter ? { createdAt: dateFilter } : {};

    const executives = await this.prisma.user.findMany({
      where: userWhere,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        fullName: true,
        email: true,
        username: true,
        isActive: true,
        createdMemberProfiles: {
          where: memberWhere,
          select: {
            registrationApprovalStatus: true,
            applicationStatus: true,
            qrCode: { select: { id: true } },
            payments: { select: { status: true } },
          },
        },
        createdBusinessSites: {
          where: siteWhere,
          select: { id: true },
        },
      },
    });

    const rows = executives.map((exec) => {
      let approved = 0;
      let pending = 0;
      let rejected = 0;
      let paymentPending = 0;
      let paymentVerified = 0;
      let qrCodes = 0;

      for (const m of exec.createdMemberProfiles) {
        if (m.registrationApprovalStatus === RegistrationApprovalStatus.APPROVED) approved++;
        if (m.registrationApprovalStatus === RegistrationApprovalStatus.PENDING) pending++;
        if (m.registrationApprovalStatus === RegistrationApprovalStatus.REJECTED) rejected++;

        const isPaymentVerified =
          m.applicationStatus === ApplicationStatus.APPROVED ||
          m.payments.some((p) => p.status === PaymentStatus.VERIFIED);
        if (isPaymentVerified) {
          paymentVerified++;
        } else {
          paymentPending++;
        }

        if (m.qrCode) qrCodes++;
      }

      const businessSites = exec.createdBusinessSites.length;
      const total = exec.createdMemberProfiles.length;

      return {
        executiveId: exec.id,
        fullName: exec.fullName,
        email: exec.email,
        username: exec.username,
        isActive: exec.isActive,
        total,
        approved,
        pending,
        rejected,
        paymentPending,
        paymentVerified,
        businessProfiles: total + businessSites,
        qrCodes: qrCodes + businessSites,
      };
    });

    return {
      generatedAt: new Date().toISOString(),
      rows,
    };
  }

  async decideRegistrationApprovalOnly(
    id: string,
    adminUserId: string,
    dto: RegistrationApprovalDecisionDto,
  ) {
    const isApprove = dto.decision === 'APPROVE';
    const nextStatus = isApprove
      ? RegistrationApprovalStatus.APPROVED
      : RegistrationApprovalStatus.REJECTED;
    const reason = dto.reason?.trim() || null;
    const reviewedAt = new Date();

    return this.prisma.$transaction(async (tx) => {
      const profile = await tx.memberProfile.findUnique({
        where: { id },
        select: {
          id: true,
          businessName: true,
          registrationApprovalStatus: true,
        },
      });

      if (!profile) {
        throw new NotFoundException('Registration not found.');
      }

      const updated = await tx.memberProfile.update({
        where: { id },
        data: {
          registrationApprovalStatus: nextStatus,
          registrationDecisionNote: reason,
          registrationReviewedById: adminUserId,
          registrationReviewedAt: reviewedAt,
        },
        select: SAFE_MEMBER_PROFILE_SELECT,
      });

      if (profile.registrationApprovalStatus !== nextStatus) {
        await this.auditService.record(tx, {
          actorId: adminUserId,
          action: isApprove ? 'REGISTRATION_SEPARATE_APPROVED' : 'REGISTRATION_SEPARATE_REJECTED',
          entityType: 'MemberProfile',
          entityId: id,
          details: {
            businessName: profile.businessName,
            previousStatus: profile.registrationApprovalStatus,
            newStatus: nextStatus,
            reason,
          },
        });
      }

      return updated;
    });
  }

  async updateMemberProfileByAdmin(
    memberProfileId: string,
    adminUserId: string,
    dto: UpdateFullBusinessProfileDto,
  ) {
    const existing = await this.prisma.memberProfile.findUnique({
      where: { id: memberProfileId },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Member profile not found.');
    }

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
      return await this.prisma.$transaction(async (tx) => {
        const updated = await tx.memberProfile.update({
          where: { id: memberProfileId },
          data,
          select: SAFE_MEMBER_PROFILE_SELECT,
        });

        await this.auditService.record(tx, {
          actorId: adminUserId,
          action: 'ADMIN_MEMBER_PROFILE_UPDATED',
          entityType: 'MemberProfile',
          entityId: memberProfileId,
          details: { updatedFields: Object.keys(data) },
        });

        return updated;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('That mobile number is already assigned to another member.');
      }
      throw error;
    }
  }

  async listAllChangeRequests() {
    return this.prisma.profileChangeRequest.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        ...SAFE_CHANGE_REQUEST_SELECT,
        memberProfile: {
          select: {
            id: true,
            businessName: true,
            ownerName: true,
            createdBySalesId: true,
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

  async resolveChangeRequestByAdmin(
    requestId: string,
    adminUserId: string,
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
      },
    });

    if (!request) {
      throw new NotFoundException('Change request not found.');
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
          resolvedById: adminUserId,
          resolutionNote,
          resolvedAt,
        },
        select: SAFE_CHANGE_REQUEST_SELECT,
      });

      await this.auditService.record(tx, {
        actorId: adminUserId,
        action:
          nextStatus === ChangeRequestStatus.APPROVED
            ? 'ADMIN_CHANGE_REQUEST_APPROVED'
            : 'ADMIN_CHANGE_REQUEST_REJECTED',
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
