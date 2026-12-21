"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Loader2,
  RefreshCw,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import {
  formatRewardsDate,
  formatRewardsInr,
  getMemberWallet,
  type MemberWalletResponse,
  type RewardStatus,
  type WalletTransactionType,
} from "@/lib/rewards-api";
import { cn } from "@/lib/utils";

function getStatusBadgeClass(status: RewardStatus): string {
  switch ((status ?? "").toUpperCase()) {
    case "CREDITED":
    case "APPROVED":
    case "COMPLETED":
      return "bg-[#DCFCE7] text-[#15803D]";
    case "PENDING":
      return "bg-[#FEF3C7] text-[#B45309]";
    case "REJECTED":
    case "REVERSED":
    case "FAILED":
      return "bg-[#FEE2E2] text-[#B91C1C]";
    default:
      return "bg-[#F3F4F6] text-[#374151]";
  }
}

function getTransactionTypeLabel(type: WalletTransactionType): string {
  switch ((type ?? "").toUpperCase()) {
    case "REFERRAL_REWARD":
      return "Referral Reward";
    case "SALES_COMMISSION":
      return "Sales Commission";
    case "ADMIN_CREDIT":
      return "Admin Credit";
    case "ADMIN_DEBIT":
      return "Admin Debit";
    case "PAYOUT":
      return "Payout";
    case "REVERSAL":
      return "Reversal";
    default:
      return type.replace(/_/g, " ");
  }
}

function isDebitTransaction(type: WalletTransactionType, amountInr: number): boolean {
  const normalized = (type ?? "").toUpperCase();
  return (
    amountInr < 0 ||
    normalized === "ADMIN_DEBIT" ||
    normalized === "PAYOUT" ||
    normalized === "REVERSAL"
  );
}

