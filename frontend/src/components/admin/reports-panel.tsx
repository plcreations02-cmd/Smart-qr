"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BarChart3,
  Download,
  FileSpreadsheet,
  Loader2,
  LogIn,
  Printer,
  RotateCcw,
  Search,
} from "lucide-react";
import { downloadAdminReportCsv, getAdminReportJson } from "@/lib/admin-api";
import { cn } from "@/lib/utils";

type ReportType = "members" | "payments" | "qr-codes" | "feedback";

interface ReportsPanelProps {
  isAuthenticated: boolean;
}

interface ReportTab {
  id: ReportType;
  label: string;
  statuses?: readonly string[];
}

const DEFAULT_REPORT_TAB: ReportTab = {
  id: "members",
  label: "Member Registrations",
  statuses: ["PENDING_PAYMENT", "PAYMENT_SUBMITTED", "APPROVED", "REJECTED"],
};

const REPORT_TABS: readonly ReportTab[] = [
  DEFAULT_REPORT_TAB,
  {
    id: "payments",
    label: "Payments",
    statuses: ["SUBMITTED", "VERIFIED", "REJECTED"],
  },
  {
    id: "qr-codes",
    label: "QR Codes & Scans",
    statuses: ["ACTIVE", "INACTIVE"],
  },
  {
    id: "feedback",
    label: "Customer Feedback",
  },
] as const;

type ReportRow = Record<string, unknown>;

function formatInr(value: unknown): string {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) {
    return "₹0";
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(num);
}

function formatDate(value: unknown): string {
  if (!value) {
    return "—";
  }
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) {
    return String(value);
  }
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatCount(value: unknown): string {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) {
    return "0";
  }
  return new Intl.NumberFormat("en-IN").format(num);
}

function getString(row: ReportRow, keys: string[]): string {
  for (const key of keys) {
    const val = row[key];
    if (typeof val === "string" && val.trim()) {
      return val.trim();
    }
    if (typeof val === "number" && Number.isFinite(val)) {
      return String(val);
    }
  }
  return "—";
}

function getNestedString(row: ReportRow, parentKey: string, childKey: string): string | null {
  const parent = row[parentKey];
  if (parent && typeof parent === "object") {
    const val = (parent as Record<string, unknown>)[childKey];
    if (typeof val === "string" && val.trim()) {
      return val.trim();
    }
  }
  return null;
}

function extractRows(payload: unknown): ReportRow[] {
  if (Array.isArray(payload)) {
    return payload.filter((item): item is ReportRow => Boolean(item && typeof item === "object"));
  }
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    const candidate = record.rows ?? record.items ?? record.data;
    if (Array.isArray(candidate)) {
      return candidate.filter((item): item is ReportRow => Boolean(item && typeof item === "object"));
    }
  }
  return [];
}

function extractSummaryTotal(payload: unknown, fallbackLength: number): number {
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    if (typeof record.total === "number" && Number.isFinite(record.total)) {
      return record.total;
    }
    const pagination = record.pagination;
    if (pagination && typeof pagination === "object") {
      const total = (pagination as Record<string, unknown>).total;
      if (typeof total === "number" && Number.isFinite(total)) {
        return total;
      }
    }
  }
  return fallbackLength;
}

function getStatusBadgeClass(status: string): string {
  const normalized = status.toUpperCase();
  if (
    normalized === "APPROVED" ||
    normalized === "VERIFIED" ||
    normalized === "ACTIVE" ||
    normalized === "TRUE"
  ) {
    return "bg-[#E8F8EE] text-[#15803D]";
  }
  if (
    normalized === "REJECTED" ||
    normalized === "DEACTIVATED" ||
    normalized === "INACTIVE" ||
    normalized === "FALSE"
  ) {
    return "bg-[#FEF2F2] text-[#B91C1C]";
  }
  return "bg-[#FFF1E6] text-[#EA580C]";
}

