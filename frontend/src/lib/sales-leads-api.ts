import { getAuthSession } from "./auth";
import { env } from "./env";
import type { QrThemeKey } from "./member-api";

export type SalesLeadStatus =
  | "NEW"
  | "FOLLOW_UP_REQUIRED"
  | "CONTACTED"
  | "INTERESTED"
  | "WAITING_FOR_PAYMENT"
  | "CONVERTED"
  | "NOT_INTERESTED";

export interface SalesLeadStatusOption {
  value: SalesLeadStatus;
  label: string;
  shortLabel: string;
  badgeClass: string;
  dotClass: string;
}

export const SALES_LEAD_STATUS_OPTIONS: ReadonlyArray<SalesLeadStatusOption> = [
  {
    value: "NEW",
    label: "New",
    shortLabel: "New",
    badgeClass: "bg-[#EFF6FF] text-[#1D4ED8] ring-1 ring-[#BFDBFE]",
    dotClass: "bg-[#2563EB]",
  },
  {
    value: "FOLLOW_UP_REQUIRED",
    label: "Follow-up Required",
    shortLabel: "Follow-up",
    badgeClass: "bg-[#FFF7ED] text-[#C2410C] ring-1 ring-[#FED7AA]",
    dotClass: "bg-[#F97316]",
  },
  {
    value: "CONTACTED",
    label: "Contacted",
    shortLabel: "Contacted",
    badgeClass: "bg-[#F0F9FF] text-[#0369A1] ring-1 ring-[#BAE6FD]",
    dotClass: "bg-[#0284C7]",
  },
  {
    value: "INTERESTED",
    label: "Interested",
    shortLabel: "Interested",
    badgeClass: "bg-[#ECFDF5] text-[#047857] ring-1 ring-[#A7F3D0]",
    dotClass: "bg-[#10B981]",
  },
  {
    value: "WAITING_FOR_PAYMENT",
    label: "Waiting for Payment",
    shortLabel: "Waiting Pay",
    badgeClass: "bg-[#FEF3C7] text-[#B45309] ring-1 ring-[#FDE68A]",
    dotClass: "bg-[#D97706]",
  },
  {
    value: "CONVERTED",
    label: "Converted",
    shortLabel: "Converted",
    badgeClass: "bg-[#DCFCE7] text-[#15803D] ring-1 ring-[#86EFAC]",
    dotClass: "bg-[#16A34A]",
  },
  {
    value: "NOT_INTERESTED",
    label: "Not Interested",
    shortLabel: "Not Interested",
    badgeClass: "bg-[#F3F4F6] text-[#4B5563] ring-1 ring-[#E5E7EB]",
    dotClass: "bg-[#6B7280]",
  },
];

const STATUS_META_MAP = new Map<string, SalesLeadStatusOption>(
  SALES_LEAD_STATUS_OPTIONS.map((item) => [item.value, item])
);

export const DEFAULT_SALES_LEAD_STATUS: SalesLeadStatusOption = {
  value: "NEW",
  label: "New",
  shortLabel: "New",
  badgeClass: "bg-[#EFF6FF] text-[#1D4ED8] ring-1 ring-[#BFDBFE]",
  dotClass: "bg-[#2563EB]",
};

export function getSalesLeadStatusMeta(status?: string | null): SalesLeadStatusOption {
  const normalized = (status ?? "NEW").toUpperCase();
  return STATUS_META_MAP.get(normalized) ?? DEFAULT_SALES_LEAD_STATUS;
}

export interface SalesLeadExecutiveSummary {
  id: string;
  fullName?: string | null;
  email?: string | null;
  username?: string | null;
  phone?: string | null;
}

export interface SalesLeadMemberSummary {
  id: string;
  businessName?: string | null;
  ownerName?: string | null;
  applicationStatus?: string | null;
  registrationStatus?: string | null;
}

