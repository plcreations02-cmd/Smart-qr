export type UserRole = "SUPER_ADMIN" | "MEMBER";

export interface AuthUser {
  id: string;
  email: string;
  username?: string | null;
  name?: string;
  role: UserRole;
}

export interface AuthSession {
  accessToken: string;
  user: AuthUser;
}

export const AUTH_SESSION_KEY = "smartqr_auth_session";

function isValidSession(value: unknown): value is AuthSession {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  if (typeof candidate.accessToken !== "string" || !candidate.accessToken.trim()) {
    return false;
  }

  if (!candidate.user || typeof candidate.user !== "object") {
    return false;
  }

  const user = candidate.user as Record<string, unknown>;
  return (
    typeof user.id === "string" &&
    typeof user.email === "string" &&
    (user.role === "SUPER_ADMIN" || user.role === "MEMBER")
  );
}

export function saveAuthSession(session: AuthSession): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota or restricted browser context errors.
  }
}

export function getAuthSession(): AuthSession | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const raw = window.sessionStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) {
      return null;
    }

    const parsed: unknown = JSON.parse(raw);
    if (!isValidSession(parsed)) {
      window.sessionStorage.removeItem(AUTH_SESSION_KEY);
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.sessionStorage.removeItem(AUTH_SESSION_KEY);
  } catch {
    // Ignore restricted browser context errors.
  }
}