export function ReportsPanel({ isAuthenticated }: ReportsPanelProps) {
  const [activeTab, setActiveTab] = useState<ReportType>("members");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  const currentTabConfig: ReportTab =
    REPORT_TABS.find((tab) => tab.id === activeTab) ?? DEFAULT_REPORT_TAB;

  const loadReport = useCallback(async () => {
    if (!isAuthenticated) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const payload = await getAdminReportJson(activeTab, {
        from: fromDate || undefined,
        to: toDate || undefined,
        search: search.trim() || undefined,
        status: status || undefined,
      });
      const extracted = extractRows(payload);
      setRows(extracted);
      setTotalRecords(extractSummaryTotal(payload, extracted.length));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load report data.");
      setRows([]);
      setTotalRecords(0);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, activeTab, fromDate, toDate, search, status]);

  useEffect(() => {
    if (!isAuthenticated) {
      setRows([]);
      setError(null);
      setLoading(false);
      return;
    }
    void loadReport();
  }, [isAuthenticated, loadReport]);

  async function handleExportCsv() {
    setExporting(true);
    setExportMessage(null);
    setError(null);
    try {
      const blob = await downloadAdminReportCsv(activeTab, {
        from: fromDate || undefined,
        to: toDate || undefined,
        search: search.trim() || undefined,
        status: status || undefined,
      });
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = `smartqr-${activeTab}-report.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      setExportMessage("CSV report downloaded successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to export CSV report.");
    } finally {
      setExporting(false);
    }
  }

  function handleTabChange(nextTab: ReportType) {
    setActiveTab(nextTab);
    setStatus("");
    setExportMessage(null);
  }

  function handleClearFilters() {
    setFromDate("");
    setToDate("");
    setSearch("");
    setStatus("");
    setExportMessage(null);
  }

  const hasFilters = Boolean(fromDate || toDate || search.trim() || status);

  if (!isAuthenticated) {
    return (
      <section className="mt-5 rounded-[22px] border border-[#F1EDE8] bg-white p-8 shadow-[0_6px_24px_rgba(17,24,39,0.035)]">
        <div className="mx-auto flex max-w-md flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF3E8] text-[#F97316]">
            <BarChart3 className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-[18px] font-extrabold text-[#111827]">
            Sign in as Super Admin
          </h2>
          <p className="mt-1.5 text-[13.5px] text-[#6B7280]">
            Log in with your Super Admin credentials to preview, print, and export
            CSV reports for registrations, payments, QR codes, and feedback.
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
      <section className="rounded-[20px] border border-[#F1EDE8] bg-white p-4 shadow-[0_4px_18px_rgba(17,24,39,0.035)] xl:p-5 print:border-0 print:shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2 print:hidden" role="tablist" aria-label="Report types">
            {REPORT_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleTabChange(tab.id)}
                  className={cn(
                    "inline-flex h-9 items-center rounded-full px-4 text-[12.5px] font-semibold transition-all",
                    isActive
                      ? "bg-[#F97316] text-white shadow-[0_4px_12px_rgba(249,115,22,0.25)]"
                      : "border border-[#EAE6E0] bg-white text-[#374151] hover:border-[#F97316]/40 hover:bg-[#FFF7ED]"
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => void handleExportCsv()}
              disabled={exporting}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#F97316] px-3.5 text-[12.5px] font-semibold text-white shadow-[0_4px_12px_rgba(249,115,22,0.22)] transition-colors hover:bg-[#EA580C] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {exporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#EAE6E0] bg-white px-3.5 text-[12.5px] font-semibold text-[#111827] transition-colors hover:border-[#F97316]/50 hover:bg-[#FFF7ED]"
            >
              <Printer className="h-3.5 w-3.5 text-[#4B5563]" />
              <span>Print Report</span>
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 print:hidden">
          <div>
            <label
              htmlFor="report-search"
              className="mb-1 block text-[11.5px] font-semibold text-[#4B5563]"
            >
              Search
            </label>
            <div className="flex h-9 items-center gap-2 rounded-xl border border-[#EAE6E0] bg-white px-3 focus-within:border-[#F97316]">
              <Search className="h-3.5 w-3.5 shrink-0 text-[#6B7280]" />
              <input
                id="report-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Business, email, ref..."
                className="w-full bg-transparent text-[12.5px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="report-from"
              className="mb-1 block text-[11.5px] font-semibold text-[#4B5563]"
            >
              Date From
            </label>
            <input
              id="report-from"
              type="date"
              value={fromDate}
              onChange={(event) => setFromDate(event.target.value)}
              className="h-9 w-full rounded-xl border border-[#EAE6E0] bg-white px-3 text-[12.5px] text-[#111827] focus:border-[#F97316] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="report-to"
              className="mb-1 block text-[11.5px] font-semibold text-[#4B5563]"
            >
              Date To
            </label>
            <input
              id="report-to"
              type="date"
              value={toDate}
              onChange={(event) => setToDate(event.target.value)}
              className="h-9 w-full rounded-xl border border-[#EAE6E0] bg-white px-3 text-[12.5px] text-[#111827] focus:border-[#F97316] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="report-status"
              className="mb-1 block text-[11.5px] font-semibold text-[#4B5563]"
            >
              Status
            </label>
            <select
              id="report-status"
              value={status}
              disabled={!currentTabConfig.statuses}
              onChange={(event) => setStatus(event.target.value)}
              className="h-9 w-full rounded-xl border border-[#EAE6E0] bg-white px-3 text-[12.5px] font-medium text-[#111827] focus:border-[#F97316] focus:outline-none disabled:cursor-not-allowed disabled:bg-[#F9FAFB] disabled:text-[#9CA3AF]"
            >
              <option value="">All statuses</option>
              {(currentTabConfig.statuses ?? []).map((item) => (
                <option key={item} value={item}>
                  {item.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              disabled={!hasFilters}
              onClick={handleClearFilters}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 text-[12.5px] font-semibold text-[#374151] transition-colors hover:border-[#F97316]/50 hover:bg-[#FFF7ED] hover:text-[#EA580C] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Clear filters</span>
            </button>
          </div>
        </div>

        {exportMessage ? (
          <div className="mt-3 rounded-xl border border-[#BBF7D0] bg-[#ECFDF3] px-4 py-2.5 text-[12.5px] font-semibold text-[#15803D]">
            {exportMessage}
          </div>
        ) : null}
      </section>

      <section className="rounded-[20px] border border-[#F1EDE8] bg-white p-4 shadow-[0_4px_18px_rgba(17,24,39,0.035)] xl:p-5 print:border-0 print:shadow-none">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[15px] font-bold text-[#111827] xl:text-[16px]">
            {currentTabConfig.label} Report
          </h2>
          <span className="text-[12px] font-semibold text-[#6B7280]">
            {formatCount(totalRecords)} record{totalRecords === 1 ? "" : "s"}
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
              onClick={() => void loadReport()}
              className="rounded-lg bg-white px-3 py-1 text-[12px] font-semibold text-[#B91C1C] ring-1 ring-[#FECACA] transition-colors hover:bg-[#FEE2E2]"
            >
              Retry
            </button>
          </div>
        ) : loading ? (
          <div className="flex flex-col items-center justify-center py-12 text-[#6B7280]">
            <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
            <span className="mt-2 text-[13px] font-medium">Loading report preview...</span>
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#E5E7EB] bg-[#FAF9F7] px-6 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF3E8] text-[#F97316]">
              <FileSpreadsheet className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-[15px] font-bold text-[#111827]">
              No matching records
            </h3>
            <p className="mt-1 max-w-sm text-[12.5px] text-[#6B7280]">
              Adjust the date range, status, or search query to preview report entries.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            {activeTab === "members" ? (
              <table className="w-full min-w-[680px] border-collapse text-left">
                <thead>
                  <tr className="rounded-lg bg-[#F7F8FA] text-[12px] font-semibold text-[#374151]">
                    <th className="rounded-l-lg py-2.5 pl-3 pr-2">Business Name</th>
                    <th className="px-2 py-2.5">Owner / Email</th>
                    <th className="px-2 py-2.5">Mobile</th>
                    <th className="px-2 py-2.5">Payment</th>
                    <th className="px-2 py-2.5">Status</th>
                    <th className="rounded-r-lg py-2.5 pl-2 pr-3">Registered</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F6] text-[12.5px] xl:text-[13px]">
                  {rows.map((row, idx) => {
                    const rowStatus = getString(row, ["applicationStatus", "status"]);
                    const email =
                      getNestedString(row, "user", "email") ?? getString(row, ["email"]);
                    const amount =
                      row.latestPaymentAmountInr ??
                      row.amountInr ??
                      (row.latestPayment && typeof row.latestPayment === "object"
                        ? (row.latestPayment as Record<string, unknown>).amountInr
                        : 0);
                    return (
                      <tr key={getString(row, ["id"]) + idx} className="hover:bg-[#FFFBF7]">
                        <td className="py-3 pl-3 pr-2 font-semibold text-[#111827]">
                          {getString(row, ["businessName"])}
                        </td>
                        <td className="px-2 py-3 text-[#374151]">
                          <div className="font-medium">{getString(row, ["ownerName"])}</div>
                          <div className="text-[11.5px] text-[#6B7280]">{email}</div>
                        </td>
                        <td className="px-2 py-3 font-medium text-[#374151]">
                          {getString(row, ["mobile"])}
                        </td>
                        <td className="px-2 py-3 font-semibold text-[#111827]">
                          {formatInr(amount)}
                        </td>
                        <td className="px-2 py-3">
                          <span
                            className={cn(
                              "inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                              getStatusBadgeClass(rowStatus)
                            )}
                          >
                            {rowStatus.replace(/_/g, " ")}
                          </span>
                        </td>
                        <td className="py-3 pl-2 pr-3 text-[#6B7280]">
                          {formatDate(row.createdAt ?? row.registeredAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : activeTab === "payments" ? (
              <table className="w-full min-w-[680px] border-collapse text-left">
                <thead>
                  <tr className="rounded-lg bg-[#F7F8FA] text-[12px] font-semibold text-[#374151]">
                    <th className="rounded-l-lg py-2.5 pl-3 pr-2">Business Name</th>
                    <th className="px-2 py-2.5">Method</th>
                    <th className="px-2 py-2.5">Transaction Ref</th>
                    <th className="px-2 py-2.5">Amount</th>
                    <th className="px-2 py-2.5">Status</th>
                    <th className="rounded-r-lg py-2.5 pl-2 pr-3">Submitted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F6] text-[12.5px] xl:text-[13px]">
                  {rows.map((row, idx) => {
                    const rowStatus = getString(row, ["status"]);
                    const bizName =
                      getNestedString(row, "memberProfile", "businessName") ??
                      getNestedString(row, "business", "businessName") ??
                      getString(row, ["businessName"]);
                    return (
                      <tr key={getString(row, ["id"]) + idx} className="hover:bg-[#FFFBF7]">
                        <td className="py-3 pl-3 pr-2 font-semibold text-[#111827]">{bizName}</td>
                        <td className="px-2 py-3 text-[#374151]">
                          {getString(row, ["paymentMethod", "method"])}
                        </td>
                        <td className="px-2 py-3 font-mono text-[12px] text-[#4B5563]">
                          {getString(row, ["transactionRef", "reference"])}
                        </td>
                        <td className="px-2 py-3 font-bold text-[#111827]">
                          {formatInr(row.amountInr ?? row.amount)}
                        </td>
                        <td className="px-2 py-3">
                          <span
                            className={cn(
                              "inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                              getStatusBadgeClass(rowStatus)
                            )}
                          >
                            {rowStatus.replace(/_/g, " ")}
                          </span>
                        </td>
                        <td className="py-3 pl-2 pr-3 text-[#6B7280]">
                          {formatDate(row.submittedAt ?? row.createdAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : activeTab === "qr-codes" ? (
              <table className="w-full min-w-[640px] border-collapse text-left">
                <thead>
                  <tr className="rounded-lg bg-[#F7F8FA] text-[12px] font-semibold text-[#374151]">
                    <th className="rounded-l-lg py-2.5 pl-3 pr-2">Business Name</th>
                    <th className="px-2 py-2.5">QR Code</th>
                    <th className="px-2 py-2.5">Status</th>
                    <th className="px-2 py-2.5 text-right">Total Scans</th>
                    <th className="rounded-r-lg py-2.5 pl-2 pr-3">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F6] text-[12.5px] xl:text-[13px]">
                  {rows.map((row, idx) => {
                    const isActive =
                      typeof row.isActive === "boolean"
                        ? row.isActive
                        : getString(row, ["status"]).toUpperCase() === "ACTIVE";
                    const statusLabel = isActive ? "ACTIVE" : "INACTIVE";
                    const bizName =
                      getNestedString(row, "memberProfile", "businessName") ??
                      getNestedString(row, "business", "businessName") ??
                      getString(row, ["businessName"]);
                    return (
                      <tr key={getString(row, ["id"]) + idx} className="hover:bg-[#FFFBF7]">
                        <td className="py-3 pl-3 pr-2 font-semibold text-[#111827]">{bizName}</td>
                        <td className="px-2 py-3 font-mono text-[12px] text-[#4B5563]">
                          {getString(row, ["uniqueCode", "code"])}
                        </td>
                        <td className="px-2 py-3">
                          <span
                            className={cn(
                              "inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                              getStatusBadgeClass(statusLabel)
                            )}
                          >
                            {statusLabel}
                          </span>
                        </td>
                        <td className="px-2 py-3 text-right font-bold text-[#111827]">
                          {formatCount(row.scanCount ?? row.scans)}
                        </td>
                        <td className="py-3 pl-2 pr-3 text-[#6B7280]">
                          {formatDate(row.createdAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <table className="w-full min-w-[680px] border-collapse text-left">
                <thead>
                  <tr className="rounded-lg bg-[#F7F8FA] text-[12px] font-semibold text-[#374151]">
                    <th className="rounded-l-lg py-2.5 pl-3 pr-2">Business Name</th>
                    <th className="px-2 py-2.5">Customer</th>
                    <th className="px-2 py-2.5">Rating</th>
                    <th className="px-2 py-2.5">Message</th>
                    <th className="rounded-r-lg py-2.5 pl-2 pr-3">Submitted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F6] text-[12.5px] xl:text-[13px]">
                  {rows.map((row, idx) => {
                    const bizName =
                      getNestedString(row, "business", "businessName") ??
                      getNestedString(row, "memberProfile", "businessName") ??
                      getString(row, ["businessName"]);
                    return (
                      <tr key={getString(row, ["id"]) + idx} className="hover:bg-[#FFFBF7]">
                        <td className="py-3 pl-3 pr-2 font-semibold text-[#111827]">{bizName}</td>
                        <td className="px-2 py-3 text-[#374151]">
                          {getString(row, ["customerName"]) === "—"
                            ? "Anonymous"
                            : getString(row, ["customerName"])}
                        </td>
                        <td className="px-2 py-3 font-bold text-[#D97706]">
                          {getString(row, ["rating"])} ★
                        </td>
                        <td className="max-w-[260px] truncate px-2 py-3 text-[#4B5563]">
                          {getString(row, ["message"])}
                        </td>
                        <td className="py-3 pl-2 pr-3 text-[#6B7280]">
                          {formatDate(row.createdAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
