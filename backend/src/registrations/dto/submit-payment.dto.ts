import {
  IsDateString,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export const ALLOWED_PAYMENT_METHODS = ['UPI', 'NEFT', 'IMPS', 'BANK_TRANSFER', 'CASH'] as const;
export type AllowedPaymentMethod = (typeof ALLOWED_PAYMENT_METHODS)[number];

export class SubmitPaymentDto {
  @IsEmail()
  email!: string;

  @IsInt()
  @Min(0)
  @Max(100000)
  amountInr!: number;

  @IsString()
  @MinLength(4)
  @MaxLength(100)
  transactionRef!: string;

  @IsOptional()
  @IsIn(ALLOWED_PAYMENT_METHODS)
  paymentMethod?: AllowedPaymentMethod = 'UPI';

  @IsOptional()
  @IsString()
  @MaxLength(120)
  payerName?: string;

  @IsOptional()
  @IsDateString()
  paymentDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(720_000)
  proofUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  proofNote?: string;
}
