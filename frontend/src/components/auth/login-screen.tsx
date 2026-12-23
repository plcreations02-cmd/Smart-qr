/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BarChart3,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  MessageSquareHeart,
  QrCode,
  TrendingUp,
  Users,
} from "lucide-react";
import { PlLogo } from "@/components/brand/pl-logo";
import { saveAuthSession, type AuthSession } from "@/lib/auth";
import { env } from "@/lib/env";

type PortalRole = "super_admin" | "sales_executive" | "member";

const SCAN_GRID = [
  false, false, false, true, true,
  false, true, true, true, false,
  false, false, false, false, false,
];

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

  if (!candidate || candidate.length > 220 || /\bat\s+\S+\s+\(/.test(candidate)) {
    return fallback;
  }

  return candidate;
}

function getDefaultErrorMessage(status: number): string {
  if (status === 401) {
    return "Invalid username/email or password. Please try again.";
  }
  if (status === 403) {
    return "You do not have access to this portal with these credentials.";
  }
  if (status === 400) {
    return "Please check your sign-in details and try again.";
  }
  return "Unable to sign in right now. Please try again.";
}

function isLoginSuccessPayload(payload: unknown): payload is AuthSession {
  if (!payload || typeof payload !== "object") {
    return false;
  }

  const data = payload as Record<string, unknown>;
  if (typeof data.accessToken !== "string" || !data.accessToken.trim()) {
    return false;
  }

  if (!data.user || typeof data.user !== "object") {
    return false;
  }

  const user = data.user as Record<string, unknown>;
  return (
    typeof user.id === "string" &&
    typeof user.email === "string" &&
    (user.role === "SUPER_ADMIN" ||
      user.role === "SALES_EXECUTIVE" ||
      user.role === "MEMBER")
  );
}

