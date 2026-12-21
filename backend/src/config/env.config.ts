import { randomBytes } from 'node:crypto';
import { Logger } from '@nestjs/common';

export const REQUIRED_DB_NAME = 'plcreations_smartqr';
export const REQUIRED_DB_ROLE = 'smartqr_app';
const FORBIDDEN_DB_ROLES = new Set(['postgres', 'root', 'superuser']);
const VALID_ROLE_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

export interface ValidatedEnv {
  PORT: number;
  NODE_ENV: 'development' | 'production' | 'test';
  FRONTEND_ORIGIN: string;
  DATABASE_URL: string;
  EXPECTED_DB_NAME: string;
  EXPECTED_DB_ROLE: string;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
}

export interface ParsedDatabaseTarget {
  databaseName: string;
  roleName: string;
  host: string;
  port: string;
}

export function sanitizeErrorMessage(error: unknown): string {
  const raw =
    error instanceof Error ? error.message : typeof error === 'string' ? error : 'Unknown error';
  const redacted = raw
    .replace(/postgres(?:ql)?:\/\/[^\s"'`]+/gi, '[REDACTED_DATABASE_URL]')
    .replace(/password\s*[:=]\s*[^\s,;]+/gi, 'password=[REDACTED]');
  const lines = redacted
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (lines.length === 0) {
    return 'Unknown error';
  }
  if (lines[0].startsWith('Invalid `prisma.') && lines.length > 1) {
    return lines[lines.length - 1];
  }
  return lines[0];
}

export function parseAndValidateDatabaseUrl(
  databaseUrl: string,
  expectedDbName: string,
  expectedDbRole: string,
): ParsedDatabaseTarget {
  let parsed: URL;
  try {
    parsed = new URL(databaseUrl);
  } catch {
    throw new Error('DATABASE_URL is not a valid URL');
  }

  if (parsed.protocol !== 'postgresql:' && parsed.protocol !== 'postgres:') {
    throw new Error('DATABASE_URL must use the postgresql:// protocol');
  }

  const databaseName = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
  const roleName = decodeURIComponent(parsed.username);

  if (databaseName !== expectedDbName) {
    throw new Error(
      `DATABASE_URL database "${databaseName || '(empty)'}" does not match required database "${expectedDbName}"`,
    );
  }

  if (roleName !== expectedDbRole) {
    throw new Error(
      `DATABASE_URL role "${roleName || '(empty)'}" does not match required role "${expectedDbRole}"`,
    );
  }

  return {
    databaseName,
    roleName,
    host: parsed.hostname,
    port: parsed.port || '5432',
  };
}

export function validateEnv(config: Record<string, unknown>): ValidatedEnv {
  const rawPort = config.PORT ?? '4000';
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid PORT value: ${String(rawPort)}`);
  }

  const rawNodeEnv = String(config.NODE_ENV ?? 'development');
  if (rawNodeEnv !== 'development' && rawNodeEnv !== 'production' && rawNodeEnv !== 'test') {
    throw new Error(`Invalid NODE_ENV value: ${rawNodeEnv}`);
  }

  const frontendOrigin = String(config.FRONTEND_ORIGIN ?? 'http://localhost:3000').trim();
  if (!frontendOrigin) {
    throw new Error('FRONTEND_ORIGIN must not be empty');
  }

  const expectedDbName = String(config.EXPECTED_DB_NAME ?? REQUIRED_DB_NAME).trim();
  const expectedDbRole = String(config.EXPECTED_DB_ROLE ?? REQUIRED_DB_ROLE).trim();

  if (expectedDbName !== REQUIRED_DB_NAME) {
    throw new Error(
      `EXPECTED_DB_NAME must be "${REQUIRED_DB_NAME}" to preserve database isolation`,
    );
  }

  if (!expectedDbRole || !VALID_ROLE_PATTERN.test(expectedDbRole)) {
    throw new Error('EXPECTED_DB_ROLE must be a valid PostgreSQL role identifier');
  }

  if (FORBIDDEN_DB_ROLES.has(expectedDbRole.toLowerCase())) {
    throw new Error(
      `EXPECTED_DB_ROLE cannot be privileged role "${expectedDbRole}" for application runtime`,
    );
  }

  const databaseUrl = typeof config.DATABASE_URL === 'string' ? config.DATABASE_URL.trim() : '';
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required');
  }

  parseAndValidateDatabaseUrl(databaseUrl, expectedDbName, expectedDbRole);

  const rawJwtSecret = typeof config.JWT_SECRET === 'string' ? config.JWT_SECRET.trim() : '';
  if (rawJwtSecret && rawJwtSecret.length < 16) {
    throw new Error('JWT_SECRET must be at least 16 characters long');
  }

  let jwtSecret = rawJwtSecret;
  if (!jwtSecret) {
    if (rawNodeEnv === 'production') {
      throw new Error('JWT_SECRET is required in production');
    }
    jwtSecret = randomBytes(32).toString('hex');
    Logger.warn(
      'JWT_SECRET is not set; using an ephemeral runtime secret. Set JWT_SECRET in .env for persistent sessions.',
      'EnvConfig',
    );
  }

  const jwtExpiresIn = String(config.JWT_EXPIRES_IN ?? '1d').trim();
  if (!jwtExpiresIn) {
    throw new Error('JWT_EXPIRES_IN must not be empty');
  }

  return {
    PORT: port,
    NODE_ENV: rawNodeEnv,
    FRONTEND_ORIGIN: frontendOrigin,
    DATABASE_URL: databaseUrl,
    EXPECTED_DB_NAME: expectedDbName,
    EXPECTED_DB_ROLE: expectedDbRole,
    JWT_SECRET: jwtSecret,
    JWT_EXPIRES_IN: jwtExpiresIn,
  };
}
