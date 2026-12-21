import { Body, Controller, Get, Param, Post, Res, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { UploadBusinessAssetDto } from './dto/upload-business-asset.dto';
import { UploadBusinessAssetResult, UploadsService } from './uploads.service';

@Controller('uploads')
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  @Post('business-asset')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.SALES_EXECUTIVE)
  uploadBusinessAsset(@Body() dto: UploadBusinessAssetDto): Promise<UploadBusinessAssetResult> {
    return this.uploadsService.saveBusinessAsset(dto);
  }

  @Get('business-assets/:filename')
  async getBusinessAsset(
    @Param('filename') filename: string,
    @Res() res: Response,
  ): Promise<void> {
    const { buffer, contentType } = await this.uploadsService.readBusinessAsset(filename);
    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(buffer);
  }
}
