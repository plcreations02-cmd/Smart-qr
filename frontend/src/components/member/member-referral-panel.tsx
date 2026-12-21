"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Award,
  Check,
  Copy,
  Gift,
  Globe,
  Loader2,
  RefreshCw,
  Share2,
  Sparkles,
  Users,
} from "lucide-react";
import {
  buildReferralShareUrl,
  formatRewardsDate,
  formatRewardsInr,
  getMemberReferrals,
  getMilestoneLabel,
  type MemberReferralsResponse,
  type RewardStatus,
  type WebsiteMilestoneStatus,
} from "@/lib/rewards-api";
import { cn } from "@/lib/utils";

function getMilestoneBadgeClass(status: WebsiteMilestoneStatus): string {
  switch ((status ?? "LOCKED").toUpperCase()) {
    case "DELIVERED":
      return "bg-[#DCFCE7] text-[#15803D] ring-1 ring-[#BBF7D0]";
    case "IN_PROGRESS":
      return "bg-[#E0F2FE] text-[#0369A1] ring-1 ring-[#BAE6FD]";
    case "ELIGIBLE":
      return "bg-[#FFF3E8] text-[#EA580C] ring-1 ring-[#FDBA74]";
    default:
      return "bg-[#F3F4F6] text-[#4B5563] ring-1 ring-[#E5E7EB]";
  }
}

function getReferralStatusClass(status: RewardStatus): string {
  switch ((status ?? "").toUpperCase()) {
    case "CREDITED":
    case "APPROVED":
      return "bg-[#DCFCE7] text-[#15803D]";
    case "PENDING":
      return "bg-[#FEF3C7] text-[#B45309]";
    case "REJECTED":
    case "REVERSED":
      return "bg-[#FEE2E2] text-[#B91C1C]";
    default:
      return "bg-[#F3F4F6] text-[#374151]";
  }
}

