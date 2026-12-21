import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class UploadBusinessAssetDto {
  @IsIn(['logo', 'banner'], { message: 'kind must be either logo or banner.' })
  kind!: 'logo' | 'banner';

  @IsString()
  @MaxLength(3_200_000, { message: 'Uploaded asset payload exceeds maximum allowed size.' })
  dataUri!: string;

  @IsOptional()
  @IsString()
  @MaxLength(180)
  fileName?: string;
}