export interface SalesLeadItem {
  id: string;
  leadCode?: string | null;
  ownerName?: string | null;
  username?: string | null;
  email?: string | null;
  mobile?: string | null;
  whatsappNumber?: string | null;
  businessName?: string | null;
  category?: string | null;
  address?: string | null;
  locationUrl?: string | null;
  description?: string | null;
  websiteUrl?: string | null;
  googleReviewUrl?: string | null;
  instagram?: string | null;
  facebook?: string | null;
  youtube?: string | null;
  openingHours?: string | null;
  productsServices?: string | null;
  logoUrl?: string | null;
  bannerUrl?: string | null;
  qrTheme?: QrThemeKey | string | null;
  feedbackEnabled?: boolean | null;
  referralCode?: string | null;
  notes?: string | null;
  reasonForPostponing?: string | null;
  adminNotes?: string | null;
  status: SalesLeadStatus;
  followUpAt?: string | null;
  isDraft?: boolean;
  convertedMemberId?: string | null;
  convertedAt?: string | null;
  salesExecutiveId?: string | null;
  salesExecutive?: SalesLeadExecutiveSummary | null;
  convertedMember?: SalesLeadMemberSummary | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSalesLeadPayload {
  ownerName?: string;
  username?: string;
  email?: string;
  mobile?: string;
  whatsappNumber?: string;
  businessName?: string;
  category?: string;
  address?: string;
  locationUrl?: string;
  description?: string;
  websiteUrl?: string;
  googleReviewUrl?: string;
  instagram?: string;
  facebook?: string;
  youtube?: string;
  openingHours?: string;
  productsServices?: string;
  logoUrl?: string | null;
  bannerUrl?: string | null;
  qrTheme?: QrThemeKey;
  feedbackEnabled?: boolean;
  referralCode?: string;
  notes?: string;
  reasonForPostponing?: string;
  followUpAt?: string | null;
  status?: SalesLeadStatus;
}

export type UpdateSalesLeadPayload = Partial<CreateSalesLeadPayload>;

export interface AdminUpdateSalesLeadPayload extends UpdateSalesLeadPayload {
  adminNotes?: string;
  salesExecutiveId?: string;
}

export interface ConvertSalesLeadPayload {
  ownerName: string;
  username: string;
  email: string;
  password: string;
  mobile?: string;
  contactPhone?: string;
  whatsappNumber?: string;
  businessName: string;
  category: string;
  address?: string;
  locationUrl?: string;
  description?: string;
  websiteUrl?: string;
  googleReviewUrl?: string;
  socialLinks?: {
    instagram?: string | null;
    facebook?: string | null;
    youtube?: string | null;
  } | null;
  openingHours?: string;
  productsServices?: string;
  logoUrl?: string | null;
  bannerUrl?: string | null;
  qrTheme: QrThemeKey;
  feedbackEnabled?: boolean;
  referralCode?: string;
}

export interface SalesLeadsQueryParams {
  search?: string;
  status?: SalesLeadStatus | "";
  followUpDate?: string;
}

export interface AdminSalesLeadsQueryParams extends SalesLeadsQueryParams {
  salesExecutiveId?: string;
  createdDate?: string;
}

export interface SalesLeadSummaryCounts {
  total: number;
  NEW: number;
  FOLLOW_UP_REQUIRED: number;
  CONTACTED: number;
  INTERESTED: number;
  WAITING_FOR_PAYMENT: number;
  CONVERTED: number;
  NOT_INTERESTED: number;
}

export interface AdminSalesLeadsResponse {
  items: SalesLeadItem[];
  summary: SalesLeadSummaryCounts;
}

export class SalesLeadsApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "SalesLeadsApiError";
    this.status = status;
  }
}

function resolveAccessToken(explicitToken?: string, roleLabel = "user"): string {
  const token = explicitToken ?? getAuthSession()?.accessToken;
  if (!token) {
    throw new SalesLeadsApiError(`Please sign in as ${roleLabel} to continue.`, 401);
  }
  return token;
}

