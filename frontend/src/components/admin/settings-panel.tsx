"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  LogIn,
  Save,
  Settings,
} from "lucide-react";
import {
  getAdminSettings,
  updateAdminSettings,
  type AdminSettings,
} from "@/lib/admin-api";
import { cn } from "@/lib/utils";

interface SettingsPanelProps {
  isAuthenticated: boolean;
}

interface SettingsFormState {
  platformName: string;
  registrationFeeInr: string;
  supportEmail: string;
  supportPhone: string;
  sessionTimeoutMinutes: string;
  maintenanceMode: boolean;
  defaultQrActive: boolean;
}

interface ValidationErrors {
  platformName?: string;
  registrationFeeInr?: string;
  supportEmail?: string;
  supportPhone?: string;
  sessionTimeoutMinutes?: string;
}

const DEFAULT_FORM: SettingsFormState = {
  platformName: "PL Creations Smart QR Platform",
  registrationFeeInr: "100",
  supportEmail: "support@plcreations.in",
  supportPhone: "",
  sessionTimeoutMinutes: "1440",
  maintenanceMode: false,
  defaultQrActive: true,
};

function mapSettingsToForm(data: AdminSettings): SettingsFormState {
  return {
    platformName: data.platformName ?? DEFAULT_FORM.platformName,
    registrationFeeInr:
      typeof data.registrationFeeInr === "number" && Number.isFinite(data.registrationFeeInr)
        ? String(data.registrationFeeInr)
        : DEFAULT_FORM.registrationFeeInr,
    supportEmail: data.supportEmail ?? DEFAULT_FORM.supportEmail,
    supportPhone: data.supportPhone ?? "",
    sessionTimeoutMinutes:
      typeof data.sessionTimeoutMinutes === "number" && Number.isFinite(data.sessionTimeoutMinutes)
        ? String(data.sessionTimeoutMinutes)
        : DEFAULT_FORM.sessionTimeoutMinutes,
    maintenanceMode: Boolean(data.maintenanceMode),
    defaultQrActive:
      typeof data.defaultQrActive === "boolean" ? data.defaultQrActive : true,
  };
}

function validateForm(form: SettingsFormState): ValidationErrors {
  const errors: ValidationErrors = {};

  if (form.platformName.trim().length < 2) {
    errors.platformName = "Platform name must be at least 2 characters.";
  }

  const fee = Number(form.registrationFeeInr);
  if (
    !form.registrationFeeInr.trim() ||
    !Number.isInteger(fee) ||
    fee < 0 ||
    fee > 100000
  ) {
    errors.registrationFeeInr = "Enter a whole number between 0 and 100000 INR.";
  }

  const email = form.supportEmail.trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.supportEmail = "Enter a valid support email address.";
  }

  const phone = form.supportPhone.trim();
  if (phone && !/^[+\d\s\-()]{7,30}$/.test(phone)) {
    errors.supportPhone = "Enter a valid support phone number.";
  }

  const timeout = Number(form.sessionTimeoutMinutes);
  if (
    !form.sessionTimeoutMinutes.trim() ||
    !Number.isInteger(timeout) ||
    timeout < 15 ||
    timeout > 10080
  ) {
    errors.sessionTimeoutMinutes = "Enter minutes between 15 and 10080 (7 days).";
  }

  return errors;
}

