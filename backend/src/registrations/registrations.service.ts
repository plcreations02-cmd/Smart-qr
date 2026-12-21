import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  AccountStatus,
  ApplicationStatus,
  PaymentStatus,
  Prisma,
  UserRole,
  WalletTransactionStatus,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PAYMENT_AMOUNT_INR } from '../common/serializers/safe-serializers';
import { PrismaService } from '../prisma/prisma.service';
import { MEMBER_REFERRAL_REWARD_INR } from '../rewards/rewards.constants';
import { RewardsService } from '../rewards/rewards.service';
import { CheckStatusDto } from './dto/check-status.dto';
import { RegisterMemberDto } from './dto/register-member.dto';
import { SubmitPaymentDto } from './dto/submit-payment.dto';

const MAX_PROOF_URL_LENGTH = 500;
const MAX_PROOF_IMAGE_BYTES = 512 * 1024;
const SAFE_DATA_IMAGE_URI_REGEX = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/;

export interface RegisterMemberResponse {
  registrationId: string;
  status: ApplicationStatus;
  businessName: string;
  email: string;
  username: string | null;
  createdAt: Date;
}

export interface SubmitPaymentResponse {
  paymentId: string;
  registrationId: string;
  amountInr: number;
  status: PaymentStatus;
  applicationStatus: ApplicationStatus;
  submittedAt: Date;
}

export interface PublicRegistrationConfigResponse {
  registrationFeeInr: number;
  platformName: string;
  supportEmail: string;
  supportPhone: string | null;
  maintenanceMode: boolean;
}

export interface CheckStatusResponse {
  registrationId: string;
  businessName: string;
  category: string;
  applicationStatus: ApplicationStatus;
  decisionNote: string | null;
  latestPayment: {
    amountInr: number;
    status: PaymentStatus;
    submittedAt: Date;
  } | null;
  registrationFeeInr: number;
}

function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

function getUniqueConstraintMessage(error: Prisma.PrismaClientKnownRequestError): string {
  const target = error.meta?.target;
  const fields = Array.isArray(target)
    ? target.map((entry) => String(entry).toLowerCase())
    : typeof target === 'string'
      ? [target.toLowerCase()]
      : [];

  if (fields.some((f) => f.includes('username'))) {
    return 'This username is already taken. Please choose another username.';
  }
  if (fields.some((f) => f.includes('email'))) {
    return 'An account with this email address already exists.';
  }
  if (fields.some((f) => f.includes('mobile'))) {
    return 'An account with this mobile number already exists.';
  }
  return 'An account with this email, username, or mobile number already exists.';
}

