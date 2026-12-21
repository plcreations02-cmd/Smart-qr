"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, BarChart3, Loader2, RotateCcw, Search } from "lucide-react";
import { getAdminSalesReports, type AdminSalesReportRow } from "@/lib/admin-api";

interface SalesReportsPanelProps {
  isAuthenticated: boolean;
}

export function SalesReportsPanel({ isAuthenticated }: SalesReportsPanelProps) {
  const [rows, setRows] = useState<AdminSalesReportRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const loadReports = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getAdminSalesReports({
        from: from || undefined,
        to: to || undefined,
        search: search.trim() || undefined,
      });
      setRows(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sales reports.");
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, from, to, search]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  return (
    <div className="mt-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-[#F1EDE8] bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-[#F97316]" />
          <h2 className="text-[16px] font-extrabold text-[#111827]">
            Sales Executive Performance Reports
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search executive..."
              className="h-9 w-48 rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] pl-9 pr-3 text-[12.5px] outline-none focus:border-[#F97316] focus:bg-white"
            />
          </div>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            aria-label="From date"
            className="h-9 rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] px-3 text-[12.5px] outline-none focus:border-[#F97316] focus:bg-white"
          />
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            aria-label="To date"
            className="h-9 rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] px-3 text-[12.5px] outline-none focus:border-[#F97316] focus:bg-white"
          />
          {(from || to || search) ? (
            <button
              type="button"
              onClick={() => {
                setFrom("");
                setTo("");
                setSearch("");
              }}
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#E5E0D8] bg-white px-3 text-[12px] font-semibold text-[#374151] hover:bg-[#FAF9F7]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          ) : null}
        </div>
      </div>

      <div className="overflow-hidden rounded-[18px] border border-[#F1EDE8] bg-white shadow-sm">
        {loading ? (
          <div className="flex justify-center py-14">
            <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-14 text-center">
            <AlertCircle className="h-6 w-6 text-[#B91C1C]" />
            <p className="mt-2 text-[13px] text-[#B91C1C]">{error}</p>
            <button
              type="button"
              onClick={() => void loadReports()}
              className="mt-3 rounded-lg bg-[#F97316] px-4 py-1.5 text-[12px] font-semibold text-white"
            >
              Retry
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="py-14 text-center text-[13.5px] text-[#6B7280]">
            No sales report records match your filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-[12.5px]">
              <thead className="border-b border-[#F1EDE8] bg-[#FAF9F7] text-[11px] font-semibold uppercase tracking-wide text-[#6B7280]">
                <tr>
                  <th className="px-4 py-3.5">Executive</th>
                  <th className="px-3 py-3.5 text-center">Total</th>
                  <th className="px-3 py-3.5 text-center">Approved</th>
                  <th className="px-3 py-3.5 text-center">Pending</th>
                  <th className="px-3 py-3.5 text-center">Rejected</th>
                  <th className="px-3 py-3.5 text-center">Pay Pending</th>
                  <th className="px-3 py-3.5 text-center">Pay Verified</th>
                  <th className="px-3 py-3.5 text-center">Profiles</th>
                  <th className="px-3 py-3.5 text-center">QR Codes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6]">
                {rows.map((row) => (
                  <tr key={row.executiveId} className="hover:bg-[#FFFBF7]">
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-[#111827]">{row.fullName}</div>
                      <div className="text-[11px] text-[#6B7280]">{row.email}</div>
                    </td>
                    <td className="px-3 py-3.5 text-center font-bold text-[#111827]">
                      {row.totalMembers}
                    </td>
                    <td className="px-3 py-3.5 text-center font-semibold text-[#15803D]">
                      {row.approvedRegistrations}
                    </td>
                    <td className="px-3 py-3.5 text-center font-semibold text-[#B45309]">
                      {row.pendingRegistrations}
                    </td>
                    <td className="px-3 py-3.5 text-center font-semibold text-[#B91C1C]">
                      {row.rejectedRegistrations}
                    </td>
                    <td className="px-3 py-3.5 text-center text-[#EA580C]">
                      {row.paymentPending}
                    </td>
                    <td className="px-3 py-3.5 text-center font-semibold text-[#15803D]">
                      {row.paymentVerified}
                    </td>
                    <td className="px-3 py-3.5 text-center font-semibold text-[#1D4ED8]">
                      {row.businessProfiles}
                    </td>
                    <td className="px-3 py-3.5 text-center font-semibold text-[#111827]">
                      {row.qrCodes}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
