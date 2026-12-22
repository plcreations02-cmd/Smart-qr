import { getAuthSession } from "./auth";
import { env } from "./env";
import { isValidHttpUrl } from "./member-api";

export { isValidHttpUrl };

export type AccountStatus = "ACTIVE" | "SUSPENDED" | "DEACTIVATED";

export type ApplicationStatus =
  | "PENDING_PAYMENT"
  | "PAYMENT_SUBMITTED"
  | "APPROVED"
  | "REJECTED";

export type PaymentStatus = "PENDING" | "VERIFIED" | "REJECTED";

export type RegistrationDecision = "APPROVE" | "REJECT";

export type AdminReportType = "members" | "payments" | "qr-codes" | "feedback";

export interface AdminPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface RegistrationTrendPoint {
  date: string;
  count: number;
}

export interface ScanTrendPoint {
  date: string;
  qrCount: number;
  scans: number;
}

export interface AccountStatusBreakdown {
  ACTIVE: number;
  SUSPENDED: number;
  DEACTIVATED: number;
}

export interface AdminStatsResponse {
  totalRegistrations: number;
  pendingApprovals: number;
  activeMembers: number;
  suspendedMembers: number;
  deactivatedMembers: number;
  rejectedCount: number;
  qrGenerated: number;
  totalQrScans: number;
  totalFeedback: number;
  averageRating: number;
  verifiedPayments: number;
  registrationTrends: RegistrationTrendPoint[];
  scanTrends: ScanTrendPoint[];
  ratingDistribution: Record<1 | 2 | 3 | 4 | 5, number>;
  accountStatusBreakdown: AccountStatusBreakdown;
}

export interface AdminUserSummary {
  id: string;
  email: string;
  username?: string | null;
  isActive: boolean;
  accountStatus?: AccountStatus;
  statusReason?: string | null;
  statusChangedAt?: string | null;
  createdAt: string;
}

export interface AdminPaymentRecord {
  id: string;
  memberProfileId?: string;
  amountInr: number;
  status: PaymentStatus;
  paymentMethod: string | null;
  transactionRef: string | null;
  paymentDate?: string | null;
  proofUrl: string | null;
  note?: string | null;
  submittedAt: string;
  verifiedAt: string | null;
  verifiedById?: string | null;
  member?: {
    id: string;
    businessName: string;
    ownerName: string | null;
    mobile: string | null;
    applicationStatus: ApplicationStatus;
    user: {
      id: string;
      email: string;
      username?: string | null;
      accountStatus?: AccountStatus;
    };
  };
}

