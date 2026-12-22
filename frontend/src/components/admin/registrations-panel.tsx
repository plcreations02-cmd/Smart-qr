"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  ExternalLink,
  Eye,
  FileText,
  IndianRupee,
  Loader2,
  LogIn,
  RotateCcw,
  Search,
  X,
  XCircle,
} from "lucide-react";
import {
  AdminPaymentsResponse,
  AdminPaymentsSummary,
  AdminRegistrationDetail,
  AdminRegistrationListItem,
  ApplicationStatus,
  PaymentStatus,
  RegistrationDecision,
  decideAdminRegistration,
  decideAdminRegistrationStatus,
  formatAdminDate,
  formatAdminDateTime,
  formatInr,
  getAdminPayments,
  getAdminRegistrationDetail,
  getAdminRegistrations,
  getSafeExternalUrl,
} from "@/lib/admin-api";
import { cn } from "@/lib/utils";

interface RegistrationsPanelProps {
  isAuthenticated: boolean;
  initialView?: "registrations" | "payments" | "approvals";
}

type PanelView = "registrations" | "payments";

const PAGE_LIMIT = 10;

function ApplicationBadge({ status }: { status: ApplicationStatus }) {
  if (status === "APPROVED") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F8EE] px-2.5 py-0.5 text-xs font-medium text-[#15803D]">
        Approved
      </span>
    );
  }
  if (status === "REJECTED") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-xs font-medium text-[#B91C1C]">
        Rejected
      </span>
    );
  }
  if (status === "PAYMENT_SUBMITTED") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF7ED] px-2.5 py-0.5 text-xs font-medium text-[#EA580C]">
        Payment Submitted
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-medium text-[#B45309]">
      Pending Payment
    </span>
  );
}

