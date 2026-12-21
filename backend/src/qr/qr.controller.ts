import { Body, Controller, Get, Patch, Post, Req, Res, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Response } from 'express';
import { AuthenticatedRequest } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SafeQrCode } from '../common/serializers/safe-serializers';
import { UpdateQrConfigDto } from './dto/update-qr-config.dto';
import { QrConfigResponse, QrService } from './qr.service';

@Controller('members/me/qr')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.MEMBER)
export class QrController {
  constructor(private readonly qrService: QrService) {}

  @Get('config')
  getQrConfig(@Req() req: AuthenticatedRequest): Promise<QrConfigResponse> {
    return this.qrService.getQrConfig(req.user.id);
  }

  @Patch('config')
  updateQrConfig(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateQrConfigDto,
  ): Promise<QrConfigResponse> {
    return this.qrService.updateQrConfig(req.user.id, dto);
  }

  @Post('config/confirm')
  confirmQrConfig(@Req() req: AuthenticatedRequest): Promise<QrConfigResponse> {
    return this.qrService.confirmQrConfig(req.user.id);
  }

  @Post()
  getOrCreateMemberQr(@Req() req: AuthenticatedRequest): Promise<SafeQrCode> {
    return this.qrService.getOrCreateMemberQr(req.user.id);
  }

  @Get()
  getMemberQr(@Req() req: AuthenticatedRequest): Promise<SafeQrCode> {
    return this.qrService.getMemberQr(req.user.id);
  }

  @Get('download/png')
  async downloadPng(@Req() req: AuthenticatedRequest, @Res() res: Response): Promise<void> {
    const { buffer, uniqueCode } = await this.qrService.generateQrPngBuffer(req.user.id);
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Content-Disposition', `attachment; filename="smartqr-${uniqueCode}.png"`);
    res.setHeader('Content-Length', String(buffer.length));
    res.end(buffer);
  }

  @Get('download/pdf')
  async downloadPdf(@Req() req: AuthenticatedRequest, @Res() res: Response): Promise<void> {
    const { buffer, uniqueCode } = await this.qrService.generateQrPdfBuffer(req.user.id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="smartqr-${uniqueCode}.pdf"`);
    res.setHeader('Content-Length', String(buffer.length));
    res.end(buffer);
  }
}
