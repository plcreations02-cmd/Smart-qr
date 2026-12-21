import { getAuthSession } from "./auth";
import { env } from "./env";

export type WalletTransactionType =
  | "REFERRAL_REWARD"
  | "SALES_COMMISSION"
  | "ADMIN_CREDIT"
  | "ADMIN_DEBIT"
  | "PAYOUT"
  | "REVERSAL"
  | string;

export type RewardStatus = "PENDING" | "CREDITED" | "REJECTED" | "REVERSED" | string;

export type WebsiteMilestoneStatus =
  | "LOCKED"
  | "ELIGIBLE"
  | "IN_PROGRESS"
  | "DELIVERED";

export type RewardsReportKind = "referrals" | "commissions" | "milestones" | "wallets";

export interface WalletTransactionItem {
  id: string;
  type: WalletTransactionType;
  amountInr: number;
  description: string;
  status: RewardStatus;
  balanceAfterInr?: number | null;
  referenceId?: string | null;
  memberName?: string | null;
  businessName?: string | null;
  createdAt: string;
}

export interface MemberWalletResponse {
  walletId?: string;
  availableBalanceInr: number;
  totalEarnedInr: number;
  pendingRewardsInr: number;
  successfulReferrals: number;
  transactions: WalletTransactionItem[];
}

export interface ReferralHistoryItem {
  id: string;
  referredBusinessName: string;
  referredOwnerName?: string | null;
  referredEmail?: string | null;
  status: RewardStatus;
  rewardAmountInr: number;
  source?: string | null;
  createdAt: string;
  creditedAt?: string | null;
}

export interface MemberMilestoneSummary {
  currentCount: number;
  targetCount: number;
  status: WebsiteMilestoneStatus;
  note?: string | null;
  eligibleAt?: string | null;
  updatedAt?: string | null;
}

export interface MemberReferralsResponse {
  referralCode: string;
  referralUrl: string;
  successfulReferrals: number;
  pendingReferrals: number;
  totalReferralEarnedInr: number;
  milestone: MemberMilestoneSummary;
  referrals: ReferralHistoryItem[];
}

export interface SalesCommissionItem {
  id: string;
  memberProfileId?: string;
  memberName: string;
  businessName?: string | null;
  description: string;
  amountInr: number;
  status: RewardStatus;
  createdAt: string;
  creditedAt?: string | null;
}

export interface SalesWalletResponse {
  walletId?: string;
  availableBalanceInr: number;
  totalCommissionEarnedInr: number;
  pendingCommissionInr: number;
  successfulRegistrations: number;
  transactions: SalesCommissionItem[];
}

export interface AdminWalletSummaryItem {
  walletId?: string;
  userId: string;
  name: string;
  businessName?: string | null;
  email: string;
  role: "MEMBER" | "SALES_EXECUTIVE" | string;
  availableBalanceInr: number;
  totalEarnedInr: number;
  pendingInr: number;
  successfulCount: number;
  updatedAt?: string | null;
}

export interface AdminRewardsSummaryResponse {
  totalRewardsDistributedInr: number;
  totalPendingRewardsInr: number;
  totalCommissionsDistributedInr: number;
  totalPendingCommissionsInr: number;
  totalSuccessfulReferrals: number;
  totalSuccessfulSalesRegistrations: number;
  eligibleMilestonesCount: number;
  deliveredMilestonesCount: number;
  memberWallets: AdminWalletSummaryItem[];
  salesWallets: AdminWalletSummaryItem[];
}

export interface AdminRewardsQueryParams {
  search?: string;
  status?: string;
  page?: number;
  limit?: number;
}

export interface AdminPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AdminReferralItem {
  id: string;
  referralCode: string;
  referrerName: string;
  referrerBusinessName?: string | null;
  referrerEmail?: string | null;
  referredBusinessName: string;
  referredOwnerName?: string | null;
  referredEmail?: string | null;
  rewardAmountInr: number;
  status: RewardStatus;
  createdAt: string;
  creditedAt?: string | null;
}

export interface AdminReferralsResponse {
  items: AdminReferralItem[];
  pagination: AdminPagination;
}

export interface AdminCommissionItem {
  id: string;
  salesExecutiveName: string;
  salesExecutiveEmail?: string | null;
  memberName: string;
  businessName?: string | null;
  description?: string | null;
  amountInr: number;
  status: RewardStatus;
  createdAt: string;
  creditedAt?: string | null;
}

