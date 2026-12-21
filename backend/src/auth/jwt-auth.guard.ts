import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AccountStatus, UserRole } from '@prisma/client';
import { SAFE_MEMBER_PROFILE_SELECT } from '../common/serializers/safe-serializers';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedRequest, JwtPayload } from './auth.types';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Authentication token is missing.');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw new UnauthorizedException('Authentication token is missing.');
    }

    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(token);
    } catch {
      throw new UnauthorizedException('Authentication token is invalid or expired.');
    }

    if (!payload?.sub) {
      throw new UnauthorizedException('Authentication token payload is invalid.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        tokenVersion: true,
        role: true,
        isActive: true,
        accountStatus: true,
        memberProfile: {
          select: SAFE_MEMBER_PROFILE_SELECT,
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('Account is invalid or inactive.');
    }

    if ((payload.tv ?? 0) !== user.tokenVersion) {
      throw new UnauthorizedException('Session has expired. Please sign in again.');
    }

    if (user.accountStatus === AccountStatus.SUSPENDED) {
      throw new ForbiddenException('Your account has been suspended. Please contact support.');
    }

    if (user.accountStatus === AccountStatus.DEACTIVATED) {
      throw new ForbiddenException('Your account has been deactivated. Please contact support.');
    }

    if (!user.isActive && user.role !== UserRole.MEMBER) {
      throw new UnauthorizedException('Account is invalid or inactive.');
    }

    request.user = user;
    return true;
  }
}
