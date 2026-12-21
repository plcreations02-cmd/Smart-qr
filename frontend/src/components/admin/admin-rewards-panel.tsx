"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Award,
  Briefcase,
  CheckCircle2,
  Clock,
  Download,
  Gift,
  Globe,
  Loader2,
  Pencil,
  RefreshCw,
  Search,
  TrendingUp,
  Users,
  Wallet,
  X,
} from "lucide-react";
import {
  adjustAdminWallet,
  downloadRewardsReportCsv,
  formatRewardsDate,
  formatRewardsInr,
  getAdminCommissions,
  getAdminMilestones,
  getAdminReferrals,
  getAdminRewardsSummary,
  getMilestoneLabel,
  updateAdminMilestone,
  type AdminCommissionItem,
  type AdminMilestoneItem,
  type AdminReferralItem,
  type AdminRewardsSummaryResponse,
  type AdminWalletSummaryItem,
  type RewardsReportKind,
  type WebsiteMilestoneStatus,
} from "@/lib/rewards-api";
import { cn } from "@/lib/utils";

type RewardsSubTab = "overview" | "referrals" | "commissions" | "milestones";

const SUB_TABS: ReadonlyArray<{
  id: RewardsSubTab;
  label: string;
  icon: typeof Wallet;
}> = [
  { id: "overview", label: "Overview & Wallets", icon: Wallet },
  { id: "referrals", label: "Referrals", icon: Gift },
  { id: "commissions", label: "Commissions", icon: Briefcase },
  { id: "milestones", label: "Website Milestones", icon: Globe },
];

const MILESTONE_STATUS_OPTIONS: ReadonlyArray<{
  value: WebsiteMilestoneStatus;
  label: string;
}> = [
  { value: "LOCKED", label: "Locked" },
  { value: "ELIGIBLE", label: "Eligible" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "DELIVERED", label: "Delivered" },
];

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getStatusBadgeClass(status: string | undefined): string {
  switch ((status ?? "").toUpperCase()) {
    case "CREDITED":
    case "APPROVED":
    case "DELIVERED":
    case "COMPLETED":
      return "bg-[#DCFCE7] text-[#15803D]";
    case "IN_PROGRESS":
      return "bg-[#E0F2FE] text-[#0369A1]";
    case "ELIGIBLE":
      return "bg-[#FFF3E8] text-[#EA580C]";
    case "PENDING":
      return "bg-[#FEF3C7] text-[#B45309]";
    case "REJECTED":
    case "REVERSED":
    case "FAILED":
      return "bg-[#FEE2E2] text-[#B91C1C]";
    default:
      return "bg-[#F3F4F6] text-[#4B5563]";
  }
}

