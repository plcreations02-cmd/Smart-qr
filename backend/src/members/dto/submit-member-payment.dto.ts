import {
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  ALLOWED_PAYMENT_METHODS,
  AllowedPaymentMethod,
} from '../../registrations/dto/submit-payment.dto';

export class SubmitMemberPaymentDto {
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
