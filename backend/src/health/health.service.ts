import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { REQUIRED_DB_NAME, REQUIRED_DB_ROLE, sanitizeErrorMessage } from '../config/env.config';
import { PrismaService } from '../prisma/prisma.service';

const FORBIDDEN_DB_ROLES = new Set(['postgres', 'root', 'superuser']);

interface DbIdentityRow {
  database_name: string;
  session_role: string;
  current_role: string;
  active_role: string;
  can_use_public: boolean;
  can_create_public: boolean;
}

export interface HealthResponse {
  status: 'ok';
  service: string;
  environment: string;
  timestamp: string;
}

export interface DbHealthResponse {
  status: 'ok' | 'error';
  databaseVerified: boolean;
  roleVerified: boolean;
  permissions: {
    canUsePublic: boolean;
    canCreatePublic: boolean;
  };
  database?: string;
  role?: string;
  sessionRole?: string;
  currentRole?: string;
  activeRole?: string;
  error?: string;
  timestamp: string;
}

@Injectable()
export class HealthService {
  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  getHealth(): HealthResponse {
    return {
      status: 'ok',
      service: 'smartqr-backend',
      environment: this.configService.get<string>('NODE_ENV', 'development'),
      timestamp: new Date().toISOString(),
    };
  }

  async getDbHealth(): Promise<DbHealthResponse> {
    const expectedDbName = this.configService.get<string>('EXPECTED_DB_NAME', REQUIRED_DB_NAME);
    const expectedDbRole = this.configService.get<string>('EXPECTED_DB_ROLE', REQUIRED_DB_ROLE);
    const timestamp = new Date().toISOString();

    try {
      const rows = await this.prisma.$queryRaw<DbIdentityRow[]>`
        SELECT
          current_database() AS database_name,
          session_user AS session_role,
          current_user AS current_role,
          current_setting('role') AS active_role,
          has_schema_privilege(current_user, 'public', 'USAGE') AS can_use_public,
          has_schema_privilege(current_user, 'public', 'CREATE') AS can_create_public
      `;

      const row = rows[0];
      if (!row) {
        return {
          status: 'error',
          databaseVerified: false,
          roleVerified: false,
          permissions: {
            canUsePublic: false,
            canCreatePublic: false,
          },
          error: 'Database identity query returned no rows',
          timestamp,
        };
      }

      const databaseVerified = row.database_name === expectedDbName;
      const sessionRoleVerified = row.session_role === expectedDbRole;
      const effectiveRoleVerified =
        row.current_role === expectedDbRole || row.current_role === REQUIRED_DB_ROLE;
      const effectiveRoleNotPrivileged = !FORBIDDEN_DB_ROLES.has(row.current_role.toLowerCase());
      const roleVerified =
        sessionRoleVerified && effectiveRoleVerified && effectiveRoleNotPrivileged;
      const canUsePublic = Boolean(row.can_use_public);
      const canCreatePublic = Boolean(row.can_create_public);
      const healthy = databaseVerified && roleVerified && canUsePublic && canCreatePublic;

      return {
        status: healthy ? 'ok' : 'error',
        databaseVerified,
        roleVerified,
        permissions: {
          canUsePublic,
          canCreatePublic,
        },
        database: row.database_name,
        role: row.current_role,
        sessionRole: row.session_role,
        currentRole: row.current_role,
        activeRole: row.active_role,
        ...(healthy
          ? {}
          : { error: 'Database isolation or schema privilege verification failed' }),
        timestamp,
      };
    } catch (error) {
      return {
        status: 'error',
        databaseVerified: false,
        roleVerified: false,
        permissions: {
          canUsePublic: false,
          canCreatePublic: false,
        },
        error: sanitizeErrorMessage(error),
        timestamp,
      };
    }
  }
}