export function MemberWalletPanel({
  onOpenReferrals,
}: {
  onOpenReferrals?: () => void;
}) {
  const [data, setData] = useState<MemberWalletResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadWallet = useCallback(async (refresh = false) => {
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setError("");
    try {
      const response = await getMemberWallet();
      setData(response);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load wallet details right now."
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadWallet();
  }, [loadWallet]);

  if (isLoading) {
    return (
      <div className="mt-6 flex min-h-[280px] items-center justify-center rounded-[22px] border border-[#F1EDE8] bg-white p-8 shadow-[0_6px_24px_rgba(17,24,39,0.035)]">
        <div className="flex flex-col items-center gap-3 text-center">
          <Loader2 className="h-7 w-7 animate-spin text-[#F97316]" />
          <p className="text-[13.5px] font-medium text-[#6B7280]">
            Loading your wallet ledger...
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mt-6 rounded-[22px] border border-[#FECACA] bg-[#FEF2F2] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#B91C1C]" />
            <div>
              <h2 className="text-[15px] font-bold text-[#991B1B]">
                Unable to Load Wallet
              </h2>
              <p className="mt-1 text-[13px] text-[#B91C1C]">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadWallet(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-4 text-[12.5px] font-bold text-[#991B1B] shadow-sm ring-1 ring-[#FECACA] hover:bg-[#FEE2E2]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  const wallet = data ?? {
    availableBalanceInr: 0,
    totalEarnedInr: 0,
    pendingRewardsInr: 0,
    successfulReferrals: 0,
    transactions: [],
  };

  const kpiCards = [
    {
      label: "Available Balance",
      value: formatRewardsInr(wallet.availableBalanceInr),
      icon: Wallet,
      iconBg: "bg-[#FFF3E8] text-[#F97316]",
      highlight: true,
    },
    {
      label: "Total Rewards Earned",
      value: formatRewardsInr(wallet.totalEarnedInr),
      icon: TrendingUp,
      iconBg: "bg-[#ECFDF3] text-[#16A34A]",
      highlight: false,
    },
    {
      label: "Pending Rewards",
      value: formatRewardsInr(wallet.pendingRewardsInr),
      icon: Clock,
      iconBg: "bg-[#FEF3C7] text-[#B45309]",
      highlight: false,
    },
    {
      label: "Successful Referrals",
      value: String(wallet.successfulReferrals),
      icon: Users,
      iconBg: "bg-[#E0F2FE] text-[#0369A1]",
      highlight: false,
    },
  ];

  return (
    <div className="mt-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-[#FBE7D3] bg-gradient-to-r from-[#1F242B] to-[#2B313B] p-5 text-white shadow-[0_8px_24px_rgba(17,24,39,0.12)]">
        <div>
          <p className="text-[11.5px] font-bold uppercase tracking-[0.08em] text-[#FDBA74]">
            PL Creations Member Wallet
          </p>
          <h2 className="mt-1 text-[26px] font-extrabold leading-tight">
            {formatRewardsInr(wallet.availableBalanceInr)}
          </h2>
          <p className="mt-1 text-[12.5px] text-white/75">
            Earn ₹20 for every approved business registration through your referral link.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadWallet(true)}
            disabled={isRefreshing}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-white/20 disabled:opacity-60"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", isRefreshing && "animate-spin")} />
            Refresh
          </button>
          {onOpenReferrals ? (
            <button
              type="button"
              onClick={onOpenReferrals}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#F97316] px-4 text-[12.5px] font-bold text-white shadow-[0_4px_12px_rgba(249,115,22,0.35)] transition-colors hover:bg-[#EA580C]"
            >
              Refer &amp; Earn
            </button>
          ) : null}
        </div>
      </div>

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
                <p
                  className={cn(
                    "mt-0.5 text-[20px] font-extrabold leading-tight sm:text-[22px]",
                    kpi.highlight ? "text-[#EA580C]" : "text-[#111827]"
                  )}
                >
                  {kpi.value}
                </p>
              </div>
            </div>
          );
        })}
      </section>

      <section className="rounded-[22px] border border-[#F1EDE8] bg-white p-5 shadow-[0_6px_24px_rgba(17,24,39,0.035)] sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#F3F4F6] pb-3.5">
          <div>
            <h3 className="text-[16px] font-extrabold text-[#111827]">
              Transaction Ledger
            </h3>
            <p className="mt-0.5 text-[12.5px] text-[#6B7280]">
              Complete history of your referral credits and wallet adjustments.
            </p>
          </div>
          <span className="rounded-full bg-[#F7F8FA] px-3 py-1 text-[11.5px] font-bold text-[#374151]">
            {wallet.transactions.length}{" "}
            {wallet.transactions.length === 1 ? "entry" : "entries"}
          </span>
        </div>

        {wallet.transactions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E5E0D8] bg-[#FAF9F7] px-6 py-10 text-center">
            <Wallet className="mx-auto h-8 w-8 text-[#F97316]" />
            <p className="mt-3 text-[14px] font-bold text-[#111827]">
              No wallet transactions yet
            </p>
            <p className="mt-1 text-[12.5px] text-[#6B7280]">
              Share your referral link to start earning ₹20 rewards per approved business.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-[13px]">
              <thead className="bg-[#F7F8FA] text-[11.5px] font-semibold uppercase tracking-wide text-[#6B7280]">
                <tr>
                  <th className="rounded-l-lg px-4 py-3">Date</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="rounded-r-lg px-4 py-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6]">
                {wallet.transactions.map((tx) => {
                  const isDebit = isDebitTransaction(tx.type, tx.amountInr);
                  const absAmount = Math.abs(tx.amountInr);
                  return (
                    <tr key={tx.id} className="hover:bg-[#FFFBF7]">
                      <td className="whitespace-nowrap px-4 py-3 text-[12.5px] text-[#6B7280]">
                        {formatRewardsDate(tx.createdAt)}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#111827]">
                        {tx.description}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-[12px] font-semibold text-[#4B5563]">
                        {getTransactionTypeLabel(tx.type)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 font-extrabold",
                            isDebit ? "text-[#B91C1C]" : "text-[#15803D]"
                          )}
                        >
                          {isDebit ? (
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          ) : (
                            <ArrowDownLeft className="h-3.5 w-3.5" />
                          )}
                          {isDebit ? "-" : "+"}
                          {formatRewardsInr(absAmount)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-center">
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                            getStatusBadgeClass(tx.status)
                          )}
                        >
                          {tx.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
