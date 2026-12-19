const DEFAULT_API_BASE_URL = "http://localhost:4000/api";
const DEFAULT_APP_NAME = "PL Creations Smart QR Platform";

function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

export interface PublicEnv {
  readonly apiBaseUrl: string;
  readonly appName: string;
}

export const env: PublicEnv = {
  apiBaseUrl: normalizeBaseUrl(
    process.env.NEXT_PUBLIC_API_BASE_URL || DEFAULT_API_BASE_URL,
  ),
  appName: process.env.NEXT_PUBLIC_APP_NAME?.trim() || DEFAULT_APP_NAME,
};
