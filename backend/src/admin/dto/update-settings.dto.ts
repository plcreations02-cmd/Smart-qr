import {
  IsBoolean,
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class UpdateSettingsDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  platformName?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(120)
  supportEmail?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  supportPhone?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100000)
  registrationFeeInr?: number;

  @IsOptional()
  @IsBoolean()
  maintenanceMode?: boolean;

  @IsOptional()
  @IsBoolean()
  defaultQrActive?: boolean;

  @IsOptional()
  @IsInt()
  @Min(15)
  @Max(10080)
  sessionTimeoutMinutes?: number;
}