export interface AdminCommissionsResponse {
  items: AdminCommissionItem[];
  pagination: AdminPagination;
}

export interface AdminMilestoneItem {
  memberProfileId: string;
  userId?: string;
  businessName: string;
  ownerName?: string | null;
  email?: string | null;
  referralCode?: string | null;
  successfulReferrals: number;
  targetCount: number;
  status: WebsiteMilestoneStatus;
  note?: string | null;
  eligibleAt?: string | null;
  updatedAt?: string | null;
}

export interface AdminMilestonesResponse {
  items: AdminMilestoneItem[];
  pagination: AdminPagination;
}

export interface UpdateAdminMilestonePayload {
  status: WebsiteMilestoneStatus;
  note?: string;
}

export interface AdjustAdminWalletPayload {
  direction: "CREDIT" | "DEBIT";
  amountInr: number;
  reason: string;
}

export interface AdjustAdminWalletResponse {
  userId: string;
  availableBalanceInr: number;
  transaction?: WalletTransactionItem;
  message?: string;
}

export class RewardsApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "RewardsApiError";
    this.status = status;
  }
}

function resolveAccessToken(explicitToken?: string): string {
  const token = explicitToken ?? getAuthSession()?.accessToken;
  if (!token) {
    throw new RewardsApiError("Please sign in to access rewards and wallet data.", 401);
  }
  return token;
}