export interface AdminQrCodeSummary {
  id: string;
  uniqueCode: string;
  publicUrl: string;
  isActive: boolean;
  scanCount: number;
  statusReason?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface AdminMemberListItem {
  id: string;
  businessName: string;
  ownerName: string | null;
  mobile: string | null;
  category: string | null;
  address: string | null;
  applicationStatus: ApplicationStatus;
  decisionNote?: string | null;
  decidedAt?: string | null;
  createdAt: string;
  updatedAt?: string | null;
  user: AdminUserSummary;
  latestPayment: Pick<
    AdminPaymentRecord,
    "id" | "amountInr" | "status" | "paymentMethod" | "transactionRef" | "paymentDate" | "submittedAt"
  > | null;
  qrCode: Pick<
    AdminQrCodeSummary,
    "id" | "uniqueCode" | "publicUrl" | "isActive" | "scanCount" | "createdAt"
  > | null;
}

export interface AdminMemberDetail extends AdminMemberListItem {
  logoUrl?: string | null;
  description?: string | null;
  websiteUrl?: string | null;
  googleReviewUrl?: string | null;
  feedbackUrl?: string | null;
  whatsappNumber?: string | null;
  contactPhone?: string | null;
  locationUrl?: string | null;
  feedbackEnabled?: boolean;
  payments: AdminPaymentRecord[];
  qrCode: AdminQrCodeSummary | null;
}

export interface AdminMembersQueryParams {
  search?: string;
  status?: AccountStatus | "";
  paymentStatus?: PaymentStatus | "";
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface AdminMembersResponse {
  items: AdminMemberListItem[];
  pagination: AdminPagination;
}

export interface UpdateMemberStatusPayload {
  status: AccountStatus;
  reason: string;
}

export interface AdminRegistrationListItem {
  id: string;
  businessName: string;
  ownerName: string | null;
  mobile: string | null;
  category: string | null;
  address: string | null;
  applicationStatus: ApplicationStatus;
  registrationStatus?: string | null;
  registrationDecisionNote?: string | null;
  decisionNote?: string | null;
  decidedAt?: string | null;
  createdAt: string;
  updatedAt?: string | null;
  user: AdminUserSummary;
  latestPayment: Pick<
    AdminPaymentRecord,
    "id" | "amountInr" | "status" | "paymentMethod" | "transactionRef" | "paymentDate" | "submittedAt"
  > | null;
}

export interface AdminRegistrationDetail extends AdminRegistrationListItem {
  decidedBy?: {
    id: string;
    email: string;
    name?: string | null;
  } | null;
  payments: AdminPaymentRecord[];
}

export interface ListRegistrationsQueryParams {
  status?: ApplicationStatus | "";
  search?: string;
}

export interface RegistrationDecisionPayload {
  decision: RegistrationDecision;
  decisionNote?: string;
  transactionRef?: string;
  paymentMethod?: "UPI" | "CASH" | "NEFT" | "IMPS" | "BANK_TRANSFER";
}

export interface AdminPaymentsSummary {
  totalRegistrations: number;
  pendingApprovals: number;
  verifiedPayments: number;
  totalVerifiedAmountInr: number;
}

export interface AdminPaymentsQueryParams {
  search?: string;
  status?: PaymentStatus | "";
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface AdminPaymentsResponse {
  items: AdminPaymentRecord[];
  summary: AdminPaymentsSummary;
  pagination: AdminPagination;
}

export interface AdminQrCodeItem extends AdminQrCodeSummary {
  member: {
    id: string;
    businessName: string;
    ownerName: string | null;
    category: string | null;
    applicationStatus: ApplicationStatus;
    user: {
      id: string;
      email: string;
      isActive: boolean;
      accountStatus?: AccountStatus;
    };
  };
}

export interface AdminQrCodesQueryParams {
  search?: string;
  isActive?: "true" | "false" | boolean | "";
  page?: number;
  limit?: number;
}

export interface AdminQrCodesResponse {
  items: AdminQrCodeItem[];
  pagination: AdminPagination;
}

export interface UpdateQrCodeStatusPayload {
  isActive: boolean;
  reason?: string;
}

export interface AdminReportQueryParams {
  from?: string;
  to?: string;
  search?: string;
  status?: string;
}

export interface AdminSettings {
  platformName: string;
  registrationFeeInr: number;
  supportEmail: string;
  supportPhone: string | null;
  maintenanceMode: boolean;
  defaultQrActive: boolean;
  sessionTimeoutMinutes: number;
  updatedAt?: string | null;
}

export type UpdateAdminSettingsPayload = Partial<Omit<AdminSettings, "updatedAt">>;

export interface AdminAuditLogItem {
  id: string;
  actorId: string | null;
  actorEmail?: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
}

export interface AdminAuditLogsQueryParams {
  action?: string;
  entityType?: string;
  page?: number;
  limit?: number;
}

export interface AdminAuditLogsResponse {
  items: AdminAuditLogItem[];
  pagination: AdminPagination;
}

export class AdminApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "AdminApiError";
    this.status = status;
  }
}

function resolveAccessToken(explicitToken?: string): string {
  const token = explicitToken ?? getAuthSession()?.accessToken;
  if (!token) {
    throw new AdminApiError("Please sign in as Super Admin to continue.", 401);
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
    throw new AdminApiError(await parseErrorMessage(response), response.status);
  }

  return (await response.json()) as T;
}

export function getSafeExternalUrl(url: string | null | undefined): string | null {
  if (!url) {
    return null;
  }
  const trimmed = url.trim();
  if (!trimmed || !isValidHttpUrl(trimmed)) {
    return null;
  }
  return trimmed;
}

export function formatInr(amount: number | null | undefined): string {
  const safeAmount = typeof amount === "number" && Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(safeAmount);
}

export function formatAdminDate(iso: string | null | undefined): string {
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

export function formatAdminDateTime(iso: string | null | undefined): string {
  if (!iso) {
    return "—";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function getAdminStats(token?: string): Promise<AdminStatsResponse> {
  return requestJson<AdminStatsResponse>("/admin/stats", { method: "GET" }, token);
}

function normalizePaginated<T>(raw: Record<string, unknown>, fallbackLimit = 10): { items: T[]; pagination: AdminPagination } {
  const items = Array.isArray(raw.items) ? (raw.items as T[]) : [];
  const nested =
    raw.pagination && typeof raw.pagination === "object"
      ? (raw.pagination as Record<string, unknown>)
      : raw;
  const page = typeof nested.page === "number" ? nested.page : 1;
  const limit = typeof nested.limit === "number" ? nested.limit : fallbackLimit;
  const total = typeof nested.total === "number" ? nested.total : items.length;
  const totalPages =
    typeof nested.totalPages === "number"
      ? nested.totalPages
      : Math.max(1, Math.ceil(total / Math.max(1, limit)));
  return { items, pagination: { page, limit, total, totalPages } };
}

export async function getAdminMembers(
  params?: AdminMembersQueryParams,
  token?: string
): Promise<AdminMembersResponse> {
  const query = buildQueryString(
    params as Record<string, string | number | boolean | undefined | null> | undefined
  );
  const raw = await requestJson<Record<string, unknown>>(
    `/admin/members${query}`,
    { method: "GET" },
    token
  );
  return normalizePaginated<AdminMemberListItem>(raw, params?.limit ?? 10);
}

export function getAdminMemberDetail(id: string, token?: string): Promise<AdminMemberDetail> {
  return requestJson<AdminMemberDetail>(
    `/admin/members/${encodeURIComponent(id.trim())}`,
    { method: "GET" },
    token
  );
}

export function updateAdminMemberStatus(
  id: string,
  payload: UpdateMemberStatusPayload,
  token?: string
): Promise<AdminMemberDetail> {
  return requestJson<AdminMemberDetail>(
    `/admin/members/${encodeURIComponent(id.trim())}/status`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
    token
  );
}

export function getAdminRegistrations(
  params?: ListRegistrationsQueryParams,
  token?: string
): Promise<AdminRegistrationListItem[]> {
  const query = buildQueryString(
    params as Record<string, string | number | boolean | undefined | null> | undefined
  );
  return requestJson<AdminRegistrationListItem[]>(
    `/admin/registrations${query}`,
    { method: "GET" },
    token
  );
}

export function getAdminRegistrationDetail(
  id: string,
  token?: string
): Promise<AdminRegistrationDetail> {
  return requestJson<AdminRegistrationDetail>(
    `/admin/registrations/${encodeURIComponent(id.trim())}`,
    { method: "GET" },
    token
  );
}

export function decideAdminRegistration(
  id: string,
  payload: RegistrationDecisionPayload,
  token?: string
): Promise<AdminRegistrationDetail> {
  return requestJson<AdminRegistrationDetail>(
    `/admin/registrations/${encodeURIComponent(id.trim())}/decision`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token
  );
}

export function decideAdminRegistrationStatus(
  id: string,
  payload: RegistrationDecisionPayload,
  token?: string
): Promise<AdminRegistrationDetail> {
  return requestJson<AdminRegistrationDetail>(
    `/admin/registrations/${encodeURIComponent(id.trim())}/registration-decision`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token
  );
}

export interface AdminSalesExecutiveItem {
  id: string;
  fullName: string;
  email: string;
  username?: string | null;
  phone?: string | null;
  isActive: boolean;
  memberCount?: number;
  counts?: {
    totalMembers?: number;
    pendingRegistrations?: number;
    approvedRegistrations?: number;
    rejectedRegistrations?: number;
    paymentVerified?: number;
    businessSites?: number;
  };
  _count?: { assignedMembers?: number; members?: number };
  createdAt: string;
}

export interface CreateSalesExecutivePayload {
  fullName: string;
  email: string;
  username?: string;
  phone?: string;
  password: string;
}

export interface UpdateSalesExecutivePayload {
  fullName?: string;
  email?: string;
  username?: string;
  phone?: string;
}

export interface AdminSalesReportRow {
  executiveId: string;
  fullName: string;
  email: string;
  isActive?: boolean;
  totalMembers: number;
  approvedRegistrations: number;
  pendingRegistrations: number;
  rejectedRegistrations: number;
  paymentPending: number;
  paymentVerified: number;
  businessProfiles: number;
  qrCodes: number;
}

export interface AdminChangeRequestItem {
  id: string;
  fieldName?: string;
  requestedFields?: string[];
  requestedValue?: string | null;
  reason?: string | null;
  message?: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED" | string;
  reviewNote?: string | null;
  createdAt: string;
  member?: {
    id: string;
    businessName: string;
    ownerName?: string | null;
    email?: string | null;
  } | null;
  salesExecutive?: {
    id: string;
    fullName?: string | null;
    email?: string | null;
  } | null;
}

export async function getAdminSalesExecutives(
  token?: string
): Promise<AdminSalesExecutiveItem[]> {
  const raw = await requestJson<
    AdminSalesExecutiveItem[] | { items?: AdminSalesExecutiveItem[] }
  >("/admin/sales-executives", { method: "GET" }, token);
  return Array.isArray(raw) ? raw : Array.isArray(raw.items) ? raw.items : [];
}

export function createAdminSalesExecutive(
  payload: CreateSalesExecutivePayload,
  token?: string
): Promise<AdminSalesExecutiveItem> {
  return requestJson<AdminSalesExecutiveItem>(
    "/admin/sales-executives",
    { method: "POST", body: JSON.stringify(payload) },
    token
  );
}

export function updateAdminSalesExecutive(
  id: string,
  payload: UpdateSalesExecutivePayload,
  token?: string
): Promise<AdminSalesExecutiveItem> {
  return requestJson<AdminSalesExecutiveItem>(
    `/admin/sales-executives/${encodeURIComponent(id.trim())}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    token
  );
}

export function updateAdminSalesExecutiveStatus(
  id: string,
  isActive: boolean,
  token?: string
): Promise<AdminSalesExecutiveItem> {
  return requestJson<AdminSalesExecutiveItem>(
    `/admin/sales-executives/${encodeURIComponent(id.trim())}/status`,
    { method: "PATCH", body: JSON.stringify({ isActive }) },
    token
  );
}

export function resetAdminSalesExecutivePassword(
  id: string,
  newPassword: string,
  token?: string
): Promise<{ message?: string }> {
  return requestJson<{ message?: string }>(
    `/admin/sales-executives/${encodeURIComponent(id.trim())}/reset-password`,
    { method: "POST", body: JSON.stringify({ newPassword }) },
    token
  );
}

export async function getAdminSalesReports(
  params?: { from?: string; to?: string; search?: string },
  token?: string
): Promise<AdminSalesReportRow[]> {
  const query = buildQueryString(params);
  type RawRow = Partial<AdminSalesReportRow> & {
    total?: number;
    approved?: number;
    pending?: number;
    rejected?: number;
    businessProfiles?: number;
    qrCodes?: number;
    username?: string | null;
  };
  const raw = await requestJson<
    RawRow[] | { rows?: RawRow[]; items?: RawRow[] }
  >(`/admin/sales-reports${query}`, { method: "GET" }, token);
  const list = Array.isArray(raw)
    ? raw
    : Array.isArray(raw.rows)
      ? raw.rows
      : Array.isArray(raw.items)
        ? raw.items
        : [];
  return list.map((r) => ({
    executiveId: r.executiveId ?? "",
    fullName: r.fullName ?? r.username ?? r.email ?? "Sales Executive",
    email: r.email ?? "",
    isActive: r.isActive,
    totalMembers: r.totalMembers ?? r.total ?? 0,
    approvedRegistrations: r.approvedRegistrations ?? r.approved ?? 0,
    pendingRegistrations: r.pendingRegistrations ?? r.pending ?? 0,
    rejectedRegistrations: r.rejectedRegistrations ?? r.rejected ?? 0,
    paymentPending: r.paymentPending ?? 0,
    paymentVerified: r.paymentVerified ?? 0,
    businessProfiles: r.businessProfiles ?? 0,
    qrCodes: r.qrCodes ?? 0,
  }));
}

type RawAdminChangeRequestItem = AdminChangeRequestItem & {
  resolutionNote?: string | null;
  memberProfile?: {
    id: string;
    businessName: string;
    ownerName?: string | null;
    createdBySalesId?: string | null;
    user?: {
      id: string;
      email?: string | null;
    } | null;
  } | null;
};

export function normalizeAdminChangeRequestItem(
  item: RawAdminChangeRequestItem
): AdminChangeRequestItem {
  const profile = item.memberProfile;
  return {
    ...item,
    member:
      item.member ??
      (profile
        ? {
            id: profile.id,
            businessName: profile.businessName,
            ownerName: profile.ownerName ?? null,
            email: profile.user?.email ?? null,
          }
        : null),
    reviewNote: item.reviewNote ?? item.resolutionNote ?? null,
  };
}

export async function getAdminChangeRequests(
  status?: string,
  token?: string
): Promise<AdminChangeRequestItem[]> {
  const query = buildQueryString({ status });
  const raw = await requestJson<
    RawAdminChangeRequestItem[] | { items?: RawAdminChangeRequestItem[] }
  >(`/admin/change-requests${query}`, { method: "GET" }, token);
  const list = Array.isArray(raw) ? raw : Array.isArray(raw.items) ? raw.items : [];
  return list.map(normalizeAdminChangeRequestItem);
}

export function decideAdminChangeRequest(
  id: string,
  payload: { decision: "APPROVED" | "REJECTED"; resolutionNote?: string },
  token?: string
): Promise<AdminChangeRequestItem> {
  return requestJson<AdminChangeRequestItem>(
    `/admin/change-requests/${encodeURIComponent(id.trim())}/resolve`,
    { method: "POST", body: JSON.stringify(payload) },
    token
  );
}

export function getAdminPayments(
  params?: AdminPaymentsQueryParams,
  token?: string
): Promise<AdminPaymentsResponse> {
  const query = buildQueryString(
    params as Record<string, string | number | boolean | undefined | null> | undefined
  );
  return requestJson<AdminPaymentsResponse>(`/admin/payments${query}`, { method: "GET" }, token);
}

export async function getAdminQrCodes(
  params?: AdminQrCodesQueryParams,
  token?: string
): Promise<AdminQrCodesResponse> {
  const query = buildQueryString(
    params as Record<string, string | number | boolean | undefined | null> | undefined
  );
  const raw = await requestJson<Record<string, unknown>>(
    `/admin/qr-codes${query}`,
    { method: "GET" },
    token
  );
  const normalized = normalizePaginated<Record<string, unknown>>(raw, params?.limit ?? 10);
  const items = normalized.items.map((item) => {
    const memberObj = (item.member ?? item.memberProfile) as AdminQrCodeItem["member"];
    return {
      ...(item as unknown as AdminQrCodeItem),
      member: memberObj,
    };
  });
  return { items, pagination: normalized.pagination };
}

export function updateAdminQrCodeStatus(
  id: string,
  payload: UpdateQrCodeStatusPayload,
  token?: string
): Promise<AdminQrCodeItem> {
  return requestJson<AdminQrCodeItem>(
    `/admin/qr-codes/${encodeURIComponent(id.trim())}/status`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
    token
  );
}

export function getAdminReportJson<T = Record<string, unknown>>(
  type: AdminReportType,
  params?: AdminReportQueryParams,
  token?: string
): Promise<T> {
  const query = buildQueryString({
    ...(params as Record<string, string | number | boolean | undefined | null> | undefined),
    format: "json",
  });
  return requestJson<T>(`/admin/reports/${type}${query}`, { method: "GET" }, token);
}

export async function downloadAdminReportCsv(
  type: AdminReportType,
  params?: AdminReportQueryParams,
  token?: string
): Promise<Blob> {
  const accessToken = resolveAccessToken(token);
  const query = buildQueryString({
    ...(params as Record<string, string | number | boolean | undefined | null> | undefined),
    format: "csv",
  });
  const response = await fetch(`${env.apiBaseUrl}/admin/reports/${type}${query}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new AdminApiError(await parseErrorMessage(response), response.status);
  }

  return response.blob();
}

export function getAdminSettings(token?: string): Promise<AdminSettings> {
  return requestJson<AdminSettings>("/admin/settings", { method: "GET" }, token);
}

export function updateAdminSettings(
  payload: UpdateAdminSettingsPayload,
  token?: string
): Promise<AdminSettings> {
  return requestJson<AdminSettings>(
    "/admin/settings",
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
    token
  );
}

export function getAdminAuditLogs(
  params?: AdminAuditLogsQueryParams,
  token?: string
): Promise<AdminAuditLogsResponse> {
  const query = buildQueryString(
    params as Record<string, string | number | boolean | undefined | null> | undefined
  );
  return requestJson<AdminAuditLogsResponse>(
    `/admin/audit-logs${query}`,
    { method: "GET" },
    token
  );
}
