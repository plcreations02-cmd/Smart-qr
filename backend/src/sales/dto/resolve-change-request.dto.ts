import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class ResolveChangeRequestDto {
  @IsIn(['APPROVED', 'REJECTED'], { message: 'decision must be APPROVED or REJECTED.' })
  decision!: 'APPROVED' | 'REJECTED';

  @IsOptional()
  @IsString()
  @MaxLength(500)
  resolutionNote?: string;
}
