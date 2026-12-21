import { QrTheme, SalesLeadStatus } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsDateString,
  IsEmail,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { STRONG_PASSWORD_REGEX } from '../../auth/dto/change-password.dto';
import { SocialLinksDto } from '../../members/dto/update-profile.dto';

export const NON_CONVERTED_SALES_LEAD_STATUSES: readonly SalesLeadStatus[] = [
  SalesLeadStatus.NEW,
  SalesLeadStatus.FOLLOW_UP_REQUIRED,
  SalesLeadStatus.CONTACTED,
  SalesLeadStatus.INTERESTED,
  SalesLeadStatus.WAITING_FOR_PAYMENT,
  SalesLeadStatus.NOT_INTERESTED,
];

const emptyStringToNull = ({ value }: { value: unknown }): unknown => {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  }
  return value;
};

const emptyStringToUndefined = ({ value }: { value: unknown }): unknown => {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' ? undefined : trimmed;
  }
  return value;
};

const normalizeReferralCode = ({ value }: { value: unknown }): unknown => {
  if (typeof value !== 'string') {
    return value;
  }
  const trimmed = value.trim().toUpperCase();
  return trimmed === '' ? null : trimmed;
};

const isPresent = (_obj: unknown, value: unknown): boolean => value !== null && value !== undefined;

export class CreateSalesLeadDto {
  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(120)
  contactName?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(120)
  businessName?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @Matches(/^[0-9+\-\s]{8,20}$/, {
    message: 'mobile must be 8-20 characters containing only digits, spaces, +, or -',
  })
  mobile?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @Matches(/^[0-9+\-\s]{8,20}$/, {
    message: 'whatsappNumber must be 8-20 characters containing only digits, spaces, +, or -',
  })
  whatsappNumber?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsEmail()
  @MaxLength(160)
  email?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(80)
  category?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(500)
  address?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @MaxLength(500)
  locationUrl?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @MaxLength(500)
  websiteUrl?: string | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => SocialLinksDto)
  socialLinks?: SocialLinksDto | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(2000)
  requirements?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(2000)
  notes?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(1000)
  postponeReason?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsDateString()
  followUpDate?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(40)
  followUpTime?: string | null;

  @IsOptional()
  @IsIn(NON_CONVERTED_SALES_LEAD_STATUSES, {
    message: 'status cannot be set to CONVERTED directly; use the convert endpoint instead.',
  })
  status?: SalesLeadStatus;

  @IsOptional()
  @Transform(normalizeReferralCode)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(32)
  referralCode?: string | null;
}

export class UpdateSalesLeadDto extends CreateSalesLeadDto {}

export class AdminUpdateSalesLeadDto extends UpdateSalesLeadDto {
  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(2000)
  internalAdminNotes?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(100)
  assignedSalesId?: string | null;
}

export class ConvertSalesLeadDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  ownerName!: string;

  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  @Matches(STRONG_PASSWORD_REGEX, {
    message: 'Password must contain uppercase, lowercase, and at least one number.',
  })
  password!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  businessName!: string;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @Matches(/^[a-zA-Z0-9._-]{3,40}$/, {
    message: 'username must be 3-40 characters using letters, numbers, dot, underscore, or hyphen.',
  })
  username?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(80)
  category?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(500)
  address?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @Matches(/^[0-9+\-\s]{8,20}$/, {
    message: 'mobile must be 8-20 characters containing only digits, spaces, +, or -',
  })
  mobile?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @Matches(/^[0-9+\-\s]{8,20}$/, {
    message: 'whatsappNumber must be 8-20 characters containing only digits, spaces, +, or -',
  })
  whatsappNumber?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @Matches(/^[0-9+\-\s]{8,20}$/, {
    message: 'contactPhone must be 8-20 characters containing only digits, spaces, +, or -',
  })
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
  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @MaxLength(500)
  websiteUrl?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(1000)
  description?: string | null;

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
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(500)
  logoUrl?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(500)
  bannerUrl?: string | null;

  @IsOptional()
  @IsEnum(QrTheme)
  qrTheme?: QrTheme;

  @IsOptional()
  @ValidateNested()
  @Type(() => SocialLinksDto)
  socialLinks?: SocialLinksDto | null;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') {
      return value;
    }
    const trimmed = value.trim().toUpperCase();
    return trimmed === '' ? undefined : trimmed;
  })
  @IsString()
  @MaxLength(32)
  referralCode?: string;
}

export class SalesLeadQueryDto {
  @IsOptional()
  @Transform(emptyStringToUndefined)
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @Transform(emptyStringToUndefined)
  @IsEnum(SalesLeadStatus)
  status?: SalesLeadStatus;

  @IsOptional()
  @Transform(emptyStringToUndefined)
  @IsDateString()
  followUpDate?: string;
}

export class AdminSalesLeadQueryDto extends SalesLeadQueryDto {
  @IsOptional()
  @Transform(emptyStringToUndefined)
  @IsString()
  @MaxLength(100)
  salesId?: string;

  @IsOptional()
  @Transform(emptyStringToUndefined)
  @IsDateString()
  from?: string;

  @IsOptional()
  @Transform(emptyStringToUndefined)
  @IsDateString()
  to?: string;
}