function buildQueryString(
  params?: Record<string, string | number | boolean | undefined | null>
): string {
  if (!params) return "";
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      searchParams.set(key, String(value).trim());
    }
  }
  const qs = searchParams.toString();
  return qs ? `?${qs}` : "";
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
    // ignore invalid JSON error responses
  }
  return response.statusText || `Request failed with status ${response.status}`;
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  explicitToken?: string,
  roleLabel = "user"
): Promise<T> {
  const token = resolveAccessToken(explicitToken, roleLabel);
  const headers = new Headers(options.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${env.apiBaseUrl}${path}`, {
    ...options,
    headers,
    cache: options.method && options.method !== "GET" ? undefined : "no-store",
  });

  if (!response.ok) {
    throw new SalesLeadsApiError(await parseErrorMessage(response), response.status);
  }

  return (await response.json()) as T;
}

export function computeLeadSummary(items: SalesLeadItem[]): SalesLeadSummaryCounts {
  const summary: SalesLeadSummaryCounts = {
    total: items.length,
    NEW: 0,
    FOLLOW_UP_REQUIRED: 0,
    CONTACTED: 0,
    INTERESTED: 0,
    WAITING_FOR_PAYMENT: 0,
    CONVERTED: 0,
    NOT_INTERESTED: 0,
  };
  for (const item of items) {
    const key = (item.status ?? "NEW").toUpperCase();
    if (key === "NEW") summary.NEW += 1;
    else if (key === "FOLLOW_UP_REQUIRED") summary.FOLLOW_UP_REQUIRED += 1;
    else if (key === "CONTACTED") summary.CONTACTED += 1;
    else if (key === "INTERESTED") summary.INTERESTED += 1;
    else if (key === "WAITING_FOR_PAYMENT") summary.WAITING_FOR_PAYMENT += 1;
    else if (key === "CONVERTED") summary.CONVERTED += 1;
    else if (key === "NOT_INTERESTED") summary.NOT_INTERESTED += 1;
  }
  return summary;
}

export function getShortLeadId(lead: Pick<SalesLeadItem, "id" | "leadCode">): string {
  if (lead.leadCode && lead.leadCode.trim()) {
    return lead.leadCode.trim();
  }
  const clean = (lead.id ?? "").replace(/[^a-zA-Z0-9]/g, "");
  return `DRF-${(clean.slice(-6) || "000000").toUpperCase()}`;
}

export function toTelHref(phone?: string | null): string | null {
  if (!phone) return null;
  const cleaned = phone.trim().replace(/[^\d+]/g, "");
  const digitsOnly = cleaned.replace(/\D/g, "");
  if (digitsOnly.length < 7) return null;
  return `tel:${cleaned}`;
}

export function toWhatsAppHref(phone?: string | null): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, "");
  if (digits.length < 7) return null;
  if (digits.length === 10) {
    digits = `91${digits}`;
  }
  return `https://wa.me/${digits}`;
}

export function toDateTimeLocalValue(iso?: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function fromDateTimeLocalValue(localValue?: string | null): string | null {
  if (!localValue || !localValue.trim()) return null;
  const date = new Date(localValue.trim());
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export function formatLeadDate(iso?: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatLeadDateTime(iso?: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/* ---------------- Sales Executive Helpers ---------------- */

export function normalizeSalesLeadItem(item: SalesLeadItem): SalesLeadItem {
  const rec = item as SalesLeadItem & {
    contactName?: string | null;
    postponeReason?: string | null;
    internalAdminNotes?: string | null;
    followUpDate?: string | null;
    createdBySalesId?: string | null;
    assignedSalesId?: string | null;
    createdBySales?: SalesLeadExecutiveSummary | null;
    assignedSales?: SalesLeadExecutiveSummary | null;
    convertedMemberProfileId?: string | null;
    convertedMemberProfile?: SalesLeadMemberSummary | null;
  };
  return {
    ...item,
    ownerName: item.ownerName ?? rec.contactName ?? null,
    reasonForPostponing: item.reasonForPostponing ?? rec.postponeReason ?? null,
    adminNotes: item.adminNotes ?? rec.internalAdminNotes ?? null,
    followUpAt: item.followUpAt ?? rec.followUpDate ?? null,
    salesExecutiveId:
      item.salesExecutiveId ?? rec.assignedSalesId ?? rec.createdBySalesId ?? null,
    salesExecutive:
      item.salesExecutive ?? rec.assignedSales ?? rec.createdBySales ?? null,
    convertedMemberId: item.convertedMemberId ?? rec.convertedMemberProfileId ?? null,
    convertedMember: item.convertedMember ?? rec.convertedMemberProfile ?? null,
  };
}

export async function getSalesLeads(
  params?: SalesLeadsQueryParams,
  token?: string
): Promise<SalesLeadItem[]> {
  const qs = buildQueryString(
    params as Record<string, string | number | boolean | undefined | null> | undefined
  );
  const raw = await requestJson<SalesLeadItem[] | { items?: SalesLeadItem[] }>(
    `/sales/leads${qs}`,
    { method: "GET" },
    token,
    "a Sales Executive"
  );
  const list = Array.isArray(raw) ? raw : Array.isArray(raw.items) ? raw.items : [];
  return list.map(normalizeSalesLeadItem);
}

export function createSalesLead(
  payload: CreateSalesLeadPayload,
  token?: string
): Promise<SalesLeadItem> {
  return requestJson<SalesLeadItem>(
    "/sales/leads",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token,
    "a Sales Executive"
  );
}

export function updateSalesLead(
  id: string,
  payload: UpdateSalesLeadPayload,
  token?: string
): Promise<SalesLeadItem> {
  return requestJson<SalesLeadItem>(
    `/sales/leads/${encodeURIComponent(id.trim())}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
    token,
    "a Sales Executive"
  );
}

export function convertSalesLead(
  id: string,
  payload: ConvertSalesLeadPayload,
  token?: string
): Promise<Record<string, unknown>> {
  return requestJson<Record<string, unknown>>(
    `/sales/leads/${encodeURIComponent(id.trim())}/convert`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token,
    "a Sales Executive"
  );
}

/* ---------------- Super Admin Helpers ---------------- */

export async function getAdminSalesLeads(
  params?: AdminSalesLeadsQueryParams,
  token?: string
): Promise<AdminSalesLeadsResponse> {
  const qs = buildQueryString(
    params as Record<string, string | number | boolean | undefined | null> | undefined
  );
  const raw = await requestJson<
    | SalesLeadItem[]
    | {
        items?: SalesLeadItem[];
        summary?: Partial<SalesLeadSummaryCounts>;
        counts?: Partial<SalesLeadSummaryCounts>;
      }
  >(`/admin/sales-leads${qs}`, { method: "GET" }, token, "Super Admin");

  const rawList = Array.isArray(raw) ? raw : Array.isArray(raw.items) ? raw.items : [];
  const items = rawList.map(normalizeSalesLeadItem);
  const rawSummary = !Array.isArray(raw) ? (raw.summary ?? raw.counts) : undefined;
  const computed = computeLeadSummary(items);

  return {
    items,
    summary: {
      total: typeof rawSummary?.total === "number" ? rawSummary.total : computed.total,
      NEW: typeof rawSummary?.NEW === "number" ? rawSummary.NEW : computed.NEW,
      FOLLOW_UP_REQUIRED:
        typeof rawSummary?.FOLLOW_UP_REQUIRED === "number"
          ? rawSummary.FOLLOW_UP_REQUIRED
          : computed.FOLLOW_UP_REQUIRED,
      CONTACTED:
        typeof rawSummary?.CONTACTED === "number" ? rawSummary.CONTACTED : computed.CONTACTED,
      INTERESTED:
        typeof rawSummary?.INTERESTED === "number" ? rawSummary.INTERESTED : computed.INTERESTED,
      WAITING_FOR_PAYMENT:
        typeof rawSummary?.WAITING_FOR_PAYMENT === "number"
          ? rawSummary.WAITING_FOR_PAYMENT
          : computed.WAITING_FOR_PAYMENT,
      CONVERTED:
        typeof rawSummary?.CONVERTED === "number" ? rawSummary.CONVERTED : computed.CONVERTED,
      NOT_INTERESTED:
        typeof rawSummary?.NOT_INTERESTED === "number"
          ? rawSummary.NOT_INTERESTED
          : computed.NOT_INTERESTED,
    },
  };
}

export async function updateAdminSalesLead(
  id: string,
  payload: AdminUpdateSalesLeadPayload,
  token?: string
): Promise<SalesLeadItem> {
  const updated = await requestJson<SalesLeadItem>(
    `/admin/sales-leads/${encodeURIComponent(id.trim())}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
    token,
    "Super Admin"
  );
  return normalizeSalesLeadItem(updated);
}

export function convertAdminSalesLead(
  id: string,
  payload: ConvertSalesLeadPayload,
  token?: string
): Promise<Record<string, unknown>> {
  return requestJson<Record<string, unknown>>(
    `/admin/sales-leads/${encodeURIComponent(id.trim())}/convert`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token,
    "Super Admin"
  );
}
