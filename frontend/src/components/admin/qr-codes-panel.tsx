"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
  LogIn,
  Power,
  QrCode,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import {
  AdminQrCodeItem,
  AdminQrCodesResponse,
  formatAdminDate,
  getAdminQrCodes,
  updateAdminQrCodeStatus,
} from "@/lib/admin-api";
import { cn } from "@/lib/utils";

interface QrCodesPanelProps {
  isAuthenticated: boolean;
}

const PAGE_LIMIT = 10;

export function QrCodesPanel({ isAuthenticated }: QrCodesPanelProps) {
  const [search, setSearch] = useState<string>("");
  const [activeFilter, setActiveFilter] = useState<"" | "true" | "false">("");
  const [page, setPage] = useState<number>(1);

  const [data, setData] = useState<AdminQrCodesResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [targetQr, setTargetQr] = useState<AdminQrCodeItem | null>(null);
  const [reason, setReason] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const fetchQrCodes = useCallback(async () => {
    if (!isAuthenticated) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await getAdminQrCodes({
        search: search.trim() || undefined,
        isActive: activeFilter || undefined,
        page,
        limit: PAGE_LIMIT,
      });
      setData(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load QR codes.");
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, search, activeFilter, page]);

  useEffect(() => {
    void fetchQrCodes();
  }, [fetchQrCodes]);

  const openToggleModal = (item: AdminQrCodeItem) => {
    setTargetQr(item);
    setReason("");
    setSubmitError(null);
  };

  const closeToggleModal = () => {
    setTargetQr(null);
    setReason("");
    setSubmitError(null);
  };

  const handleConfirmToggle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetQr) {
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      await updateAdminQrCodeStatus(targetQr.id, {
        isActive: !targetQr.isActive,
        reason: reason.trim() || undefined,
      });
      closeToggleModal();
      await fetchQrCodes();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to update QR code status.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="rounded-[18px] border border-[#F1EDE8] bg-white p-10 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FFF7ED] text-[#F97316]">
          <LogIn className="h-5 w-5" />
        </div>
        <h3 className="mt-4 text-lg font-semibold text-[#1A1A1A]">Sign in as Super Admin</h3>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-[#6B7280]">
          Sign in with your Super Admin account to monitor permanent QR codes, scan analytics, and
          activation state across all businesses.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#F97316] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#EA580C]"
        >
          <LogIn className="h-4 w-4" />
          Go to Sign In
        </Link>
      </div>
    );
  }

  const items = data?.items ?? [];
  const pagination = data?.pagination ?? { page: 1, limit: PAGE_LIMIT, total: 0, totalPages: 1 };
  const hasFilters = Boolean(search.trim() || activeFilter);

  return (
    <div className="space-y-5">
      <div className="rounded-[18px] border border-[#F1EDE8] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#1A1A1A]">Permanent QR Codes</h2>
            <p className="text-sm text-[#6B7280]">
              QR codes are permanent and never regenerated or deleted. You may activate or
              deactivate access as needed.
            </p>
          </div>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setActiveFilter("");
                setPage(1);
              }}
              className="inline-flex items-center gap-1.5 self-start rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] px-3 py-1.5 text-xs font-medium text-[#4B5563] transition hover:bg-[#F1EDE8]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear filters
            </button>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search business, email, or unique QR code..."
              className="w-full rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] py-2 pl-9 pr-3 text-sm text-[#1A1A1A] outline-none placeholder:text-[#9CA3AF] focus:border-[#F97316] focus:bg-white"
            />
          </div>

          <select
            value={activeFilter}
            onChange={(e) => {
              setActiveFilter(e.target.value as "" | "true" | "false");
              setPage(1);
            }}
            aria-label="Filter QR codes by status"
            className="rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] px-3 py-2 text-sm text-[#1A1A1A] outline-none focus:border-[#F97316] focus:bg-white sm:w-48"
          >
            <option value="">All QR Statuses</option>
            <option value="true">Active Only</option>
            <option value="false">Inactive Only</option>
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-[18px] border border-[#F1EDE8] bg-white shadow-sm">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 text-[#6B7280]">
            <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
            <p className="mt-2.5 text-sm">Loading QR codes...</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FEE2E2] text-[#B91C1C]">
              <AlertCircle className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-medium text-[#1A1A1A]">{error}</p>
            <button
              type="button"
              onClick={() => void fetchQrCodes()}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#F97316] px-4 py-2 text-xs font-medium text-white hover:bg-[#EA580C]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FAF9F7] text-[#9CA3AF]">
              <QrCode className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-medium text-[#1A1A1A]">No QR codes found</p>
            <p className="mt-1 text-xs text-[#6B7280]">
              {hasFilters
                ? "Try adjusting your search or status filter."
                : "Approved members will receive permanent QR codes here."}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="border-b border-[#F1EDE8] bg-[#FAF9F7] text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
                  <tr>
                    <th className="px-5 py-3.5">Permanent QR URL</th>
                    <th className="px-5 py-3.5">Business / Member</th>
                    <th className="px-5 py-3.5">Created</th>
                    <th className="px-5 py-3.5">Scans</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EDE8]">
                  {items.map((qr) => (
                    <tr key={qr.id} className="transition hover:bg-[#FAF9F7]/70">
                      <td className="px-5 py-4">
                        <Link
                          href={`/q/${encodeURIComponent(qr.uniqueCode)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#EA580C] hover:underline"
                        >
                          <QrCode className="h-3.5 w-3.5 shrink-0" />
                          /q/{qr.uniqueCode}
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </Link>
                      </td>
                      <td className="px-5 py-4">
                        <div className="font-medium text-[#1A1A1A]">
                          {qr.member.businessName}
                        </div>
                        <div className="mt-0.5 text-xs text-[#6B7280]">
                          {qr.member.ownerName || "Owner"} · {qr.member.user.email}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-xs text-[#6B7280]">
                        {formatAdminDate(qr.createdAt)}
                      </td>
                      <td className="px-5 py-4 font-semibold text-[#1A1A1A]">
                        {qr.scanCount.toLocaleString("en-IN")}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
                            qr.isActive
                              ? "bg-[#E8F8EE] text-[#15803D]"
                              : "bg-[#FEE2E2] text-[#B91C1C]"
                          )}
                        >
                          <span
                            className={cn(
                              "h-1.5 w-1.5 rounded-full",
                              qr.isActive ? "bg-[#15803D]" : "bg-[#B91C1C]"
                            )}
                          />
                          {qr.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => openToggleModal(qr)}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition",
                            qr.isActive
                              ? "border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]"
                              : "border border-[#BBF7D0] bg-[#E8F8EE] text-[#15803D] hover:bg-[#DCFCE7]"
                          )}
                        >
                          <Power className="h-3.5 w-3.5" />
                          {qr.isActive ? "Deactivate" : "Activate"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col items-center justify-between gap-3 border-t border-[#F1EDE8] px-5 py-3.5 text-xs text-[#6B7280] sm:flex-row">
              <span>
                Showing page <strong className="text-[#1A1A1A]">{pagination.page}</strong> of{" "}
                <strong className="text-[#1A1A1A]">{Math.max(1, pagination.totalPages)}</strong> (
                {pagination.total} total)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5E0D8] bg-white px-2.5 py-1.5 font-medium text-[#374151] transition hover:bg-[#FAF9F7] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5E0D8] bg-white px-2.5 py-1.5 font-medium text-[#374151] transition hover:bg-[#FAF9F7] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Confirmation Modal */}
      {targetQr && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm QR status change"
        >
          <form
            onSubmit={handleConfirmToggle}
            className="w-full max-w-md rounded-[18px] border border-[#F1EDE8] bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-[#1A1A1A]">
                  {targetQr.isActive ? "Deactivate QR Code?" : "Activate QR Code?"}
                </h3>
                <p className="mt-0.5 text-xs text-[#6B7280]">
                  {targetQr.member.businessName} ·{" "}
                  <span className="font-mono">/q/{targetQr.uniqueCode}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={closeToggleModal}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#FAF9F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-[#4B5563]">
              {targetQr.isActive
                ? "Customers scanning this permanent QR code will temporarily be unable to view the business page until it is reactivated. The QR link itself is preserved."
                : "Scanning this permanent QR code will immediately resume routing customers to the live business page."}
            </p>

            <div className="mt-4">
              <label
                htmlFor="qr-status-reason"
                className="block text-xs font-semibold text-[#374151]"
              >
                Reason (optional)
              </label>
              <textarea
                id="qr-status-reason"
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Add an optional note for the audit trail..."
                className="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] px-3 py-2 text-sm text-[#1A1A1A] outline-none placeholder:text-[#9CA3AF] focus:border-[#F97316] focus:bg-white"
              />
            </div>

            {submitError && (
              <div className="mt-3 rounded-xl bg-[#FEE2E2] px-3 py-2 text-xs font-medium text-[#B91C1C]">
                {submitError}
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={closeToggleModal}
                className="rounded-xl border border-[#E5E0D8] px-4 py-2 text-xs font-medium text-[#374151] transition hover:bg-[#FAF9F7]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium text-white transition disabled:opacity-50",
                  targetQr.isActive
                    ? "bg-[#B91C1C] hover:bg-[#991B1B]"
                    : "bg-[#15803D] hover:bg-[#166534]"
                )}
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {targetQr.isActive ? "Confirm Deactivate" : "Confirm Activate"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
