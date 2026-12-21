import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApplicationStatus, Prisma, QrTheme } from '@prisma/client';
import * as PDFDocument from 'pdfkit';
import * as QRCode from 'qrcode';
import {
  PUBLIC_BUSINESS_PROFILE_SELECT,
  SAFE_QR_CODE_SELECT,
  SafeQrCode,
} from '../common/serializers/safe-serializers';
import { ValidatedEnv } from '../config/env.config';
import { PrismaService } from '../prisma/prisma.service';
import { RewardsService } from '../rewards/rewards.service';
import { UpdateQrConfigDto } from './dto/update-qr-config.dto';
import {
  ALLOWED_QR_FIELDS,
  ALLOWED_QR_FIELD_SET,
  AllowedQrField,
  MANDATORY_QR_FIELDS,
  QR_FIELD_METADATA,
  QrFieldMetadata,
  SOCIAL_QR_FIELDS,
} from './qr-fields.constants';

export interface QrConfigResponse {
  options: readonly QrFieldMetadata[];
  selectedFields: AllowedQrField[];
  qrConfigConfirmed: boolean;
  qrConfigConfirmedAt: Date | null;
  applicationStatus: ApplicationStatus;
  values: Record<AllowedQrField, string | null>;
}

export interface FilteredPublicBusinessProfile {
  businessName?: string;
  category?: string;
  logoUrl?: string;
  bannerUrl?: string;
  description?: string;
  mobile?: string;
  whatsappNumber?: string;
  email?: string;
  address?: string;
  locationUrl?: string;
  websiteUrl?: string;
  googleReviewUrl?: string;
  openingHours?: string;
  productsServices?: string;
  socialLinks?: Partial<Record<'instagram' | 'facebook' | 'youtube', string>>;
  qrTheme: QrTheme;
  feedbackEnabled: boolean;
  updatedAt: Date;
}

export interface PublicQrProfileResponse {
  uniqueCode: string;
  publicUrl: string;
  scanCount: number;
  business: FilteredPublicBusinessProfile;
}

export interface QrDownloadResult {
  buffer: Buffer;
  uniqueCode: string;
}

const UNIQUE_CODE_PATTERN = /^[A-Za-z0-9_-]{8,32}$/;
const MAX_CODE_GENERATION_ATTEMPTS = 3;

const QR_CONFIG_PROFILE_SELECT = {
  id: true,
  applicationStatus: true,
  qrSelectedFields: true,
  qrConfigConfirmed: true,
  qrConfigConfirmedAt: true,
  businessName: true,
  logoUrl: true,
  description: true,
  category: true,
  mobile: true,
  whatsappNumber: true,
  address: true,
  locationUrl: true,
  websiteUrl: true,
  socialLinks: true,
  openingHours: true,
  productsServices: true,
  googleReviewUrl: true,
  user: {
    select: {
      email: true,
      isActive: true,
    },
  },
} satisfies Prisma.MemberProfileSelect;

type QrConfigProfileRow = Prisma.MemberProfileGetPayload<{
  select: typeof QR_CONFIG_PROFILE_SELECT;
}>;

function cleanString(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function extractSocialMap(raw: Prisma.JsonValue | null | undefined): Record<string, string | null> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const obj = raw as Record<string, unknown>;
  const result: Record<string, string | null> = {};
  for (const key of SOCIAL_QR_FIELDS) {
    result[key] = cleanString(obj[key]);
  }
  return result;
}

function buildFieldValues(profile: {
  businessName: string;
  logoUrl: string | null;
  description: string | null;
  category: string;
  mobile: string | null;
  whatsappNumber: string | null;
  address: string | null;
  locationUrl: string | null;
  websiteUrl: string | null;
  socialLinks: Prisma.JsonValue | null;
  openingHours: string | null;
  productsServices: string | null;
  googleReviewUrl: string | null;
  user: { email: string };
}): Record<AllowedQrField, string | null> {
  const social = extractSocialMap(profile.socialLinks);
  return {
    businessName: cleanString(profile.businessName),
    logoUrl: cleanString(profile.logoUrl),
    description: cleanString(profile.description),
    category: cleanString(profile.category),
    mobile: cleanString(profile.mobile),
    whatsappNumber: cleanString(profile.whatsappNumber),
    email: cleanString(profile.user.email),
    address: cleanString(profile.address),
    locationUrl: cleanString(profile.locationUrl),
    websiteUrl: cleanString(profile.websiteUrl),
    instagram: social.instagram ?? null,
    facebook: social.facebook ?? null,
    youtube: social.youtube ?? null,
    openingHours: cleanString(profile.openingHours),
    productsServices: cleanString(profile.productsServices),
    googleReviewUrl: cleanString(profile.googleReviewUrl),
  };
}

