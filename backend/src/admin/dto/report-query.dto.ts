import { Transform } from 'class-transformer';
import { IsDateString, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export const REPORT_TYPES = ['members', 'payments', 'qr-codes', 'feedback'] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export const REPORT_FORMATS = ['json', 'csv'] as const;
export type ReportFormat = (typeof REPORT_FORMATS)[number];

const trimToUndefined = ({ value }: { value: unknown }): unknown => {
  if (typeof value !== 'string') {
    return value;
  }
  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed;
};

export class ReportQueryDto {
  @IsOptional()
  @Transform(trimToUndefined)
  @IsDateString()
  from?: string;

  @IsOptional()
  @Transform(trimToUndefined)
  @IsDateString()
  to?: string;

  @IsOptional()
  @Transform(trimToUndefined)
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @Transform(trimToUndefined)
  @IsString()
  @MaxLength(50)
  status?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim().length > 0 ? value.trim().toLowerCase() : 'json',
  )
  @IsIn(REPORT_FORMATS)
  format: ReportFormat = 'json';
}
