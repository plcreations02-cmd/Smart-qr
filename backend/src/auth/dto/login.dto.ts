import { UserRole } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  identifier?: string;

  @IsString()
  @MinLength(1)
  password!: string;

  @IsOptional()
  @IsEnum(UserRole)
  portalRole?: UserRole;
}
