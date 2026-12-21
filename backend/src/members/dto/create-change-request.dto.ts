import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { CHANGE_REQUEST_ALLOWED_FIELDS } from '../member-profile-whitelist.constants';

export class CreateChangeRequestDto {
  @IsString()
  @IsIn([...CHANGE_REQUEST_ALLOWED_FIELDS], {
    message: `fieldName must be one of the locked fields: ${CHANGE_REQUEST_ALLOWED_FIELDS.join(', ')}`,
  })
  fieldName!: string;

  @IsString()
  @MinLength(1, { message: 'requestedValue is required.' })
  @MaxLength(2000)
  requestedValue!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
