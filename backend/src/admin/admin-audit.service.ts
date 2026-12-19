import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export type AuditDbClient = PrismaService | Prisma.TransactionClient;

export interface RecordAuditInput {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  details?: Record<string, unknown> | null;
}

const SENSITIVE_KEY_PATTERN = /password|secret|token|jwt/i;

function sanitizeJsonValue(value: unknown, seen = new WeakSet<object>()): Prisma.InputJsonValue | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (typeof value !== 'object') {
    return String(value);
  }

  if (seen.has(value)) {
    return '[Circular]';
  }
  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJsonValue(item, seen));
  }

  const sanitized: Record<string, Prisma.InputJsonValue | null> = {};
  for (const [key, entryValue] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      continue;
    }
    if (entryValue === undefined) {
      continue;
    }
    sanitized[key] = sanitizeJsonValue(entryValue, seen);
  }
  return sanitized;
}

@Injectable()
export class AdminAuditService {
  async record(db: AuditDbClient, input: RecordAuditInput): Promise<void> {
    const sanitizedDetails =
      input.details === undefined || input.details === null
        ? Prisma.JsonNull
        : ((sanitizeJsonValue(input.details) as Prisma.InputJsonObject | null) ??
          Prisma.JsonNull);

    await db.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        details: sanitizedDetails,
      },
    });
  }
}
