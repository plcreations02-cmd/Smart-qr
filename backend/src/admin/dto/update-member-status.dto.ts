import { AccountStatus } from '@prisma/client';
import { IsEnum, IsString, MaxLength, MinLength } from 'class-validator';

export class UpdateMemberStatusDto {
  @IsEnum(AccountStatus)
  status!: AccountStatus;

  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;
}
