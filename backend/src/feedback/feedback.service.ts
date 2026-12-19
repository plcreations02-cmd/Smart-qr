import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ApplicationStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AdminFeedbackQueryDto, FeedbackQueryDto } from './dto/feedback-query.dto';
import { SubmitFeedbackDto } from './dto/submit-feedback.dto';

export interface RatingDistribution {
  1: number;
  2: number;
  3: number;
  4: number;
  5: number;
}

export interface FeedbackSummary {
  totalCount: number;
  averageRating: number;
  ratingDistribution: RatingDistribution;
}

export interface PublicFeedbackResponse {
  id: string;
  rating: number;
  createdAt: Date;
  status: 'received';
  message: string;
}

export interface MemberFeedbackItem {
  id: string;
  customerName: string | null;
  rating: number;
  message: string;
  createdAt: Date;
}

export interface AdminFeedbackItem extends MemberFeedbackItem {
  business: {
    id: string;
    businessName: string;
    category: string;
  };
}

export interface AdminFeedbackDetail extends MemberFeedbackItem {
  business: {
    id: string;
    businessName: string;
    category: string;
    googleReviewUrl: string | null;
  };
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface MemberFeedbackResponse {
  summary: FeedbackSummary;
  items: MemberFeedbackItem[];
  pagination: PaginationMeta;
}

export interface AdminFeedbackResponse {
  summary: FeedbackSummary;
  businesses: Array<{ id: string; businessName: string }>;
  items: AdminFeedbackItem[];
  pagination: PaginationMeta;
}

const UNIQUE_CODE_PATTERN = /^[A-Za-z0-9_-]{6,32}$/;
const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function sanitizeText(input: string): string {
  let result = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    // Keep printable ASCII/Unicode plus tab (9) and newline (10); strip other control chars
    if (code === 9 || code === 10 || (code >= 32 && code !== 127)) {
      result += input[i];
    }
  }
  return result.trim();
}

function buildDateFilter(from?: string, to?: string): Prisma.DateTimeFilter | undefined {
  if (!from && !to) {
    return undefined;
  }

  const filter: Prisma.DateTimeFilter = {};

  if (from) {
    filter.gte = DATE_ONLY_PATTERN.test(from) ? new Date(`${from}T00:00:00.000Z`) : new Date(from);
  }

  if (to) {
    filter.lte = DATE_ONLY_PATTERN.test(to) ? new Date(`${to}T23:59:59.999Z`) : new Date(to);
  }

  return filter;
}

@Injectable()
export class FeedbackService {
  constructor(private readonly prisma: PrismaService) {}

  private async computeSummary(where: Prisma.FeedbackWhereInput): Promise<FeedbackSummary> {
    const grouped = await this.prisma.feedback.groupBy({
      by: ['rating'],
      where,
      _count: {
        rating: true,
      },
    });

    const ratingDistribution: RatingDistribution = {
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
    };

    let totalCount = 0;
    let weightedSum = 0;

    for (const row of grouped) {
      const count = row._count.rating;
      totalCount += count;
      weightedSum += row.rating * count;

      if (row.rating >= 1 && row.rating <= 5) {
        ratingDistribution[row.rating as keyof RatingDistribution] = count;
      }
    }

    const averageRating =
      totalCount === 0 ? 0 : Math.round((weightedSum / totalCount) * 100) / 100;

    return {
      totalCount,
      averageRating,
      ratingDistribution,
    };
  }

