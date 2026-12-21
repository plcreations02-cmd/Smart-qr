import { env } from "./env";

export type UserRole = "SUPER_ADMIN" | "SALES_EXECUTIVE" | "MEMBER";

export interface AuthUser {
  id: string;
  email: string;
  username?: string | null;
  name?: string;
  fullName?: string | null;
  role: UserRole;
}

export interface AuthSession {
  accessToken: string;
  user: AuthUser;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
  confirmPassword?: string;
}

export interface ChangePasswordResponse {
  message?: string;
  accessToken?: string;
  user?: AuthUser;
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
    (user.role === "SUPER_ADMIN" ||
      user.role === "SALES_EXECUTIVE" ||
      user.role === "MEMBER")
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

export async function changePassword(
  payload: ChangePasswordPayload,
  explicitToken?: string
): Promise<ChangePasswordResponse> {
  const existingSession = getAuthSession();
  const token = explicitToken ?? existingSession?.accessToken;
  if (!token) {
    throw new Error("Please sign in to change your password.");
  }

  const response = await fetch(`${env.apiBaseUrl}/auth/change-password`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      currentPassword: payload.currentPassword,
      newPassword: payload.newPassword,
      ...(payload.confirmPassword !== undefined
        ? { confirmPassword: payload.confirmPassword }
        : {}),
    }),
  });

  const body = (await response.json().catch(() => ({}))) as {
    message?: string | string[];
    error?: string;
    accessToken?: string;
    user?: AuthUser;
  };

  if (!response.ok) {
    const msg = Array.isArray(body.message)
      ? body.message.join(", ")
      : typeof body.message === "string" && body.message.trim()
        ? body.message
        : typeof body.error === "string" && body.error.trim()
          ? body.error
          : "Unable to change password right now.";
    throw new Error(msg);
  }

  if (typeof body.accessToken === "string" && body.accessToken.trim()) {
    const nextUser = body.user ?? existingSession?.user;
    if (nextUser) {
      saveAuthSession({
        accessToken: body.accessToken,
        user: nextUser,
      });
    }
  }

  return {
    message: Array.isArray(body.message) ? body.message.join(", ") : body.message,
    accessToken: body.accessToken,
    user: body.user,
  };
}