function resolveSelectedFields(
  rawSelected: Prisma.JsonValue | null | undefined,
  values: Record<AllowedQrField, string | null>,
): AllowedQrField[] {
  if (Array.isArray(rawSelected)) {
    const selectedSet = new Set<AllowedQrField>();
    for (const mandatory of MANDATORY_QR_FIELDS) {
      selectedSet.add(mandatory);
    }
    for (const entry of rawSelected) {
      if (typeof entry === 'string' && ALLOWED_QR_FIELD_SET.has(entry)) {
        selectedSet.add(entry as AllowedQrField);
      }
    }
    return ALLOWED_QR_FIELDS.filter((key) => selectedSet.has(key));
  }

  return ALLOWED_QR_FIELDS.filter(
    (key) =>
      (MANDATORY_QR_FIELDS as readonly string[]).includes(key) ||
      (values[key] !== null && values[key]!.length > 0),
  );
}

function toQrConfigResponse(profile: QrConfigProfileRow): QrConfigResponse {
  const values = buildFieldValues(profile);
  const selectedFields = resolveSelectedFields(profile.qrSelectedFields, values);
  return {
    options: QR_FIELD_METADATA,
    selectedFields,
    qrConfigConfirmed: profile.qrConfigConfirmed,
    qrConfigConfirmedAt: profile.qrConfigConfirmedAt,
    applicationStatus: profile.applicationStatus,
    values,
  };
}