function buildQueryString(
  params?: Record<string, string | number | boolean | undefined | null>
): string {
  if (!params) {
    return "";
  }
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      searchParams.set(key, String(value).trim());
    }
  }
  const query = searchParams.toString();
  return query ? `?${query}` : "";
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as {
      message?: string | string[];
      error?: string;
    };
    if (Array.isArray(body.message) && body.message.length > 0) {
      return body.message.join(", ");
    }
    if (typeof body.message === "string" && body.message.trim()) {
      return body.message;
    }
    if (typeof body.error === "string" && body.error.trim()) {
      return body.error;
    }
  } catch {
    // Fallback to HTTP status text when body is not JSON.
  }
  return response.statusText || `Request failed with status ${response.status}`;
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  explicitToken?: string
): Promise<T> {
  const accessToken = resolveAccessToken(explicitToken);
  const headers = new Headers(options.headers);
  headers.set("Authorization", `Bearer ${accessToken}`);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${env.apiBaseUrl}${path}`, {
    ...options,
    headers,
    cache: options.method && options.method !== "GET" ? undefined : "no-store",
  });

  if (!response.ok) {
    throw new RewardsApiError(await parseErrorMessage(response), response.status);
  }

  return (await response.json()) as T;
}

export function formatRewardsInr(amount: number | null | undefined): string {
  const safeAmount = typeof amount === "number" && Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(safeAmount);
}

export function formatRewardsDate(iso: string | null | undefined): string {
  if (!iso) {
    return "—";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function getMilestoneLabel(status: WebsiteMilestoneStatus | string | undefined): string {
  switch ((status ?? "LOCKED").toUpperCase()) {
    case "ELIGIBLE":
      return "Eligible";
    case "IN_PROGRESS":
      return "In Progress";
    case "DELIVERED":
      return "Delivered";
    default:
      return "Locked";
  }
}

export function buildReferralShareUrl(referralCode: string, apiUrl?: string): string {
  if (apiUrl && apiUrl.trim()) {
    return apiUrl.trim();
  }
  const cleanCode = referralCode.trim();
  if (!cleanCode) {
    return "";
  }
  if (typeof window !== "undefined") {
    return `${window.location.origin}/register?ref=${encodeURIComponent(cleanCode)}`;
  }
  return `/register?ref=${encodeURIComponent(cleanCode)}`;
}

export async function getMemberWallet(token?: string): Promise<MemberWalletResponse> {
  const raw = await requestJson<Record<string, unknown>>(
    "/rewards/member/wallet",
    { method: "GET" },
    token
  );
  const txs = Array.isArray(raw.transactions) ? (raw.transactions as WalletTransactionItem[]) : [];
  return {
    availableBalanceInr: Number(raw.availableBalanceInr ?? raw.balanceInr ?? 0),
    totalEarnedInr: Number(raw.totalEarnedInr ?? 0),
    pendingRewardsInr: Number(raw.pendingRewardsInr ?? raw.pendingInr ?? 0),
    successfulReferrals: Number(raw.successfulReferrals ?? 0),
    transactions: txs,
  };
}

export async function getMemberReferrals(token?: string): Promise<MemberReferralsResponse> {
  const raw = await requestJson<Record<string, unknown>>(
    "/rewards/member/referrals",
    { method: "GET" },
    token
  );
  const successfulReferrals = Number(raw.successfulReferrals ?? 0);
  const pendingReferrals = Number(raw.pendingReferrals ?? 0);
  const targetCount = Number(raw.milestoneTarget ?? 50);
  const existingMilestone =
    raw.milestone && typeof raw.milestone === "object"
      ? (raw.milestone as Partial<MemberMilestoneSummary>)
      : null;
  const rawRefs = Array.isArray(raw.referrals) ? (raw.referrals as Record<string, unknown>[]) : [];
  return {
    referralCode: String(raw.referralCode ?? ""),
    referralUrl: String(raw.referralUrl ?? ""),
    successfulReferrals,
    pendingReferrals,
    totalReferralEarnedInr: Number(raw.totalReferralEarnedInr ?? successfulReferrals * 20),
    milestone: {
      currentCount: Number(existingMilestone?.currentCount ?? successfulReferrals),
      targetCount: Number(existingMilestone?.targetCount ?? targetCount),
      status: String(
        existingMilestone?.status ?? raw.websiteRewardStatus ?? "LOCKED"
      ) as WebsiteMilestoneStatus,
      note: (existingMilestone?.note ?? raw.websiteRewardNote ?? null) as string | null,
      eligibleAt: (existingMilestone?.eligibleAt ?? raw.websiteRewardUnlockedAt ?? null) as
        | string
        | null,
      updatedAt: (existingMilestone?.updatedAt ?? null) as string | null,
    },
    referrals: rawRefs.map((r) => {
      const rm =
        r.referredMember && typeof r.referredMember === "object"
          ? (r.referredMember as Record<string, unknown>)
          : {};
      return {
        id: String(r.id ?? ""),
        referredBusinessName: String(r.referredBusinessName ?? rm.businessName ?? "Business"),
        referredOwnerName: (r.referredOwnerName ?? rm.ownerName ?? null) as string | null,
        referredEmail: (r.referredEmail ?? null) as string | null,
        status: String(r.status ?? "PENDING"),
        rewardAmountInr: Number(r.rewardAmountInr ?? 20),
        source: (r.source ?? r.referralCodeUsed ?? null) as string | null,
        createdAt: String(r.createdAt ?? ""),
        creditedAt: (r.creditedAt ?? null) as string | null,
      };
    }),
  };
}

export async function getSalesWallet(token?: string): Promise<SalesWalletResponse> {
  const raw = await requestJson<Record<string, unknown>>(
    "/rewards/sales/wallet",
    { method: "GET" },
    token
  );
  const rawTxs = Array.isArray(raw.transactions)
    ? (raw.transactions as Record<string, unknown>[])
    : [];
  return {
    availableBalanceInr: Number(raw.availableBalanceInr ?? raw.balanceInr ?? 0),
    totalCommissionEarnedInr: Number(raw.totalCommissionEarnedInr ?? raw.totalEarnedInr ?? 0),
    pendingCommissionInr: Number(raw.pendingCommissionInr ?? raw.pendingInr ?? 0),
    successfulRegistrations: Number(raw.successfulRegistrations ?? 0),
    transactions: rawTxs.map((tx) => ({
      id: String(tx.id ?? ""),
      memberProfileId: (tx.memberProfileId ?? tx.sourceMemberProfileId ?? undefined) as
        | string
        | undefined,
      memberName: String(tx.memberName ?? tx.businessName ?? "Member"),
      businessName: (tx.businessName ?? null) as string | null,
      description: String(tx.description ?? "Sales commission"),
      amountInr: Number(tx.amountInr ?? 0),
      status: String(tx.status ?? "CREDITED"),
      createdAt: String(tx.createdAt ?? ""),
      creditedAt: (tx.creditedAt ?? tx.createdAt ?? null) as string | null,
    })),
  };
}

export async function getAdminRewardsSummary(
  token?: string
): Promise<AdminRewardsSummaryResponse> {
  const raw = await requestJson<Record<string, unknown>>(
    "/rewards/admin/summary",
    { method: "GET" },
    token
  );
  const byStatus =
    raw.milestonesByStatus && typeof raw.milestonesByStatus === "object"
      ? (raw.milestonesByStatus as Record<string, unknown>)
      : {};
  const memberWallets = Array.isArray(raw.memberWallets)
    ? (raw.memberWallets as AdminWalletSummaryItem[])
    : [];
  const salesWallets = Array.isArray(raw.salesWallets)
    ? (raw.salesWallets as AdminWalletSummaryItem[])
    : [];
  return {
    totalRewardsDistributedInr: Number(
      raw.totalRewardsDistributedInr ?? raw.totalMemberReferralPayoutInr ?? 0
    ),
    totalPendingRewardsInr: Number(
      raw.totalPendingRewardsInr ?? Number(raw.pendingReferrals ?? 0) * 20
    ),
    totalCommissionsDistributedInr: Number(
      raw.totalCommissionsDistributedInr ?? raw.totalSalesCommissionPayoutInr ?? 0
    ),
    totalPendingCommissionsInr: Number(raw.totalPendingCommissionsInr ?? 0),
    totalSuccessfulReferrals: Number(
      raw.totalSuccessfulReferrals ?? raw.creditedReferrals ?? 0
    ),
    totalSuccessfulSalesRegistrations: Number(
      raw.totalSuccessfulSalesRegistrations ?? raw.totalSalesCommissionCredits ?? 0
    ),
    eligibleMilestonesCount: Number(
      raw.eligibleMilestonesCount ?? byStatus.ELIGIBLE ?? 0
    ),
    deliveredMilestonesCount: Number(
      raw.deliveredMilestonesCount ?? byStatus.DELIVERED ?? 0
    ),
    memberWallets,
    salesWallets,
  };
}

export async function getAdminReferrals(
  params?: AdminRewardsQueryParams,
  token?: string
): Promise<AdminReferralsResponse> {
  const query = buildQueryString({ search: params?.search, status: params?.status });
  const raw = await requestJson<unknown>(
    `/rewards/admin/referrals${query}`,
    { method: "GET" },
    token
  );
  const list = Array.isArray(raw)
    ? (raw as Record<string, unknown>[])
    : raw && typeof raw === "object" && Array.isArray((raw as Record<string, unknown>).items)
      ? ((raw as Record<string, unknown>).items as Record<string, unknown>[])
      : [];
  const items: AdminReferralItem[] = list.map((r) => {
    const referrer =
      r.referrer && typeof r.referrer === "object"
        ? (r.referrer as Record<string, unknown>)
        : {};
    const referred =
      r.referred && typeof r.referred === "object"
        ? (r.referred as Record<string, unknown>)
        : {};
    return {
      id: String(r.id ?? ""),
      referralCode: String(r.referralCode ?? r.referralCodeUsed ?? ""),
      referrerName: String(r.referrerName ?? referrer.ownerName ?? "Member"),
      referrerBusinessName: (r.referrerBusinessName ?? referrer.businessName ?? null) as
        | string
        | null,
      referrerEmail: (r.referrerEmail ?? referrer.email ?? null) as string | null,
      referredBusinessName: String(r.referredBusinessName ?? referred.businessName ?? "Business"),
      referredOwnerName: (r.referredOwnerName ?? referred.ownerName ?? null) as string | null,
      referredEmail: (r.referredEmail ?? referred.email ?? null) as string | null,
      rewardAmountInr: Number(r.rewardAmountInr ?? 20),
      status: String(r.status ?? "PENDING"),
      createdAt: String(r.createdAt ?? ""),
      creditedAt: (r.creditedAt ?? null) as string | null,
    };
  });
  return {
    items,
    pagination: { page: 1, limit: params?.limit ?? 20, total: items.length, totalPages: 1 },
  };
}

export async function getAdminCommissions(
  params?: AdminRewardsQueryParams,
  token?: string
): Promise<AdminCommissionsResponse> {
  const query = buildQueryString({ search: params?.search, status: params?.status });
  const raw = await requestJson<unknown>(
    `/rewards/admin/commissions${query}`,
    { method: "GET" },
    token
  );
  const list = Array.isArray(raw)
    ? (raw as Record<string, unknown>[])
    : raw && typeof raw === "object" && Array.isArray((raw as Record<string, unknown>).items)
      ? ((raw as Record<string, unknown>).items as Record<string, unknown>[])
      : [];
  const items: AdminCommissionItem[] = list.map((c) => {
    const exec =
      c.salesExecutive && typeof c.salesExecutive === "object"
        ? (c.salesExecutive as Record<string, unknown>)
        : {};
    const mem =
      c.member && typeof c.member === "object"
        ? (c.member as Record<string, unknown>)
        : {};
    return {
      id: String(c.id ?? ""),
      salesExecutiveName: String(
        c.salesExecutiveName ?? exec.fullName ?? exec.email ?? "Sales Executive"
      ),
      salesExecutiveEmail: (c.salesExecutiveEmail ?? exec.email ?? null) as string | null,
      memberName: String(c.memberName ?? mem.ownerName ?? mem.businessName ?? "Member"),
      businessName: (c.businessName ?? mem.businessName ?? null) as string | null,
      description: (c.description ?? null) as string | null,
      amountInr: Number(c.amountInr ?? 20),
      status: String(c.status ?? "CREDITED"),
      createdAt: String(c.createdAt ?? ""),
      creditedAt: (c.creditedAt ?? c.createdAt ?? null) as string | null,
    };
  });
  return {
    items,
    pagination: { page: 1, limit: params?.limit ?? 20, total: items.length, totalPages: 1 },
  };
}

export async function getAdminMilestones(
  params?: AdminRewardsQueryParams,
  token?: string
): Promise<AdminMilestonesResponse> {
  const query = buildQueryString({ search: params?.search, status: params?.status });
  const raw = await requestJson<unknown>(
    `/rewards/admin/milestones${query}`,
    { method: "GET" },
    token
  );
  const list = Array.isArray(raw)
    ? (raw as Record<string, unknown>[])
    : raw && typeof raw === "object" && Array.isArray((raw as Record<string, unknown>).items)
      ? ((raw as Record<string, unknown>).items as Record<string, unknown>[])
      : [];
  const items: AdminMilestoneItem[] = list.map((m) => ({
    memberProfileId: String(m.memberProfileId ?? m.id ?? ""),
    userId: (m.userId ?? undefined) as string | undefined,
    businessName: String(m.businessName ?? "Business"),
    ownerName: (m.ownerName ?? null) as string | null,
    email: (m.email ?? null) as string | null,
    referralCode: (m.referralCode ?? null) as string | null,
    successfulReferrals: Number(m.successfulReferrals ?? 0),
    targetCount: Number(m.targetCount ?? m.milestoneTarget ?? 50),
    status: String(m.status ?? m.websiteRewardStatus ?? "LOCKED") as WebsiteMilestoneStatus,
    note: (m.note ?? m.websiteRewardNote ?? null) as string | null,
    eligibleAt: (m.eligibleAt ?? m.websiteRewardUnlockedAt ?? null) as string | null,
    updatedAt: (m.updatedAt ?? m.websiteRewardUpdatedAt ?? null) as string | null,
  }));
  return {
    items,
    pagination: { page: 1, limit: params?.limit ?? 20, total: items.length, totalPages: 1 },
  };
}

export function updateAdminMilestone(
  memberProfileId: string,
  payload: UpdateAdminMilestonePayload,
  token?: string
): Promise<AdminMilestoneItem> {
  return requestJson<AdminMilestoneItem>(
    `/rewards/admin/milestones/${encodeURIComponent(memberProfileId.trim())}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
    token
  );
}

export function adjustAdminWallet(
  userId: string,
  payload: AdjustAdminWalletPayload,
  token?: string
): Promise<AdjustAdminWalletResponse> {
  return requestJson<AdjustAdminWalletResponse>(
    `/rewards/admin/wallets/${encodeURIComponent(userId.trim())}/adjust`,
    {
      method: "POST",
      body: JSON.stringify({
        type: payload.direction === "DEBIT" ? "ADMIN_DEBIT" : "ADMIN_CREDIT",
        amountInr: payload.amountInr,
        reason: payload.reason,
      }),
    },
    token
  );
}

export async function downloadRewardsReportCsv(
  kind: RewardsReportKind,
  params?: AdminRewardsQueryParams,
  token?: string
): Promise<Blob> {
  const accessToken = resolveAccessToken(token);
  const query = buildQueryString(
    params as Record<string, string | number | boolean | undefined | null> | undefined
  );
  const response = await fetch(
    `${env.apiBaseUrl}/rewards/admin/export/${encodeURIComponent(kind)}${query}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    }
  );

  if (!response.ok) {
    throw new RewardsApiError(await parseErrorMessage(response), response.status);
  }

  return response.blob();
}
