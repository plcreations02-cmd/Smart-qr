import { getAuthSession } from "./auth";
import { env } from "./env";
import type {
  ChangeRequestItem,
  MemberBusinessSite,
  QrThemeKey,
  SocialLinks,
} from "./member-api";

export interface SalesStatsResponse {
  totalMembers: number;
  pendingRegistrations: number;
  approvedRegistrations: number;
  rejectedRegistrations: number;
  paymentPending: number;
  paymentApproved: number;
  totalBusinessProfiles: number;
  pendingChangeRequests?: number;
}

export interface SalesMemberListItem {
  id: string;
  businessName: string;
  ownerName: string | null;
  username?: string | null;
  email?: string | null;
  mobile: string | null;
  whatsappNumber?: string | null;
  contactPhone?: string | null;
  category: string | null;
  address?: string | null;
  locationUrl?: string | null;
  description?: string | null;
  websiteUrl?: string | null;
  googleReviewUrl?: string | null;
  openingHours?: string | null;
  productsServices?: string | null;
  socialLinks?: SocialLinks | null;
  logoUrl?: string | null;
  bannerUrl?: string | null;
  qrTheme?: QrThemeKey | string | null;
  applicationStatus?: string;
  registrationStatus?: string | null;
  paymentStatus?: string | null;
  qrCode?: {
    id?: string;
    uniqueCode: string;
    publicUrl?: string;
    isActive?: boolean;
    scanCount?: number;
  } | null;
  businessSites?: MemberBusinessSite[];
  user?: {
    id: string;
    email: string;
    username?: string | null;
    isActive?: boolean;
  } | null;
  latestPayment?: {
    id?: string;
    amountInr?: number;
    status?: string;
  } | null;
  createdAt: string;
}

export interface CreateSalesMemberPayload {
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
  socialLinks?: SocialLinks | null;
  openingHours?: string;
  productsServices?: string;
  logoUrl?: string | null;
  bannerUrl?: string | null;
  qrTheme: QrThemeKey;
  feedbackEnabled?: boolean;
  referralCode?: string;
}

export interface CreateBusinessSitePayload {
  businessName: string;
  category: string;
  address?: string;
  locationUrl?: string;
  description?: string;
  websiteUrl?: string;
  googleReviewUrl?: string;
  contactPhone?: string;
  whatsappNumber?: string;
  socialLinks?: SocialLinks | null;
  openingHours?: string;
  productsServices?: string;
  logoUrl?: string | null;
  bannerUrl?: string | null;
  qrTheme: QrThemeKey;
  feedbackEnabled?: boolean;
}

export interface UploadBusinessAssetResponse {
  url: string;
  filename?: string;
  mimeType?: string;
  size?: number;
}

export class SalesApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "SalesApiError";
    this.status = status;
  }
}

function resolveAccessToken(explicitToken?: string): string {
  const token = explicitToken ?? getAuthSession()?.accessToken;
  if (!token) {
    throw new SalesApiError("Please sign in as a Sales Executive to continue.", 401);
  }
  return token;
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
    // ignore
  }
  return response.statusText || `Request failed with status ${response.status}`;
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  explicitToken?: string
): Promise<T> {
  const token = resolveAccessToken(explicitToken);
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
    throw new SalesApiError(await parseErrorMessage(response), response.status);
  }

  return (await response.json()) as T;
}

export function getSalesStats(token?: string): Promise<SalesStatsResponse> {
  return requestJson<SalesStatsResponse>("/sales/dashboard", { method: "GET" }, token);
}

export async function getSalesMembers(
  search?: string,
  token?: string
): Promise<SalesMemberListItem[]> {
  const query = search?.trim()
    ? `?search=${encodeURIComponent(search.trim())}`
    : "";
  const raw = await requestJson<
    SalesMemberListItem[] | { items?: SalesMemberListItem[] }
  >(`/sales/members${query}`, { method: "GET" }, token);
  return Array.isArray(raw) ? raw : Array.isArray(raw.items) ? raw.items : [];
}

export function createSalesMember(
  payload: CreateSalesMemberPayload,
  token?: string
): Promise<SalesMemberListItem> {
  return requestJson<SalesMemberListItem>(
    "/sales/members",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token
  );
}

export function createSalesBusinessSite(
  memberId: string,
  payload: CreateBusinessSitePayload,
  token?: string
): Promise<MemberBusinessSite> {
  return requestJson<MemberBusinessSite>(
    `/sales/members/${encodeURIComponent(memberId.trim())}/business-sites`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token
  );
}

export async function uploadBusinessAsset(
  file: File,
  assetType: "logo" | "banner",
  token?: string
): Promise<UploadBusinessAssetResponse> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("type", assetType);

  const response = await requestJson<UploadBusinessAssetResponse>(
    "/uploads/business-asset",
    {
      method: "POST",
      body: formData,
    },
    token
  );
  return response;
}

export async function getSalesChangeRequests(
  status?: string,
  token?: string
): Promise<ChangeRequestItem[]> {
  const query = status?.trim()
    ? `?status=${encodeURIComponent(status.trim())}`
    : "";
  const raw = await requestJson<
    ChangeRequestItem[] | { items?: ChangeRequestItem[] }
  >(`/sales/change-requests${query}`, { method: "GET" }, token);
  return Array.isArray(raw) ? raw : Array.isArray(raw.items) ? raw.items : [];
}

export function decideSalesChangeRequest(
  id: string,
  payload: { decision: "APPROVED" | "REJECTED"; resolutionNote?: string },
  token?: string
): Promise<ChangeRequestItem> {
  return requestJson<ChangeRequestItem>(
    `/sales/change-requests/${encodeURIComponent(id.trim())}/resolve`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token
  );
}
