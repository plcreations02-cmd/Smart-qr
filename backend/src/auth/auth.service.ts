import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AccountStatus, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import {
  SAFE_MEMBER_PROFILE_SELECT,
  SAFE_USER_SELECT,
  SafeUser,
} from '../common/serializers/safe-serializers';
import { PrismaService } from '../prisma/prisma.service';
import { JwtPayload } from './auth.types';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';

export interface LoginResponse {
  accessToken: string;
  user: SafeUser;
}

export interface ChangePasswordResponse {
  message: string;
  accessToken: string;
}

const AUTH_USER_SELECT = {
  id: true,
  email: true,
  username: true,
  fullName: true,
  phone: true,
  passwordHash: true,
  tokenVersion: true,
  role: true,
  isActive: true,
  accountStatus: true,
  createdAt: true,
  updatedAt: true,
  memberProfile: {
    select: SAFE_MEMBER_PROFILE_SELECT,
  },
} as const;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async login(dto: LoginDto): Promise<LoginResponse> {
    const rawIdentifier = (dto.identifier ?? dto.email ?? '').trim().toLowerCase();
    if (!rawIdentifier) {
      throw new BadRequestException('Please provide an email address or username.');
    }

    let user = null;
    if (rawIdentifier.includes('@')) {
      user = await this.prisma.user.findUnique({
        where: { email: rawIdentifier },
        select: AUTH_USER_SELECT,
      });
    } else {
      user = await this.prisma.user.findUnique({
        where: { username: rawIdentifier },
        select: AUTH_USER_SELECT,
      });
      if (!user) {
        user = await this.prisma.user.findUnique({
          where: { email: rawIdentifier },
          select: AUTH_USER_SELECT,
        });
      }
    }

    if (!user) {
      throw new UnauthorizedException('Invalid email/username or password.');
    }

    const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid email/username or password.');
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

    if (user.role !== UserRole.MEMBER && !user.isActive) {
      throw new ForbiddenException('Account is not active.');
    }

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      tv: user.tokenVersion,
    };

    const accessToken = await this.jwtService.signAsync(payload);

    const safeUser: SafeUser = {
      id: user.id,
      email: user.email,
      username: user.username,
      fullName: user.fullName,
      phone: user.phone,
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

  async changePassword(userId: string, dto: ChangePasswordDto): Promise<ChangePasswordResponse> {
    if (dto.newPassword !== dto.confirmNewPassword) {
      throw new BadRequestException('New password and confirmation do not match.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        role: true,
        passwordHash: true,
        tokenVersion: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    const currentValid = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!currentValid) {
      throw new UnauthorizedException('Current password is incorrect.');
    }

    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException('New password must be different from your current password.');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 12);
    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        tokenVersion: { increment: 1 },
      },
      select: {
        id: true,
        email: true,
        role: true,
        tokenVersion: true,
      },
    });

    const payload: JwtPayload = {
      sub: updated.id,
      email: updated.email,
      role: updated.role,
      tv: updated.tokenVersion,
    };

    const accessToken = await this.jwtService.signAsync(payload);

    return {
      message: 'Password updated successfully.',
      accessToken,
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
