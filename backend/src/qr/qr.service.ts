import { randomBytes } from 'node:crypto';
import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApplicationStatus, Prisma } from '@prisma/client';
import * as PDFDocument from 'pdfkit';
import * as QRCode from 'qrcode';
import {
  PUBLIC_BUSINESS_PROFILE_SELECT,
  PublicBusinessProfile,
  SAFE_QR_CODE_SELECT,
  SafeQrCode,
} from '../common/serializers/safe-serializers';
import { ValidatedEnv } from '../config/env.config';
import { PrismaService } from '../prisma/prisma.service';

export interface PublicQrProfileResponse {
  uniqueCode: string;
  publicUrl: string;
  scanCount: number;
  business: PublicBusinessProfile;
}

export interface QrDownloadResult {
  buffer: Buffer;
  uniqueCode: string;
}

const UNIQUE_CODE_PATTERN = /^[A-Za-z0-9_-]{8,32}$/;
const MAX_CODE_GENERATION_ATTEMPTS = 3;

@Injectable()
export class QrService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService<ValidatedEnv, true>,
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

  async getOrCreateMemberQr(userId: string): Promise<SafeQrCode> {
    const memberProfile = await this.prisma.memberProfile.findUnique({
      where: { userId },
      select: {
        id: true,
        applicationStatus: true,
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

    const existing = await this.prisma.qrCode.findUnique({
      where: { memberProfileId: memberProfile.id },
      select: SAFE_QR_CODE_SELECT,
    });

    if (existing) {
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
        return await this.prisma.qrCode.create({
          data: {
            memberProfileId: memberProfile.id,
            uniqueCode,
            publicUrl,
            isActive: defaultQrActive,
          },
          select: SAFE_QR_CODE_SELECT,
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          const targets = this.getUniqueConstraintTargets(error);

          if (targets.some((t) => t.includes('memberProfileId') || t.includes('member_profile_id'))) {
            const concurrent = await this.prisma.qrCode.findUnique({
              where: { memberProfileId: memberProfile.id },
              select: SAFE_QR_CODE_SELECT,
            });
            if (concurrent) {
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
            applicationStatus: true,
            user: {
              select: {
                isActive: true,
              },
            },
          },
        },
      },
    });

    if (!record) {
      throw new NotFoundException('This Smart QR code was not found.');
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

    const { applicationStatus: _status, user: _user, ...publicBusinessFields } =
      record.memberProfile;

    return {
      uniqueCode: record.uniqueCode,
      publicUrl: record.publicUrl,
      scanCount: record.scanCount + 1,
      business: publicBusinessFields,
    };
  }
}
