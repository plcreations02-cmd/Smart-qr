import { env } from "@/lib/env";

export const DEFAULT_REGISTRATION_FEE_INR = 100;

export const BUSINESS_CATEGORIES = [
  "Retail",
  "Restaurant/Cafe",
  "Education",
  "Healthcare",
  "Professional Services",
  "Other",
] as const;

export type BusinessCategory = (typeof BUSINESS_CATEGORIES)[number];

export const PAYMENT_METHODS = [
  { value: "UPI", label: "UPI" },
  { value: "NEFT", label: "NEFT" },
  { value: "IMPS", label: "IMPS" },
  { value: "BANK_TRANSFER", label: "Bank Transfer" },
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number]["value"];

export type ApplicationStatus =
  | "PENDING_PAYMENT"
  | "PAYMENT_SUBMITTED"
  | "APPROVED"
  | "REJECTED";

export interface RegistrationConfig {
  registrationFeeInr: number;
  platformName: string;
  supportEmail: string;
  supportPhone: string;
  maintenanceMode: boolean;
}

export interface CreateRegistrationInput {
  username?: string;
  email: string;
  password: string;
  businessName: string;
  ownerName: string;
  mobile?: string;
  category: BusinessCategory | string;
  address: string;
  referralCode?: string;
}

export type CreateRegistrationPayload = CreateRegistrationInput;

export interface CreateRegistrationResponse {
  registrationId: string;
  status: ApplicationStatus | string;
  businessName: string;
  email: string;
  username?: string | null;
  createdAt: string;
}

export interface SubmitPaymentInput {
  email: string;
  amountInr: number;
  transactionRef: string;
  paymentMethod: PaymentMethod;
  payerName?: string;
  paymentDate?: string;
  proofUrl?: string;
  proofNote?: string;
}

export type SubmitPaymentPayload = SubmitPaymentInput;

export interface SubmitPaymentResponse {
  paymentId: string;
  registrationId: string;
  amountInr: number;
  status: string;
  applicationStatus: ApplicationStatus | string;
  submittedAt: string;
}

export interface CheckStatusInput {
  email: string;
  password: string;
}

export interface RegistrationStatusPayment {
  amountInr: number;
  status: string;
  submittedAt: string;
}

export interface RegistrationStatusResponse {
  registrationId: string;
  businessName: string;
  category: string;
  applicationStatus: ApplicationStatus | string;
  decisionNote: string | null;
  latestPayment: RegistrationStatusPayment | null;
  registrationFeeInr: number;
}

export class RegistrationApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "RegistrationApiError";
    this.status = status;
  }
}

function extractErrorMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== "object") {
    return fallback;
  }

  const rawMessage = (payload as { message?: unknown }).message;
  let candidate = "";

  if (typeof rawMessage === "string") {
    candidate = rawMessage.trim();
  } else if (Array.isArray(rawMessage)) {
    candidate = rawMessage
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean)
      .join(" ");
  }

  if (!candidate || candidate.length > 260 || /\bat\s+\S+\s+\(/.test(candidate)) {
    return fallback;
  }

  return candidate;
}

async function requestJson<T>(
  path: string,
  options: RequestInit | undefined,
  fallbackError: string,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${env.apiBaseUrl}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options?.headers,
      },
    });
  } catch {
    throw new RegistrationApiError(
      "Unable to reach the server. Please check your connection and try again.",
      0,
    );
  }

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new RegistrationApiError(
      extractErrorMessage(payload, fallbackError),
      response.status,
    );
  }

  if (!payload || typeof payload !== "object") {
    throw new RegistrationApiError(fallbackError, response.status);
  }

  return payload as T;
}

export async function getRegistrationConfig(): Promise<RegistrationConfig> {
  return requestJson<RegistrationConfig>(
    "/registrations/config",
    {
      method: "GET",
      cache: "no-store",
    },
    "Unable to load registration settings right now.",
  );
}

export async function createRegistration(
  input: CreateRegistrationInput,
): Promise<CreateRegistrationResponse> {
  return requestJson<CreateRegistrationResponse>(
    "/registrations",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
    "Unable to create your registration right now. Please try again.",
  );
}

export async function submitRegistrationPayment(
  registrationId: string,
  input: SubmitPaymentInput,
): Promise<SubmitPaymentResponse> {
  return requestJson<SubmitPaymentResponse>(
    `/registrations/${encodeURIComponent(registrationId)}/payments`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
    "Unable to submit payment details right now. Please try again.",
  );
}

export async function checkRegistrationStatus(
  input: CheckStatusInput,
): Promise<RegistrationStatusResponse> {
  return requestJson<RegistrationStatusResponse>(
    "/registrations/status",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
    "Unable to check application status. Please verify your email and password.",
  );
}
