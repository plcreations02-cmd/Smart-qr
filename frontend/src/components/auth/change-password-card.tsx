"use client";

import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
} from "lucide-react";
import { changePassword } from "@/lib/auth";
import { cn } from "@/lib/utils";

interface ChangePasswordCardProps {
  title?: string;
  description?: string;
  className?: string;
}

export function ChangePasswordCard({
  title = "Change Password",
  description = "Keep your account secure by updating your password regularly.",
  className,
}: ChangePasswordCardProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);

    if (!currentPassword) {
      setFeedback({ type: "error", text: "Please enter your current password." });
      return;
    }
    if (newPassword.length < 6) {
      setFeedback({
        type: "error",
        text: "New password must be at least 6 characters long.",
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({
        type: "error",
        text: "New password and confirm password do not match.",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setFeedback({
        type: "success",
        text: result.message || "Password updated successfully.",
      });
    } catch (error) {
      setFeedback({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Unable to update your password. Please try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section
      className={cn(
        "rounded-[22px] border border-[#F1EDE8] bg-white p-6 shadow-[0_6px_24px_rgba(17,24,39,0.035)]",
        className
      )}
    >
      <div className="flex items-start gap-3 border-b border-[#F3F4F6] pb-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF3E8] text-[#F97316]">
          <KeyRound className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-[17px] font-extrabold text-[#111827]">{title}</h2>
          <p className="mt-0.5 text-[13px] text-[#6B7280]">{description}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="mt-5 max-w-md space-y-4">
        {feedback ? (
          <div
            role="status"
            className={cn(
              "flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-[13px] font-medium",
              feedback.type === "success"
                ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]"
                : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
            )}
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        ) : null}

        <div>
          <label
            htmlFor="cp-current-password"
            className="block text-[12.5px] font-semibold text-[#374151]"
          >
            Current Password
          </label>
          <div className="mt-1.5 flex h-10 items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-3.5 transition-colors focus-within:border-[#F97316] focus-within:ring-2 focus-within:ring-[#F97316]/15">
            <input
              id="cp-current-password"
              type={showCurrent ? "text" : "password"}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
              autoComplete="current-password"
              className="w-full bg-transparent text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowCurrent((v) => !v)}
              aria-label={showCurrent ? "Hide current password" : "Show current password"}
              className="text-[#6B7280] hover:text-[#111827]"
            >
              {showCurrent ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="cp-new-password"
            className="block text-[12.5px] font-semibold text-[#374151]"
          >
            New Password
          </label>
          <div className="mt-1.5 flex h-10 items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-3.5 transition-colors focus-within:border-[#F97316] focus-within:ring-2 focus-within:ring-[#F97316]/15">
            <input
              id="cp-new-password"
              type={showNew ? "text" : "password"}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 6 characters"
              autoComplete="new-password"
              className="w-full bg-transparent text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowNew((v) => !v)}
              aria-label={showNew ? "Hide new password" : "Show new password"}
              className="text-[#6B7280] hover:text-[#111827]"
            >
              {showNew ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="cp-confirm-password"
            className="block text-[12.5px] font-semibold text-[#374151]"
          >
            Confirm New Password
          </label>
          <div className="mt-1.5 flex h-10 items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-3.5 transition-colors focus-within:border-[#F97316] focus-within:ring-2 focus-within:ring-[#F97316]/15">
            <input
              id="cp-confirm-password"
              type={showConfirm ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              autoComplete="new-password"
              className="w-full bg-transparent text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowConfirm((v) => !v)}
              aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
              className="text-[#6B7280] hover:text-[#111827]"
            >
              {showConfirm ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#F97316] px-6 text-[13.5px] font-bold text-white shadow-[0_6px_14px_rgba(249,115,22,0.28)] transition-colors hover:bg-[#EA580C] disabled:cursor-not-allowed disabled:opacity-65"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Updating...</span>
            </>
          ) : (
            <>
              <KeyRound className="h-4 w-4" />
              <span>Update Password</span>
            </>
          )}
        </button>
      </form>
    </section>
  );
}
