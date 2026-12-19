import { getAuthSession } from "./auth";
import { env } from "./env";

export interface SocialLinks {
  instagram?: string | null;
  facebook?: string | null;
  youtube?: string | null;
  linkedin?: string | null;
  twitter?: string | null;
}

export interface MemberProfile {
  id: string;
  businessName: string;
  ownerName: string | null;
  mobile: string | null;
  category: string | null;
  logoUrl: string | null;
  description: string | null;
  websiteUrl: string | null;
  googleReviewUrl: string | null;
  feedbackUrl: string | null;
  whatsappNumber: string | null;
  contactPhone: string | null;
  locationUrl: string | null;
  socialLinks: SocialLinks | null;
  feedbackEnabled: boolean;
  address: string | null;
  applicationStatus?: string;
  updatedAt: string | null;
}

export interface UpdateMemberProfilePayload {
  businessName?: string;
  ownerName?: string | null;
  category?: string | null;
  logoUrl?: string | null;
  description?: string | null;
  websiteUrl?: string | null;
  googleReviewUrl?: string | null;
  feedbackUrl?: string | null;
  whatsappNumber?: string | null;
  contactPhone?: string | null;
  locationUrl?: string | null;
  socialLinks?: SocialLinks | null;
  feedbackEnabled?: boolean;
  address?: string | null;
}

export interface MemberQrCode {
  id: string;
  uniqueCode: string;
  publicUrl: string;
  isActive: boolean;
  scanCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PublicQrBusiness {
  businessName: string;
  category: string | null;
  logoUrl: string | null;
  description: string | null;
  websiteUrl: string | null;
  googleReviewUrl: string | null;
  feedbackUrl: string | null;
  whatsappNumber: string | null;
  contactPhone: string | null;
  locationUrl: string | null;
  socialLinks: SocialLinks | null;
  feedbackEnabled: boolean;
  address: string | null;
  updatedAt: string | null;
}

export interface PublicQrData {
  uniqueCode: string;
  publicUrl: string;
  scanCount: number;
  business: PublicQrBusiness;
}

export interface FeedbackItem {
  id: string;
  customerName: string | null;
  rating: number;
  message: string;
  createdAt: string;
}

export interface AdminFeedbackItem extends FeedbackItem {
  business: {
    id: string;
    businessName: string;
    category: string;
    googleReviewUrl?: string | null;
  };
}

export interface FeedbackSummary {
  totalCount: number;
  averageRating: number;
  ratingDistribution: Record<1 | 2 | 3 | 4 | 5, number>;
}

export interface FeedbackPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface MemberFeedbackResponse {
  items: FeedbackItem[];
  summary: FeedbackSummary;
  pagination: FeedbackPagination;
}

export interface AdminFeedbackResponse {
  items: AdminFeedbackItem[];
  summary: FeedbackSummary;
  businesses: Array<{ id: string; businessName: string }>;
  pagination: FeedbackPagination;
}

export interface FeedbackQueryParams {
  rating?: number;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface AdminFeedbackQueryParams extends FeedbackQueryParams {
  search?: string;
  businessId?: string;
}

export interface SubmitPublicFeedbackPayload {
  customerName?: string;
  rating: number;
  message: string;
  websiteHp?: string;
}

export class MemberApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "MemberApiError";
    this.status = status;
  }
}

function resolveAccessToken(explicitToken?: string): string {
  const token = explicitToken ?? getAuthSession()?.accessToken;
  if (!token) {
    throw new MemberApiError("Please sign in to access your member account.", 401);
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
    // Fallback to HTTP status text when body is not JSON.
  }
  return response.statusText || `Request failed with status ${response.status}`;
}

export async function getMyProfile(token?: string): Promise<MemberProfile> {
  const accessToken = resolveAccessToken(token);
  const response = await fetch(`${env.apiBaseUrl}/members/me/profile`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new MemberApiError(await parseErrorMessage(response), response.status);
  }

  return (await response.json()) as MemberProfile;
}

export async function updateMyProfile(
  payload: UpdateMemberProfilePayload,
  token?: string
): Promise<MemberProfile> {
  const accessToken = resolveAccessToken(token);
  const response = await fetch(`${env.apiBaseUrl}/members/me/profile`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new MemberApiError(await parseErrorMessage(response), response.status);
  }

  return (await response.json()) as MemberProfile;
}

