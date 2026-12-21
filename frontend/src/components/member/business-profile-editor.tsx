/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Lock,
  Save,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import {
  isValidHttpUrl,
  submitChangeRequest,
  updateMyProfile,
  type MemberProfile,
  type UpdateMemberProfilePayload,
} from "@/lib/member-api";
import { PhonePreview } from "@/components/member/phone-preview";
import { cn } from "@/lib/utils";

interface BusinessProfileEditorProps {
  profile: MemberProfile;
  isAuthenticated: boolean;
  onProfileSaved: (updated: MemberProfile) => void;
  fallbackBannerSrc?: string;
}

/** Exactly 9 editable fields allowed for Members */
interface EditableFormState {
  businessName: string;
  ownerName: string;
  category: string;
  feedbackEnabled: boolean;
  whatsappNumber: string;
  contactPhone: string;
  locationUrl: string;
  openingHours: string;
  productsServices: string;
}

type FormErrors = Partial<Record<keyof EditableFormState, string>>;

function toFormState(profile: MemberProfile): EditableFormState {
  return {
    businessName: profile.businessName ?? "",
    ownerName: profile.ownerName ?? "",
    category: profile.category ?? "",
    feedbackEnabled: profile.feedbackEnabled ?? true,
    whatsappNumber: profile.whatsappNumber ?? "",
    contactPhone: profile.contactPhone ?? "",
    locationUrl: profile.locationUrl ?? "",
    openingHours: profile.openingHours ?? "",
    productsServices: profile.productsServices ?? "",
  };
}

function validateForm(form: EditableFormState): FormErrors {
  const errors: FormErrors = {};

  if (!form.businessName.trim()) {
    errors.businessName = "Business name is required.";
  }

  if (!form.category.trim()) {
    errors.category = "Business category is required.";
  }

  if (form.locationUrl.trim() && !isValidHttpUrl(form.locationUrl)) {
    errors.locationUrl = "Google Maps link must start with http:// or https://";
  }

  return errors;
}

const INPUT_BASE =
  "mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] outline-none transition-colors focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15";

const INPUT_ERROR =
  "border-[#EF4444] focus:border-[#EF4444] focus:ring-[#EF4444]/15";

export interface LockedFieldOption {
  key: string;
  label: string;
}

export const LOCKED_FIELD_OPTIONS: readonly LockedFieldOption[] = [
  { key: "logoUrl", label: "Logo" },
  { key: "bannerUrl", label: "Banner" },
  { key: "description", label: "Description" },
  { key: "websiteUrl", label: "Website URL" },
  { key: "googleReviewUrl", label: "Google Reviews Link" },
  { key: "feedbackUrl", label: "Feedback URL" },
  { key: "socialLinks", label: "Social Links" },
  { key: "address", label: "Address" },
  { key: "mobile", label: "Mobile Number" },
  { key: "qrTheme", label: "QR Theme" },
] as const;

const LOCKED_FIELD_LABEL_BY_KEY: ReadonlyMap<string, string> = new Map(
  LOCKED_FIELD_OPTIONS.map((opt) => [opt.key, opt.label])
);

const LOCKED_FIELD_KEY_BY_LABEL: ReadonlyMap<string, string> = new Map(
  LOCKED_FIELD_OPTIONS.map((opt) => [opt.label, opt.key])
);

export function resolveLockedFieldKey(fieldKeyOrLabel: string): string {
  const trimmed = fieldKeyOrLabel.trim();
  if (LOCKED_FIELD_LABEL_BY_KEY.has(trimmed)) {
    return trimmed;
  }
  return LOCKED_FIELD_KEY_BY_LABEL.get(trimmed) ?? trimmed;
}

