"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Building2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  Loader2,
  LogIn,
  QrCode,
  RotateCcw,
  Search,
  ShieldAlert,
  Users,
  X,
} from "lucide-react";
import {
  AccountStatus,
  AdminMemberDetail,
  AdminMemberListItem,
  AdminMembersResponse,
  ApplicationStatus,
  PaymentStatus,
  formatAdminDate,
  formatAdminDateTime,
  formatInr,
  getAdminMemberDetail,
  getAdminMembers,
  getSafeExternalUrl,
  updateAdminMemberStatus,
} from "@/lib/admin-api";
import { cn } from "@/lib/utils";

interface MembersPanelProps {
  isAuthenticated: boolean;
}

const PAGE_LIMIT = 10;

function resolveAccountStatus(member: {
  user: { accountStatus?: AccountStatus; isActive: boolean };
}): AccountStatus {
  if (member.user.accountStatus) {
    return member.user.accountStatus;
  }
  return member.user.isActive ? "ACTIVE" : "DEACTIVATED";
}

function AccountStatusBadge({ status }: { status: AccountStatus }) {
  if (status === "ACTIVE") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F8EE] px-2.5 py-0.5 text-xs font-medium text-[#15803D]">
        <span className="h-1.5 w-1.5 rounded-full bg-[#15803D]" />
        Active
      </span>
    );
  }
  if (status === "SUSPENDED") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-medium text-[#B45309]">
        <span className="h-1.5 w-1.5 rounded-full bg-[#B45309]" />
        Suspended
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-xs font-medium text-[#B91C1C]">
      <span className="h-1.5 w-1.5 rounded-full bg-[#B91C1C]" />
      Deactivated
    </span>
  );
}

