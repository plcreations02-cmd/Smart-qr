import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class CheckStatusDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(72)
  password!: string;
}
