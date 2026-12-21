import { IsString, Matches, MinLength } from 'class-validator';

export const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

export class ChangePasswordDto {
  @IsString()
  @MinLength(1, { message: 'Current password is required.' })
  currentPassword!: string;

  @IsString()
  @MinLength(8, { message: 'New password must be at least 8 characters long.' })
  @Matches(STRONG_PASSWORD_REGEX, {
    message: 'New password must contain uppercase, lowercase, and at least one number.',
  })
  newPassword!: string;

  @IsString()
  @MinLength(8, { message: 'Confirm new password must be at least 8 characters long.' })
  confirmNewPassword!: string;
}
