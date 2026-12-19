"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  History,
  Loader2,
  LogIn,
  RotateCcw,
} from "lucide-react";
import { getAdminAuditLogs } from "@/lib/admin-api";
import { formatShortDateTime } from "@/lib/member-api";
import { cn } from "@/lib/utils";

interface AuditLogsPanelProps {
  isAuthenticated: boolean;
}

const PAGE_LIMIT = 15;

const ACTION_OPTIONS = [
  "ALL",
  "MEMBER_ACTIVATED",
  "MEMBER_SUSPENDED",
  "MEMBER_DEACTIVATED",
  "REGISTRATION_APPROVED",
  "REGISTRATION_REJECTED",
  "QR_ACTIVATED",
  "QR_DEACTIVATED",
  "SETTINGS_UPDATED",
] as const;

const ENTITY_OPTIONS = [
  "ALL",
  "MEMBER",
  "REGISTRATION",
  "PAYMENT",
  "QR_CODE",
  "SETTINGS",
  "USER",
] as const;

interface AuditLogEntry {
  id: string;
  createdAt: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
}

const SENSITIVE_KEY_PATTERN = /password|token|secret|hash|authorization|cookie|key/i;

function summarizeDetails(raw: unknown): string {
  if (!raw) {
    return "—";
  }
  if (typeof raw === "string") {
    return raw.trim() || "—";
  }
  if (typeof raw !== "object" || Array.isArray(raw)) {
    return String(raw);
  }

  const entries = Object.entries(raw as Record<string, unknown>)
    .filter(([key, val]) => !SENSITIVE_KEY_PATTERN.test(key) && val !== undefined)
    .map(([key, val]) => {
      const formattedVal =
        val === null
          ? "none"
          : typeof val === "object"
            ? JSON.stringify(val)
            : String(val);
      return `${key}: ${formattedVal}`;
    });

  return entries.length > 0 ? entries.join(" • ") : "No public change details";
}

function normalizeAuditLog(item: Record<string, unknown>, index: number): AuditLogEntry {
  const actor =
    item.actor && typeof item.actor === "object"
      ? (item.actor as Record<string, unknown>)
      : null;

  const actorEmail =
    (typeof item.actorEmail === "string" && item.actorEmail) ||
    (typeof actor?.email === "string" && actor.email) ||
    "System";

  const actorRole =
    (typeof item.actorRole === "string" && item.actorRole) ||
    (typeof actor?.role === "string" && actor.role) ||
    "—";

  const entityType =
    (typeof item.entityType === "string" && item.entityType) ||
    (typeof item.entity === "string" && item.entity) ||
    "—";

  const entityId =
    typeof item.entityId === "string" && item.entityId.trim() ? item.entityId.trim() : null;

  return {
    id: typeof item.id === "string" ? item.id : `audit-${index}`,
    createdAt: typeof item.createdAt === "string" ? item.createdAt : "",
    actorEmail,
    actorRole,
    action: typeof item.action === "string" ? item.action : "UNKNOWN",
    entityType,
    entityId,
    summary: summarizeDetails(item.details ?? item.metadata ?? item.summary ?? item.changes),
  };
}

function getActionBadgeClass(action: string): string {
  const upper = action.toUpperCase();
  if (upper.includes("APPROVED") || upper.includes("ACTIVATED")) {
    return "bg-[#E8F8EE] text-[#15803D]";
  }
  if (upper.includes("REJECTED") || upper.includes("DEACTIVATED") || upper.includes("SUSPENDED")) {
    return "bg-[#FEF2F2] text-[#B91C1C]";
  }
  if (upper.includes("SETTINGS")) {
    return "bg-[#FFF1E6] text-[#EA580C]";
  }
  return "bg-[#F3F4F6] text-[#374151]";
}

