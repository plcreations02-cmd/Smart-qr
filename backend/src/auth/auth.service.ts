import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AccountStatus, ApplicationStatus, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import {
  SAFE_MEMBER_PROFILE_SELECT,
  SAFE_USER_SELECT,
  SafeUser,
} from '../common/serializers/safe-serializers';
import { PrismaService } from '../prisma/prisma.service';
import { JwtPayload } from './auth.types';
import { LoginDto } from './dto/login.dto';

export interface LoginResponse {
  accessToken: string;
  user: SafeUser;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async login(dto: LoginDto): Promise<LoginResponse> {
    const email = dto.email.trim().toLowerCase();

    const user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        passwordHash: true,
        role: true,
        isActive: true,
        accountStatus: true,
        createdAt: true,
        updatedAt: true,
        memberProfile: {
          select: SAFE_MEMBER_PROFILE_SELECT,
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    if (dto.portalRole && user.role !== dto.portalRole) {
      throw new ForbiddenException('This account does not belong to the selected portal.');
    }

    if (user.accountStatus === AccountStatus.SUSPENDED) {
      throw new ForbiddenException('Your account has been suspended. Please contact support.');
    }

    if (user.accountStatus === AccountStatus.DEACTIVATED) {
      throw new ForbiddenException('Your account has been deactivated. Please contact support.');
    }

    if (user.role === UserRole.MEMBER) {
      const status = user.memberProfile?.applicationStatus;
      if (status === ApplicationStatus.PENDING_PAYMENT) {
        throw new ForbiddenException('Your registration is awaiting ₹100 payment submission.');
      }
      if (status === ApplicationStatus.PAYMENT_SUBMITTED) {
        throw new ForbiddenException('Your payment is pending Super Admin verification.');
      }
      if (status === ApplicationStatus.REJECTED) {
        throw new ForbiddenException(
          'Your registration was rejected. Contact support for assistance.',
        );
      }
    }

    if (!user.isActive) {
      throw new ForbiddenException('Account is not active.');
    }

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = await this.jwtService.signAsync(payload);

    const safeUser: SafeUser = {
      id: user.id,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      accountStatus: user.accountStatus,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      memberProfile: user.memberProfile,
    };

    return {
      accessToken,
      user: safeUser,
    };
  }

  async getMe(userId: string): Promise<SafeUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: SAFE_USER_SELECT,
    });

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    return user;
  }
}