@Injectable()
export class QrService {
  constructor(
    private readonly prisma: PrismaService,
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

  private getUniqueConstraintTargets(error: Prisma.PrismaClientKnownRequestError): string[] {
    const target = error.meta?.target;
    if (Array.isArray(target)) {
      return target.map((entry) => String(entry));
    }
    if (typeof target === 'string') {
      return [target];
    }
    return [];
  }

  async getQrConfig(userId: string): Promise<QrConfigResponse> {
    const profile = await this.prisma.memberProfile.findUnique({
      where: { userId },
      select: QR_CONFIG_PROFILE_SELECT,
    });

    if (!profile) {
      throw new NotFoundException('Member profile not found.');
    }

    return toQrConfigResponse(profile);
  }

  async updateQrConfig(userId: string, dto: UpdateQrConfigDto): Promise<QrConfigResponse> {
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

    if (profile.applicationStatus !== ApplicationStatus.APPROVED) {
      throw new ForbiddenException(
        'Only approved members can configure Smart QR content fields.',
      );
    }

    const unknownFields = dto.selectedFields.filter(
      (field) => typeof field !== 'string' || !ALLOWED_QR_FIELD_SET.has(field),
    );
    if (unknownFields.length > 0) {
      throw new BadRequestException(
        `Custom or unknown QR fields are not allowed: ${unknownFields.join(', ')}`,
      );
    }

    const missingMandatory = MANDATORY_QR_FIELDS.filter(
      (field) => !dto.selectedFields.includes(field),
    );
    if (missingMandatory.length > 0) {
      throw new BadRequestException(
        `Mandatory QR fields must be selected: ${missingMandatory.join(', ')}`,
      );
    }

    const uniqueSet = new Set(dto.selectedFields as AllowedQrField[]);
    const deduplicated = ALLOWED_QR_FIELDS.filter((key) => uniqueSet.has(key));

    const updated = await this.prisma.memberProfile.update({
      where: { userId },
      data: {
        qrSelectedFields: deduplicated,
      },
      select: QR_CONFIG_PROFILE_SELECT,
    });

    return toQrConfigResponse(updated);
  }

  async confirmQrConfig(userId: string): Promise<QrConfigResponse> {
    const profile = await this.prisma.memberProfile.findUnique({
      where: { userId },
      select: QR_CONFIG_PROFILE_SELECT,
    });

    if (!profile) {
      throw new NotFoundException('Member profile not found.');
    }

    if (profile.applicationStatus !== ApplicationStatus.APPROVED) {
      throw new ForbiddenException(
        'Only approved members can confirm Smart QR content configuration.',
      );
    }

    const values = buildFieldValues(profile);
    const resolvedFields = resolveSelectedFields(profile.qrSelectedFields, values);

    const updated = await this.prisma.memberProfile.update({
      where: { userId },
      data: {
        qrSelectedFields: resolvedFields,
        qrConfigConfirmed: true,
        qrConfigConfirmedAt: new Date(),
      },
      select: QR_CONFIG_PROFILE_SELECT,
    });

    return toQrConfigResponse(updated);
  }

  async getOrCreateMemberQr(userId: string): Promise<SafeQrCode> {
    const memberProfile = await this.prisma.memberProfile.findUnique({
      where: { userId },
      select: {
        id: true,
        applicationStatus: true,
        qrConfigConfirmed: true,
        businessName: true,
        user: {
          select: {
            isActive: true,
          },
        },
      },
    });

    if (!memberProfile) {
      throw new NotFoundException('Member profile not found.');
    }

    if (
      memberProfile.applicationStatus !== ApplicationStatus.APPROVED ||
      !memberProfile.user.isActive
    ) {
      throw new ForbiddenException('Only approved active members can generate a permanent Smart QR.');
    }

    if (!memberProfile.qrConfigConfirmed) {
      throw new ForbiddenException(
        'Please select and confirm the fields to display on your Smart QR before generating it.',
      );
    }

    const existing = await this.prisma.qrCode.findUnique({
      where: { memberProfileId: memberProfile.id },
      select: SAFE_QR_CODE_SELECT,
    });

    if (existing) {
      if (existing.isActive) {
        await this.rewardsService.processQualificationRewards(memberProfile.id);
      }
      return existing;
    }

    const settings = await this.prisma.platformSettings.findUnique({
      where: { id: 'default' },
      select: { defaultQrActive: true },
    });
    const defaultQrActive = settings?.defaultQrActive ?? true;

    for (let attempt = 1; attempt <= MAX_CODE_GENERATION_ATTEMPTS; attempt++) {
      const uniqueCode = this.generateUniqueCode();
      const publicUrl = this.buildPublicUrl(uniqueCode);

      try {
        const created = await this.prisma.qrCode.create({
          data: {
            memberProfileId: memberProfile.id,
            uniqueCode,
            publicUrl,
            isActive: defaultQrActive,
          },
          select: SAFE_QR_CODE_SELECT,
        });
        if (created.isActive) {
          await this.rewardsService.processQualificationRewards(memberProfile.id);
        }
        return created;
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          const targets = this.getUniqueConstraintTargets(error);

          if (targets.some((t) => t.includes('memberProfileId') || t.includes('member_profile_id'))) {
            const concurrent = await this.prisma.qrCode.findUnique({
              where: { memberProfileId: memberProfile.id },
              select: SAFE_QR_CODE_SELECT,
            });
            if (concurrent) {
              if (concurrent.isActive) {
                await this.rewardsService.processQualificationRewards(memberProfile.id);
              }
              return concurrent;
            }
          }

          if (attempt < MAX_CODE_GENERATION_ATTEMPTS) {
            continue;
          }
        }
        throw error;
      }
    }

    throw new InternalServerErrorException('Failed to generate a unique Smart QR code. Please retry.');
  }

  async getMemberQr(userId: string): Promise<SafeQrCode> {
    const memberProfile = await this.prisma.memberProfile.findUnique({
      where: { userId },
      select: {
        id: true,
        qrCode: {
          select: SAFE_QR_CODE_SELECT,
        },
      },
    });

    if (!memberProfile || !memberProfile.qrCode) {
      throw new NotFoundException('Smart QR code has not been generated yet.');
    }

    return memberProfile.qrCode;
  }

  private async renderPngFromUrl(publicUrl: string): Promise<Buffer> {
    return QRCode.toBuffer(publicUrl, {
      type: 'png',
      width: 1024,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: {
        dark: '#111827',
        light: '#FFFFFF',
      },
    });
  }

