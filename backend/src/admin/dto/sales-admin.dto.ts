import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { STRONG_PASSWORD_REGEX } from '../../auth/dto/change-password.dto';

const emptyStringToNull = ({ value }: { value: unknown }): unknown => {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  }
  return value;
};

const isPresent = (_obj: unknown, value: unknown): boolean => value !== null && value !== undefined;

export class CreateSalesExecutiveDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName!: string;

  @IsEmail()
  email!: string;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @Matches(/^[a-zA-Z0-9._-]{3,40}$/)
  username?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @Matches(/^[0-9+\-\s]{8,20}$/)
  phone?: string | null;

  @IsString()
  @MinLength(8)
  @Matches(STRONG_PASSWORD_REGEX, {
    message: 'Password must contain uppercase, lowercase, and at least one number.',
  })
  password!: string;
}

export class UpdateSalesExecutiveDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @Matches(/^[a-zA-Z0-9._-]{3,40}$/)
  username?: string | null;

  @IsOptional()
  @Transform(emptyStringToNull)
  @ValidateIf(isPresent)
  @IsString()
  @Matches(/^[0-9+\-\s]{8,20}$/)
  phone?: string | null;
}

export class UpdateSalesExecutiveStatusDto {
  @IsBoolean()
  isActive!: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class ResetSalesPasswordDto {
  @IsString()
  @MinLength(8)
  @Matches(STRONG_PASSWORD_REGEX, {
    message: 'Password must contain uppercase, lowercase, and at least one number.',
  })
  newPassword!: string;
}

export class RegistrationApprovalDecisionDto {
  @IsIn(['APPROVE', 'REJECT'])
  decision!: 'APPROVE' | 'REJECT';

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class SalesReportQueryDto {
  @IsOptional()
  @IsString()
  from?: string;

  @IsOptional()
  @IsString()
  to?: string;

  @IsOptional()
  @IsString()
  search?: string;
}
