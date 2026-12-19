import { Controller, Get, Param } from '@nestjs/common';
import { PublicQrProfileResponse, QrService } from './qr.service';

@Controller('public/q')
export class PublicQrController {
  constructor(private readonly qrService: QrService) {}

  @Get(':uniqueCode')
  getPublicQrProfile(@Param('uniqueCode') uniqueCode: string): Promise<PublicQrProfileResponse> {
    return this.qrService.getPublicQrProfile(uniqueCode);
  }
}