  async submitPublicFeedback(
    uniqueCode: string,
    dto: SubmitFeedbackDto,
  ): Promise<PublicFeedbackResponse> {
    if (dto.websiteHp && dto.websiteHp.trim().length > 0) {
      throw new BadRequestException('Invalid feedback submission.');
    }

    if (!UNIQUE_CODE_PATTERN.test(uniqueCode)) {
      throw new NotFoundException('This Smart QR code is unavailable.');
    }

    const qrCode = await this.prisma.qrCode.findUnique({
      where: { uniqueCode },
      select: {
        id: true,
        isActive: true,
        memberProfile: {
          select: {
            id: true,
            applicationStatus: true,
            feedbackEnabled: true,
            user: {
              select: {
                isActive: true,
              },
            },
          },
        },
      },
    });

    if (
      !qrCode ||
      !qrCode.isActive ||
      qrCode.memberProfile.applicationStatus !== ApplicationStatus.APPROVED ||
      !qrCode.memberProfile.user.isActive
    ) {
      throw new NotFoundException('This Smart QR code is unavailable.');
    }

    if (!qrCode.memberProfile.feedbackEnabled) {
      throw new ForbiddenException(
        'Customer feedback is currently disabled for this business.',
      );
    }

    const sanitizedMessage = sanitizeText(dto.message);
    if (sanitizedMessage.length < 3) {
      throw new BadRequestException('Feedback message must be at least 3 characters.');
    }

    const sanitizedCustomerName = dto.customerName ? sanitizeText(dto.customerName) : '';

    const created = await this.prisma.feedback.create({
      data: {
        memberProfileId: qrCode.memberProfile.id,
        qrCodeId: qrCode.id,
        customerName: sanitizedCustomerName.length > 0 ? sanitizedCustomerName : null,
        rating: dto.rating,
        message: sanitizedMessage,
      },
      select: {
        id: true,
        rating: true,
        createdAt: true,
      },
    });

    return {
      id: created.id,
      rating: created.rating,
      createdAt: created.createdAt,
      status: 'received',
      message: 'Thank you for your feedback!',
    };
  }

  async getMemberFeedback(
    userId: string,
    query: FeedbackQueryDto,
  ): Promise<MemberFeedbackResponse> {
    const profile = await this.prisma.memberProfile.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (!profile) {
      throw new NotFoundException('Member profile not found.');
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: Prisma.FeedbackWhereInput = {
      memberProfileId: profile.id,
    };

    if (query.rating !== undefined) {
      where.rating = query.rating;
    }

    const dateFilter = buildDateFilter(query.from, query.to);
    if (dateFilter) {
      where.createdAt = dateFilter;
    }

    const [summary, total, items] = await Promise.all([
      this.computeSummary({ memberProfileId: profile.id }),
      this.prisma.feedback.count({ where }),
      this.prisma.feedback.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          customerName: true,
          rating: true,
          message: true,
          createdAt: true,
        },
      }),
    ]);

    return {
      summary,
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  async getAdminFeedback(query: AdminFeedbackQueryDto): Promise<AdminFeedbackResponse> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: Prisma.FeedbackWhereInput = {};

    if (query.rating !== undefined) {
      where.rating = query.rating;
    }

    if (query.businessId) {
      where.memberProfileId = query.businessId;
    }

    if (query.search) {
      where.memberProfile = {
        businessName: {
          contains: query.search,
          mode: 'insensitive',
        },
      };
    }

    const dateFilter = buildDateFilter(query.from, query.to);
    if (dateFilter) {
      where.createdAt = dateFilter;
    }

    const [summary, total, rawItems, businesses] = await Promise.all([
      this.computeSummary({}),
      this.prisma.feedback.count({ where }),
      this.prisma.feedback.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          customerName: true,
          rating: true,
          message: true,
          createdAt: true,
          memberProfile: {
            select: {
              id: true,
              businessName: true,
              category: true,
            },
          },
        },
      }),
      this.prisma.memberProfile.findMany({
        select: {
          id: true,
          businessName: true,
        },
        orderBy: { businessName: 'asc' },
      }),
    ]);

    const items: AdminFeedbackItem[] = rawItems.map((entry) => ({
      id: entry.id,
      customerName: entry.customerName,
      rating: entry.rating,
      message: entry.message,
      createdAt: entry.createdAt,
      business: {
        id: entry.memberProfile.id,
        businessName: entry.memberProfile.businessName,
        category: entry.memberProfile.category,
      },
    }));

    return {
      summary,
      businesses,
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  async getAdminFeedbackById(id: string): Promise<AdminFeedbackDetail> {
    const entry = await this.prisma.feedback.findUnique({
      where: { id },
      select: {
        id: true,
        customerName: true,
        rating: true,
        message: true,
        createdAt: true,
        memberProfile: {
          select: {
            id: true,
            businessName: true,
            category: true,
            googleReviewUrl: true,
          },
        },
      },
    });

    if (!entry) {
      throw new NotFoundException('Feedback entry not found.');
    }

    return {
      id: entry.id,
      customerName: entry.customerName,
      rating: entry.rating,
      message: entry.message,
      createdAt: entry.createdAt,
      business: {
        id: entry.memberProfile.id,
        businessName: entry.memberProfile.businessName,
        category: entry.memberProfile.category,
        googleReviewUrl: entry.memberProfile.googleReviewUrl,
      },
    };
  }
}
