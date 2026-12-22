import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export const ADMIN_DECISIONS = ['APPROVE', 'REJECT'] as const;
export type AdminDecision = (typeof ADMIN_DECISIONS)[number];

export const ADMIN_PAYMENT_METHODS = ['UPI', 'CASH', 'NEFT', 'IMPS', 'BANK_TRANSFER'] as const;
export type AdminPaymentMethod = (typeof ADMIN_PAYMENT_METHODS)[number];

export class DecisionDto {
  @IsIn(ADMIN_DECISIONS)
  decision!: AdminDecision;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  decisionNote?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  transactionRef?: string;

  @IsOptional()
  @IsIn(ADMIN_PAYMENT_METHODS)
  paymentMethod?: AdminPaymentMethod;
}