export function AdminRewardsPanel({
  isAuthenticated,
}: {
  isAuthenticated: boolean;
}) {
  const [subTab, setSubTab] = useState<RewardsSubTab>("overview");
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [exportingKind, setExportingKind] = useState<RewardsReportKind | null>(null);

  // Overview state
  const [summary, setSummary] = useState<AdminRewardsSummaryResponse | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);

  // Referrals state
  const [referrals, setReferrals] = useState<AdminReferralItem[]>([]);
  const [referralsSearch, setReferralsSearch] = useState("");
  const [referralsStatus, setReferralsStatus] = useState("");
  const [referralsLoading, setReferralsLoading] = useState(false);

  // Commissions state
  const [commissions, setCommissions] = useState<AdminCommissionItem[]>([]);
  const [commissionsSearch, setCommissionsSearch] = useState("");
  const [commissionsStatus, setCommissionsStatus] = useState("");
  const [commissionsLoading, setCommissionsLoading] = useState(false);

  // Milestones state
  const [milestones, setMilestones] = useState<AdminMilestoneItem[]>([]);
  const [milestonesSearch, setMilestonesSearch] = useState("");
  const [milestonesStatus, setMilestonesStatus] = useState("");
  const [milestonesLoading, setMilestonesLoading] = useState(false);

  // Adjust Wallet modal
  const [adjustTarget, setAdjustTarget] = useState<AdminWalletSummaryItem | null>(null);
  const [adjustDirection, setAdjustDirection] = useState<"CREDIT" | "DEBIT">("CREDIT");
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustReason, setAdjustReason] = useState("");
  const [isAdjusting, setIsAdjusting] = useState(false);

  // Milestone edit modal
  const [milestoneTarget, setMilestoneTarget] = useState<AdminMilestoneItem | null>(null);
  const [milestoneStatusInput, setMilestoneStatusInput] =
    useState<WebsiteMilestoneStatus>("ELIGIBLE");
  const [milestoneNoteInput, setMilestoneNoteInput] = useState("");
  const [isUpdatingMilestone, setIsUpdatingMilestone] = useState(false);

  const loadSummary = useCallback(async () => {
    if (!isAuthenticated) return;
    setSummaryLoading(true);
    try {
      const data = await getAdminRewardsSummary();
      setSummary(data);
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to load rewards summary.",
      });
    } finally {
      setSummaryLoading(false);
    }
  }, [isAuthenticated]);

  const loadReferrals = useCallback(async () => {
    if (!isAuthenticated) return;
    setReferralsLoading(true);
    try {
      const res = await getAdminReferrals({
        search: referralsSearch.trim() || undefined,
        status: referralsStatus || undefined,
        limit: 50,
      });
      setReferrals(res.items);
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to load referrals.",
      });
    } finally {
      setReferralsLoading(false);
    }
  }, [isAuthenticated, referralsSearch, referralsStatus]);

  const loadCommissions = useCallback(async () => {
    if (!isAuthenticated) return;
    setCommissionsLoading(true);
    try {
      const res = await getAdminCommissions({
        search: commissionsSearch.trim() || undefined,
        status: commissionsStatus || undefined,
        limit: 50,
      });
      setCommissions(res.items);
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to load commissions.",
      });
    } finally {
      setCommissionsLoading(false);
    }
  }, [isAuthenticated, commissionsSearch, commissionsStatus]);

  const loadMilestones = useCallback(async () => {
    if (!isAuthenticated) return;
    setMilestonesLoading(true);
    try {
      const res = await getAdminMilestones({
        search: milestonesSearch.trim() || undefined,
        status: milestonesStatus || undefined,
        limit: 50,
      });
      setMilestones(res.items);
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to load website milestones.",
      });
    } finally {
      setMilestonesLoading(false);
    }
  }, [isAuthenticated, milestonesSearch, milestonesStatus]);

  useEffect(() => {
    if (!isAuthenticated) return;
    if (subTab === "overview") {
      void loadSummary();
    } else if (subTab === "referrals") {
      void loadReferrals();
    } else if (subTab === "commissions") {
      void loadCommissions();
    } else if (subTab === "milestones") {
      void loadMilestones();
    }
  }, [isAuthenticated, subTab, loadSummary, loadReferrals, loadCommissions, loadMilestones]);

  async function handleExportCsv(kind: RewardsReportKind) {
    setExportingKind(kind);
    setBanner(null);
    try {
      const params =
        kind === "referrals"
          ? { search: referralsSearch.trim() || undefined, status: referralsStatus || undefined }
          : kind === "commissions"
            ? {
                search: commissionsSearch.trim() || undefined,
                status: commissionsStatus || undefined,
              }
            : kind === "milestones"
              ? {
                  search: milestonesSearch.trim() || undefined,
                  status: milestonesStatus || undefined,
                }
              : undefined;
      const blob = await downloadRewardsReportCsv(kind, params);
      const dateTag = new Date().toISOString().slice(0, 10);
      triggerBlobDownload(blob, `pl-creations-${kind}-${dateTag}.csv`);
      setBanner({
        type: "success",
        text: `Exported ${kind} report as CSV.`,
      });
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : `Failed to export ${kind} CSV.`,
      });
    } finally {
      setExportingKind(null);
    }
  }

  function openAdjustModal(wallet: AdminWalletSummaryItem) {
    setAdjustTarget(wallet);
    setAdjustDirection("CREDIT");
    setAdjustAmount("");
    setAdjustReason("");
  }

  async function handleAdjustSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!adjustTarget) return;

    const parsedAmount = Number(adjustAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setBanner({ type: "error", text: "Please enter a valid positive amount." });
      return;
    }
    if (!adjustReason.trim()) {
      setBanner({ type: "error", text: "A reason is required for wallet adjustments." });
      return;
    }

    setIsAdjusting(true);
    setBanner(null);
    try {
      await adjustAdminWallet(adjustTarget.userId, {
        direction: adjustDirection,
        amountInr: parsedAmount,
        reason: adjustReason.trim(),
      });
      setBanner({
        type: "success",
        text: `Wallet ${adjustDirection.toLowerCase()} of ${formatRewardsInr(parsedAmount)} applied for ${adjustTarget.name}.`,
      });
      setAdjustTarget(null);
      await loadSummary();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to adjust wallet balance.",
      });
    } finally {
      setIsAdjusting(false);
    }
  }

  function openMilestoneModal(item: AdminMilestoneItem) {
    setMilestoneTarget(item);
    setMilestoneStatusInput(item.status);
    setMilestoneNoteInput(item.note ?? "");
  }

  async function handleMilestoneSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!milestoneTarget) return;

    setIsUpdatingMilestone(true);
    setBanner(null);
    try {
      await updateAdminMilestone(milestoneTarget.memberProfileId, {
        status: milestoneStatusInput,
        note: milestoneNoteInput.trim() || undefined,
      });
      setBanner({
        type: "success",
        text: `Updated website milestone for ${milestoneTarget.businessName} to ${getMilestoneLabel(milestoneStatusInput)}.`,
      });
      setMilestoneTarget(null);
      await loadMilestones();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update milestone status.",
      });
    } finally {
      setIsUpdatingMilestone(false);
    }
  }

  const kpiCards = [
    {
      label: "Rewards Distributed",
      value: summary ? formatRewardsInr(summary.totalRewardsDistributedInr) : "—",
      icon: Gift,
      iconBg: "bg-[#FFF3E8] text-[#F97316]",
    },
    {
      label: "Commissions Distributed",
      value: summary ? formatRewardsInr(summary.totalCommissionsDistributedInr) : "—",
      icon: Briefcase,
      iconBg: "bg-[#ECFDF3] text-[#16A34A]",
    },
    {
      label: "Pending Payouts",
      value: summary
        ? formatRewardsInr(
            summary.totalPendingRewardsInr + summary.totalPendingCommissionsInr
          )
        : "—",
      icon: Clock,
      iconBg: "bg-[#FEF3C7] text-[#B45309]",
    },
    {
      label: "Eligible Free Websites",
      value: summary ? String(summary.eligibleMilestonesCount) : "—",
      icon: Award,
      iconBg: "bg-[#E0F2FE] text-[#0369A1]",
    },
  ];

  return (
    <div className="mt-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-[#F1EDE8] bg-white p-3.5 shadow-[0_4px_18px_rgba(17,24,39,0.03)]">
        <div className="flex flex-wrap items-center gap-1.5">
          {SUB_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-[12.5px] font-semibold transition-all",
                  active
                    ? "bg-[#1F242B] text-white shadow-sm"
                    : "text-[#4B5563] hover:bg-[#FFF7ED] hover:text-[#111827]"
                )}
              >
                <Icon className={cn("h-4 w-4", active ? "text-[#FB923C]" : "text-[#6B7280]")} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            if (subTab === "overview") void loadSummary();
            if (subTab === "referrals") void loadReferrals();
            if (subTab === "commissions") void loadCommissions();
            if (subTab === "milestones") void loadMilestones();
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] px-3 text-[12px] font-semibold text-[#374151] hover:bg-[#FFF7ED]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {banner ? (
        <div
          role="status"
          className={cn(
            "flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-[13px] font-medium",
            banner.type === "success"
              ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]"
              : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
          )}
        >
          <span className="flex items-center gap-2">
            {banner.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            {banner.text}
          </span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Dismiss message"
            className="opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {subTab === "overview" ? (
        <div className="space-y-5">
          <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            {kpiCards.map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div
                  key={kpi.label}
                  className="flex items-center gap-3 rounded-[18px] border border-[#F1EDE8] bg-white p-4 shadow-[0_4px_18px_rgba(17,24,39,0.035)]"
                >
                  <div
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                      kpi.iconBg
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[11.5px] font-medium text-[#6B7280]">
                      {kpi.label}
                    </p>
                    <p className="mt-0.5 text-[20px] font-extrabold leading-tight text-[#111827]">
                      {kpi.value}
                    </p>
                  </div>
                </div>
              );
            })}
          </section>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div className="flex items-center gap-3 rounded-2xl border border-[#F1EDE8] bg-white px-4 py-3 shadow-sm">
              <TrendingUp className="h-4 w-4 text-[#F97316]" />
              <div className="text-[12.5px]">
                <span className="text-[#6B7280]">Successful Referrals: </span>
                <strong className="text-[#111827]">
                  {summary?.totalSuccessfulReferrals ?? "—"}
                </strong>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-[#F1EDE8] bg-white px-4 py-3 shadow-sm">
              <Users className="h-4 w-4 text-[#16A34A]" />
              <div className="text-[12.5px]">
                <span className="text-[#6B7280]">Sales Registrations: </span>
                <strong className="text-[#111827]">
                  {summary?.totalSuccessfulSalesRegistrations ?? "—"}
                </strong>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-[#F1EDE8] bg-white px-4 py-3 shadow-sm">
              <Globe className="h-4 w-4 text-[#0369A1]" />
              <div className="text-[12.5px]">
                <span className="text-[#6B7280]">Websites Delivered: </span>
                <strong className="text-[#111827]">
                  {summary?.deliveredMilestonesCount ?? "—"}
                </strong>
              </div>
            </div>
          </div>

          {summaryLoading ? (
            <div className="flex justify-center rounded-[20px] border border-[#F1EDE8] bg-white py-12">
              <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
            </div>
          ) : (
            <div className="space-y-5">
              <section className="rounded-[20px] border border-[#F1EDE8] bg-white p-5 shadow-[0_4px_18px_rgba(17,24,39,0.035)]">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-[16px] font-extrabold text-[#111827]">
                      Member Wallets
                    </h2>
                    <p className="text-[12.5px] text-[#6B7280]">
                      Referral balances for business members.
                    </p>
                  </div>
                  <span className="rounded-full bg-[#F7F8FA] px-3 py-1 text-[11.5px] font-bold text-[#374151]">
                    {summary?.memberWallets.length ?? 0} wallets
                  </span>
                </div>

                {(summary?.memberWallets ?? []).length === 0 ? (
                  <p className="py-6 text-center text-[13px] text-[#6B7280]">
                    No member wallets recorded yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[660px] text-left text-[13px]">
                      <thead className="bg-[#F7F8FA] text-[11.5px] font-semibold uppercase tracking-wide text-[#6B7280]">
                        <tr>
                          <th className="rounded-l-lg px-4 py-3">Member / Business</th>
                          <th className="px-4 py-3 text-right">Available</th>
                          <th className="px-4 py-3 text-right">Total Earned</th>
                          <th className="px-4 py-3 text-right">Pending</th>
                          <th className="px-4 py-3 text-center">Referrals</th>
                          <th className="rounded-r-lg px-4 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F3F4F6]">
                        {(summary?.memberWallets ?? []).map((w) => (
                          <tr key={w.userId} className="hover:bg-[#FFFBF7]">
                            <td className="px-4 py-3">
                              <div className="font-semibold text-[#111827]">
                                {w.businessName || w.name}
                              </div>
                              <div className="text-[11.5px] text-[#6B7280]">{w.email}</div>
                            </td>
                            <td className="px-4 py-3 text-right font-extrabold text-[#EA580C]">
                              {formatRewardsInr(w.availableBalanceInr)}
                            </td>
                            <td className="px-4 py-3 text-right font-semibold text-[#15803D]">
                              {formatRewardsInr(w.totalEarnedInr)}
                            </td>
                            <td className="px-4 py-3 text-right text-[#B45309]">
                              {formatRewardsInr(w.pendingInr)}
                            </td>
                            <td className="px-4 py-3 text-center font-semibold text-[#374151]">
                              {w.successfulCount}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => openAdjustModal(w)}
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#FED7AA] bg-[#FFF7ED] px-3 text-[12px] font-bold text-[#EA580C] hover:bg-[#FFEDD5]"
                              >
                                <Pencil className="h-3 w-3" />
                                Adjust Wallet
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className="rounded-[20px] border border-[#F1EDE8] bg-white p-5 shadow-[0_4px_18px_rgba(17,24,39,0.035)]">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-[16px] font-extrabold text-[#111827]">
                      Sales Executive Wallets
                    </h2>
                    <p className="text-[12.5px] text-[#6B7280]">
                      Commission balances for sales executives.
                    </p>
                  </div>
                  <span className="rounded-full bg-[#F7F8FA] px-3 py-1 text-[11.5px] font-bold text-[#374151]">
                    {summary?.salesWallets.length ?? 0} wallets
                  </span>
                </div>

                {(summary?.salesWallets ?? []).length === 0 ? (
                  <p className="py-6 text-center text-[13px] text-[#6B7280]">
                    No sales executive wallets recorded yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[660px] text-left text-[13px]">
                      <thead className="bg-[#F7F8FA] text-[11.5px] font-semibold uppercase tracking-wide text-[#6B7280]">
                        <tr>
                          <th className="rounded-l-lg px-4 py-3">Sales Executive</th>
                          <th className="px-4 py-3 text-right">Available</th>
                          <th className="px-4 py-3 text-right">Total Earned</th>
                          <th className="px-4 py-3 text-right">Pending</th>
                          <th className="px-4 py-3 text-center">Registrations</th>
                          <th className="rounded-r-lg px-4 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F3F4F6]">
                        {(summary?.salesWallets ?? []).map((w) => (
                          <tr key={w.userId} className="hover:bg-[#FFFBF7]">
                            <td className="px-4 py-3">
                              <div className="font-semibold text-[#111827]">{w.name}</div>
                              <div className="text-[11.5px] text-[#6B7280]">{w.email}</div>
                            </td>
                            <td className="px-4 py-3 text-right font-extrabold text-[#EA580C]">
                              {formatRewardsInr(w.availableBalanceInr)}
                            </td>
                            <td className="px-4 py-3 text-right font-semibold text-[#15803D]">
                              {formatRewardsInr(w.totalEarnedInr)}
                            </td>
                            <td className="px-4 py-3 text-right text-[#B45309]">
                              {formatRewardsInr(w.pendingInr)}
                            </td>
                            <td className="px-4 py-3 text-center font-semibold text-[#374151]">
                              {w.successfulCount}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => openAdjustModal(w)}
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#FED7AA] bg-[#FFF7ED] px-3 text-[12px] font-bold text-[#EA580C] hover:bg-[#FFEDD5]"
                              >
                                <Pencil className="h-3 w-3" />
                                Adjust Wallet
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      ) : null}

      {subTab === "referrals" ? (
        <section className="rounded-[20px] border border-[#F1EDE8] bg-white p-5 shadow-[0_4px_18px_rgba(17,24,39,0.035)]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full min-w-[220px] sm:w-auto">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                <input
                  type="search"
                  value={referralsSearch}
                  onChange={(e) => setReferralsSearch(e.target.value)}
                  placeholder="Search referrer, business, code..."
                  className="h-9 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] pl-9 pr-3 text-[12.5px] outline-none focus:border-[#F97316] focus:bg-white"
                />
              </div>
              <select
                value={referralsStatus}
                onChange={(e) => setReferralsStatus(e.target.value)}
                aria-label="Filter referrals by status"
                className="h-9 rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] px-3 text-[12.5px] font-medium text-[#374151] outline-none focus:border-[#F97316]"
              >
                <option value="">All Statuses</option>
                <option value="PENDING">Pending</option>
                <option value="CREDITED">Credited</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => void handleExportCsv("referrals")}
              disabled={exportingKind === "referrals"}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#F97316] px-4 text-[12.5px] font-bold text-white shadow-sm hover:bg-[#EA580C] disabled:opacity-60"
            >
              {exportingKind === "referrals" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              Export CSV
            </button>
          </div>

          {referralsLoading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
            </div>
          ) : referrals.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-[#6B7280]">
              No referral records match your filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-[13px]">
                <thead className="bg-[#F7F8FA] text-[11.5px] font-semibold uppercase tracking-wide text-[#6B7280]">
                  <tr>
                    <th className="rounded-l-lg px-4 py-3">Code</th>
                    <th className="px-4 py-3">Referrer</th>
                    <th className="px-4 py-3">Referred Business</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3 text-right">Reward</th>
                    <th className="rounded-r-lg px-4 py-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F6]">
                  {referrals.map((ref) => (
                    <tr key={ref.id} className="hover:bg-[#FFFBF7]">
                      <td className="px-4 py-3 font-mono text-[12px] font-bold text-[#EA580C]">
                        {ref.referralCode}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#111827]">
                          {ref.referrerBusinessName || ref.referrerName}
                        </div>
                        {ref.referrerEmail ? (
                          <div className="text-[11.5px] text-[#6B7280]">
                            {ref.referrerEmail}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#111827]">
                          {ref.referredBusinessName}
                        </div>
                        {ref.referredOwnerName || ref.referredEmail ? (
                          <div className="text-[11.5px] text-[#6B7280]">
                            {ref.referredOwnerName || ref.referredEmail}
                          </div>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-[12.5px] text-[#6B7280]">
                        {formatRewardsDate(ref.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-extrabold text-[#15803D]">
                        +{formatRewardsInr(ref.rewardAmountInr)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-center">
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                            getStatusBadgeClass(ref.status)
                          )}
                        >
                          {ref.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {subTab === "commissions" ? (
        <section className="rounded-[20px] border border-[#F1EDE8] bg-white p-5 shadow-[0_4px_18px_rgba(17,24,39,0.035)]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full min-w-[220px] sm:w-auto">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                <input
                  type="search"
                  value={commissionsSearch}
                  onChange={(e) => setCommissionsSearch(e.target.value)}
                  placeholder="Search executive, member..."
                  className="h-9 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] pl-9 pr-3 text-[12.5px] outline-none focus:border-[#F97316] focus:bg-white"
                />
              </div>
              <select
                value={commissionsStatus}
                onChange={(e) => setCommissionsStatus(e.target.value)}
                aria-label="Filter commissions by status"
                className="h-9 rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] px-3 text-[12.5px] font-medium text-[#374151] outline-none focus:border-[#F97316]"
              >
                <option value="">All Statuses</option>
                <option value="PENDING">Pending</option>
                <option value="CREDITED">Credited</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => void handleExportCsv("commissions")}
              disabled={exportingKind === "commissions"}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#F97316] px-4 text-[12.5px] font-bold text-white shadow-sm hover:bg-[#EA580C] disabled:opacity-60"
            >
              {exportingKind === "commissions" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              Export CSV
            </button>
          </div>

          {commissionsLoading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
            </div>
          ) : commissions.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-[#6B7280]">
              No commission records match your filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-[13px]">
                <thead className="bg-[#F7F8FA] text-[11.5px] font-semibold uppercase tracking-wide text-[#6B7280]">
                  <tr>
                    <th className="rounded-l-lg px-4 py-3">Sales Executive</th>
                    <th className="px-4 py-3">Member / Business</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3 text-right">Commission</th>
                    <th className="rounded-r-lg px-4 py-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F6]">
                  {commissions.map((item) => (
                    <tr key={item.id} className="hover:bg-[#FFFBF7]">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#111827]">
                          {item.salesExecutiveName}
                        </div>
                        {item.salesExecutiveEmail ? (
                          <div className="text-[11.5px] text-[#6B7280]">
                            {item.salesExecutiveEmail}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#111827]">
                          {item.businessName || item.memberName}
                        </div>
                        {item.description ? (
                          <div className="text-[11.5px] text-[#6B7280]">
                            {item.description}
                          </div>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-[12.5px] text-[#6B7280]">
                        {formatRewardsDate(item.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-extrabold text-[#15803D]">
                        +{formatRewardsInr(item.amountInr)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-center">
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                            getStatusBadgeClass(item.status)
                          )}
                        >
                          {item.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {subTab === "milestones" ? (
        <section className="rounded-[20px] border border-[#F1EDE8] bg-white p-5 shadow-[0_4px_18px_rgba(17,24,39,0.035)]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full min-w-[220px] sm:w-auto">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                <input
                  type="search"
                  value={milestonesSearch}
                  onChange={(e) => setMilestonesSearch(e.target.value)}
                  placeholder="Search member or business..."
                  className="h-9 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] pl-9 pr-3 text-[12.5px] outline-none focus:border-[#F97316] focus:bg-white"
                />
              </div>
              <select
                value={milestonesStatus}
                onChange={(e) => setMilestonesStatus(e.target.value)}
                aria-label="Filter milestones by status"
                className="h-9 rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] px-3 text-[12.5px] font-medium text-[#374151] outline-none focus:border-[#F97316]"
              >
                <option value="">All Statuses</option>
                {MILESTONE_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => void handleExportCsv("milestones")}
              disabled={exportingKind === "milestones"}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#F97316] px-4 text-[12.5px] font-bold text-white shadow-sm hover:bg-[#EA580C] disabled:opacity-60"
            >
              {exportingKind === "milestones" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              Export CSV
            </button>
          </div>

          {milestonesLoading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
            </div>
          ) : milestones.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-[#6B7280]">
              No free website milestones found for the current filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-[13px]">
                <thead className="bg-[#F7F8FA] text-[11.5px] font-semibold uppercase tracking-wide text-[#6B7280]">
                  <tr>
                    <th className="rounded-l-lg px-4 py-3">Business / Member</th>
                    <th className="px-4 py-3">Progress</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Note</th>
                    <th className="rounded-r-lg px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F6]">
                  {milestones.map((item) => {
                    const target = Math.max(1, item.targetCount || 50);
                    const pct = Math.min(100, Math.round((item.successfulReferrals / target) * 100));
                    return (
                      <tr key={item.memberProfileId} className="hover:bg-[#FFFBF7]">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#111827]">
                            {item.businessName}
                          </div>
                          <div className="text-[11.5px] text-[#6B7280]">
                            {item.ownerName || item.email || "—"}
                            {item.referralCode ? ` · ${item.referralCode}` : ""}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="w-36">
                            <div className="flex justify-between text-[11.5px] font-bold text-[#374151]">
                              <span>
                                {item.successfulReferrals} / {target}
                              </span>
                              <span className="text-[#EA580C]">{pct}%</span>
                            </div>
                            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#F3F4F6]">
                              <div
                                className="h-full rounded-full bg-[#F97316]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={cn(
                              "inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                              getStatusBadgeClass(item.status)
                            )}
                          >
                            {getMilestoneLabel(item.status)}
                          </span>
                        </td>
                        <td className="max-w-[200px] truncate px-4 py-3 text-[12.5px] text-[#6B7280]">
                          {item.note || "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => openMilestoneModal(item)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#FED7AA] bg-[#FFF7ED] px-3 text-[12px] font-bold text-[#EA580C] hover:bg-[#FFEDD5]"
                          >
                            <Pencil className="h-3 w-3" />
                            Manage
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {/* Adjust Wallet Modal */}
      {adjustTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Adjust Wallet Balance"
        >
          <form
            onSubmit={handleAdjustSubmit}
            className="w-full max-w-md rounded-[22px] border border-[#F1EDE8] bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between border-b border-[#F3F4F6] pb-3.5">
              <div>
                <h3 className="text-[17px] font-extrabold text-[#111827]">
                  Adjust Wallet
                </h3>
                <p className="mt-0.5 text-[12.5px] text-[#6B7280]">
                  {adjustTarget.businessName || adjustTarget.name} · Current:{" "}
                  <strong className="text-[#EA580C]">
                    {formatRewardsInr(adjustTarget.availableBalanceInr)}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#FAF9F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-[12.5px] font-semibold text-[#374151]">
                  Adjustment Type
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {(["CREDIT", "DEBIT"] as const).map((dir) => (
                    <button
                      key={dir}
                      type="button"
                      onClick={() => setAdjustDirection(dir)}
                      className={cn(
                        "h-10 rounded-xl border text-[13px] font-bold transition-colors",
                        adjustDirection === dir
                          ? dir === "CREDIT"
                            ? "border-[#16A34A] bg-[#ECFDF3] text-[#15803D]"
                            : "border-[#EF4444] bg-[#FEF2F2] text-[#B91C1C]"
                          : "border-[#E5E7EB] bg-white text-[#4B5563] hover:bg-[#F9FAFB]"
                      )}
                    >
                      {dir === "CREDIT" ? "Credit (+)" : "Debit (-)"}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="adjust-amount"
                  className="mb-1.5 block text-[12.5px] font-semibold text-[#374151]"
                >
                  Amount (INR) <span className="text-[#EF4444]">*</span>
                </label>
                <input
                  id="adjust-amount"
                  type="number"
                  min={1}
                  step="1"
                  required
                  value={adjustAmount}
                  onChange={(e) => setAdjustAmount(e.target.value)}
                  placeholder="e.g. 20"
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 text-[13.5px] text-[#111827] outline-none focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="adjust-reason"
                  className="mb-1.5 block text-[12.5px] font-semibold text-[#374151]"
                >
                  Reason <span className="text-[#EF4444]">*</span>
                </label>
                <textarea
                  id="adjust-reason"
                  rows={3}
                  required
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  placeholder="Required audit note explaining this adjustment..."
                  className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-[13.5px] text-[#111827] outline-none focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2.5 border-t border-[#F3F4F6] pt-4">
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="h-10 rounded-xl border border-[#E5E7EB] px-4 text-[13px] font-semibold text-[#374151] hover:bg-[#F9FAFB]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isAdjusting}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F97316] px-5 text-[13px] font-bold text-white shadow-sm hover:bg-[#EA580C] disabled:opacity-60"
              >
                {isAdjusting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Apply Adjustment
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Update Milestone Modal */}
      {milestoneTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Manage Free Website Milestone"
        >
          <form
            onSubmit={handleMilestoneSubmit}
            className="w-full max-w-md rounded-[22px] border border-[#F1EDE8] bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between border-b border-[#F3F4F6] pb-3.5">
              <div>
                <h3 className="text-[17px] font-extrabold text-[#111827]">
                  Manage Website Milestone
                </h3>
                <p className="mt-0.5 text-[12.5px] text-[#6B7280]">
                  {milestoneTarget.businessName} ·{" "}
                  <strong className="text-[#EA580C]">
                    {milestoneTarget.successfulReferrals} /{" "}
                    {milestoneTarget.targetCount || 50}
                  </strong>{" "}
                  referrals
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMilestoneTarget(null)}
                className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#FAF9F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="milestone-status"
                  className="mb-1.5 block text-[12.5px] font-semibold text-[#374151]"
                >
                  Milestone Status
                </label>
                <select
                  id="milestone-status"
                  value={milestoneStatusInput}
                  onChange={(e) =>
                    setMilestoneStatusInput(e.target.value as WebsiteMilestoneStatus)
                  }
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 text-[13.5px] text-[#111827] outline-none focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15"
                >
                  {MILESTONE_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="milestone-note"
                  className="mb-1.5 block text-[12.5px] font-semibold text-[#374151]"
                >
                  Admin Note{" "}
                  <span className="font-normal text-[#6B7280]">(Optional)</span>
                </label>
                <textarea
                  id="milestone-note"
                  rows={3}
                  value={milestoneNoteInput}
                  onChange={(e) => setMilestoneNoteInput(e.target.value)}
                  placeholder="Share website delivery URL, progress update, or internal note..."
                  className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-[13.5px] text-[#111827] outline-none focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2.5 border-t border-[#F3F4F6] pt-4">
              <button
                type="button"
                onClick={() => setMilestoneTarget(null)}
                className="h-10 rounded-xl border border-[#E5E7EB] px-4 text-[13px] font-semibold text-[#374151] hover:bg-[#F9FAFB]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isUpdatingMilestone}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F97316] px-5 text-[13px] font-bold text-white shadow-sm hover:bg-[#EA580C] disabled:opacity-60"
              >
                {isUpdatingMilestone ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Save Status
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
