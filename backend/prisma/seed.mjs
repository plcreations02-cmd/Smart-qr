import { PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';

const REQUIRED_DB_NAME = 'plcreations_smartqr';
const REQUIRED_DB_ROLE = 'smartqr_app';
const FORBIDDEN_DB_ROLES = new Set(['postgres', 'root', 'superuser']);
const VALID_ROLE_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

async function main() {
  const email = (process.env.SUPER_ADMIN_EMAIL || '').trim().toLowerCase();
  const username = (process.env.SUPER_ADMIN_USERNAME || '').trim().toLowerCase() || null;
  const password = process.env.SUPER_ADMIN_PASSWORD || '';

  if (!email || !password) {
    console.log(
      'Skipping Super Admin seed: SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD are not both set.',
    );
    return;
  }

  if (password.length < 8) {
    throw new Error('SUPER_ADMIN_PASSWORD must be at least 8 characters long.');
  }

  const expectedDbName = (process.env.EXPECTED_DB_NAME || REQUIRED_DB_NAME).trim();
  const expectedDbRole = (process.env.EXPECTED_DB_ROLE || REQUIRED_DB_ROLE).trim();

  if (expectedDbName !== REQUIRED_DB_NAME) {
    throw new Error(
      `Refusing to seed: EXPECTED_DB_NAME must be "${REQUIRED_DB_NAME}".`,
    );
  }
  if (!VALID_ROLE_PATTERN.test(expectedDbRole) || FORBIDDEN_DB_ROLES.has(expectedDbRole.toLowerCase())) {
    throw new Error(
      `Refusing to seed: EXPECTED_DB_ROLE "${expectedDbRole}" is invalid or privileged.`,
    );
  }

  const prisma = new PrismaClient();
  try {
    const rows = await prisma.$queryRaw`
      SELECT
        current_database() AS database_name,
        session_user AS session_role,
        current_user AS current_role
    `;
    const row = rows[0];
    const sessionRole = String(row?.session_role ?? '');
    const currentRole = String(row?.current_role ?? '');
    const isAllowedCurrentRole =
      !FORBIDDEN_DB_ROLES.has(currentRole.toLowerCase()) &&
      (currentRole === expectedDbRole || currentRole === REQUIRED_DB_ROLE);
    if (
      row?.database_name !== expectedDbName ||
      sessionRole !== expectedDbRole ||
      !isAllowedCurrentRole
    ) {
      throw new Error(
        `Refusing to seed: connected to database "${row?.database_name ?? 'unknown'}" (sessionRole="${sessionRole || 'unknown'}", currentRole="${currentRole || 'unknown'}") — expected database "${expectedDbName}" with sessionRole="${expectedDbRole}".`,
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const admin = await prisma.user.upsert({
      where: { email },
      update: {
        ...(username ? { username } : {}),
        passwordHash,
        role: UserRole.SUPER_ADMIN,
        isActive: true,
        accountStatus: 'ACTIVE',
      },
      create: {
        email,
        ...(username ? { username } : {}),
        passwordHash,
        role: UserRole.SUPER_ADMIN,
        isActive: true,
        accountStatus: 'ACTIVE',
      },
      select: {
        id: true,
        email: true,
        username: true,
        role: true,
        isActive: true,
      },
    });

    console.log(
      `Seeded Super Admin account: ${admin.email} (username=${admin.username ?? 'none'}, id=${admin.id}, role=${admin.role})`,
    );
  } finally {
    await prisma.$disconnect().catch(() => {});
  }
}

await main();
