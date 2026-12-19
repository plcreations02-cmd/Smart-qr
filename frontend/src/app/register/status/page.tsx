"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Search,
  XCircle,
} from "lucide-react";
import { PlLogo } from "@/components/brand/pl-logo";
import {
  RegistrationApiError,
  checkRegistrationStatus,
  type RegistrationStatusResponse,
} from "@/lib/registration-api";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface StatusMeta {
  label: string;
  description: string;
  badgeClass: string;
  cardClass: string;
  iconClass: string;
}

function getStatusMeta(status: string): StatusMeta {
  switch (status) {
    case "PENDING_PAYMENT":
      return {
        label: "Pending Payment",
        description:
          "Your registration details are saved, but we have not received your payment proof yet.",
        badgeClass: "bg-amber-100 text-amber-800",
        cardClass: "border-amber-200 bg-amber-50/70",
        iconClass: "text-amber-600",
      };
    case "PAYMENT_SUBMITTED":
      return {
        label: "Payment Verification Pending",
        description:
          "Your payment proof has been submitted and is currently awaiting admin review.",
        badgeClass: "bg-orange-100 text-orange-800",
        cardClass: "border-orange-200 bg-[#FFF7ED]",
        iconClass: "text-[#F97316]",
      };
    case "APPROVED":
      return {
        label: "Approved",
        description:
          "Your business account has been approved! You can now sign in to the Member Portal.",
        badgeClass: "bg-emerald-100 text-emerald-800",
        cardClass: "border-emerald-200 bg-[#F0FDF4]",
        iconClass: "text-[#16A34A]",
      };
    case "REJECTED":
      return {
        label: "Application Rejected",
        description:
          "Your application was not approved. Please review the admin note below.",
        badgeClass: "bg-red-100 text-red-800",
        cardClass: "border-red-200 bg-red-50/80",
        iconClass: "text-red-600",
      };
    default:
      return {
        label: status.replace(/_/g, " "),
        description: "Your application status is shown below.",
        badgeClass: "bg-gray-100 text-gray-800",
        cardClass: "border-gray-200 bg-gray-50",
        iconClass: "text-gray-600",
      };
  }
}

function StatusIcon({ status, className }: { status: string; className: string }) {
  if (status === "APPROVED") {
    return <CheckCircle2 className={className} />;
  }
  if (status === "REJECTED") {
    return <XCircle className={className} />;
  }
  return <Clock className={className} />;
}