  async generateQrPngBuffer(userId: string): Promise<QrDownloadResult> {
    const qr = await this.getMemberQr(userId);
    const buffer = await this.renderPngFromUrl(qr.publicUrl);
    return {
      buffer,
      uniqueCode: qr.uniqueCode,
    };
  }

  async generateQrPdfBuffer(userId: string): Promise<QrDownloadResult> {
    const memberProfile = await this.prisma.memberProfile.findUnique({
      where: { userId },
      select: {
        businessName: true,
        category: true,
        qrCode: {
          select: SAFE_QR_CODE_SELECT,
        },
      },
    });

    if (!memberProfile || !memberProfile.qrCode) {
      throw new NotFoundException('Smart QR code has not been generated yet.');
    }

    const qr = memberProfile.qrCode;
    const qrPngBuffer = await this.renderPngFromUrl(qr.publicUrl);

    const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 48,
      });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const pageWidth = doc.page.width;
      const contentWidth = pageWidth - 96;

      // Top orange accent bar
      doc.rect(0, 0, pageWidth, 16).fill('#F97316');

      // Brand header
      doc
        .fillColor('#111827')
        .font('Helvetica-Bold')
        .fontSize(20)
        .text('PL CREATIONS — Smart QR Platform', 48, 56, {
          width: contentWidth,
          align: 'center',
        });

      doc
        .fillColor('#6B7280')
        .font('Helvetica')
        .fontSize(11)
        .text('Permanent Dynamic Business QR Code', 48, 86, {
          width: contentWidth,
          align: 'center',
        });

      // Divider
      doc
        .moveTo(96, 120)
        .lineTo(pageWidth - 96, 120)
        .strokeColor('#E5E7EB')
        .lineWidth(1)
        .stroke();

      // Business name & category
      doc
        .fillColor('#111827')
        .font('Helvetica-Bold')
        .fontSize(26)
        .text(memberProfile.businessName, 48, 150, {
          width: contentWidth,
          align: 'center',
        });

      doc
        .fillColor('#F97316')
        .font('Helvetica-Bold')
        .fontSize(13)
        .text(memberProfile.category, 48, doc.y + 8, {
          width: contentWidth,
          align: 'center',
        });

      // Centered QR card frame
      const qrSize = 300;
      const qrX = (pageWidth - qrSize) / 2;
      const qrY = 260;

      doc
        .roundedRect(qrX - 18, qrY - 18, qrSize + 36, qrSize + 36, 16)
        .lineWidth(1.5)
        .strokeColor('#E5E7EB')
        .stroke();

      doc.image(qrPngBuffer, qrX, qrY, {
        width: qrSize,
        height: qrSize,
      });

      // Instruction text
      doc
        .fillColor('#111827')
        .font('Helvetica-Bold')
        .fontSize(14)
        .text('Scan to Connect', 48, qrY + qrSize + 44, {
          width: contentWidth,
          align: 'center',
        });

      doc
        .fillColor('#4B5563')
        .font('Helvetica')
        .fontSize(12)
        .text(
          'Scan with your phone camera to view our website, reviews, contact links and more.',
          72,
          doc.y + 8,
          {
            width: contentWidth - 48,
            align: 'center',
          },
        );

      // Permanent URL box
      const urlY = doc.y + 28;
      doc
        .roundedRect(72, urlY, contentWidth - 48, 42, 8)
        .fillColor('#FFF7ED')
        .fill()
        .strokeColor('#FDBA74')
        .lineWidth(1)
        .stroke();

      doc
        .fillColor('#9A3412')
        .font('Helvetica')
        .fontSize(11)
        .text(qr.publicUrl, 84, urlY + 14, {
          width: contentWidth - 72,
          align: 'center',
          link: qr.publicUrl,
        });

      // Footer
      doc
        .fillColor('#9CA3AF')
        .font('Helvetica')
        .fontSize(9)
        .text('Powered by PL CREATIONS Smart QR Platform', 48, doc.page.height - 64, {
          width: contentWidth,
          align: 'center',
        });

      doc.end();
    });

    return {
      buffer: pdfBuffer,
      uniqueCode: qr.uniqueCode,
    };
  }

  async getPublicQrProfile(uniqueCode: string): Promise<PublicQrProfileResponse> {
    const trimmed = uniqueCode.trim();
    if (!UNIQUE_CODE_PATTERN.test(trimmed)) {
      throw new NotFoundException('This Smart QR code was not found.');
    }

    const record = await this.prisma.qrCode.findUnique({
      where: { uniqueCode: trimmed },
      select: {
        id: true,
        uniqueCode: true,
        publicUrl: true,
        isActive: true,
        scanCount: true,
        memberProfile: {
          select: {
            ...PUBLIC_BUSINESS_PROFILE_SELECT,
            mobile: true,
            qrSelectedFields: true,
            applicationStatus: true,
            user: {
              select: {
                email: true,
                isActive: true,
              },
            },
          },
        },
      },
    });

    if (!record) {
      const site = await this.prisma.businessSite.findUnique({
        where: { uniqueCode: trimmed },
        select: {
          id: true,
          uniqueCode: true,
          publicUrl: true,
          isActive: true,
          scanCount: true,
          businessName: true,
          category: true,
          logoUrl: true,
          bannerUrl: true,
          description: true,
          whatsappNumber: true,
          contactPhone: true,
          address: true,
          locationUrl: true,
          websiteUrl: true,
          googleReviewUrl: true,
          openingHours: true,
          productsServices: true,
          socialLinks: true,
          qrTheme: true,
          qrSelectedFields: true,
          feedbackEnabled: true,
          updatedAt: true,
          memberUser: {
            select: {
              email: true,
              isActive: true,
            },
          },
        },
      });

      if (!site) {
        throw new NotFoundException('This Smart QR code was not found.');
      }

      if (!site.isActive || !site.memberUser.isActive) {
        throw new NotFoundException('This Smart QR code is currently inactive.');
      }

      await this.prisma.businessSite.update({
        where: { id: site.id },
        data: { scanCount: { increment: 1 } },
      });

      const siteValues = buildFieldValues({
        businessName: site.businessName,
        logoUrl: site.logoUrl,
        description: site.description,
        category: site.category,
        mobile: site.contactPhone,
        whatsappNumber: site.whatsappNumber,
        address: site.address,
        locationUrl: site.locationUrl,
        websiteUrl: site.websiteUrl,
        socialLinks: site.socialLinks,
        openingHours: site.openingHours,
        productsServices: site.productsServices,
        googleReviewUrl: site.googleReviewUrl,
        user: { email: site.memberUser.email },
      });

      const siteSelected = resolveSelectedFields(site.qrSelectedFields, siteValues);
      const siteSelectedSet = new Set<AllowedQrField>(siteSelected);

      const siteBusiness: FilteredPublicBusinessProfile = {
        qrTheme: site.qrTheme,
        feedbackEnabled: site.feedbackEnabled,
        updatedAt: site.updatedAt,
      };

      if (site.bannerUrl && site.bannerUrl.trim().length > 0) {
        siteBusiness.bannerUrl = site.bannerUrl.trim();
      }
      if (siteSelectedSet.has('businessName') && siteValues.businessName) {
        siteBusiness.businessName = siteValues.businessName;
      }
      if (siteSelectedSet.has('category') && siteValues.category) {
        siteBusiness.category = siteValues.category;
      }
      if (siteSelectedSet.has('logoUrl') && siteValues.logoUrl) {
        siteBusiness.logoUrl = siteValues.logoUrl;
      }
      if (siteSelectedSet.has('description') && siteValues.description) {
        siteBusiness.description = siteValues.description;
      }
      if (siteSelectedSet.has('mobile') && siteValues.mobile) {
        siteBusiness.mobile = siteValues.mobile;
      }
      if (siteSelectedSet.has('whatsappNumber') && siteValues.whatsappNumber) {
        siteBusiness.whatsappNumber = siteValues.whatsappNumber;
      }
      if (siteSelectedSet.has('email') && siteValues.email) {
        siteBusiness.email = siteValues.email;
      }
      if (siteSelectedSet.has('address') && siteValues.address) {
        siteBusiness.address = siteValues.address;
      }
      if (siteSelectedSet.has('locationUrl') && siteValues.locationUrl) {
        siteBusiness.locationUrl = siteValues.locationUrl;
      }
      if (siteSelectedSet.has('websiteUrl') && siteValues.websiteUrl) {
        siteBusiness.websiteUrl = siteValues.websiteUrl;
      }
      if (siteSelectedSet.has('googleReviewUrl') && siteValues.googleReviewUrl) {
        siteBusiness.googleReviewUrl = siteValues.googleReviewUrl;
      }
      if (siteSelectedSet.has('openingHours') && siteValues.openingHours) {
        siteBusiness.openingHours = siteValues.openingHours;
      }
      if (siteSelectedSet.has('productsServices') && siteValues.productsServices) {
        siteBusiness.productsServices = siteValues.productsServices;
      }

      const siteSocial: Partial<Record<'instagram' | 'facebook' | 'youtube', string>> = {};
      for (const socialKey of SOCIAL_QR_FIELDS) {
        if (siteSelectedSet.has(socialKey) && siteValues[socialKey]) {
          siteSocial[socialKey] = siteValues[socialKey]!;
        }
      }
      if (Object.keys(siteSocial).length > 0) {
        siteBusiness.socialLinks = siteSocial;
      }

      return {
        uniqueCode: site.uniqueCode,
        publicUrl: site.publicUrl,
        scanCount: site.scanCount + 1,
        business: siteBusiness,
      };
    }

    if (
      !record.isActive ||
      record.memberProfile.applicationStatus !== ApplicationStatus.APPROVED ||
      !record.memberProfile.user.isActive
    ) {
      throw new NotFoundException('This Smart QR code is currently inactive.');
    }

    await this.prisma.qrCode.update({
      where: { id: record.id },
      data: {
        scanCount: {
          increment: 1,
        },
      },
    });

    const profile = record.memberProfile;
    const values = buildFieldValues(profile);
    const selectedFields = resolveSelectedFields(profile.qrSelectedFields, values);
    const selectedSet = new Set<AllowedQrField>(selectedFields);

    const business: FilteredPublicBusinessProfile = {
      qrTheme: profile.qrTheme,
      feedbackEnabled: profile.feedbackEnabled,
      updatedAt: profile.updatedAt,
    };

    if (profile.bannerUrl && profile.bannerUrl.trim().length > 0) {
      business.bannerUrl = profile.bannerUrl.trim();
    }

    if (selectedSet.has('businessName') && values.businessName) {
      business.businessName = values.businessName;
    }
    if (selectedSet.has('category') && values.category) {
      business.category = values.category;
    }
    if (selectedSet.has('logoUrl') && values.logoUrl) {
      business.logoUrl = values.logoUrl;
    }
    if (selectedSet.has('description') && values.description) {
      business.description = values.description;
    }
    if (selectedSet.has('mobile') && values.mobile) {
      business.mobile = values.mobile;
    }
    if (selectedSet.has('whatsappNumber') && values.whatsappNumber) {
      business.whatsappNumber = values.whatsappNumber;
    }
    if (selectedSet.has('email') && values.email) {
      business.email = values.email;
    }
    if (selectedSet.has('address') && values.address) {
      business.address = values.address;
    }
    if (selectedSet.has('locationUrl') && values.locationUrl) {
      business.locationUrl = values.locationUrl;
    }
    if (selectedSet.has('websiteUrl') && values.websiteUrl) {
      business.websiteUrl = values.websiteUrl;
    }
    if (selectedSet.has('googleReviewUrl') && values.googleReviewUrl) {
      business.googleReviewUrl = values.googleReviewUrl;
    }
    if (selectedSet.has('openingHours') && values.openingHours) {
      business.openingHours = values.openingHours;
    }
    if (selectedSet.has('productsServices') && values.productsServices) {
      business.productsServices = values.productsServices;
    }

    const filteredSocial: Partial<Record<'instagram' | 'facebook' | 'youtube', string>> = {};
    for (const socialKey of SOCIAL_QR_FIELDS) {
      if (selectedSet.has(socialKey) && values[socialKey]) {
        filteredSocial[socialKey] = values[socialKey]!;
      }
    }
    if (Object.keys(filteredSocial).length > 0) {
      business.socialLinks = filteredSocial;
    }

    return {
      uniqueCode: record.uniqueCode,
      publicUrl: record.publicUrl,
      scanCount: record.scanCount + 1,
      business,
    };
  }
}