function validateProofUrl(proofUrl: string): void {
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
export class RegistrationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rewardsService: RewardsService,
  ) {}

  async getPublicConfig(): Promise<PublicRegistrationConfigResponse> {
    const settings = await this.prisma.platformSettings.findUnique({
      where: { id: 'default' },
      select: {
        registrationFeeInr: true,
        platformName: true,
        supportEmail: true,
        supportPhone: true,
        maintenanceMode: true,
      },
    });

    return {
      registrationFeeInr: settings?.registrationFeeInr ?? PAYMENT_AMOUNT_INR,
      platformName: settings?.platformName ?? 'PL Creations Smart QR Platform',
      supportEmail: settings?.supportEmail ?? 'support@plcreations.in',
      supportPhone: settings?.supportPhone ?? null,
      maintenanceMode: settings?.maintenanceMode ?? false,
    };
  }

  async checkStatus(dto: CheckStatusDto): Promise<CheckStatusResponse> {
    const normalizedEmail = dto.email.trim().toLowerCase();

    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: {
        passwordHash: true,
        memberProfile: {
          select: {
            id: true,
            businessName: true,
            category: true,
            applicationStatus: true,
            decisionNote: true,
            payments: {
              orderBy: { submittedAt: 'desc' },
              take: 1,
              select: {
                amountInr: true,
                status: true,
                submittedAt: true,
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordValid || !user.memberProfile) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const settings = await this.prisma.platformSettings.findUnique({
      where: { id: 'default' },
      select: { registrationFeeInr: true },
    });
    const registrationFeeInr = settings?.registrationFeeInr ?? PAYMENT_AMOUNT_INR;

    const profile = user.memberProfile;
    const latest = profile.payments[0] ?? null;

    return {
      registrationId: profile.id,
      businessName: profile.businessName,
      category: profile.category,
      applicationStatus: profile.applicationStatus,
      decisionNote:
        profile.applicationStatus === ApplicationStatus.REJECTED ? profile.decisionNote : null,
      latestPayment: latest
        ? {
            amountInr: latest.amountInr,
            status: latest.status,
            submittedAt: latest.submittedAt,
          }
        : null,
      registrationFeeInr,
    };
  }

  async register(dto: RegisterMemberDto): Promise<RegisterMemberResponse> {
    const email = dto.email.trim().toLowerCase();
    const username = dto.username ? dto.username.trim().toLowerCase() : null;
    const mobile = dto.mobile?.trim() || null;
    const passwordHash = await bcrypt.hash(dto.password, 12);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const referrer = dto.referralCode
          ? await this.rewardsService.resolveReferrerByCode(tx, dto.referralCode)
          : null;
        const referralCode = await this.rewardsService.generateUniqueReferralCode(tx);

        const user = await tx.user.create({
          data: {
            email,
            username,
            passwordHash,
            role: UserRole.MEMBER,
            isActive: false,
            accountStatus: AccountStatus.ACTIVE,
          },
          select: {
            id: true,
            email: true,
            username: true,
          },
        });

        const profile = await tx.memberProfile.create({
          data: {
            userId: user.id,
            businessName: dto.businessName.trim(),
            ownerName: dto.ownerName.trim(),
            mobile,
            category: dto.category?.trim() || 'General',
            websiteUrl: dto.websiteUrl?.trim() || null,
            googleReviewUrl: dto.googleReviewUrl?.trim() || null,
            whatsappNumber: dto.whatsappNumber?.trim() || null,
            contactPhone: dto.contactPhone?.trim() || null,
            locationUrl: dto.locationUrl?.trim() || null,
            address: dto.address?.trim() || null,
            referralCode,
            referredByMemberProfileId: referrer?.id ?? null,
            applicationStatus: ApplicationStatus.PENDING_PAYMENT,
          },
          select: {
            id: true,
            applicationStatus: true,
            businessName: true,
            createdAt: true,
          },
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

        return {
          registrationId: profile.id,
          status: profile.applicationStatus,
          businessName: profile.businessName,
          email: user.email,
          username: user.username,
          createdAt: profile.createdAt,
        };
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException(
          getUniqueConstraintMessage(error as Prisma.PrismaClientKnownRequestError),
        );
      }
      throw error;
    }
  }

  async submitPayment(
    registrationId: string,
    dto: SubmitPaymentDto,
  ): Promise<SubmitPaymentResponse> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const transactionRef = dto.transactionRef.trim();
    const proofUrl = dto.proofUrl?.trim() || null;

    if (proofUrl) {
      validateProofUrl(proofUrl);
    }

    const profile = await this.prisma.memberProfile.findUnique({
      where: { id: registrationId },
      select: {
        id: true,
        applicationStatus: true,
        user: {
          select: {
            email: true,
          },
        },
      },
    });

    if (!profile) {
      throw new NotFoundException('Registration not found.');
    }

    if (profile.user.email !== normalizedEmail) {
      throw new ForbiddenException('Verification email does not match this registration.');
    }

    if (profile.applicationStatus === ApplicationStatus.APPROVED) {
      throw new ConflictException('Registration is already approved.');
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

    if (dto.amountInr !== expectedFee) {
      throw new BadRequestException(`amountInr must be exactly ${expectedFee}`);
    }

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
          select: {
            id: true,
            amountInr: true,
            status: true,
            submittedAt: true,
          },
        });

        const updatedProfile = await tx.memberProfile.update({
          where: { id: profile.id },
          data: {
            applicationStatus: ApplicationStatus.PAYMENT_SUBMITTED,
          },
          select: {
            id: true,
            applicationStatus: true,
          },
        });

        return {
          paymentId: payment.id,
          registrationId: updatedProfile.id,
          amountInr: payment.amountInr,
          status: payment.status,
          applicationStatus: updatedProfile.applicationStatus,
          submittedAt: payment.submittedAt,
        };
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException('This transaction reference has already been submitted.');
      }
      throw error;
    }
  }
}
