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
import { LoginDto } from './dto/login.dto';

export interface LoginResponse {
  accessToken: string;
  user: SafeUser;
}

const AUTH_USER_SELECT = {
  id: true,
  email: true,
  username: true,
  passwordHash: true,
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
    };

    const accessToken = await this.jwtService.signAsync(payload);

    const safeUser: SafeUser = {
      id: user.id,
      email: user.email,
      username: user.username,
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
