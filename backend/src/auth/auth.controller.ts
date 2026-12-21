import { Body, Controller, Get, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { SafeUser } from '../common/serializers/safe-serializers';
import { AuthService, LoginResponse } from './auth.service';
import { AuthenticatedRequest } from './auth.types';
import { LoginDto } from './dto/login.dto';
import { JwtAuthGuard } from './jwt-auth.guard';
import { LoginRateLimiter } from './login-rate-limiter';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly loginRateLimiter: LoginRateLimiter,
  ) {}

  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto, @Req() req: Request): Promise<LoginResponse> {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const rawIdentifier = (dto.identifier ?? dto.email ?? '').trim().toLowerCase();
    this.loginRateLimiter.check(`${clientIp}:${rawIdentifier}`);
    return this.authService.login(dto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  getMe(@Req() req: AuthenticatedRequest): Promise<SafeUser> {
    return this.authService.getMe(req.user.id);
  }
}
