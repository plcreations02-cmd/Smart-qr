import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  SAFE_MEMBER_PROFILE_SELECT,
  SafeMemberProfile,
} from '../common/serializers/safe-serializers';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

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

  async updateMyProfile(userId: string, dto: UpdateProfileDto): Promise<SafeMemberProfile> {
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
    if (dto.logoUrl !== undefined) {
      data.logoUrl = dto.logoUrl?.trim() || null;
    }
    if (dto.description !== undefined) {
      data.description = dto.description?.trim() || null;
    }
    if (dto.websiteUrl !== undefined) {
      data.websiteUrl = dto.websiteUrl?.trim() || null;
    }
    if (dto.googleReviewUrl !== undefined) {
      data.googleReviewUrl = dto.googleReviewUrl?.trim() || null;
    }
    if (dto.feedbackUrl !== undefined) {
      data.feedbackUrl = dto.feedbackUrl?.trim() || null;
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
    if (dto.socialLinks !== undefined) {
      if (dto.socialLinks === null) {
        data.socialLinks = Prisma.JsonNull;
      } else {
        const sanitized: Record<string, string> = {};
        const allowedKeys = ['instagram', 'facebook', 'youtube', 'linkedin', 'twitter'] as const;
        for (const key of allowedKeys) {
          const val = dto.socialLinks[key];
          if (typeof val === 'string' && val.trim().length > 0) {
            sanitized[key] = val.trim();
          }
        }
        data.socialLinks = Object.keys(sanitized).length > 0 ? sanitized : Prisma.JsonNull;
      }
    }
    if (dto.feedbackEnabled !== undefined) {
      data.feedbackEnabled = dto.feedbackEnabled;
    }
    if (dto.address !== undefined) {
      data.address = dto.address?.trim() || null;
    }

    return this.prisma.memberProfile.update({
      where: { userId },
      data,
      select: SAFE_MEMBER_PROFILE_SELECT,
    });
  }
}