export function MemberReferralPanel() {
  const [data, setData] = useState<MemberReferralsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const loadReferrals = useCallback(async (refresh = false) => {
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setError("");
    try {
      const response = await getMemberReferrals();
      setData(response);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load referral details right now."
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadReferrals();
  }, [loadReferrals]);

  async function copyText(text: string, target: "code" | "url") {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      if (target === "code") {
        setCopiedCode(true);
        window.setTimeout(() => setCopiedCode(false), 2000);
      } else {
        setCopiedUrl(true);
        window.setTimeout(() => setCopiedUrl(false), 2000);
      }
    } catch {
      // Clipboard API unavailable
    }
  }

  if (isLoading) {
    return (
      <div className="mt-6 flex min-h-[280px] items-center justify-center rounded-[22px] border border-[#F1EDE8] bg-white p-8 shadow-[0_6px_24px_rgba(17,24,39,0.035)]">
        <div className="flex flex-col items-center gap-3 text-center">
          <Loader2 className="h-7 w-7 animate-spin text-[#F97316]" />
          <p className="text-[13.5px] font-medium text-[#6B7280]">
            Loading your referral dashboard...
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
                Unable to Load Referrals
              </h2>
              <p className="mt-1 text-[13px] text-[#B91C1C]">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadReferrals(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-4 text-[12.5px] font-bold text-[#991B1B] shadow-sm ring-1 ring-[#FECACA] hover:bg-[#FEE2E2]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  const referralsData = data ?? {
    referralCode: "",
    referralUrl: "",
    successfulReferrals: 0,
    pendingReferrals: 0,
    totalReferralEarnedInr: 0,
    milestone: {
      currentCount: 0,
      targetCount: 50,
      status: "LOCKED" as WebsiteMilestoneStatus,
    },
    referrals: [],
  };

  const shareUrl = buildReferralShareUrl(
    referralsData.referralCode,
    referralsData.referralUrl
  );
  const milestoneCurrent = referralsData.milestone.currentCount;
  const milestoneTarget = Math.max(1, referralsData.milestone.targetCount || 50);
  const progressPct = Math.min(100, Math.round((milestoneCurrent / milestoneTarget) * 100));
  const remaining = Math.max(0, milestoneTarget - milestoneCurrent);
  const milestoneStatus = referralsData.milestone.status;
  const isUnlocked =
    milestoneStatus === "ELIGIBLE" ||
    milestoneStatus === "IN_PROGRESS" ||
    milestoneStatus === "DELIVERED" ||
    milestoneCurrent >= milestoneTarget;

  return (
    <div className="mt-6 space-y-5">
      {isUnlocked ? (
        <div
          role="status"
          className="flex flex-wrap items-start gap-3 rounded-[20px] border border-[#FDBA74] bg-gradient-to-r from-[#FFF7ED] via-[#FFEDD5] to-[#FFF7ED] p-5 shadow-[0_6px_20px_rgba(249,115,22,0.12)]"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F97316] text-white shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-[16px] font-extrabold text-[#9A3412]">
              Congratulations! Free Website Milestone Unlocked 🎉
            </h2>
            <p className="mt-1 text-[13px] text-[#7C2D12]">
              {milestoneStatus === "DELIVERED"
                ? "Your complimentary business website has been delivered by the PL Creations team."
                : milestoneStatus === "IN_PROGRESS"
                  ? "Our team is currently building your complimentary business website."
                  : "You reached 50 successful referrals! Your account is eligible for a free business website. Our team will reach out shortly."}
            </p>
            {referralsData.milestone.note ? (
              <p className="mt-1.5 rounded-lg bg-white/70 px-3 py-1.5 text-[12px] font-medium text-[#9A3412]">
                Admin Note: {referralsData.milestone.note}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="rounded-[22px] border border-[#F1EDE8] bg-white p-5 shadow-[0_6px_24px_rgba(17,24,39,0.035)] sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF3E8] text-[#F97316]">
                <Gift className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-[16px] font-extrabold text-[#111827]">
                  Your Referral Link
                </h2>
                <p className="text-[12.5px] text-[#6B7280]">
                  Earn ₹20 per approved business referral + unlock a free website at 50 referrals.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadReferrals(true)}
              disabled={isRefreshing}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#E5E0D8] bg-[#FAF9F7] px-3 text-[12px] font-semibold text-[#374151] hover:bg-[#FFF7ED] disabled:opacity-60"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", isRefreshing && "animate-spin")} />
              Refresh
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-[0.42fr_0.58fr]">
            <div className="rounded-xl border border-[#FFE4C8] bg-[#FFFBF7] p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#9A3412]">
                Unique Code
              </p>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <span className="truncate font-mono text-[16px] font-extrabold text-[#111827]">
                  {referralsData.referralCode || "—"}
                </span>
                <button
                  type="button"
                  onClick={() => void copyText(referralsData.referralCode, "code")}
                  disabled={!referralsData.referralCode}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 text-[11.5px] font-bold text-[#EA580C] ring-1 ring-[#FED7AA] transition-colors hover:bg-[#FFF7ED] disabled:opacity-50"
                >
                  {copiedCode ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
                Shareable Referral URL
              </p>
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  aria-label="Shareable referral link"
                  className="w-full truncate bg-transparent text-[12.5px] font-medium text-[#374151] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void copyText(shareUrl, "url")}
                  disabled={!shareUrl}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-[#F97316] px-3 text-[11.5px] font-bold text-white shadow-sm transition-colors hover:bg-[#EA580C] disabled:opacity-50"
                >
                  {copiedUrl ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Share2 className="h-3.5 w-3.5" />
                      Copy Link
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-[#F7F8FA] p-3">
              <p className="text-[11px] font-medium text-[#6B7280]">Successful</p>
              <p className="mt-0.5 text-[20px] font-extrabold text-[#111827]">
                {referralsData.successfulReferrals}
              </p>
            </div>
            <div className="rounded-xl bg-[#F7F8FA] p-3">
              <p className="text-[11px] font-medium text-[#6B7280]">Pending</p>
              <p className="mt-0.5 text-[20px] font-extrabold text-[#B45309]">
                {referralsData.pendingReferrals}
              </p>
            </div>
            <div className="rounded-xl bg-[#F7F8FA] p-3">
              <p className="text-[11px] font-medium text-[#6B7280]">Total Earned</p>
              <p className="mt-0.5 text-[20px] font-extrabold text-[#15803D]">
                {formatRewardsInr(referralsData.totalReferralEarnedInr)}
              </p>
            </div>
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-[22px] border border-[#FBE7D3] bg-gradient-to-br from-[#1F242B] via-[#262C35] to-[#1F242B] p-5 text-white shadow-[0_8px_24px_rgba(17,24,39,0.12)] sm:p-6">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F97316]/20 text-[#FDBA74]">
                  <Globe className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-[15.5px] font-extrabold">
                    Free Website Milestone
                  </h3>
                  <p className="text-[12px] text-white/70">
                    {milestoneTarget} successful referrals
                  </p>
                </div>
              </div>
              <span
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold",
                  getMilestoneBadgeClass(milestoneStatus)
                )}
              >
                <Award className="h-3 w-3" />
                {getMilestoneLabel(milestoneStatus)}
              </span>
            </div>

            <div className="mt-6">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[28px] font-extrabold tracking-tight">
                  {milestoneCurrent}{" "}
                  <span className="text-[16px] font-semibold text-white/55">
                    / {milestoneTarget}
                  </span>
                </span>
                <span className="text-[13px] font-bold text-[#FDBA74]">
                  {progressPct}%
                </span>
              </div>

              <div
                className="mt-2.5 h-3 w-full overflow-hidden rounded-full bg-white/15"
                role="progressbar"
                aria-valuenow={milestoneCurrent}
                aria-valuemin={0}
                aria-valuemax={milestoneTarget}
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#F97316] to-[#FB923C] transition-all duration-500"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <p className="mt-3 text-[12.5px] text-white/75">
                {remaining > 0
                  ? `${remaining} more approved ${remaining === 1 ? "referral" : "referrals"} to unlock your free business website.`
                  : "Target reached! Your free business website milestone is unlocked."}
              </p>
            </div>
          </div>

          <div className="mt-5 flex items-center gap-2 rounded-xl bg-white/10 px-3.5 py-2.5 text-[12px] text-white/85">
            <Users className="h-4 w-4 shrink-0 text-[#FDBA74]" />
            <span>Only approved member registrations count toward the milestone.</span>
          </div>
        </section>
      </div>

      <section className="rounded-[22px] border border-[#F1EDE8] bg-white p-5 shadow-[0_6px_24px_rgba(17,24,39,0.035)] sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#F3F4F6] pb-3.5">
          <div>
            <h3 className="text-[16px] font-extrabold text-[#111827]">
              Referral History
            </h3>
            <p className="mt-0.5 text-[12.5px] text-[#6B7280]">
              Businesses that registered using your referral code or link.
            </p>
          </div>
          <span className="rounded-full bg-[#F7F8FA] px-3 py-1 text-[11.5px] font-bold text-[#374151]">
            {referralsData.referrals.length}{" "}
            {referralsData.referrals.length === 1 ? "referral" : "referrals"}
          </span>
        </div>

        {referralsData.referrals.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E5E0D8] bg-[#FAF9F7] px-6 py-10 text-center">
            <Gift className="mx-auto h-8 w-8 text-[#F97316]" />
            <p className="mt-3 text-[14px] font-bold text-[#111827]">
              No referrals yet
            </p>
            <p className="mt-1 text-[12.5px] text-[#6B7280]">
              Copy your referral link above and invite local businesses to join PL Creations.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-[13px]">
              <thead className="bg-[#F7F8FA] text-[11.5px] font-semibold uppercase tracking-wide text-[#6B7280]">
                <tr>
                  <th className="rounded-l-lg px-4 py-3">Business</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Reward</th>
                  <th className="rounded-r-lg px-4 py-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6]">
                {referralsData.referrals.map((ref) => (
                  <tr key={ref.id} className="hover:bg-[#FFFBF7]">
                    <td className="px-4 py-3 font-semibold text-[#111827]">
                      {ref.referredBusinessName}
                    </td>
                    <td className="px-4 py-3 text-[#4B5563]">
                      {ref.referredOwnerName || ref.referredEmail || "—"}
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
                          getReferralStatusClass(ref.status)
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
    </div>
  );
}
