import { AccountStatus, UserRole } from '@prisma/client';
import { Request } from 'express';
import { SafeMemberProfile } from '../common/serializers/safe-serializers';

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  accountStatus: AccountStatus;
  memberProfile: SafeMemberProfile | null;
}

export interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
}