export async function getMyQr(token?: string): Promise<MemberQrCode | null> {
  const accessToken = resolveAccessToken(token);
  const response = await fetch(`${env.apiBaseUrl}/members/me/qr`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new MemberApiError(await parseErrorMessage(response), response.status);
  }

  return (await response.json()) as MemberQrCode;
}

export async function generateMyQr(token?: string): Promise<MemberQrCode> {
  const accessToken = resolveAccessToken(token);
  const response = await fetch(`${env.apiBaseUrl}/members/me/qr`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    throw new MemberApiError(await parseErrorMessage(response), response.status);
  }

  return (await response.json()) as MemberQrCode;
}

export async function downloadQrFile(
  format: "png" | "pdf",
  token?: string
): Promise<Blob> {
  const accessToken = resolveAccessToken(token);
  const response = await fetch(`${env.apiBaseUrl}/members/me/qr/download/${format}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new MemberApiError(await parseErrorMessage(response), response.status);
  }

  return response.blob();
}

export async function getPublicQr(code: string): Promise<PublicQrData | null> {
  const cleanCode = code.trim();
  if (!cleanCode) {
    return null;
  }

  const response = await fetch(
    `${env.apiBaseUrl}/public/q/${encodeURIComponent(cleanCode)}`,
    {
      method: "GET",
      cache: "no-store",
    }
  );

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new MemberApiError(await parseErrorMessage(response), response.status);
  }

  return (await response.json()) as PublicQrData;
}

function buildQueryString(
  params?: Record<string, string | number | undefined | null>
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

export async function submitPublicFeedback(
  uniqueCode: string,
  payload: SubmitPublicFeedbackPayload
): Promise<FeedbackItem> {
  const cleanCode = uniqueCode.trim();
  const response = await fetch(
    `${env.apiBaseUrl}/public/q/${encodeURIComponent(cleanCode)}/feedback`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    }
  );

  if (!response.ok) {
    throw new MemberApiError(await parseErrorMessage(response), response.status);
  }

  return (await response.json()) as FeedbackItem;
}

export async function getMyFeedback(
  params?: FeedbackQueryParams,
  token?: string
): Promise<MemberFeedbackResponse> {
  const accessToken = resolveAccessToken(token);
  const query = buildQueryString(
    params as Record<string, string | number | undefined | null> | undefined
  );
  const response = await fetch(`${env.apiBaseUrl}/members/me/feedback${query}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new MemberApiError(await parseErrorMessage(response), response.status);
  }

  return (await response.json()) as MemberFeedbackResponse;
}

export async function getAdminFeedback(
  params?: AdminFeedbackQueryParams,
  token?: string
): Promise<AdminFeedbackResponse> {
  const accessToken = resolveAccessToken(token);
  const query = buildQueryString(
    params as Record<string, string | number | undefined | null> | undefined
  );
  const response = await fetch(`${env.apiBaseUrl}/admin/feedback${query}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new MemberApiError(await parseErrorMessage(response), response.status);
  }

  return (await response.json()) as AdminFeedbackResponse;
}

export async function getAdminFeedbackDetail(
  id: string,
  token?: string
): Promise<AdminFeedbackItem> {
  const accessToken = resolveAccessToken(token);
  const response = await fetch(
    `${env.apiBaseUrl}/admin/feedback/${encodeURIComponent(id.trim())}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    }
  );

  if (!response.ok) {
    throw new MemberApiError(await parseErrorMessage(response), response.status);
  }

  return (await response.json()) as AdminFeedbackItem;
}

export function isValidHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function sanitizeWhatsappDigits(raw: string | null | undefined): string {
  if (!raw) {
    return "";
  }
  return raw.replace(/\D/g, "");
}

export function formatShortDateTime(iso: string | null | undefined): string {
  if (!iso) {
    return "Not updated yet";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  const now = new Date();
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  const time = date.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });

  if (isToday) {
    return `Today, ${time}`;
  }

  const day = date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: date.getFullYear() === now.getFullYear() ? undefined : "numeric",
  });
  return `${day}, ${time}`;
}

export function getInitials(name: string | null | undefined): string {
  if (!name) {
    return "QR";
  }
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) {
    return "QR";
  }
  const first = parts[0] ?? "";
  const second = parts[1] ?? "";
  if (!first) {
    return "QR";
  }
  if (!second) {
    return first.slice(0, 2).toUpperCase();
  }
  return `${first.charAt(0)}${second.charAt(0)}`.toUpperCase();
}
