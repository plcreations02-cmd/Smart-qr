import { PrismaClient } from '@prisma/client';

const REQUIRED_DB_NAME = 'plcreations_smartqr';
const REQUIRED_DB_ROLE = 'smartqr_app';
const FORBIDDEN_DB_ROLES = new Set(['postgres', 'root', 'superuser']);
const VALID_ROLE_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

function sanitizeError(error) {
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

function parseDatabaseUrl(databaseUrl, expectedDbName, expectedDbRole) {
  if (!databaseUrl) {
    return { valid: false, error: 'DATABASE_URL is not set' };
  }

  let parsed;
  try {
    parsed = new URL(databaseUrl);
  } catch {
    return { valid: false, error: 'DATABASE_URL is not a valid URL' };
  }

  if (parsed.protocol !== 'postgresql:' && parsed.protocol !== 'postgres:') {
    return { valid: false, error: 'DATABASE_URL must use the postgresql:// protocol' };
  }

  const database = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
  const role = decodeURIComponent(parsed.username);

  if (database !== expectedDbName) {
    return {
      valid: false,
      database,
      role,
      error: `DATABASE_URL database "${database || '(empty)'}" does not match "${expectedDbName}"`,
    };
  }

  if (role !== expectedDbRole) {
    return {
      valid: false,
      database,
      role,
      error: `DATABASE_URL role "${role || '(empty)'}" does not match "${expectedDbRole}"`,
    };
  }

  return { valid: true, database, role };
}

async function main() {
  const expectedDbName = (process.env.EXPECTED_DB_NAME || REQUIRED_DB_NAME).trim();
  const expectedDbRole = (process.env.EXPECTED_DB_ROLE || REQUIRED_DB_ROLE).trim();

  if (
    expectedDbName !== REQUIRED_DB_NAME ||
    !VALID_ROLE_PATTERN.test(expectedDbRole) ||
    FORBIDDEN_DB_ROLES.has(expectedDbRole.toLowerCase())
  ) {
    console.log(
      JSON.stringify(
        {
          connected: false,
          database: null,
          role: null,
          databaseMatch: false,
          roleMatch: false,
          canUsePublic: false,
          canCreatePublic: false,
          error: `Expected database "${REQUIRED_DB_NAME}" and a valid non-superuser role`,
        },
        null,
        2,
      ),
    );
    process.exit(1);
  }

  const urlCheck = parseDatabaseUrl(
    (process.env.DATABASE_URL || '').trim(),
    expectedDbName,
    expectedDbRole,
  );

  if (!urlCheck.valid) {
    console.log(
      JSON.stringify(
        {
          connected: false,
          database: urlCheck.database ?? null,
          role: urlCheck.role ?? null,
          databaseMatch: urlCheck.database === expectedDbName,
          roleMatch: urlCheck.role === expectedDbRole,
          canUsePublic: false,
          canCreatePublic: false,
          error: urlCheck.error,
        },
        null,
        2,
      ),
    );
    process.exit(1);
  }

  const prisma = new PrismaClient();
  try {
    const rows = await prisma.$queryRaw`
      SELECT
        current_database() AS database_name,
        current_user AS role_name,
        has_schema_privilege(current_user, 'public', 'USAGE') AS can_use_public,
        has_schema_privilege(current_user, 'public', 'CREATE') AS can_create_public
    `;

    const row = rows[0];
    const database = row?.database_name ?? null;
    const role = row?.role_name ?? null;
    const databaseMatch = database === expectedDbName;
    const roleMatch = role === expectedDbRole;
    const canUsePublic = Boolean(row?.can_use_public);
    const canCreatePublic = Boolean(row?.can_create_public);
    const allPassed = databaseMatch && roleMatch && canUsePublic && canCreatePublic;

    console.log(
      JSON.stringify(
        {
          connected: true,
          database,
          role,
          databaseMatch,
          roleMatch,
          canUsePublic,
          canCreatePublic,
          ...(allPassed ? {} : { error: 'Database identity or privilege check failed' }),
        },
        null,
        2,
      ),
    );

    process.exit(allPassed ? 0 : 1);
  } catch (error) {
    console.log(
      JSON.stringify(
        {
          connected: false,
          database: null,
          role: null,
          databaseMatch: false,
          roleMatch: false,
          canUsePublic: false,
          canCreatePublic: false,
          error: sanitizeError(error),
        },
        null,
        2,
      ),
    );
    process.exit(1);
  } finally {
    await prisma.$disconnect().catch(() => {});
  }
}

await main();
