import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

const emptyStringToNull = ({ value }: { value: unknown }): unknown => {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  }
  return value;
};

const isPresent = (_obj: unknown, value: unknown): boolean => value !== null && value !== undefined;

export class SocialLinksDto {
  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @MaxLength(500)
  instagram?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @MaxLength(500)
  facebook?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @MaxLength(500)
  youtube?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @MaxLength(500)
  linkedin?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @MaxLength(500)
  twitter?: string | null;
}

export class UpdateProfileDto {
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
  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @MaxLength(500)
  logoUrl?: string | null;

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
  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @MaxLength(500)
  feedbackUrl?: string | null;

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
  @ValidateNested()
  @Type(() => SocialLinksDto)
  socialLinks?: SocialLinksDto | null;

  @IsOptional()
  @IsBoolean()
  feedbackEnabled?: boolean;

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
  @MaxLength(500)
  openingHours?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @MaxLength(2000)
  productsServices?: string | null;
}