export function BusinessProfileEditor({
  profile,
  isAuthenticated,
  onProfileSaved,
  fallbackBannerSrc,
}: BusinessProfileEditorProps) {
  const [form, setForm] = useState<EditableFormState>(() => toFormState(profile));
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveBanner, setSaveBanner] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Correction Request Modal State
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [requestField, setRequestField] = useState<string>("description");
  const [requestValue, setRequestValue] = useState<string>("");
  const [requestReason, setRequestReason] = useState<string>("");
  const [isSubmittingRequest, setIsSubmittingRequest] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);

  useEffect(() => {
    setForm(toFormState(profile));
  }, [profile]);

  function updateField<K extends keyof EditableFormState>(
    key: K,
    value: EditableFormState[K]
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    if (saveBanner) {
      setSaveBanner(null);
    }
  }

  function openCorrectionModal(fieldKeyOrLabel: string) {
    setRequestField(resolveLockedFieldKey(fieldKeyOrLabel));
    setRequestValue("");
    setRequestReason("");
    setRequestError(null);
    setRequestModalOpen(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaveBanner(null);

    const validationErrors = validateForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setSaveBanner({
        type: "error",
        message: "Please fix the highlighted fields before saving.",
      });
      return;
    }

    if (!isAuthenticated) {
      setSaveBanner({
        type: "error",
        message: "Sign in with your Member account to save changes to the server.",
      });
      return;
    }

    const payload: UpdateMemberProfilePayload = {
      businessName: form.businessName.trim(),
      ownerName: form.ownerName.trim() || null,
      category: form.category.trim(),
      feedbackEnabled: form.feedbackEnabled,
      whatsappNumber: form.whatsappNumber.trim() || null,
      contactPhone: form.contactPhone.trim() || null,
      locationUrl: form.locationUrl.trim() || null,
      openingHours: form.openingHours.trim() || null,
      productsServices: form.productsServices.trim() || null,
    };

    setIsSaving(true);
    try {
      const updated = await updateMyProfile(payload);
      onProfileSaved(updated);
      setSaveBanner({
        type: "success",
        message: "Business profile saved! Your live Smart QR page is now updated.",
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to save your business profile. Please try again.";
      setSaveBanner({ type: "error", message });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleCorrectionSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRequestError(null);

    if (!requestValue.trim()) {
      setRequestError("Please enter the corrected value you would like.");
      return;
    }
    if (!requestReason.trim()) {
      setRequestError("Please provide a short reason for the correction.");
      return;
    }

    setIsSubmittingRequest(true);
    const fieldKey = resolveLockedFieldKey(requestField);
    const fieldLabel = LOCKED_FIELD_LABEL_BY_KEY.get(fieldKey) ?? fieldKey;
    try {
      await submitChangeRequest({
        fieldName: fieldKey,
        requestedValue: requestValue.trim(),
        reason: requestReason.trim(),
      });
      setRequestModalOpen(false);
      setSaveBanner({
        type: "success",
        message: `Correction request for "${fieldLabel}" sent for review!`,
      });
    } catch (error) {
      setRequestError(
        error instanceof Error
          ? error.message
          : "Unable to submit correction request right now."
      );
    } finally {
      setIsSubmittingRequest(false);
    }
  }

  const assignedSalesExec =
    profile.salesExecutive?.fullName ||
    profile.salesExecutive?.name ||
    profile.salesExecutive?.email ||
    "Not assigned";

  const socialSummary = [
    profile.socialLinks?.instagram ? `Instagram: ${profile.socialLinks.instagram}` : null,
    profile.socialLinks?.facebook ? `Facebook: ${profile.socialLinks.facebook}` : null,
    profile.socialLinks?.youtube ? `YouTube: ${profile.socialLinks.youtube}` : null,
    profile.socialLinks?.linkedin ? `LinkedIn: ${profile.socialLinks.linkedin}` : null,
    profile.socialLinks?.twitter ? `X: ${profile.socialLinks.twitter}` : null,
  ].filter(Boolean);

  return (
    <div className="mt-6 grid grid-cols-1 items-start gap-6 xl:grid-cols-[1fr_290px]">
      <div className="space-y-6">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-[22px] border border-[#F1EDE8] bg-white p-6 shadow-[0_6px_24px_rgba(17,24,39,0.035)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3F4F6] pb-4">
            <div>
              <h2 className="text-[18px] font-extrabold text-[#111827]">
                Business Profile — Editable Fields (9)
              </h2>
              <p className="mt-0.5 text-[13px] text-[#6B7280]">
                Update these 9 fields directly. Locked fields below can be corrected by request.
              </p>
            </div>
            {!isAuthenticated ? (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#FDBA74] bg-[#FFF7ED] px-3.5 py-1.5 text-[12px] font-semibold text-[#EA580C] transition-colors hover:bg-[#FFEDD5]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Sign in to save live</span>
              </Link>
            ) : null}
          </div>

          {saveBanner ? (
            <div
              role="status"
              className={cn(
                "mt-4 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-[13px] font-medium",
                saveBanner.type === "success"
                  ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]"
                  : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
              )}
            >
              {saveBanner.type === "success" ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{saveBanner.message}</span>
            </div>
          ) : null}

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* 1. Business Name */}
            <div>
              <label
                htmlFor="businessName"
                className="block text-[12.5px] font-semibold text-[#374151]"
              >
                1. Business Name <span className="text-[#EF4444]">*</span>
              </label>
              <input
                id="businessName"
                type="text"
                value={form.businessName}
                onChange={(e) => updateField("businessName", e.target.value)}
                placeholder="e.g. Anbu Cafe"
                className={cn(INPUT_BASE, errors.businessName && INPUT_ERROR)}
              />
              {errors.businessName ? (
                <p className="mt-1 text-[11.5px] font-medium text-[#DC2626]">
                  {errors.businessName}
                </p>
              ) : null}
            </div>

            {/* 2. Owner Name */}
            <div>
              <label
                htmlFor="ownerName"
                className="block text-[12.5px] font-semibold text-[#374151]"
              >
                2. Owner Name
              </label>
              <input
                id="ownerName"
                type="text"
                value={form.ownerName}
                onChange={(e) => updateField("ownerName", e.target.value)}
                placeholder="e.g. Karthik Raja"
                className={INPUT_BASE}
              />
            </div>

            {/* 3. Business Category */}
            <div className="md:col-span-2">
              <label
                htmlFor="category"
                className="block text-[12.5px] font-semibold text-[#374151]"
              >
                3. Business Category <span className="text-[#EF4444]">*</span>
              </label>
              <input
                id="category"
                type="text"
                value={form.category}
                onChange={(e) => updateField("category", e.target.value)}
                placeholder="e.g. Food & Beverages"
                className={cn(INPUT_BASE, errors.category && INPUT_ERROR)}
              />
              {errors.category ? (
                <p className="mt-1 text-[11.5px] font-medium text-[#DC2626]">
                  {errors.category}
                </p>
              ) : null}
            </div>

            {/* 4. Feedback Enabled / Disabled */}
            <div className="flex items-center justify-between rounded-xl border border-[#F1EDE8] bg-[#FFFBF7] px-4 py-3 md:col-span-2">
              <div>
                <div className="text-[13px] font-bold text-[#111827]">
                  4. Feedback Enabled / Disabled
                </div>
                <div className="text-[12px] text-[#6B7280]">
                  Show or hide the customer feedback form on your public QR page.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={form.feedbackEnabled}
                aria-label="Toggle Feedback Form Enabled"
                onClick={() => updateField("feedbackEnabled", !form.feedbackEnabled)}
                className={cn(
                  "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[#F97316]/30",
                  form.feedbackEnabled ? "bg-[#F97316]" : "bg-[#D1D5DB]"
                )}
              >
                <span
                  className={cn(
                    "inline-block h-[18px] w-[18px] transform rounded-full bg-white shadow transition-transform",
                    form.feedbackEnabled ? "translate-x-[22px]" : "translate-x-[3px]"
                  )}
                />
              </button>
            </div>

            {/* 5. WhatsApp Number */}
            <div>
              <label
                htmlFor="whatsappNumber"
                className="block text-[12.5px] font-semibold text-[#374151]"
              >
                5. WhatsApp Number
              </label>
              <input
                id="whatsappNumber"
                type="tel"
                value={form.whatsappNumber}
                onChange={(e) => updateField("whatsappNumber", e.target.value)}
                placeholder="e.g. +91 98765 43210"
                className={INPUT_BASE}
              />
            </div>

            {/* 6. Contact Number */}
            <div>
              <label
                htmlFor="contactPhone"
                className="block text-[12.5px] font-semibold text-[#374151]"
              >
                6. Contact Number
              </label>
              <input
                id="contactPhone"
                type="tel"
                value={form.contactPhone}
                onChange={(e) => updateField("contactPhone", e.target.value)}
                placeholder="e.g. +91 98765 43210"
                className={INPUT_BASE}
              />
            </div>

            {/* 7. Google Maps Link */}
            <div className="md:col-span-2">
              <label
                htmlFor="locationUrl"
                className="block text-[12.5px] font-semibold text-[#374151]"
              >
                7. Google Maps Link
              </label>
              <input
                id="locationUrl"
                type="url"
                value={form.locationUrl}
                onChange={(e) => updateField("locationUrl", e.target.value)}
                placeholder="https://maps.google.com/?q=..."
                className={cn(INPUT_BASE, errors.locationUrl && INPUT_ERROR)}
              />
              {errors.locationUrl ? (
                <p className="mt-1 text-[11.5px] font-medium text-[#DC2626]">
                  {errors.locationUrl}
                </p>
              ) : null}
            </div>

            {/* 8. Opening Hours */}
            <div className="md:col-span-2">
              <label
                htmlFor="openingHours"
                className="block text-[12.5px] font-semibold text-[#374151]"
              >
                8. Opening Hours
              </label>
              <input
                id="openingHours"
                type="text"
                value={form.openingHours}
                onChange={(e) => updateField("openingHours", e.target.value)}
                placeholder="e.g. Mon–Sat: 9:00 AM – 8:00 PM, Sun: Closed"
                className={INPUT_BASE}
              />
            </div>

            {/* 9. Products and Services */}
            <div className="md:col-span-2">
              <label
                htmlFor="productsServices"
                className="block text-[12.5px] font-semibold text-[#374151]"
              >
                9. Products and Services
              </label>
              <textarea
                id="productsServices"
                rows={3}
                value={form.productsServices}
                onChange={(e) => updateField("productsServices", e.target.value)}
                placeholder="List your key products or services separated by commas or lines"
                className="mt-1.5 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] outline-none transition-colors focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15"
              />
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-[#F3F4F6] pt-5">
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#F97316] px-6 text-[13.5px] font-bold text-white shadow-[0_6px_14px_rgba(249,115,22,0.28)] transition-colors hover:bg-[#EA580C] disabled:cursor-not-allowed disabled:opacity-65"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  <span>Save Business Profile</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Locked / Read-Only Fields Section */}
        <section className="rounded-[22px] border border-[#E5E0D8] bg-white p-6 shadow-[0_4px_18px_rgba(17,24,39,0.03)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3F4F6] pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F3F4F6] text-[#4B5563]">
                <Lock className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-[16px] font-extrabold text-[#111827]">
                  Locked / Read-Only Fields
                </h3>
                <p className="text-[12.5px] text-[#6B7280]">
                  Managed by your Sales Executive / Super Admin. Request a correction if anything needs updating.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openCorrectionModal("Description")}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#FDBA74] bg-[#FFF7ED] px-4 text-[12.5px] font-bold text-[#EA580C] transition-colors hover:bg-[#FFEDD5]"
            >
              <Send className="h-3.5 w-3.5" />
              Request Correction
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {/* Logo */}
            <div className="rounded-xl border border-[#F1EDE8] bg-[#FAF9F7] p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[11.5px] font-bold uppercase tracking-wide text-[#6B7280]">
                  Logo
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E5E7EB] px-2 py-0.5 text-[10px] font-bold text-[#374151]">
                  <Lock className="h-2.5 w-2.5" /> Locked
                </span>
              </div>
              {profile.logoUrl ? (
                <img
                  src={profile.logoUrl}
                  alt="Business logo"
                  className="mt-2 h-16 w-16 rounded-xl border border-[#E5E7EB] bg-white object-contain p-1"
                />
              ) : (
                <p className="mt-1.5 text-[13px] text-[#9CA3AF]">Not uploaded</p>
              )}
            </div>

            {/* Banner */}
            <div className="rounded-xl border border-[#F1EDE8] bg-[#FAF9F7] p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[11.5px] font-bold uppercase tracking-wide text-[#6B7280]">
                  Banner
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E5E7EB] px-2 py-0.5 text-[10px] font-bold text-[#374151]">
                  <Lock className="h-2.5 w-2.5" /> Locked
                </span>
              </div>
              {profile.bannerUrl ? (
                <img
                  src={profile.bannerUrl}
                  alt="Business banner"
                  className="mt-2 h-16 w-full rounded-xl border border-[#E5E7EB] object-cover"
                />
              ) : (
                <p className="mt-1.5 text-[13px] text-[#9CA3AF]">Not uploaded</p>
              )}
            </div>

            {[
              { key: "description", label: "Description", value: profile.description },
              { key: "websiteUrl", label: "Website URL", value: profile.websiteUrl },
              { key: "address", label: "Address", value: profile.address },
              { key: "mobile", label: "Mobile Number", value: profile.mobile },
              { key: "googleReviewUrl", label: "Google Reviews Link", value: profile.googleReviewUrl },
              { key: null, label: "Sales Executive Assigned", value: assignedSalesExec },
              {
                key: "socialLinks",
                label: "Social Links",
                value: socialSummary.length > 0 ? socialSummary.join(" • ") : null,
              },
            ].map((item) => (
              <div
                key={item.label}
                className={cn(
                  "rounded-xl border border-[#F1EDE8] bg-[#FAF9F7] p-3.5",
                  item.label === "Description" || item.label === "Social Links"
                    ? "md:col-span-2"
                    : undefined
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11.5px] font-bold uppercase tracking-wide text-[#6B7280]">
                    {item.label}
                  </span>
                  {item.key ? (
                    <button
                      type="button"
                      onClick={() => openCorrectionModal(item.key)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#EA580C] hover:underline"
                    >
                      <Lock className="h-2.5 w-2.5" />
                      Request change
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#E5E7EB] px-2 py-0.5 text-[10px] font-bold text-[#374151]">
                      <Lock className="h-2.5 w-2.5" /> Locked
                    </span>
                  )}
                </div>
                <p className="mt-1 break-words text-[13px] text-[#374151]">
                  {item.value?.trim() || "—"}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <aside className="flex flex-col items-center xl:sticky xl:top-6">
        <div className="mb-3 text-center">
          <div className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#EA580C]">
            Live Mobile Preview
          </div>
          <p className="mt-0.5 text-[11.5px] text-[#6B7280]">
            Updates as you type before saving
          </p>
        </div>
        <PhonePreview
          businessName={form.businessName}
          category={form.category}
          logoUrl={profile.logoUrl}
          description={profile.description}
          websiteUrl={profile.websiteUrl}
          googleReviewUrl={profile.googleReviewUrl}
          feedbackUrl={profile.feedbackUrl}
          whatsappNumber={form.whatsappNumber}
          contactPhone={form.contactPhone}
          locationUrl={form.locationUrl}
          socialLinks={profile.socialLinks}
          feedbackEnabled={form.feedbackEnabled}
          fallbackBannerSrc={profile.bannerUrl || fallbackBannerSrc}
        />
      </aside>

      {/* Request Correction Modal */}
      {requestModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCorrectionSubmit}
            className="w-full max-w-md space-y-4 rounded-[20px] border border-[#F1EDE8] bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between border-b border-[#F3F4F6] pb-3">
              <div>
                <h3 className="text-[17px] font-extrabold text-[#111827]">
                  Request Locked-Field Correction
                </h3>
                <p className="text-[12.5px] text-[#6B7280]">
                  Sent to your Sales Executive &amp; Super Admin for review.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRequestModalOpen(false)}
                className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#FAF9F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {requestError ? (
              <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12.5px] font-medium text-[#B91C1C]">
                {requestError}
              </div>
            ) : null}

            <div>
              <label className="block text-[12.5px] font-semibold text-[#374151]">
                Field to Correct
              </label>
              <select
                value={requestField}
                onChange={(e) => setRequestField(e.target.value)}
                className={INPUT_BASE}
              >
                {LOCKED_FIELD_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-[#374151]">
                Requested Value / Link
              </label>
              <input
                type="text"
                value={requestValue}
                onChange={(e) => setRequestValue(e.target.value)}
                placeholder="Enter the new correct value or URL"
                className={INPUT_BASE}
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-[#374151]">
                Reason for Correction
              </label>
              <textarea
                rows={3}
                value={requestReason}
                onChange={(e) => setRequestReason(e.target.value)}
                placeholder="Explain briefly what needs updating"
                className="mt-1.5 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] outline-none focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRequestModalOpen(false)}
                className="h-10 rounded-full border border-[#E5E7EB] bg-white px-5 text-[13px] font-semibold text-[#374151]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmittingRequest}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#F97316] px-5 text-[13px] font-bold text-white hover:bg-[#EA580C] disabled:opacity-65"
              >
                {isSubmittingRequest ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                Submit Request
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
