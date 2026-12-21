import { WebsiteRewardStatus } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class UpdateMilestoneStatusDto {
  @IsEnum(WebsiteRewardStatus)
  status!: WebsiteRewardStatus;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class AdminAdjustWalletDto {
  @IsIn(['ADMIN_CREDIT', 'ADMIN_DEBIT'])
  type!: 'ADMIN_CREDIT' | 'ADMIN_DEBIT';

  @IsInt()
  @Min(1)
  @Max(1_000_000)
  amountInr!: number;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(3, { message: 'reason must be at least 3 characters long.' })
  @MaxLength(500)
  reason!: string;
}

export class AdminReferralsQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @IsIn(['PENDING', 'CREDITED', 'REVERSED'])
  status?: 'PENDING' | 'CREDITED' | 'REVERSED';

  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;
}

export class AdminCommissionsQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  salesId?: string;

  @IsOptional()
  @IsIn(['PENDING', 'CREDITED', 'REVERSED'])
  status?: 'PENDING' | 'CREDITED' | 'REVERSED';

  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;
}

export class AdminMilestonesQueryDto {
  @IsOptional()
  @IsEnum(WebsiteRewardStatus)
  status?: WebsiteRewardStatus;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;
}