function PaymentStatusBadge({ status }: { status: PaymentStatus | null | undefined }) {
  if (!status) {
    return (
      <span className="inline-flex items-center rounded-full bg-[#F5F3F0] px-2.5 py-0.5 text-xs font-medium text-[#6B7280]">
        No Payment
      </span>
    );
  }
  if (status === "VERIFIED") {
    return (
      <span className="inline-flex items-center rounded-full bg-[#E8F8EE] px-2.5 py-0.5 text-xs font-medium text-[#15803D]">
        Verified
      </span>
    );
  }
  if (status === "REJECTED") {
    return (
      <span className="inline-flex items-center rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-xs font-medium text-[#B91C1C]">
        Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-medium text-[#B45309]">
      Pending
    </span>
  );
}

function ApplicationStatusLabel(status: ApplicationStatus): string {
  switch (status) {
    case "APPROVED":
      return "Approved";
    case "PAYMENT_SUBMITTED":
      return "Payment Submitted";
    case "PENDING_PAYMENT":
      return "Pending Payment";
    case "REJECTED":
      return "Rejected";
    default:
      return status;
  }
}

export function MembersPanel({ isAuthenticated }: MembersPanelProps) {
  const [search, setSearch] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<AccountStatus | "">("");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<PaymentStatus | "">("");
  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");
  const [page, setPage] = useState<number>(1);

  const [data, setData] = useState<AdminMembersResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminMemberDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [statusModalMember, setStatusModalMember] = useState<AdminMemberListItem | null>(null);
  const [nextStatus, setNextStatus] = useState<AccountStatus>("ACTIVE");
  const [statusReason, setStatusReason] = useState<string>("");
  const [statusSubmitting, setStatusSubmitting] = useState<boolean>(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const fetchMembers = useCallback(async () => {
    if (!isAuthenticated) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await getAdminMembers({
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        paymentStatus: paymentStatusFilter || undefined,
        from: fromDate || undefined,
        to: toDate || undefined,
        page,
        limit: PAGE_LIMIT,
      });
      setData(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load members.");
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, search, statusFilter, paymentStatusFilter, fromDate, toDate, page]);

  useEffect(() => {
    void fetchMembers();
  }, [fetchMembers]);

  const openDetailModal = useCallback(async (memberId: string) => {
    setSelectedMemberId(memberId);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(true);
    try {
      const response = await getAdminMemberDetail(memberId);
      setDetail(response);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : "Failed to load member details.");
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const closeDetailModal = () => {
    setSelectedMemberId(null);
    setDetail(null);
    setDetailError(null);
  };

  const openStatusModal = (member: AdminMemberListItem) => {
    const current = resolveAccountStatus(member);
    setStatusModalMember(member);
    setNextStatus(current === "ACTIVE" ? "SUSPENDED" : "ACTIVE");
    setStatusReason("");
    setStatusError(null);
  };

  const closeStatusModal = () => {
    setStatusModalMember(null);
    setStatusReason("");
    setStatusError(null);
  };

  const handleStatusSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusModalMember) {
      return;
    }
    const trimmedReason = statusReason.trim();
    if (trimmedReason.length < 3) {
      setStatusError("Please enter a reason (at least 3 characters).");
      return;
    }

    setStatusSubmitting(true);
    setStatusError(null);
    try {
      const updated = await updateAdminMemberStatus(statusModalMember.id, {
        status: nextStatus,
        reason: trimmedReason,
      });
      if (detail && detail.id === updated.id) {
        setDetail(updated);
      }
      closeStatusModal();
      await fetchMembers();
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : "Failed to update account status.");
    } finally {
      setStatusSubmitting(false);
    }
  };

  const handleResetFilters = () => {
    setSearch("");
    setStatusFilter("");
    setPaymentStatusFilter("");
    setFromDate("");
    setToDate("");
    setPage(1);
  };

  if (!isAuthenticated) {
    return (
      <div className="rounded-[18px] border border-[#F1EDE8] bg-white p-10 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FFF7ED] text-[#F97316]">
          <LogIn className="h-5 w-5" />
        </div>
        <h3 className="mt-4 text-lg font-semibold text-[#1A1A1A]">Sign in as Super Admin</h3>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-[#6B7280]">
          Authenticate with your Super Admin account to view registered members, inspect payment
          history, and manage account statuses.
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
  const hasActiveFilters = Boolean(
    search.trim() || statusFilter || paymentStatusFilter || fromDate || toDate
  );

  return (
    <div className="space-y-5">
      <div className="rounded-[18px] border border-[#F1EDE8] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#1A1A1A]">Members Directory</h2>
            <p className="text-sm text-[#6B7280]">
              Search businesses, verify payment state, inspect QR scans, and manage account access.
            </p>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 self-start rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] px-3 py-1.5 text-xs font-medium text-[#4B5563] transition hover:bg-[#F1EDE8]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear filters
            </button>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, email, or business..."
              className="w-full rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] py-2 pl-9 pr-3 text-sm text-[#1A1A1A] outline-none transition placeholder:text-[#9CA3AF] focus:border-[#F97316] focus:bg-white"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as AccountStatus | "");
              setPage(1);
            }}
            aria-label="Filter by account status"
            className="rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] px-3 py-2 text-sm text-[#1A1A1A] outline-none transition focus:border-[#F97316] focus:bg-white"
          >
            <option value="">All Account Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="DEACTIVATED">Deactivated</option>
          </select>

          <select
            value={paymentStatusFilter}
            onChange={(e) => {
              setPaymentStatusFilter(e.target.value as PaymentStatus | "");
              setPage(1);
            }}
            aria-label="Filter by payment status"
            className="rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] px-3 py-2 text-sm text-[#1A1A1A] outline-none transition focus:border-[#F97316] focus:bg-white"
          >
            <option value="">All Payment Statuses</option>
            <option value="VERIFIED">Verified</option>
            <option value="PENDING">Pending</option>
            <option value="REJECTED">Rejected</option>
          </select>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              aria-label="Joined from date"
              className="rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] px-2.5 py-2 text-xs text-[#1A1A1A] outline-none transition focus:border-[#F97316] focus:bg-white"
            />
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              aria-label="Joined to date"
              className="rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] px-2.5 py-2 text-xs text-[#1A1A1A] outline-none transition focus:border-[#F97316] focus:bg-white"
            />
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-[18px] border border-[#F1EDE8] bg-white shadow-sm">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 text-[#6B7280]">
            <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
            <p className="mt-2.5 text-sm">Loading members...</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FEE2E2] text-[#B91C1C]">
              <AlertCircle className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-medium text-[#1A1A1A]">{error}</p>
            <button
              type="button"
              onClick={() => void fetchMembers()}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#F97316] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#EA580C]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FAF9F7] text-[#9CA3AF]">
              <Users className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-medium text-[#1A1A1A]">No members found</p>
            <p className="mt-1 text-xs text-[#6B7280]">
              {hasActiveFilters
                ? "Try adjusting your search or filter criteria."
                : "Registered business members will appear here once submitted."}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="border-b border-[#F1EDE8] bg-[#FAF9F7] text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
                  <tr>
                    <th className="px-5 py-3.5">Business</th>
                    <th className="px-5 py-3.5">Owner / Email</th>
                    <th className="px-5 py-3.5">Account Status</th>
                    <th className="px-5 py-3.5">Payment Status</th>
                    <th className="px-5 py-3.5">QR Status & Scans</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EDE8]">
                  {items.map((member) => {
                    const accountStatus = resolveAccountStatus(member);
                    return (
                      <tr key={member.id} className="transition hover:bg-[#FAF9F7]/70">
                        <td className="px-5 py-4">
                          <div className="font-medium text-[#1A1A1A]">{member.businessName}</div>
                          <div className="mt-0.5 text-xs text-[#6B7280]">
                            {member.category || "General"} · Joined {formatAdminDate(member.createdAt)}
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <div className="font-medium text-[#1A1A1A]">
                            {member.ownerName || "—"}
                          </div>
                          <div className="mt-0.5 text-xs text-[#6B7280]">{member.user.email}</div>
                        </td>
                        <td className="px-5 py-4">
                          <AccountStatusBadge status={accountStatus} />
                        </td>
                        <td className="px-5 py-4">
                          <PaymentStatusBadge status={member.latestPayment?.status} />
                          {member.latestPayment && (
                            <div className="mt-0.5 text-xs text-[#6B7280]">
                              {formatInr(member.latestPayment.amountInr)}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          {member.qrCode ? (
                            <div className="flex flex-col gap-0.5">
                              <span
                                className={cn(
                                  "inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
                                  member.qrCode.isActive
                                    ? "bg-[#E8F8EE] text-[#15803D]"
                                    : "bg-[#FEE2E2] text-[#B91C1C]"
                                )}
                              >
                                <QrCode className="h-3 w-3" />
                                {member.qrCode.isActive ? "Active" : "Inactive"}
                              </span>
                              <span className="text-xs text-[#6B7280]">
                                {member.qrCode.scanCount.toLocaleString("en-IN")} scans
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs text-[#9CA3AF]">Not generated</span>
                          )}
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => void openDetailModal(member.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E0D8] bg-white px-2.5 py-1.5 text-xs font-medium text-[#374151] transition hover:border-[#F97316] hover:text-[#EA580C]"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => openStatusModal(member)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#FFF7ED] px-2.5 py-1.5 text-xs font-medium text-[#EA580C] transition hover:bg-[#FFEDD5]"
                            >
                              <ShieldAlert className="h-3.5 w-3.5" />
                              Manage Status
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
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

      {/* Detail Modal */}
      {selectedMemberId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Member details"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[18px] border border-[#F1EDE8] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#F1EDE8] pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF7ED] text-[#F97316]">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-[#1A1A1A]">
                    {detail?.businessName || "Member Profile"}
                  </h3>
                  <p className="text-xs text-[#6B7280]">
                    {detail?.user.email || "Loading account details..."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeDetailModal}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-[#6B7280] transition hover:bg-[#FAF9F7] hover:text-[#1A1A1A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {detailLoading ? (
              <div className="flex flex-col items-center justify-center py-12 text-[#6B7280]">
                <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
                <p className="mt-2 text-sm">Loading member details...</p>
              </div>
            ) : detailError ? (
              <div className="py-10 text-center">
                <p className="text-sm text-[#B91C1C]">{detailError}</p>
                <button
                  type="button"
                  onClick={() => void openDetailModal(selectedMemberId)}
                  className="mt-3 rounded-lg bg-[#F97316] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#EA580C]"
                >
                  Retry
                </button>
              </div>
            ) : detail ? (
              <div className="mt-5 space-y-5">
                <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[#F1EDE8] bg-[#FAF9F7] p-4 sm:grid-cols-2">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-[#6B7280]">
                      Owner Name
                    </div>
                    <div className="mt-0.5 text-sm font-medium text-[#1A1A1A]">
                      {detail.ownerName || "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-[#6B7280]">
                      Mobile
                    </div>
                    <div className="mt-0.5 text-sm font-medium text-[#1A1A1A]">
                      {detail.mobile || "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-[#6B7280]">
                      Category
                    </div>
                    <div className="mt-0.5 text-sm text-[#1A1A1A]">{detail.category || "—"}</div>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-[#6B7280]">
                      Application Status
                    </div>
                    <div className="mt-0.5 text-sm text-[#1A1A1A]">
                      {ApplicationStatusLabel(detail.applicationStatus)}
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-[#6B7280]">
                      Address
                    </div>
                    <div className="mt-0.5 text-sm text-[#1A1A1A]">{detail.address || "—"}</div>
                  </div>
                </div>

                {/* Account Status History */}
                <div className="rounded-2xl border border-[#F1EDE8] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
                      Account Status
                    </span>
                    <AccountStatusBadge status={resolveAccountStatus(detail)} />
                  </div>
                  <div className="mt-2 space-y-1 text-xs text-[#4B5563]">
                    <div>
                      <span className="font-medium text-[#1A1A1A]">Status Reason:</span>{" "}
                      {detail.user.statusReason || "No status change reason recorded."}
                    </div>
                    <div>
                      <span className="font-medium text-[#1A1A1A]">Last Status Change:</span>{" "}
                      {formatAdminDateTime(detail.user.statusChangedAt)}
                    </div>
                  </div>
                </div>

                {/* QR Code Info */}
                <div className="rounded-2xl border border-[#F1EDE8] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
                      Permanent QR Code
                    </span>
                    {detail.qrCode ? (
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-xs font-medium",
                          detail.qrCode.isActive
                            ? "bg-[#E8F8EE] text-[#15803D]"
                            : "bg-[#FEE2E2] text-[#B91C1C]"
                        )}
                      >
                        {detail.qrCode.isActive ? "Active" : "Inactive"}
                      </span>
                    ) : null}
                  </div>
                  {detail.qrCode ? (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                      <div>
                        <div className="font-mono text-xs font-semibold text-[#1A1A1A]">
                          {detail.qrCode.uniqueCode}
                        </div>
                        <div className="text-xs text-[#6B7280]">
                          {detail.qrCode.scanCount.toLocaleString("en-IN")} total scans · Created{" "}
                          {formatAdminDate(detail.qrCode.createdAt)}
                        </div>
                      </div>
                      <Link
                        href={`/q/${encodeURIComponent(detail.qrCode.uniqueCode)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E5E0D8] px-2.5 py-1 text-xs font-medium text-[#EA580C] hover:bg-[#FFF7ED]"
                      >
                        Open /q/{detail.qrCode.uniqueCode}
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-[#6B7280]">No QR code generated yet.</p>
                  )}
                </div>

                {/* Payment History */}
                <div>
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
                    Payment History ({detail.payments.length})
                  </h4>
                  {detail.payments.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-[#E5E0D8] p-4 text-center text-xs text-[#6B7280]">
                      No payment records submitted.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {detail.payments.map((payment) => {
                        const safeProof = getSafeExternalUrl(payment.proofUrl);
                        return (
                          <div
                            key={payment.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F1EDE8] bg-[#FAF9F7] px-3.5 py-3 text-xs"
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-[#1A1A1A]">
                                  {formatInr(payment.amountInr)}
                                </span>
                                <PaymentStatusBadge status={payment.status} />
                              </div>
                              <div className="mt-1 text-[#6B7280]">
                                Ref: <span className="font-mono">{payment.transactionRef || "—"}</span>{" "}
                                · {formatAdminDateTime(payment.submittedAt)}
                              </div>
                            </div>
                            {safeProof && (
                              <a
                                href={safeProof}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-[#EA580C] hover:underline"
                              >
                                View Proof
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-2 border-t border-[#F1EDE8] pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      const memberRef = detail;
                      closeDetailModal();
                      openStatusModal(memberRef);
                    }}
                    className="rounded-xl bg-[#F97316] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#EA580C]"
                  >
                    Manage Status
                  </button>
                  <button
                    type="button"
                    onClick={closeDetailModal}
                    className="rounded-xl border border-[#E5E0D8] px-4 py-2 text-xs font-medium text-[#374151] transition hover:bg-[#FAF9F7]"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Status Change Modal */}
      {statusModalMember && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Manage member account status"
        >
          <form
            onSubmit={handleStatusSubmit}
            className="w-full max-w-md rounded-[18px] border border-[#F1EDE8] bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-[#1A1A1A]">Manage Account Status</h3>
                <p className="mt-0.5 text-xs text-[#6B7280]">
                  {statusModalMember.businessName} ({statusModalMember.user.email})
                </p>
              </div>
              <button
                type="button"
                onClick={closeStatusModal}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#FAF9F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="member-next-status"
                  className="block text-xs font-semibold text-[#374151]"
                >
                  New Account Status
                </label>
                <select
                  id="member-next-status"
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as AccountStatus)}
                  className="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] px-3 py-2 text-sm text-[#1A1A1A] outline-none focus:border-[#F97316] focus:bg-white"
                >
                  <option value="ACTIVE">Active (Restore Access)</option>
                  <option value="SUSPENDED">Suspended (Temporary Hold)</option>
                  <option value="DEACTIVATED">Deactivated (Revoke Access)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="member-status-reason"
                  className="block text-xs font-semibold text-[#374151]"
                >
                  Reason <span className="text-[#B91C1C]">*</span>
                </label>
                <textarea
                  id="member-status-reason"
                  rows={3}
                  value={statusReason}
                  onChange={(e) => {
                    setStatusReason(e.target.value);
                    if (statusError) {
                      setStatusError(null);
                    }
                  }}
                  placeholder="Provide an audit reason (minimum 3 characters)..."
                  className="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] px-3 py-2 text-sm text-[#1A1A1A] outline-none placeholder:text-[#9CA3AF] focus:border-[#F97316] focus:bg-white"
                />
                <p className="mt-1 text-[11px] text-[#6B7280]">
                  Required for audit logs and displayed in the member status history.
                </p>
              </div>

              {statusError && (
                <div className="rounded-xl bg-[#FEE2E2] px-3 py-2 text-xs font-medium text-[#B91C1C]">
                  {statusError}
                </div>
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeStatusModal}
                disabled={statusSubmitting}
                className="rounded-xl border border-[#E5E0D8] px-4 py-2 text-xs font-medium text-[#374151] transition hover:bg-[#FAF9F7]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={statusSubmitting || statusReason.trim().length < 3}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#F97316] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#EA580C] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {statusSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Status
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
