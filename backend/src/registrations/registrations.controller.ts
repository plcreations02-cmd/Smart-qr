import { Body, Controller, Get, HttpCode, Param, Post, Req } from '@nestjs/common';
import { Request } from 'express';
import { CheckStatusDto } from './dto/check-status.dto';
import { RegisterMemberDto } from './dto/register-member.dto';
import { SubmitPaymentDto } from './dto/submit-payment.dto';
import { RegistrationRateLimiter } from './registration-rate-limiter';
import {
  CheckStatusResponse,
  PublicRegistrationConfigResponse,
  RegisterMemberResponse,
  RegistrationsService,
  SubmitPaymentResponse,
} from './registrations.service';

@Controller('registrations')
export class RegistrationsController {
  constructor(
    private readonly registrationsService: RegistrationsService,
    private readonly rateLimiter: RegistrationRateLimiter,
  ) {}

  @Get('config')
  getPublicConfig(): Promise<PublicRegistrationConfigResponse> {
    return this.registrationsService.getPublicConfig();
  }

  @Post('status')
  @HttpCode(200)
  checkStatus(@Body() dto: CheckStatusDto, @Req() req: Request): Promise<CheckStatusResponse> {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const normalizedEmail = dto.email.trim().toLowerCase();
    this.rateLimiter.check(`${clientIp}:${normalizedEmail}`);
    return this.registrationsService.checkStatus(dto);
  }

  @Post()
  register(@Body() dto: RegisterMemberDto, @Req() req: Request): Promise<RegisterMemberResponse> {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    this.rateLimiter.check(clientIp);
    return this.registrationsService.register(dto);
  }

  @Post(':id/payments')
  submitPayment(
    @Param('id') registrationId: string,
    @Body() dto: SubmitPaymentDto,
    @Req() req: Request,
  ): Promise<SubmitPaymentResponse> {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    this.rateLimiter.check(`${clientIp}:${registrationId}`);
    return this.registrationsService.submitPayment(registrationId, dto);
  }
}