function formatSubmittedAt(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function RegistrationStatusPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<RegistrationStatusResponse | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      setError("Please enter your registered email address.");
      return;
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!password) {
      setError("Please enter your password.");
      return;
    }

    setError("");
    setIsSubmitting(true);

    try {
      const data = await checkRegistrationStatus({
        email: trimmedEmail,
        password,
      });
      setResult(data);
    } catch (err) {
      setResult(null);
      if (err instanceof RegistrationApiError) {
        setError(err.message);
      } else {
        setError(
          "Unable to check application status right now. Please try again.",
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const statusMeta = result ? getStatusMeta(result.applicationStatus) : null;

  return (
    <div className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-x-hidden bg-[#FFFBF7] px-4 py-6 sm:px-6 lg:px-8">
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            "radial-gradient(circle at 22% 24%, rgba(255, 237, 213, 0.55) 0%, rgba(255, 251, 247, 0.92) 52%, #FFFBF7 100%)",
        }}
        aria-hidden="true"
      />

      <svg
        viewBox="0 0 420 320"
        fill="none"
        className="pointer-events-none fixed -bottom-8 -right-6 w-[340px] opacity-85"
        aria-hidden="true"
      >
        <path
          d="M420 40C300 95 190 190 120 320H420V40Z"
          fill="url(#status-bottom-peach-arc)"
        />
        <defs>
          <linearGradient
            id="status-bottom-peach-arc"
            x1="400"
            y1="60"
            x2="180"
            y2="320"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#FB923C" stopOpacity="0.5" />
            <stop offset="1" stopColor="#FDBA74" stopOpacity="0.75" />
          </linearGradient>
        </defs>
      </svg>

      <div className="relative z-10 w-full max-w-[520px]">
        <div className="mb-4 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#4B5563] transition-colors hover:text-[#EA580C]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Login</span>
          </Link>
          <Link
            href="/register"
            className="text-[13px] font-semibold text-[#F97316] transition-colors hover:text-[#EA580C]"
          >
            Create Account
          </Link>
        </div>

        <div className="w-full rounded-[28px] border border-[#F3EFEA] bg-white p-5 shadow-[0_20px_60px_rgba(17,24,39,0.08)] sm:p-7">
          <div className="flex flex-col items-center text-center">
            <PlLogo variant="login" />
            <h1 className="mt-3 text-[22px] font-bold tracking-tight text-[#111827]">
              Check Application Status
            </h1>
            <p className="mt-1 text-[13.5px] text-[#6B7280]">
              Enter your registered email and password to view your review status
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            autoComplete="off"
            noValidate
            className="mt-5 space-y-3.5"
          >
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
                htmlFor="status-email"
                className="mb-1 block text-[12.5px] font-semibold text-[#111827]"
              >
                Email Address
              </label>
              <div className="flex h-10 items-center gap-2.5 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 transition-colors focus-within:border-[#F97316] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#F97316]/15">
                <Mail className="h-4 w-4 shrink-0 text-[#6B7280]" />
                <input
                  id="status-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) {
                      setError("");
                    }
                  }}
                  placeholder="Enter your registered email"
                  autoComplete="off"
                  className="w-full bg-transparent text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="status-password"
                className="mb-1 block text-[12.5px] font-semibold text-[#111827]"
              >
                Password
              </label>
              <div className="flex h-10 items-center gap-2.5 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 transition-colors focus-within:border-[#F97316] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#F97316]/15">
                <Lock className="h-4 w-4 shrink-0 text-[#6B7280]" />
                <input
                  id="status-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) {
                      setError("");
                    }
                  }}
                  placeholder="Enter your password"
                  autoComplete="new-password"
                  className="w-full bg-transparent text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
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

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#F97316] text-[14.5px] font-bold text-white shadow-[0_8px_20px_rgba(249,115,22,0.28)] transition-all hover:bg-[#EA580C] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-75"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Checking status...</span>
                </>
              ) : (
                <>
                  <Search className="h-4 w-4" />
                  <span>Check Status</span>
                </>
              )}
            </button>
          </form>

          {result && statusMeta ? (
            <div className="mt-5 space-y-3">
              <div className={`rounded-2xl border p-4 ${statusMeta.cardClass}`}>
                <div className="flex items-start gap-3">
                  <StatusIcon
                    status={result.applicationStatus}
                    className={`mt-0.5 h-6 w-6 shrink-0 ${statusMeta.iconClass}`}
                  />
                  <div className="min-w-0 flex-1">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${statusMeta.badgeClass}`}
                    >
                      {statusMeta.label}
                    </span>
                    <h2 className="mt-1.5 text-[16px] font-bold text-[#111827]">
                      {result.businessName}
                    </h2>
                    <p className="mt-1 text-[13px] leading-[1.45] text-[#374151]">
                      {statusMeta.description}
                    </p>
                  </div>
                </div>

                {result.applicationStatus === "REJECTED" && result.decisionNote ? (
                  <div className="mt-3 rounded-xl border border-red-200 bg-white/80 px-3 py-2 text-[12.5px] text-red-800">
                    <span className="font-bold">Admin Reason: </span>
                    <span>{result.decisionNote}</span>
                  </div>
                ) : null}

                {result.applicationStatus === "APPROVED" ? (
                  <div className="mt-3.5">
                    <Link
                      href="/"
                      className="flex h-10 w-full items-center justify-center rounded-xl bg-[#16A34A] text-[13.5px] font-bold text-white shadow-sm transition-colors hover:bg-[#15803D]"
                    >
                      Sign In to Member Portal
                    </Link>
                  </div>
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] p-3.5 text-[12.5px] sm:grid-cols-2">
                <div>
                  <p className="text-[11px] font-medium text-[#6B7280]">
                    Registration ID
                  </p>
                  <p className="mt-0.5 break-all font-mono font-bold text-[#111827]">
                    {result.registrationId}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#6B7280]">
                    Category
                  </p>
                  <p className="mt-0.5 font-semibold text-[#111827]">
                    {result.category}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#6B7280]">
                    Registration Fee
                  </p>
                  <p className="mt-0.5 font-semibold text-[#111827]">
                    ₹{result.registrationFeeInr}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#6B7280]">
                    Latest Payment
                  </p>
                  {result.latestPayment ? (
                    <p className="mt-0.5 font-semibold text-[#111827]">
                      ₹{result.latestPayment.amountInr} ({result.latestPayment.status})
                    </p>
                  ) : (
                    <p className="mt-0.5 font-medium text-[#6B7280]">
                      Not submitted yet
                    </p>
                  )}
                </div>
                {result.latestPayment?.submittedAt ? (
                  <div className="sm:col-span-2">
                    <p className="text-[11px] font-medium text-[#6B7280]">
                      Payment Submitted At
                    </p>
                    <p className="mt-0.5 font-medium text-[#374151]">
                      {formatSubmittedAt(result.latestPayment.submittedAt)}
                    </p>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="mt-5 border-t border-[#F3F4F6] pt-3 text-center text-[12px] text-[#6B7280]">
            <span className="font-bold text-[#374151]">PL CREATIONS</span> Smart QR Platform
          </div>
        </div>
      </div>
    </div>
  );
}
