import { ArrayMaxSize, IsArray, IsString } from 'class-validator';

export class UpdateQrConfigDto {
  @IsArray()
  @ArrayMaxSize(16)
  @IsString({ each: true })
  selectedFields!: string[];
}
