import { QrTheme } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { SocialLinksDto } from '../../members/dto/update-profile.dto';

const emptyStringToNull = ({ value }: { value: unknown }): unknown => {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  }
  return value;
};

const isPresent = (_obj: unknown, value: unknown): boolean => value !== null && value !== undefined;

export class CreateBusinessSiteDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  businessName!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  ownerName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  category?: string;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(500)
  logoUrl?: string | null;

  @IsOptional()
  @IsObject()
  logoMeta?: Record<string, unknown> | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(500)
  bannerUrl?: string | null;

  @IsOptional()
  @IsObject()
  bannerMeta?: Record<string, unknown> | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @MaxLength(500)
  websiteUrl?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @MaxLength(500)
  googleReviewUrl?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @Matches(/^[0-9+\-\s]{8,20}$/)
  whatsappNumber?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @Matches(/^[0-9+\-\s]{8,20}$/)
  contactPhone?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @MaxLength(500)
  locationUrl?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(500)
  address?: string | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => SocialLinksDto)
  socialLinks?: SocialLinksDto | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(500)
  openingHours?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(2000)
  productsServices?: string | null;

  @IsOptional()
  @IsBoolean()
  feedbackEnabled?: boolean;

  @IsOptional()
  @IsEnum(QrTheme)
  qrTheme?: QrTheme;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  qrSelectedFields?: string[];
}

export class UpdateBusinessSiteDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  businessName?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  ownerName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  category?: string;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(500)
  logoUrl?: string | null;

  @IsOptional()
  @IsObject()
  logoMeta?: Record<string, unknown> | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(500)
  bannerUrl?: string | null;

  @IsOptional()
  @IsObject()
  bannerMeta?: Record<string, unknown> | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @MaxLength(500)
  websiteUrl?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @MaxLength(500)
  googleReviewUrl?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @Matches(/^[0-9+\-\s]{8,20}$/)
  whatsappNumber?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @Matches(/^[0-9+\-\s]{8,20}$/)
  contactPhone?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @MaxLength(500)
  locationUrl?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(500)
  address?: string | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => SocialLinksDto)
  socialLinks?: SocialLinksDto | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(500)
  openingHours?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(2000)
  productsServices?: string | null;

  @IsOptional()
  @IsBoolean()
  feedbackEnabled?: boolean;

  @IsOptional()
  @IsEnum(QrTheme)
  qrTheme?: QrTheme;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  qrSelectedFields?: string[];

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
