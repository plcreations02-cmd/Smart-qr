import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ApplicationStatus, ChangeRequestStatus, PaymentStatus, Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  PAYMENT_AMOUNT_INR,
  SAFE_MEMBER_PROFILE_SELECT,
  SAFE_PAYMENT_SELECT,
  SafeMemberProfile,
  SafePayment,
} from '../common/serializers/safe-serializers';
import { PrismaService } from '../prisma/prisma.service';
import { CreateChangeRequestDto } from './dto/create-change-request.dto';
import { SubmitMemberPaymentDto } from './dto/submit-member-payment.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { findDisallowedMemberProfileFields } from './member-profile-whitelist.constants';

const MAX_PROOF_URL_LENGTH = 500;
const MAX_PROOF_IMAGE_BYTES = 512 * 1024;
const SAFE_DATA_IMAGE_URI_REGEX = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/;

export interface MemberPaymentsResponse {
  registrationFeeInr: number;
  supportEmail: string;
  supportPhone: string | null;
  applicationStatus: ApplicationStatus;
  decisionNote: string | null;
  payments: SafePayment[];
}

export interface SubmitMemberPaymentResponse {
  payment: SafePayment;
  applicationStatus: ApplicationStatus;
}

export const SAFE_CHANGE_REQUEST_SELECT = {
  id: true,
  memberProfileId: true,
  requestedById: true,
  fieldName: true,
  currentValue: true,
  requestedValue: true,
  reason: true,
  status: true,
  resolvedById: true,
  resolutionNote: true,
  resolvedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ProfileChangeRequestSelect;

export const SAFE_BUSINESS_SITE_SELECT = {
  id: true,
  memberUserId: true,
  createdBySalesId: true,
  businessName: true,
  ownerName: true,
  category: true,
  logoUrl: true,
  logoMeta: true,
  bannerUrl: true,
  bannerMeta: true,
  description: true,
  websiteUrl: true,
  googleReviewUrl: true,
  whatsappNumber: true,
  contactPhone: true,
  locationUrl: true,
  address: true,
  socialLinks: true,
  openingHours: true,
  productsServices: true,
  feedbackEnabled: true,
  qrTheme: true,
  qrSelectedFields: true,
  qrConfigConfirmed: true,
  qrConfigConfirmedAt: true,
  uniqueCode: true,
  publicUrl: true,
  isActive: true,
  scanCount: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.BusinessSiteSelect;

function validateMemberProofUrl(proofUrl: string): void {
  if (proofUrl.startsWith('data:')) {
    const match = SAFE_DATA_IMAGE_URI_REGEX.exec(proofUrl);
    if (!match) {
      throw new BadRequestException(
        'proofUrl data URI must be a valid base64-encoded PNG, JPEG, or WEBP image.',
      );
    }

    const base64Payload = match[2];
    if (!base64Payload || base64Payload.length % 4 !== 0) {
      throw new BadRequestException('proofUrl contains malformed base64 image data.');
    }

    const decoded = Buffer.from(base64Payload, 'base64');
    if (decoded.byteLength === 0 || decoded.toString('base64') !== base64Payload) {
      throw new BadRequestException('proofUrl contains malformed base64 image data.');
    }

    if (decoded.byteLength > MAX_PROOF_IMAGE_BYTES) {
      throw new BadRequestException('proofUrl image size must not exceed 512 KB.');
    }

    return;
  }

  if (proofUrl.length > MAX_PROOF_URL_LENGTH) {
    throw new BadRequestException(`proofUrl URL must not exceed ${MAX_PROOF_URL_LENGTH} characters.`);
  }

  let parsed: URL;
  try {
    parsed = new URL(proofUrl);
  } catch {
    throw new BadRequestException(
      'proofUrl must be a valid http:// or https:// URL or a PNG/JPEG/WEBP base64 data URI.',
    );
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new BadRequestException('proofUrl must use http:// or https:// protocol.');
  }
}

@Injectable()
export class MembersService {
  constructor(private readonly prisma: PrismaService) {}

  async getMyProfile(userId: string): Promise<SafeMemberProfile> {
    const profile = await this.prisma.memberProfile.findUnique({
      where: { userId },
      select: SAFE_MEMBER_PROFILE_SELECT,
    });

    if (!profile) {
      throw new NotFoundException('Member profile not found.');
    }

    return profile;
  }

  async updateMyProfile(
    userId: string,
    rawBody: Record<string, unknown>,
  ): Promise<SafeMemberProfile> {
    if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
      throw new BadRequestException('Invalid request payload.');
    }

    // Strict 9-field whitelist check BEFORE DTO validation so crafted requests get explicit 403.
    const disallowedKeys = findDisallowedMemberProfileFields(rawBody);
    if (disallowedKeys.length > 0) {
      throw new ForbiddenException(
        `Members cannot edit locked field(s): ${disallowedKeys.join(', ')}. Submit a correction request instead.`,
      );
    }

    const dto = plainToInstance(UpdateProfileDto, rawBody);
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    if (errors.length > 0) {
      const messages = errors.flatMap((err) => Object.values(err.constraints ?? {}));
      throw new BadRequestException(messages.length > 0 ? messages.join(' ') : 'Validation failed.');
    }

    const existing = await this.prisma.memberProfile.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Member profile not found.');
    }

    const data: Prisma.MemberProfileUpdateInput = {};

    if (dto.businessName !== undefined) {
      data.businessName = dto.businessName.trim();
    }
    if (dto.ownerName !== undefined) {
      data.ownerName = dto.ownerName.trim();
    }
    if (dto.category !== undefined) {
      data.category = dto.category.trim();
    }
    if (dto.feedbackEnabled !== undefined) {
      data.feedbackEnabled = dto.feedbackEnabled;
    }
    if (dto.whatsappNumber !== undefined) {
      data.whatsappNumber = dto.whatsappNumber?.trim() || null;
    }
    if (dto.contactPhone !== undefined) {
      data.contactPhone = dto.contactPhone?.trim() || null;
    }
    if (dto.locationUrl !== undefined) {
      data.locationUrl = dto.locationUrl?.trim() || null;
    }
    if (dto.openingHours !== undefined) {
      data.openingHours = dto.openingHours?.trim() || null;
    }
    if (dto.productsServices !== undefined) {
      data.productsServices = dto.productsServices?.trim() || null;
    }

    return this.prisma.memberProfile.update({
      where: { userId },
      data,
      select: SAFE_MEMBER_PROFILE_SELECT,
    });
  }

  async getMyChangeRequests(userId: string) {
    const profile = await this.prisma.memberProfile.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (!profile) {
      throw new NotFoundException('Member profile not found.');
    }

    return this.prisma.profileChangeRequest.findMany({
      where: { memberProfileId: profile.id },
      orderBy: { createdAt: 'desc' },
      select: SAFE_CHANGE_REQUEST_SELECT,
    });
  }

  async createChangeRequest(userId: string, dto: CreateChangeRequestDto) {
    const profile = await this.prisma.memberProfile.findUnique({
      where: { userId },
      select: {
        id: true,
        logoUrl: true,
        bannerUrl: true,
        description: true,
        websiteUrl: true,
        googleReviewUrl: true,
        feedbackUrl: true,
        socialLinks: true,
        address: true,
        mobile: true,
        qrTheme: true,
      },
    });

    if (!profile) {
      throw new NotFoundException('Member profile not found.');
    }

    const fieldMap: Record<string, unknown> = {
      logoUrl: profile.logoUrl,
      bannerUrl: profile.bannerUrl,
      description: profile.description,
      websiteUrl: profile.websiteUrl,
      googleReviewUrl: profile.googleReviewUrl,
      feedbackUrl: profile.feedbackUrl,
      socialLinks: profile.socialLinks ? JSON.stringify(profile.socialLinks) : null,
      address: profile.address,
      mobile: profile.mobile,
      qrTheme: profile.qrTheme,
    };

    const currentVal = fieldMap[dto.fieldName];
    const currentValue =
      typeof currentVal === 'string' ? currentVal : currentVal != null ? String(currentVal) : null;

    return this.prisma.profileChangeRequest.create({
      data: {
        memberProfileId: profile.id,
        requestedById: userId,
        fieldName: dto.fieldName,
        currentValue,
        requestedValue: dto.requestedValue.trim(),
        reason: dto.reason?.trim() || null,
        status: ChangeRequestStatus.PENDING,
      },
      select: SAFE_CHANGE_REQUEST_SELECT,
    });
  }

  async getMyBusinessSites(userId: string) {
    return this.prisma.businessSite.findMany({
      where: { memberUserId: userId },
      orderBy: { createdAt: 'desc' },
      select: SAFE_BUSINESS_SITE_SELECT,
    });
  }

  async getMyPayments(userId: string): Promise<MemberPaymentsResponse> {
    const [profile, settings] = await Promise.all([
      this.prisma.memberProfile.findUnique({
        where: { userId },
        select: {
          applicationStatus: true,
          decisionNote: true,
          payments: {
            orderBy: { submittedAt: 'desc' },
            select: SAFE_PAYMENT_SELECT,
          },
        },
      }),
      this.prisma.platformSettings.findUnique({
        where: { id: 'default' },
        select: {
          registrationFeeInr: true,
          supportEmail: true,
          supportPhone: true,
        },
      }),
    ]);

    if (!profile) {
      throw new NotFoundException('Member profile not found.');
    }

    return {
      registrationFeeInr: settings?.registrationFeeInr ?? PAYMENT_AMOUNT_INR,
      supportEmail: settings?.supportEmail ?? 'support@plcreations.in',
      supportPhone: settings?.supportPhone ?? null,
      applicationStatus: profile.applicationStatus,
      decisionNote: profile.decisionNote,
      payments: profile.payments,
    };
  }

  async submitMyPayment(
    userId: string,
    dto: SubmitMemberPaymentDto,
  ): Promise<SubmitMemberPaymentResponse> {
    const transactionRef = dto.transactionRef.trim();
    const proofUrl = dto.proofUrl?.trim() || null;

    if (proofUrl) {
      validateMemberProofUrl(proofUrl);
    }

    const profile = await this.prisma.memberProfile.findUnique({
      where: { userId },
      select: {
        id: true,
        applicationStatus: true,
      },
    });

    if (!profile) {
      throw new NotFoundException('Member profile not found.');
    }

    if (profile.applicationStatus === ApplicationStatus.APPROVED) {
      throw new ConflictException('Your account is already approved.');
    }

    if (profile.applicationStatus === ApplicationStatus.PAYMENT_SUBMITTED) {
      throw new ConflictException(
        'Payment proof has already been submitted and is pending verification.',
      );
    }

    const settings = await this.prisma.platformSettings.findUnique({
      where: { id: 'default' },
      select: { registrationFeeInr: true },
    });
    const expectedFee = settings?.registrationFeeInr ?? PAYMENT_AMOUNT_INR;

    try {
      return await this.prisma.$transaction(async (tx) => {
        const payment = await tx.paymentSubmission.create({
          data: {
            memberProfileId: profile.id,
            amountInr: expectedFee,
            transactionRef,
            paymentMethod: dto.paymentMethod ?? 'UPI',
            payerName: dto.payerName?.trim() || null,
            proofUrl,
            proofNote: dto.proofNote?.trim() || null,
            paymentDate: dto.paymentDate ? new Date(dto.paymentDate) : null,
            status: PaymentStatus.SUBMITTED,
          },
          select: SAFE_PAYMENT_SELECT,
        });

        const updatedProfile = await tx.memberProfile.update({
          where: { id: profile.id },
          data: {
            applicationStatus: ApplicationStatus.PAYMENT_SUBMITTED,
          },
          select: {
            applicationStatus: true,
          },
        });

        return {
          payment,
          applicationStatus: updatedProfile.applicationStatus,
        };
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('This transaction reference has already been submitted.');
      }
      throw error;
    }
  }
}