function PaymentBadge({ status }: { status: PaymentStatus | null | undefined }) {
  if (!status) {
    return (
      <span className="inline-flex items-center rounded-full bg-[#F5F3F0] px-2.5 py-0.5 text-xs font-medium text-[#6B7280]">
        Unpaid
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

export function RegistrationsPanel({
  isAuthenticated,
  initialView = "registrations",
}: RegistrationsPanelProps) {
  const [view, setView] = useState<PanelView>(
    initialView === "payments" ? "payments" : "registrations"
  );
  const [search, setSearch] = useState<string>("");
  const [regStatusFilter, setRegStatusFilter] = useState<ApplicationStatus | "">(
    initialView === "approvals" ? "PAYMENT_SUBMITTED" : ""
  );
  const [payStatusFilter, setPayStatusFilter] = useState<PaymentStatus | "">("");
  const [payPage, setPayPage] = useState<number>(1);

  const [registrations, setRegistrations] = useState<AdminRegistrationListItem[]>([]);
  const [regLoading, setRegLoading] = useState<boolean>(false);
  const [regError, setRegError] = useState<string | null>(null);

  const [paymentsData, setPaymentsData] = useState<AdminPaymentsResponse | null>(null);
  const [summary, setSummary] = useState<AdminPaymentsSummary | null>(null);
  const [payLoading, setPayLoading] = useState<boolean>(false);
  const [payError, setPayError] = useState<string | null>(null);

  const [selectedRegId, setSelectedRegId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminRegistrationDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [decisionNote, setDecisionNote] = useState<string>("");
  const [manualTxRef, setManualTxRef] = useState<string>("");
  const [manualMethod, setManualMethod] = useState<
    "UPI" | "CASH" | "NEFT" | "IMPS" | "BANK_TRANSFER"
  >("UPI");
  const [confirmDecision, setConfirmDecision] = useState<RegistrationDecision | null>(null);
  const [decisionSubmitting, setDecisionSubmitting] = useState<boolean>(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [regActionSubmitting, setRegActionSubmitting] = useState<RegistrationDecision | null>(null);
  const [regActionBanner, setRegActionBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    setView(initialView === "payments" ? "payments" : "registrations");
    if (initialView === "approvals") {
      setRegStatusFilter("PAYMENT_SUBMITTED");
    }
  }, [initialView]);

  const fetchSummaryAndPayments = useCallback(async () => {
    if (!isAuthenticated) {
      return;
    }
    setPayLoading(true);
    setPayError(null);
    try {
      const response = await getAdminPayments({
        search: view === "payments" ? search.trim() || undefined : undefined,
        status: view === "payments" ? payStatusFilter || undefined : undefined,
        page: view === "payments" ? payPage : 1,
        limit: PAGE_LIMIT,
      });
      setPaymentsData(response);
      setSummary(response.summary);
    } catch (err) {
      setPayError(err instanceof Error ? err.message : "Failed to load payments.");
    } finally {
      setPayLoading(false);
    }
  }, [isAuthenticated, view, search, payStatusFilter, payPage]);

  const fetchRegistrations = useCallback(async () => {
    if (!isAuthenticated) {
      return;
    }
    setRegLoading(true);
    setRegError(null);
    try {
      const rows = await getAdminRegistrations({
        status: regStatusFilter || undefined,
        search: search.trim() || undefined,
      });
      setRegistrations(rows);
    } catch (err) {
      setRegError(err instanceof Error ? err.message : "Failed to load registrations.");
    } finally {
      setRegLoading(false);
    }
  }, [isAuthenticated, regStatusFilter, search]);

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }
    void fetchSummaryAndPayments();
  }, [isAuthenticated, fetchSummaryAndPayments]);

  useEffect(() => {
    if (!isAuthenticated || view !== "registrations") {
      return;
    }
    void fetchRegistrations();
  }, [isAuthenticated, view, fetchRegistrations]);

  const openDetailModal = useCallback(async (registrationId: string) => {
    setSelectedRegId(registrationId);
    setDetail(null);
    setDetailError(null);
    setDecisionNote("");
    setManualTxRef("");
    setManualMethod("UPI");
    setDecisionError(null);
    setConfirmDecision(null);
    setDetailLoading(true);
    try {
      const data = await getAdminRegistrationDetail(registrationId);
      setDetail(data);
    } catch (err) {
      setDetailError(
        err instanceof Error ? err.message : "Failed to load registration details."
      );
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const closeDetailModal = () => {
    setSelectedRegId(null);
    setDetail(null);
    setDetailError(null);
    setDecisionNote("");
    setManualTxRef("");
    setManualMethod("UPI");
    setDecisionError(null);
    setConfirmDecision(null);
    setRegActionBanner(null);
  };

  const handleRegistrationDecision = async (decision: RegistrationDecision) => {
    if (!selectedRegId) {
      return;
    }
    setRegActionSubmitting(decision);
    setRegActionBanner(null);
    try {
      const updated = await decideAdminRegistrationStatus(selectedRegId, {
        decision,
        decisionNote: decisionNote.trim() || undefined,
      });
      // Re-fetch full registration detail so payments/user fields are never dropped
      try {
        const refreshed = await getAdminRegistrationDetail(selectedRegId);
        setDetail(refreshed);
      } catch {
        setDetail((prev) =>
          prev
            ? {
                ...prev,
                registrationStatus:
                  updated?.registrationStatus ??
                  (updated as { registrationApprovalStatus?: string })?.registrationApprovalStatus ??
                  (decision === "APPROVE" ? "APPROVED" : "REJECTED"),
              }
            : updated
        );
      }
      setRegActionBanner({
        type: "success",
        text: `Registration ${decision === "APPROVE" ? "approved" : "rejected"} independently of payment status.`,
      });
      await fetchRegistrations();
    } catch (err) {
      setRegActionBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update registration status.",
      });
    } finally {
      setRegActionSubmitting(null);
    }
  };

  const handleConfirmDecision = async () => {
    if (!selectedRegId || !confirmDecision) {
      return;
    }
    const hasNoPaymentRow = (detail?.payments ?? []).length === 0;
    if (hasNoPaymentRow && confirmDecision === "APPROVE" && !manualTxRef.trim()) {
      setDecisionError(
        "Enter the Transaction Ref / Receipt # received offline before approving payment."
      );
      return;
    }
    setDecisionSubmitting(true);
    setDecisionError(null);
    try {
      const updated = await decideAdminRegistration(selectedRegId, {
        decision: confirmDecision,
        decisionNote: decisionNote.trim() || undefined,
        ...(hasNoPaymentRow && manualTxRef.trim()
          ? { transactionRef: manualTxRef.trim(), paymentMethod: manualMethod }
          : {}),
      });
      setDetail(updated);
      setConfirmDecision(null);
      setDecisionNote("");
      setManualTxRef("");
      await Promise.all([fetchRegistrations(), fetchSummaryAndPayments()]);
    } catch (err) {
      setDecisionError(err instanceof Error ? err.message : "Failed to record decision.");
    } finally {
      setDecisionSubmitting(false);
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
          Sign in with your Super Admin credentials to review ₹100 registration payments, inspect
          payment proofs, and approve or reject applications.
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

  const latestPayment = (detail?.payments ?? [])[0] ?? null;
  const latestPaymentStatus = latestPayment?.status?.toUpperCase() ?? null;
  const isPaymentPending = latestPaymentStatus === "SUBMITTED";
  const isPaymentVerified = latestPaymentStatus === "VERIFIED";
  const isPaymentRejected = latestPaymentStatus === "REJECTED";
  const isDecided =
    detail?.applicationStatus === "APPROVED" || detail?.applicationStatus === "REJECTED";
  const canRecordOfflinePayment = Boolean(
    !latestPayment && !isPaymentVerified && !isPaymentRejected
  );
  const canDecidePayment = Boolean(
    (latestPayment && isPaymentPending) || canRecordOfflinePayment
  );
  const paymentDecisionDisabled = !canDecidePayment || decisionSubmitting;
  const latestPaymentReviewedAt =
    latestPayment?.verifiedAt ??
    (latestPayment as { reviewedAt?: string | null } | null)?.reviewedAt ??
    null;
  const hasPaymentMetadataGap =
    Boolean(latestPayment && (isPaymentVerified || isPaymentRejected) && !latestPaymentReviewedAt);
  const paymentItems = paymentsData?.items ?? [];
  const paymentPagination = paymentsData?.pagination ?? {
    page: 1,
    limit: PAGE_LIMIT,
    total: 0,
    totalPages: 1,
  };

  return (
    <div className="space-y-5">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[18px] border border-[#F1EDE8] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B7280]">Total Registrations</span>
            <FileText className="h-4 w-4 text-[#F97316]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#1A1A1A]">
            {summary ? summary.totalRegistrations.toLocaleString("en-IN") : "—"}
          </div>
        </div>

        <div className="rounded-[18px] border border-[#F1EDE8] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B7280]">Pending Approvals</span>
            <Clock className="h-4 w-4 text-[#B45309]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#1A1A1A]">
            {summary ? summary.pendingApprovals.toLocaleString("en-IN") : "—"}
          </div>
        </div>

        <div className="rounded-[18px] border border-[#F1EDE8] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B7280]">Verified Payments</span>
            <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#1A1A1A]">
            {summary ? summary.verifiedPayments.toLocaleString("en-IN") : "—"}
          </div>
        </div>

        <div className="rounded-[18px] border border-[#F1EDE8] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B7280]">Verified Amount (₹)</span>
            <IndianRupee className="h-4 w-4 text-[#15803D]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#1A1A1A]">
            {summary ? formatInr(summary.totalVerifiedAmountInr) : "—"}
          </div>
        </div>
      </div>

      {/* Controls & View Toggle */}
      <div className="rounded-[18px] border border-[#F1EDE8] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex rounded-xl border border-[#F1EDE8] bg-[#FAF9F7] p-1">
            <button
              type="button"
              onClick={() => setView("registrations")}
              className={cn(
                "rounded-lg px-4 py-1.5 text-xs font-semibold transition",
                view === "registrations"
                  ? "bg-white text-[#EA580C] shadow-sm"
                  : "text-[#6B7280] hover:text-[#1A1A1A]"
              )}
            >
              Registrations
            </button>
            <button
              type="button"
              onClick={() => {
                setView("payments");
                setPayPage(1);
              }}
              className={cn(
                "rounded-lg px-4 py-1.5 text-xs font-semibold transition",
                view === "payments"
                  ? "bg-white text-[#EA580C] shadow-sm"
                  : "text-[#6B7280] hover:text-[#1A1A1A]"
              )}
            >
              Payments
            </button>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPayPage(1);
                }}
                placeholder={
                  view === "registrations"
                    ? "Search business, owner, email..."
                    : "Search ref, business, email..."
                }
                className="w-full rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] py-2 pl-9 pr-3 text-sm text-[#1A1A1A] outline-none placeholder:text-[#9CA3AF] focus:border-[#F97316] focus:bg-white sm:w-64"
              />
            </div>

            {view === "registrations" ? (
              <select
                value={regStatusFilter}
                onChange={(e) => setRegStatusFilter(e.target.value as ApplicationStatus | "")}
                aria-label="Filter registrations by status"
                className="rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] px-3 py-2 text-sm text-[#1A1A1A] outline-none focus:border-[#F97316] focus:bg-white"
              >
                <option value="">All Statuses</option>
                <option value="PAYMENT_SUBMITTED">Payment Submitted</option>
                <option value="PENDING_PAYMENT">Pending Payment</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
              </select>
            ) : (
              <select
                value={payStatusFilter}
                onChange={(e) => {
                  setPayStatusFilter(e.target.value as PaymentStatus | "");
                  setPayPage(1);
                }}
                aria-label="Filter payments by status"
                className="rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] px-3 py-2 text-sm text-[#1A1A1A] outline-none focus:border-[#F97316] focus:bg-white"
              >
                <option value="">All Payment Statuses</option>
                <option value="PENDING">Pending</option>
                <option value="VERIFIED">Verified</option>
                <option value="REJECTED">Rejected</option>
              </select>
            )}
          </div>
        </div>
      </div>

      {/* Table Surface */}
      <div className="overflow-hidden rounded-[18px] border border-[#F1EDE8] bg-white shadow-sm">
        {view === "registrations" ? (
          regLoading ? (
            <div className="flex flex-col items-center justify-center py-16 text-[#6B7280]">
              <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
              <p className="mt-2.5 text-sm">Loading registrations...</p>
            </div>
          ) : regError ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FEE2E2] text-[#B91C1C]">
                <AlertCircle className="h-5 w-5" />
              </div>
              <p className="mt-3 text-sm font-medium text-[#1A1A1A]">{regError}</p>
              <button
                type="button"
                onClick={() => void fetchRegistrations()}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#F97316] px-4 py-2 text-xs font-medium text-white hover:bg-[#EA580C]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Retry
              </button>
            </div>
          ) : registrations.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FAF9F7] text-[#9CA3AF]">
                <FileText className="h-5 w-5" />
              </div>
              <p className="mt-3 text-sm font-medium text-[#1A1A1A]">No registrations found</p>
              <p className="mt-1 text-xs text-[#6B7280]">
                Try changing the search text or status filter.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-[#F1EDE8] bg-[#FAF9F7] text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
                  <tr>
                    <th className="px-5 py-3.5">Business</th>
                    <th className="px-5 py-3.5">Applicant</th>
                    <th className="px-5 py-3.5">Application Status</th>
                    <th className="px-5 py-3.5">Latest Payment</th>
                    <th className="px-5 py-3.5">Submitted</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EDE8]">
                  {registrations.map((reg) => (
                    <tr key={reg.id} className="transition hover:bg-[#FAF9F7]/70">
                      <td className="px-5 py-4">
                        <div className="font-medium text-[#1A1A1A]">{reg.businessName}</div>
                        <div className="mt-0.5 text-xs text-[#6B7280]">
                          {reg.category || "General"}
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="font-medium text-[#1A1A1A]">{reg.ownerName || "—"}</div>
                        {reg.user.username ? (
                          <div className="mt-0.5 text-xs font-medium text-[#EA580C]">
                            @{reg.user.username}
                          </div>
                        ) : null}
                        <div className="mt-0.5 text-xs text-[#6B7280]">{reg.user.email}</div>
                      </td>
                      <td className="px-5 py-4">
                        <ApplicationBadge status={reg.applicationStatus} />
                      </td>
                      <td className="px-5 py-4">
                        {reg.latestPayment ? (
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-[#1A1A1A]">
                                {formatInr(reg.latestPayment.amountInr)}
                              </span>
                              <PaymentBadge status={reg.latestPayment.status} />
                            </div>
                            <div className="font-mono text-[11px] text-[#6B7280]">
                              {reg.latestPayment.transactionRef || "No ref"}
                            </div>
                          </div>
                        ) : (
                          <PaymentBadge status={null} />
                        )}
                      </td>
                      <td className="px-5 py-4 text-xs text-[#6B7280]">
                        {formatAdminDate(reg.createdAt)}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => void openDetailModal(reg.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#FFF7ED] px-3 py-1.5 text-xs font-medium text-[#EA580C] transition hover:bg-[#FFEDD5]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Review
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : payLoading ? (
          <div className="flex flex-col items-center justify-center py-16 text-[#6B7280]">
            <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
            <p className="mt-2.5 text-sm">Loading payments...</p>
          </div>
        ) : payError ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FEE2E2] text-[#B91C1C]">
              <AlertCircle className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-medium text-[#1A1A1A]">{payError}</p>
            <button
              type="button"
              onClick={() => void fetchSummaryAndPayments()}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#F97316] px-4 py-2 text-xs font-medium text-white hover:bg-[#EA580C]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        ) : paymentItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FAF9F7] text-[#9CA3AF]">
              <CreditCard className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-medium text-[#1A1A1A]">No payments found</p>
            <p className="mt-1 text-xs text-[#6B7280]">
              Payment submissions will appear here for verification.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="border-b border-[#F1EDE8] bg-[#FAF9F7] text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
                  <tr>
                    <th className="px-5 py-3.5">Business / Member</th>
                    <th className="px-5 py-3.5">Amount</th>
                    <th className="px-5 py-3.5">Transaction Ref</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Proof</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EDE8]">
                  {paymentItems.map((payment) => {
                    const safeProof = getSafeExternalUrl(payment.proofUrl);
                    const memberProfileId = payment.member?.id || payment.memberProfileId;
                    return (
                      <tr key={payment.id} className="transition hover:bg-[#FAF9F7]/70">
                        <td className="px-5 py-4">
                          <div className="font-medium text-[#1A1A1A]">
                            {payment.member?.businessName || "—"}
                          </div>
                          <div className="mt-0.5 text-xs text-[#6B7280]">
                            {payment.member?.user.email || "—"}
                          </div>
                        </td>
                        <td className="px-5 py-4 font-semibold text-[#1A1A1A]">
                          {formatInr(payment.amountInr)}
                        </td>
                        <td className="px-5 py-4">
                          <div className="font-mono text-xs text-[#1A1A1A]">
                            {payment.transactionRef || "—"}
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#6B7280]">
                            {payment.paymentMethod || "UPI / Manual"} ·{" "}
                            {payment.paymentDate
                              ? `Paid ${formatAdminDate(payment.paymentDate)}`
                              : formatAdminDate(payment.submittedAt)}
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <PaymentBadge status={payment.status} />
                        </td>
                        <td className="px-5 py-4">
                          {safeProof ? (
                            <a
                              href={safeProof}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#EA580C] hover:underline"
                            >
                              Proof
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            <span className="text-xs text-[#9CA3AF]">None</span>
                          )}
                        </td>
                        <td className="px-5 py-4 text-right">
                          {memberProfileId ? (
                            <button
                              type="button"
                              onClick={() => void openDetailModal(memberProfileId)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E0D8] bg-white px-2.5 py-1.5 text-xs font-medium text-[#374151] transition hover:border-[#F97316] hover:text-[#EA580C]"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Review
                            </button>
                          ) : (
                            <span className="text-xs text-[#9CA3AF]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col items-center justify-between gap-3 border-t border-[#F1EDE8] px-5 py-3.5 text-xs text-[#6B7280] sm:flex-row">
              <span>
                Page <strong className="text-[#1A1A1A]">{paymentPagination.page}</strong> of{" "}
                <strong className="text-[#1A1A1A]">
                  {Math.max(1, paymentPagination.totalPages)}
                </strong>{" "}
                ({paymentPagination.total} total)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={paymentPagination.page <= 1}
                  onClick={() => setPayPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5E0D8] bg-white px-2.5 py-1.5 font-medium text-[#374151] transition hover:bg-[#FAF9F7] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={paymentPagination.page >= paymentPagination.totalPages}
                  onClick={() => setPayPage((p) => p + 1)}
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

      {/* Registration Detail & Approval Modal */}
      {selectedRegId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Registration review"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[18px] border border-[#F1EDE8] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#F1EDE8] pb-4">
              <div>
                <h3 className="text-base font-semibold text-[#1A1A1A]">
                  {detail?.businessName || "Registration Review"}
                </h3>
                <p className="mt-0.5 text-xs text-[#6B7280]">
                  {detail
                    ? `${detail.ownerName || "Owner"}${detail.user.username ? ` · @${detail.user.username}` : ""} · ${detail.user.email}`
                    : "Loading..."}
                </p>
              </div>
              <button
                type="button"
                onClick={closeDetailModal}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#FAF9F7] hover:text-[#1A1A1A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {detailLoading ? (
              <div className="flex flex-col items-center justify-center py-12 text-[#6B7280]">
                <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
                <p className="mt-2 text-sm">Loading registration details...</p>
              </div>
            ) : detailError ? (
              <div className="py-10 text-center">
                <p className="text-sm text-[#B91C1C]">{detailError}</p>
                <button
                  type="button"
                  onClick={() => void openDetailModal(selectedRegId)}
                  className="mt-3 rounded-lg bg-[#F97316] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#EA580C]"
                >
                  Retry
                </button>
              </div>
            ) : detail ? (
              <div className="mt-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#F1EDE8] bg-[#FAF9F7] p-4">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-[#6B7280]">
                      Current Status
                    </div>
                    <div className="mt-1">
                      <ApplicationBadge status={detail.applicationStatus} />
                    </div>
                  </div>
                  <div className="text-right text-xs text-[#6B7280]">
                    <div>Mobile: {detail.mobile || "—"}</div>
                    <div>Submitted: {formatAdminDateTime(detail.createdAt)}</div>
                  </div>
                </div>

                {/* Payments Section */}
                <div>
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
                    ₹100 Registration Payment Details ({(detail.payments ?? []).length})
                  </h4>
                  {(detail.payments ?? []).length === 0 ? (
                    <p className="rounded-xl border border-dashed border-[#E5E0D8] p-4 text-center text-xs text-[#6B7280]">
                      No payment submission recorded yet.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {(detail.payments ?? []).map((payment) => {
                        const safeProof = getSafeExternalUrl(payment.proofUrl);
                        return (
                          <div
                            key={payment.id}
                            className="rounded-xl border border-[#F1EDE8] bg-[#FAF9F7] p-4 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-bold text-[#1A1A1A]">
                                  {formatInr(payment.amountInr)}
                                </span>
                                <PaymentBadge status={payment.status} />
                              </div>
                              {safeProof ? (
                                <a
                                  href={safeProof}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 font-medium text-[#EA580C] shadow-sm hover:underline"
                                >
                                  View Payment Proof
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              ) : (
                                <span className="text-[#9CA3AF]">No valid proof URL</span>
                              )}
                            </div>
                            <div className="mt-2 grid grid-cols-1 gap-1.5 text-[#4B5563] sm:grid-cols-2">
                              <div>
                                <span className="font-medium text-[#1A1A1A]">Transaction Ref:</span>{" "}
                                <span className="font-mono">{payment.transactionRef || "—"}</span>
                              </div>
                              <div>
                                <span className="font-medium text-[#1A1A1A]">Method:</span>{" "}
                                {payment.paymentMethod || "UPI / Manual"}
                              </div>
                              {payment.paymentDate ? (
                                <div>
                                  <span className="font-medium text-[#1A1A1A]">Payment Date:</span>{" "}
                                  {formatAdminDate(payment.paymentDate)}
                                </div>
                              ) : null}
                              <div>
                                <span className="font-medium text-[#1A1A1A]">Submitted:</span>{" "}
                                {formatAdminDateTime(payment.submittedAt)}
                              </div>
                              <div>
                                <span className="font-medium text-[#1A1A1A]">
                                  {payment.status === "REJECTED" ? "Rejected:" : "Verified:"}
                                </span>{" "}
                                {formatAdminDateTime(
                                  payment.verifiedAt ??
                                    (payment as { reviewedAt?: string | null }).reviewedAt ??
                                    null
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Decision History */}
                {(detail.decidedAt || detail.decisionNote || isDecided) && (
                  <div className="rounded-2xl border border-[#F1EDE8] p-4 text-xs">
                    <h4 className="font-semibold uppercase tracking-wide text-[#6B7280]">
                      Decision History
                    </h4>
                    <div className="mt-2 space-y-1 text-[#4B5563]">
                      <div>
                        <span className="font-medium text-[#1A1A1A]">Decided At:</span>{" "}
                        {formatAdminDateTime(detail.decidedAt)}
                      </div>
                      {detail.decidedBy?.email && (
                        <div>
                          <span className="font-medium text-[#1A1A1A]">Decided By:</span>{" "}
                          {detail.decidedBy.email}
                        </div>
                      )}
                      <div>
                        <span className="font-medium text-[#1A1A1A]">Note:</span>{" "}
                        {detail.decisionNote || "No note provided."}
                      </div>
                    </div>
                  </div>
                )}

                {/* Separate Registration Approval Section */}
                <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wide text-[#1E3A8A]">
                        1. Registration Approval (Separate from Payment)
                      </h4>
                      <p className="mt-0.5 text-[11.5px] text-[#475569]">
                        Current registration status:{" "}
                        <strong className="text-[#0F172A]">
                          {detail.registrationStatus ||
                            (detail as { registrationApprovalStatus?: string })
                              .registrationApprovalStatus ||
                            detail.applicationStatus}
                        </strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={regActionSubmitting !== null}
                        onClick={() => void handleRegistrationDecision("REJECT")}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#FECACA] bg-white px-3 py-1.5 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] disabled:opacity-50"
                      >
                        {regActionSubmitting === "REJECT" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5" />
                        )}
                        Reject Registration
                      </button>
                      <button
                        type="button"
                        disabled={regActionSubmitting !== null}
                        onClick={() => void handleRegistrationDecision("APPROVE")}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E3A8A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
                      >
                        {regActionSubmitting === "APPROVE" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        Approve Registration
                      </button>
                    </div>
                  </div>
                  {regActionBanner ? (
                    <div
                      className={cn(
                        "mt-2.5 rounded-lg px-3 py-2 text-xs font-medium",
                        regActionBanner.type === "success"
                          ? "bg-[#DCFCE7] text-[#15803D]"
                          : "bg-[#FEE2E2] text-[#B91C1C]"
                      )}
                    >
                      {regActionBanner.text}
                    </div>
                  ) : null}
                </div>

                {/* Payment Decision Form */}
                <div className="border-t border-[#F1EDE8] pt-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-[#9A3412]">
                      2. Payment Verification &amp; Approval
                    </h4>
                    {isPaymentVerified ? (
                      <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-bold text-[#15803D]">
                        Payment Approved
                      </span>
                    ) : isPaymentRejected ? (
                      <span className="rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-[11px] font-bold text-[#B91C1C]">
                        Payment Rejected
                      </span>
                    ) : isPaymentPending ? (
                      <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-bold text-[#B45309]">
                        Pending Payment Review
                      </span>
                    ) : null}
                  </div>

                  {hasPaymentMetadataGap ? (
                    <div className="mb-3 rounded-xl border border-[#FCD34D] bg-[#FFFBEB] px-3 py-2 text-xs font-medium text-[#92400E]">
                      Data-integrity notice: This payment is marked{" "}
                      <strong>{latestPaymentStatus}</strong> without a recorded verification
                      timestamp. Historical records were not modified automatically.
                    </div>
                  ) : isPaymentVerified ? (
                    <div className="mb-3 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-xs text-[#166534]">
                      <strong>Payment Approved</strong> on{" "}
                      {formatAdminDateTime(latestPaymentReviewedAt)}
                      {detail.decidedBy?.email ? ` by ${detail.decidedBy.email}` : ""}. Further
                      payment decisions are disabled.
                    </div>
                  ) : isPaymentRejected ? (
                    <div className="mb-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
                      <strong>Payment Rejected</strong> on{" "}
                      {formatAdminDateTime(latestPaymentReviewedAt)}
                      {detail.decidedBy?.email ? ` by ${detail.decidedBy.email}` : ""}.
                      {detail.decisionNote ? ` Reason: ${detail.decisionNote}` : ""}
                    </div>
                  ) : !latestPayment ? (
                    <div className="mb-3 space-y-3 rounded-xl border border-[#FFE4C8] bg-[#FFF7ED] p-3 text-xs text-[#9A3412]">
                      <p>
                        No member payment submission recorded yet. If you received the ₹100
                        payment offline (UPI / Cash / Bank), enter the reference below to record
                        and approve it, or click <strong>Reject Payment</strong>.
                      </p>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="reg-manual-txref"
                            className="block font-semibold text-[#7C2D12]"
                          >
                            Transaction Ref / Receipt #
                          </label>
                          <input
                            id="reg-manual-txref"
                            type="text"
                            disabled={paymentDecisionDisabled}
                            value={manualTxRef}
                            onChange={(e) => setManualTxRef(e.target.value)}
                            placeholder="e.g. UPI Ref / Cash Receipt #"
                            className="mt-1 h-9 w-full rounded-lg border border-[#FDBA74] bg-white px-3 text-xs text-[#1A1A1A] outline-none focus:border-[#F97316]"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="reg-manual-method"
                            className="block font-semibold text-[#7C2D12]"
                          >
                            Payment Method
                          </label>
                          <select
                            id="reg-manual-method"
                            disabled={paymentDecisionDisabled}
                            value={manualMethod}
                            onChange={(e) =>
                              setManualMethod(
                                e.target.value as
                                  | "UPI"
                                  | "CASH"
                                  | "NEFT"
                                  | "IMPS"
                                  | "BANK_TRANSFER"
                              )
                            }
                            className="mt-1 h-9 w-full rounded-lg border border-[#FDBA74] bg-white px-3 text-xs text-[#1A1A1A] outline-none focus:border-[#F97316]"
                          >
                            <option value="UPI">UPI</option>
                            <option value="CASH">Cash</option>
                            <option value="NEFT">NEFT</option>
                            <option value="IMPS">IMPS</option>
                            <option value="BANK_TRANSFER">Bank Transfer</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  ) : null}

                  <label
                    htmlFor="reg-decision-note"
                    className="block text-xs font-semibold text-[#374151]"
                  >
                    Payment Decision Note (optional)
                  </label>
                  <textarea
                    id="reg-decision-note"
                    rows={2}
                    disabled={paymentDecisionDisabled}
                    value={decisionNote}
                    onChange={(e) => setDecisionNote(e.target.value)}
                    placeholder={
                      !latestPayment
                        ? "No pending payment submitted yet."
                        : isPaymentVerified
                          ? "This payment has already been approved."
                          : isPaymentRejected
                            ? "This payment has already been rejected."
                            : "Add an optional note for the payment approval or rejection record..."
                    }
                    className="mt-1.5 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] px-3 py-2 text-sm text-[#1A1A1A] outline-none placeholder:text-[#9CA3AF] focus:border-[#F97316] focus:bg-white disabled:cursor-not-allowed disabled:opacity-60"
                  />

                  {decisionError && (
                    <div className="mt-2 rounded-xl bg-[#FEE2E2] px-3 py-2 text-xs font-medium text-[#B91C1C]">
                      {decisionError}
                    </div>
                  )}

                  {confirmDecision ? (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FDBA74] bg-[#FFF7ED] p-3 text-xs">
                      <span className="font-medium text-[#9A3412]">
                        Confirm{" "}
                        <strong>
                          {confirmDecision === "APPROVE" ? "APPROVING" : "REJECTING"}
                        </strong>{" "}
                        payment for {detail.businessName}?
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={decisionSubmitting}
                          onClick={() => setConfirmDecision(null)}
                          className="rounded-lg border border-[#E5E0D8] bg-white px-3 py-1.5 font-medium text-[#374151] hover:bg-[#FAF9F7]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={decisionSubmitting}
                          onClick={() => void handleConfirmDecision()}
                          className={cn(
                            "inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-medium text-white disabled:opacity-50",
                            confirmDecision === "APPROVE"
                              ? "bg-[#15803D] hover:bg-[#166534]"
                              : "bg-[#B91C1C] hover:bg-[#991B1B]"
                          )}
                        >
                          {decisionSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          Confirm {confirmDecision === "APPROVE" ? "Approve" : "Reject"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={!canDecidePayment || decisionSubmitting}
                        onClick={() => setConfirmDecision("REJECT")}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2 text-xs font-medium text-[#B91C1C] transition hover:bg-[#FEE2E2] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject Payment
                      </button>
                      <button
                        type="button"
                        disabled={!canDecidePayment || decisionSubmitting}
                        onClick={() => setConfirmDecision("APPROVE")}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve Payment
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