export function LoginScreen() {
  const router = useRouter();
  const [role, setRole] = useState<PortalRole>("super_admin");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [showRegisteredBanner, setShowRegisteredBanner] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("registered") === "1") {
        setShowRegisteredBanner(true);
        setRole("member");
      }
    }
  }, []);

  const handleRoleChange = (nextRole: PortalRole) => {
    setRole(nextRole);
    if (error) {
      setError("");
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    const trimmedIdentifier = identifier.trim();
    if (!trimmedIdentifier) {
      setError("Please enter your username or email address.");
      return;
    }

    if (!password) {
      setError("Please enter your password.");
      return;
    }

    setError("");
    setIsSubmitting(true);

    try {
      const response = await fetch(`${env.apiBaseUrl}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          identifier: trimmedIdentifier,
          password,
          portalRole:
            role === "super_admin"
              ? "SUPER_ADMIN"
              : role === "sales_executive"
                ? "SALES_EXECUTIVE"
                : "MEMBER",
        }),
      });

      const payload: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        setError(extractErrorMessage(payload, getDefaultErrorMessage(response.status)));
        setIsSubmitting(false);
        return;
      }

      if (!isLoginSuccessPayload(payload)) {
        setError("Unable to complete sign in. Please try again.");
        setIsSubmitting(false);
        return;
      }

      saveAuthSession({
        accessToken: payload.accessToken,
        user: payload.user,
      });

      router.push(
        payload.user.role === "SUPER_ADMIN"
          ? "/admin"
          : payload.user.role === "SALES_EXECUTIVE"
            ? "/sales"
            : "/member"
      );
    } catch {
      setError("Unable to reach the server. Please check your connection and try again.");
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-x-hidden bg-[#FFFBF7] px-4 py-6 sm:px-8 sm:py-5 lg:px-12 xl:px-16">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 22% 28%, rgba(255, 237, 213, 0.55) 0%, rgba(255, 251, 247, 0.9) 52%, #FFFBF7 100%)",
        }}
        aria-hidden="true"
      />

      <svg
        viewBox="0 0 600 420"
        fill="none"
        className="pointer-events-none absolute -top-8 left-[40%] w-[520px] opacity-85"
        aria-hidden="true"
      >
        <path
          d="M20 -20C95 140 240 235 455 245C520 248 575 235 620 210V-40H20V-20Z"
          fill="url(#top-peach-arc)"
        />
        <defs>
          <linearGradient id="top-peach-arc" x1="80" y1="0" x2="540" y2="250" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FDBA74" stopOpacity="0.85" />
            <stop offset="0.55" stopColor="#FED7AA" stopOpacity="0.6" />
            <stop offset="1" stopColor="#FFEDD5" stopOpacity="0.2" />
          </linearGradient>
        </defs>
      </svg>

      <svg
        viewBox="0 0 420 320"
        fill="none"
        className="pointer-events-none absolute -bottom-8 -right-6 w-[360px] opacity-90"
        aria-hidden="true"
      >
        <path
          d="M420 40C300 95 190 190 120 320H420V40Z"
          fill="url(#bottom-peach-arc)"
        />
        <defs>
          <linearGradient id="bottom-peach-arc" x1="400" y1="60" x2="180" y2="320" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FB923C" stopOpacity="0.55" />
            <stop offset="1" stopColor="#FDBA74" stopOpacity="0.8" />
          </linearGradient>
        </defs>
      </svg>

      <div className="relative z-10 mx-auto grid w-full max-w-[1220px] grid-cols-1 items-center gap-8 lg:grid-cols-[1.15fr_448px] xl:gap-12">
        <section className="order-2 flex flex-col lg:order-1">
          <div className="h-1.5 w-11 rounded-full bg-[#F97316]" />

          <h1 className="mt-3 text-[30px] font-extrabold leading-[1.08] tracking-[-0.025em] sm:text-[36px] xl:text-[44px]">
            <span className="block text-[#111827]">Businesses first.</span>
            <span className="block text-[#EA580C]">Connect smarter.</span>
          </h1>

          <p className="mt-3 max-w-[465px] text-[15px] font-medium leading-[1.5] text-[#4B5563] xl:text-[15.5px]">
            One connected platform for your business QR, reviews, feedback and customer links.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-3.5 sm:flex-nowrap sm:gap-4 xl:gap-5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#FFE4C8] bg-[#FFF0E0] text-[#F97316]">
                <QrCode className="h-[18px] w-[18px]" />
              </div>
              <div className="text-[13px] font-semibold leading-[1.3] text-[#1F2937]">
                Smart QR &amp;
                <br />
                business links
              </div>
            </div>

            <div className="hidden h-7 w-px bg-[#EFE5DA] sm:block" aria-hidden="true" />

            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#FFE4C8] bg-[#FFF0E0] text-[#F97316]">
                <MessageSquareHeart className="h-[18px] w-[18px]" />
              </div>
              <div className="text-[13px] font-semibold leading-[1.3] text-[#1F2937]">
                Reviews &amp;
                <br />
                feedback
              </div>
            </div>

            <div className="hidden h-7 w-px bg-[#EFE5DA] sm:block" aria-hidden="true" />

            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#FFE4C8] bg-[#FFF0E0] text-[#F97316]">
                <BarChart3 className="h-[18px] w-[18px]" />
              </div>
              <div className="text-[13px] font-semibold leading-[1.3] text-[#1F2937]">
                Scans &amp;
                <br />
                analytics
              </div>
            </div>
          </div>

          <div className="relative mt-3 w-full max-w-[490px] pt-7 xl:max-w-[520px]">
            <div className="relative overflow-hidden rounded-[24px]">
              <img
                src="/images/team-3d-hero.jpg"
                alt="PL Creations Smart QR Platform Team"
                className="h-auto w-full object-cover"
                style={{
                  maskImage:
                    "radial-gradient(ellipse 96% 94% at 50% 54%, black 70%, transparent 100%)",
                  WebkitMaskImage:
                    "radial-gradient(ellipse 96% 94% at 50% 54%, black 70%, transparent 100%)",
                }}
              />
            </div>

            <div className="hidden sm:block absolute left-1 top-[18%] z-20 w-[124px] rounded-2xl border border-white/95 bg-white/90 p-2 shadow-[0_10px_28px_rgba(17,24,39,0.08)] backdrop-blur-md">
              <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-[#1F2937]">
                <span className="flex h-4 w-4 items-center justify-center rounded bg-[#FFF0E0] text-[#F97316]">
                  <QrCode className="h-2.5 w-2.5" />
                </span>
                QR Scans
              </div>
              <div className="mt-1.5 grid grid-cols-5 gap-1">
                {SCAN_GRID.map((active, index) => (
                  <span
                    key={index}
                    className={
                      active
                        ? "flex h-3.5 w-3.5 items-center justify-center rounded-[4px] bg-[#22C55E] text-white"
                        : "h-3.5 w-3.5 rounded-[4px] bg-[#F3F4F6]"
                    }
                  >
                    {active ? <Check className="h-2.5 w-2.5 stroke-[3]" /> : null}
                  </span>
                ))}
              </div>
            </div>

            <div className="hidden sm:block absolute left-[23%] top-0 z-20 w-[162px] rounded-2xl border border-white/95 bg-white/92 px-2.5 py-2 shadow-[0_10px_28px_rgba(17,24,39,0.08)] backdrop-blur-md">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#1F2937]">
                <Users className="h-3.5 w-3.5 text-[#F97316]" />
                Members
              </div>
              <div className="mt-1.5 flex items-center gap-1.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FFEDD5] text-[9.5px] font-extrabold text-[#C2410C]">
                  AC
                </span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#DCFCE7] text-[9.5px] font-extrabold text-[#15803D]">
                  SS
                </span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#DBEAFE] text-[9.5px] font-extrabold text-[#1D4ED8]">
                  RK
                </span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F3F4F6] text-[12px] font-bold text-[#6B7280]">
                  +
                </span>
              </div>
            </div>

            <div className="hidden sm:block absolute right-1 top-[4%] z-20 w-[148px] rounded-2xl border border-white/95 bg-white/92 p-2 shadow-[0_10px_28px_rgba(17,24,39,0.08)] backdrop-blur-md">
              <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-[#1F2937]">
                <TrendingUp className="h-3.5 w-3.5 text-[#F97316]" />
                Scan Growth
              </div>
              <div className="relative mt-1.5 flex h-10 items-end gap-1.5 px-1">
                <span className="h-2 w-2.5 rounded-t bg-[#FDBA74]" />
                <span className="h-3.5 w-2.5 rounded-t bg-[#FB923C]" />
                <span className="h-5 w-2.5 rounded-t bg-[#F97316]" />
                <span className="h-7 w-2.5 rounded-t bg-[#EA580C]" />
                <span className="h-9 w-2.5 rounded-t bg-[#F97316]" />
                <svg
                  viewBox="0 0 110 44"
                  fill="none"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  aria-hidden="true"
                >
                  <path
                    d="M6 36C34 32 68 20 98 6"
                    stroke="#EA580C"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M91 5L99 5.5L96.5 13"
                    stroke="#EA580C"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>

            <div className="hidden sm:block absolute -right-8 top-[36%] z-20 w-[134px] rounded-2xl border border-white bg-white/95 p-2 shadow-[0_10px_28px_rgba(17,24,39,0.09)] backdrop-blur-md">
              <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-[#1F2937]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#F97316]" />
                Approvals
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <div className="flex-1 space-y-1.5">
                  <div className="h-1.5 w-full rounded-full bg-[#E5E7EB]" />
                  <div className="h-1.5 w-4/5 rounded-full bg-[#E5E7EB]" />
                  <div className="h-1.5 w-3/5 rounded-full bg-[#F3F4F6]" />
                </div>
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#22C55E] text-white">
                  <Check className="h-3.5 w-3.5 stroke-[3]" />
                </span>
              </div>
            </div>
          </div>
        </section>

        <section className="order-1 w-full lg:order-2">
          <div className="w-full rounded-[24px] border border-[#F3EFEA] bg-white p-5 shadow-[0_20px_60px_rgba(17,24,39,0.08)] sm:rounded-[28px] sm:p-7">
            <div className="flex flex-col items-center">
              <PlLogo variant="login" />

              <div className="mt-3 text-center text-[32px] font-black leading-none tracking-tight text-[#F97316]">
                SMART QR
              </div>

              <h2 className="mt-3 text-center text-[22px] font-bold tracking-tight text-[#111827]">
                Welcome back
              </h2>
              <p className="mt-1 text-center text-[13.5px] text-[#6B7280]">
                Sign in to your workspace
              </p>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-1 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-1">
              <button
                type="button"
                onClick={() => handleRoleChange("super_admin")}
                className={
                  role === "super_admin"
                    ? "flex min-h-[38px] items-center justify-center gap-1 rounded-lg bg-[#F97316] px-1.5 text-[11px] font-semibold text-white shadow-sm transition-all sm:gap-1.5 sm:px-2 sm:text-[12px]"
                    : "flex min-h-[38px] items-center justify-center gap-1 rounded-lg px-1.5 text-[11px] font-semibold text-[#4B5563] transition-all hover:text-[#111827] sm:gap-1.5 sm:px-2 sm:text-[12px]"
                }
              >
                <Building2 className="hidden h-3.5 w-3.5 shrink-0 sm:block" />
                <span className="truncate">Super Admin</span>
              </button>

              <button
                type="button"
                onClick={() => handleRoleChange("sales_executive")}
                className={
                  role === "sales_executive"
                    ? "flex min-h-[38px] items-center justify-center gap-1 rounded-lg bg-[#F97316] px-1.5 text-[11px] font-semibold text-white shadow-sm transition-all sm:gap-1.5 sm:px-2 sm:text-[12px]"
                    : "flex min-h-[38px] items-center justify-center gap-1 rounded-lg px-1.5 text-[11px] font-semibold text-[#4B5563] transition-all hover:text-[#111827] sm:gap-1.5 sm:px-2 sm:text-[12px]"
                }
              >
                <Briefcase className="hidden h-3.5 w-3.5 shrink-0 sm:block" />
                <span className="truncate">Sales Portal</span>
              </button>

              <button
                type="button"
                onClick={() => handleRoleChange("member")}
                className={
                  role === "member"
                    ? "flex min-h-[38px] items-center justify-center gap-1 rounded-lg bg-[#F97316] px-1.5 text-[11px] font-semibold text-white shadow-sm transition-all sm:gap-1.5 sm:px-2 sm:text-[12px]"
                    : "flex min-h-[38px] items-center justify-center gap-1 rounded-lg px-1.5 text-[11px] font-semibold text-[#4B5563] transition-all hover:text-[#111827] sm:gap-1.5 sm:px-2 sm:text-[12px]"
                }
              >
                <Users className="hidden h-3.5 w-3.5 shrink-0 sm:block" />
                <span className="truncate">Member Portal</span>
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              autoComplete="off"
              noValidate
              className="mt-4 space-y-3"
            >
              {showRegisteredBanner ? (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-[12px] font-medium leading-[1.4] text-[#15803D]"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" />
                  <span>
                    Account created! Sign in to submit your ₹100 payment and track approval.
                  </span>
                </div>
              ) : null}

              {error ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12.5px] font-medium leading-[1.4] text-red-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                  <span>{error}</span>
                </div>
              ) : null}

              <div>
                <label
                  htmlFor="login-identifier"
                  className="mb-1 block text-[13px] font-semibold text-[#111827]"
                >
                  Username or Email Address
                </label>
                <div className="flex h-10 items-center gap-2.5 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 transition-colors focus-within:border-[#F97316] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#F97316]/15">
                  <Mail className="h-4 w-4 shrink-0 text-[#6B7280]" />
                  <input
                    id="login-identifier"
                    name="identifier"
                    type="text"
                    value={identifier}
                    onChange={(event) => {
                      setIdentifier(event.target.value);
                      if (error) {
                        setError("");
                      }
                    }}
                    placeholder="Enter username or email"
                    autoComplete="username"
                    className="w-full bg-transparent text-[14px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="mb-1 block text-[13px] font-semibold text-[#111827]"
                >
                  Password
                </label>
                <div className="flex h-10 items-center gap-2.5 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 transition-colors focus-within:border-[#F97316] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#F97316]/15">
                  <Lock className="h-4 w-4 shrink-0 text-[#6B7280]" />
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      if (error) {
                        setError("");
                      }
                    }}
                    placeholder="Enter your password"
                    autoComplete="new-password"
                    className="w-full bg-transparent text-[14px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="text-[#6B7280] transition-colors hover:text-[#111827]"
                  >
                    {showPassword ? (
                      <Eye className="h-4 w-4" />
                    ) : (
                      <EyeOff className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  className="text-[12.5px] font-semibold text-[#F97316] transition-colors hover:text-[#EA580C]"
                >
                  Forgot password?
                </button>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#F97316] text-[14.5px] font-bold text-white shadow-[0_8px_20px_rgba(249,115,22,0.28)] transition-all hover:bg-[#EA580C] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-75"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  "Sign In"
                )}
              </button>
            </form>

            <div className="mt-2.5 flex flex-col items-center gap-1 text-center">
              <Link
                href="/register"
                className="text-[12.5px] font-semibold text-[#F97316] transition-colors hover:text-[#EA580C]"
              >
                Create Account / Register Now
              </Link>
              <Link
                href="/register/status"
                className="text-[11.5px] font-medium text-[#6B7280] transition-colors hover:text-[#111827] hover:underline"
              >
                Check Application Status
              </Link>
            </div>

            <div className="mt-2.5 border-t border-[#F3F4F6] pt-2.5 text-center text-[12px] text-[#6B7280]">
              <span className="font-bold text-[#374151]">PL CREATIONS</span> Smart QR Platform
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