export function AuditLogsPanel({ isAuthenticated }: AuditLogsPanelProps) {
  const [actionFilter, setActionFilter] = useState<string>("ALL");
  const [entityFilter, setEntityFilter] = useState<string>("ALL");
  const [page, setPage] = useState<number>(1);
  const [entries, setEntries] = useState<AuditLogEntry[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    if (!isAuthenticated) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const payload = await getAdminAuditLogs({
        action: actionFilter !== "ALL" ? actionFilter : undefined,
        entityType: entityFilter !== "ALL" ? entityFilter : undefined,
        page,
        limit: PAGE_LIMIT,
      });

      const rawObj = payload as unknown as Record<string, unknown>;
      const rawItems = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.items)
          ? payload.items
          : Array.isArray(rawObj?.logs)
            ? rawObj.logs
            : [];

      const normalized = rawItems
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
        .map((item, index) => normalizeAuditLog(item, index));

      const pagination = payload?.pagination;

      const resolvedTotal =
        typeof pagination?.total === "number"
          ? pagination.total
          : typeof rawObj?.total === "number"
            ? rawObj.total
            : normalized.length;

      const resolvedTotalPages =
        typeof pagination?.totalPages === "number"
          ? Math.max(1, pagination.totalPages)
          : Math.max(1, Math.ceil(resolvedTotal / PAGE_LIMIT));

      setEntries(normalized);
      setTotal(resolvedTotal);
      setTotalPages(resolvedTotalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load audit logs.");
      setEntries([]);
      setTotal(0);
      setTotalPages(1);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, actionFilter, entityFilter, page]);

  useEffect(() => {
    if (!isAuthenticated) {
      setEntries([]);
      setError(null);
      setLoading(false);
      return;
    }
    void loadLogs();
  }, [isAuthenticated, loadLogs]);

  const hasFilters = actionFilter !== "ALL" || entityFilter !== "ALL";

  if (!isAuthenticated) {
    return (
      <section className="mt-5 rounded-[22px] border border-[#F1EDE8] bg-white p-8 shadow-[0_6px_24px_rgba(17,24,39,0.035)]">
        <div className="mx-auto flex max-w-md flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF3E8] text-[#F97316]">
            <History className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-[18px] font-extrabold text-[#111827]">
            Sign in as Super Admin
          </h2>
          <p className="mt-1.5 text-[13.5px] text-[#6B7280]">
            Log in with your Super Admin credentials to review administrative actions,
            approval history, QR state changes, and settings updates.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#F97316] px-6 text-[13px] font-semibold text-white shadow-[0_6px_14px_rgba(249,115,22,0.28)] transition-colors hover:bg-[#EA580C]"
          >
            <LogIn className="h-4 w-4" />
            <span>Go to Login</span>
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="mt-4 space-y-4 xl:mt-5 xl:space-y-5">
      <section className="rounded-[20px] border border-[#F1EDE8] bg-white p-4 shadow-[0_4px_18px_rgba(17,24,39,0.035)] xl:p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor="audit-action-filter"
              className="mb-1 block text-[11.5px] font-semibold text-[#4B5563]"
            >
              Action
            </label>
            <select
              id="audit-action-filter"
              value={actionFilter}
              onChange={(event) => {
                setActionFilter(event.target.value);
                setPage(1);
              }}
              className="h-9 w-full rounded-xl border border-[#EAE6E0] bg-white px-3 text-[12.5px] font-medium text-[#111827] focus:border-[#F97316] focus:outline-none"
            >
              {ACTION_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option === "ALL" ? "All Actions" : option.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="audit-entity-filter"
              className="mb-1 block text-[11.5px] font-semibold text-[#4B5563]"
            >
              Entity Type
            </label>
            <select
              id="audit-entity-filter"
              value={entityFilter}
              onChange={(event) => {
                setEntityFilter(event.target.value);
                setPage(1);
              }}
              className="h-9 w-full rounded-xl border border-[#EAE6E0] bg-white px-3 text-[12.5px] font-medium text-[#111827] focus:border-[#F97316] focus:outline-none"
            >
              {ENTITY_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option === "ALL" ? "All Entities" : option.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              disabled={!hasFilters}
              onClick={() => {
                setActionFilter("ALL");
                setEntityFilter("ALL");
                setPage(1);
              }}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 text-[12.5px] font-semibold text-[#374151] transition-colors hover:border-[#F97316]/50 hover:bg-[#FFF7ED] hover:text-[#EA580C] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Clear filters</span>
            </button>
          </div>
        </div>
      </section>

      <section className="rounded-[20px] border border-[#F1EDE8] bg-white p-4 shadow-[0_4px_18px_rgba(17,24,39,0.035)] xl:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[15px] font-bold text-[#111827] xl:text-[16px]">
            Audit Logs
          </h2>
          <span className="text-[12px] font-medium text-[#6B7280]">
            Showing {entries.length} of {total}
          </span>
        </div>

        {error ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] font-medium text-[#B91C1C]"
          >
            <span className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </span>
            <button
              type="button"
              onClick={() => void loadLogs()}
              className="rounded-lg bg-white px-3 py-1 text-[12px] font-semibold text-[#B91C1C] ring-1 ring-[#FECACA] hover:bg-[#FEE2E2]"
            >
              Retry
            </button>
          </div>
        ) : loading ? (
          <div className="flex flex-col items-center justify-center py-12 text-[#6B7280]">
            <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
            <span className="mt-2 text-[13px] font-medium">Loading audit logs...</span>
          </div>
        ) : entries.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#E5E7EB] bg-[#FAF9F7] px-6 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF3E8] text-[#F97316]">
              <History className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-[15px] font-bold text-[#111827]">
              No audit events found
            </h3>
            <p className="mt-1 max-w-sm text-[12.5px] text-[#6B7280]">
              {hasFilters
                ? "Try clearing your action or entity filters to see more activity."
                : "Administrative actions performed across the platform will be logged here."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] border-collapse text-left">
              <thead>
                <tr className="rounded-lg bg-[#F7F8FA] text-[12px] font-semibold text-[#374151]">
                  <th className="rounded-l-lg py-2.5 pl-3 pr-2">Timestamp</th>
                  <th className="px-2 py-2.5">Actor</th>
                  <th className="px-2 py-2.5">Action</th>
                  <th className="px-2 py-2.5">Entity</th>
                  <th className="rounded-r-lg py-2.5 pl-2 pr-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6] text-[12.5px] xl:text-[13px]">
                {entries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#FFFBF7]">
                    <td className="whitespace-nowrap py-3 pl-3 pr-2 text-[12px] text-[#6B7280]">
                      {entry.createdAt ? formatShortDateTime(entry.createdAt) : "—"}
                    </td>
                    <td className="px-2 py-3">
                      <div className="font-semibold text-[#111827]">{entry.actorEmail}</div>
                      <div className="text-[11px] font-medium text-[#6B7280]">
                        {entry.actorRole.replace(/_/g, " ")}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-2 py-3">
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                          getActionBadgeClass(entry.action)
                        )}
                      >
                        {entry.action.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="px-2 py-3">
                      <div className="font-medium text-[#374151]">
                        {entry.entityType.replace(/_/g, " ")}
                      </div>
                      {entry.entityId ? (
                        <div className="max-w-[140px] truncate font-mono text-[11px] text-[#6B7280]">
                          {entry.entityId}
                        </div>
                      ) : null}
                    </td>
                    <td className="max-w-[280px] truncate px-2 py-3 pl-2 pr-3 text-[#4B5563]" title={entry.summary}>
                      {entry.summary}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && entries.length > 0 ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#F3F4F6] pt-4">
            <span className="text-[12.5px] font-medium text-[#6B7280]">
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#E5E7EB] bg-white px-3 text-[12.5px] font-semibold text-[#374151] transition-colors hover:border-[#F97316]/50 hover:bg-[#FFF7ED] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#E5E7EB] bg-white px-3 text-[12.5px] font-semibold text-[#374151] transition-colors hover:border-[#F97316]/50 hover:bg-[#FFF7ED] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <span>Next</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