export function SettingsPanel({ isAuthenticated }: SettingsPanelProps) {
  const [form, setForm] = useState<SettingsFormState>(DEFAULT_FORM);
  const [fieldErrors, setFieldErrors] = useState<ValidationErrors>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    if (!isAuthenticated) {
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const payload = await getAdminSettings();
      setForm(mapSettingsToForm(payload));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Unable to load platform settings.");
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) {
      setLoading(false);
      setLoadError(null);
      return;
    }
    void loadSettings();
  }, [isAuthenticated, loadSettings]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaveError(null);
    setSaveSuccess(null);

    const errors = validateForm(form);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setSaving(true);
    try {
      const updated = await updateAdminSettings({
        platformName: form.platformName.trim(),
        registrationFeeInr: Number(form.registrationFeeInr),
        supportEmail: form.supportEmail.trim(),
        supportPhone: form.supportPhone.trim() || null,
        sessionTimeoutMinutes: Number(form.sessionTimeoutMinutes),
        maintenanceMode: form.maintenanceMode,
        defaultQrActive: form.defaultQrActive,
      });
      setForm(mapSettingsToForm(updated));
      setSaveSuccess("Platform settings saved successfully.");
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Failed to save platform settings.");
    } finally {
      setSaving(false);
    }
  }

  if (!isAuthenticated) {
    return (
      <section className="mt-5 rounded-[22px] border border-[#F1EDE8] bg-white p-8 shadow-[0_6px_24px_rgba(17,24,39,0.035)]">
        <div className="mx-auto flex max-w-md flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF3E8] text-[#F97316]">
            <Settings className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-[18px] font-extrabold text-[#111827]">
            Sign in as Super Admin
          </h2>
          <p className="mt-1.5 text-[13.5px] text-[#6B7280]">
            Log in with your Super Admin credentials to configure branding, registration fees,
            support contacts, maintenance mode, and QR defaults.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#F97316] px-6 text-[13px] font-semibold text-white shadow-[0_6px_14px_rgba(249,115,22,0.28)] transition-colors hover:bg-[#EA580C]"
          >
            <LogIn className="h-4 w-4" />
            <span>Go to Login</span>
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="mt-4 rounded-[20px] border border-[#F1EDE8] bg-white p-5 shadow-[0_4px_18px_rgba(17,24,39,0.035)] xl:mt-5 xl:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[#F3F4F6] pb-4">
        <div>
          <h2 className="text-[16px] font-extrabold text-[#111827]">
            Platform Settings
          </h2>
          <p className="mt-0.5 text-[12.5px] text-[#6B7280]">
            Manage global configuration for the Smart QR platform.
          </p>
        </div>
      </div>

      {loadError ? (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] font-medium text-[#B91C1C]"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{loadError}</span>
          </span>
          <button
            type="button"
            onClick={() => void loadSettings()}
            className="rounded-lg bg-white px-3 py-1 text-[12px] font-semibold text-[#B91C1C] ring-1 ring-[#FECACA] hover:bg-[#FEE2E2]"
          >
            Retry
          </button>
        </div>
      ) : null}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-12 text-[#6B7280]">
          <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
          <span className="mt-2 text-[13px] font-medium">Loading platform settings...</span>
        </div>
      ) : (
        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-5" noValidate>
          {saveSuccess ? (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-[#BBF7D0] bg-[#ECFDF3] px-4 py-3 text-[13px] font-semibold text-[#15803D]"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{saveSuccess}</span>
            </div>
          ) : null}

          {saveError ? (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] font-medium text-[#B91C1C]"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{saveError}</span>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label
                htmlFor="settings-platform-name"
                className="mb-1.5 block text-[12.5px] font-semibold text-[#374151]"
              >
                Platform Name
              </label>
              <input
                id="settings-platform-name"
                type="text"
                value={form.platformName}
                onChange={(event) => {
                  setForm((prev) => ({ ...prev, platformName: event.target.value }));
                  setFieldErrors((prev) => ({ ...prev, platformName: undefined }));
                }}
                className={cn(
                  "h-10 w-full rounded-xl border bg-white px-3.5 text-[13px] text-[#111827] focus:outline-none",
                  fieldErrors.platformName
                    ? "border-[#EF4444] focus:border-[#EF4444]"
                    : "border-[#EAE6E0] focus:border-[#F97316]"
                )}
              />
              {fieldErrors.platformName ? (
                <p className="mt-1 text-[11.5px] font-medium text-[#DC2626]">
                  {fieldErrors.platformName}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="settings-registration-fee"
                className="mb-1.5 block text-[12.5px] font-semibold text-[#374151]"
              >
                Registration Fee (₹)
              </label>
              <input
                id="settings-registration-fee"
                type="number"
                min={0}
                max={100000}
                step={1}
                value={form.registrationFeeInr}
                onChange={(event) => {
                  setForm((prev) => ({ ...prev, registrationFeeInr: event.target.value }));
                  setFieldErrors((prev) => ({ ...prev, registrationFeeInr: undefined }));
                }}
                className={cn(
                  "h-10 w-full rounded-xl border bg-white px-3.5 text-[13px] text-[#111827] focus:outline-none",
                  fieldErrors.registrationFeeInr
                    ? "border-[#EF4444] focus:border-[#EF4444]"
                    : "border-[#EAE6E0] focus:border-[#F97316]"
                )}
              />
              <p className="mt-1 text-[11.5px] text-[#6B7280]">
                Changes apply to <strong className="font-semibold text-[#374151]">future</strong> registrations only and will not affect existing payments.
              </p>
              {fieldErrors.registrationFeeInr ? (
                <p className="mt-1 text-[11.5px] font-medium text-[#DC2626]">
                  {fieldErrors.registrationFeeInr}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="settings-session-timeout"
                className="mb-1.5 block text-[12.5px] font-semibold text-[#374151]"
              >
                Session Timeout (minutes)
              </label>
              <input
                id="settings-session-timeout"
                type="number"
                min={15}
                max={10080}
                step={1}
                value={form.sessionTimeoutMinutes}
                onChange={(event) => {
                  setForm((prev) => ({ ...prev, sessionTimeoutMinutes: event.target.value }));
                  setFieldErrors((prev) => ({ ...prev, sessionTimeoutMinutes: undefined }));
                }}
                className={cn(
                  "h-10 w-full rounded-xl border bg-white px-3.5 text-[13px] text-[#111827] focus:outline-none",
                  fieldErrors.sessionTimeoutMinutes
                    ? "border-[#EF4444] focus:border-[#EF4444]"
                    : "border-[#EAE6E0] focus:border-[#F97316]"
                )}
              />
              {fieldErrors.sessionTimeoutMinutes ? (
                <p className="mt-1 text-[11.5px] font-medium text-[#DC2626]">
                  {fieldErrors.sessionTimeoutMinutes}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="settings-support-email"
                className="mb-1.5 block text-[12.5px] font-semibold text-[#374151]"
              >
                Support Email
              </label>
              <input
                id="settings-support-email"
                type="email"
                placeholder="support@plcreations.in"
                value={form.supportEmail}
                onChange={(event) => {
                  setForm((prev) => ({ ...prev, supportEmail: event.target.value }));
                  setFieldErrors((prev) => ({ ...prev, supportEmail: undefined }));
                }}
                className={cn(
                  "h-10 w-full rounded-xl border bg-white px-3.5 text-[13px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none",
                  fieldErrors.supportEmail
                    ? "border-[#EF4444] focus:border-[#EF4444]"
                    : "border-[#EAE6E0] focus:border-[#F97316]"
                )}
              />
              {fieldErrors.supportEmail ? (
                <p className="mt-1 text-[11.5px] font-medium text-[#DC2626]">
                  {fieldErrors.supportEmail}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="settings-support-phone"
                className="mb-1.5 block text-[12.5px] font-semibold text-[#374151]"
              >
                Support Phone
              </label>
              <input
                id="settings-support-phone"
                type="tel"
                placeholder="+91 98765 43210"
                value={form.supportPhone}
                onChange={(event) => {
                  setForm((prev) => ({ ...prev, supportPhone: event.target.value }));
                  setFieldErrors((prev) => ({ ...prev, supportPhone: undefined }));
                }}
                className={cn(
                  "h-10 w-full rounded-xl border bg-white px-3.5 text-[13px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none",
                  fieldErrors.supportPhone
                    ? "border-[#EF4444] focus:border-[#EF4444]"
                    : "border-[#EAE6E0] focus:border-[#F97316]"
                )}
              />
              {fieldErrors.supportPhone ? (
                <p className="mt-1 text-[11.5px] font-medium text-[#DC2626]">
                  {fieldErrors.supportPhone}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 pt-1 md:grid-cols-2">
            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-[#F1EDE8] bg-[#FAF9F7] p-4 transition-colors hover:border-[#FDBA74]">
              <div>
                <div className="text-[13px] font-bold text-[#111827]">
                  Default QR Active
                </div>
                <div className="mt-0.5 text-[12px] text-[#6B7280]">
                  Newly generated permanent QR codes start in active state.
                </div>
              </div>
              <input
                type="checkbox"
                checked={form.defaultQrActive}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, defaultQrActive: event.target.checked }))
                }
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={cn(
                  "relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors",
                  form.defaultQrActive ? "bg-[#16A34A]" : "bg-[#D1D5DB]"
                )}
              >
                <span
                  className={cn(
                    "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform",
                    form.defaultQrActive ? "translate-x-5" : "translate-x-0.5"
                  )}
                />
              </span>
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-[#F1EDE8] bg-[#FAF9F7] p-4 transition-colors hover:border-[#FDBA74]">
              <div>
                <div className="text-[13px] font-bold text-[#111827]">
                  Maintenance Mode
                </div>
                <div className="mt-0.5 text-[12px] text-[#6B7280]">
                  Flag platform maintenance status for operational windows.
                </div>
              </div>
              <input
                type="checkbox"
                checked={form.maintenanceMode}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, maintenanceMode: event.target.checked }))
                }
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={cn(
                  "relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors",
                  form.maintenanceMode ? "bg-[#F97316]" : "bg-[#D1D5DB]"
                )}
              >
                <span
                  className={cn(
                    "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform",
                    form.maintenanceMode ? "translate-x-5" : "translate-x-0.5"
                  )}
                />
              </span>
            </label>
          </div>

          <div className="flex items-center justify-end border-t border-[#F3F4F6] pt-4">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#F97316] px-6 text-[13px] font-semibold text-white shadow-[0_6px_14px_rgba(249,115,22,0.28)] transition-colors hover:bg-[#EA580C] disabled:cursor-not-allowed disabled:opacity-65"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>{saving ? "Saving..." : "Save Settings"}</span>
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
