"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Save,
  Sparkles,
} from "lucide-react";
import {
  isValidHttpUrl,
  updateMyProfile,
  type MemberProfile,
  type SocialLinks,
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

interface FormState {
  businessName: string;
  ownerName: string;
  category: string;
  logoUrl: string;
  description: string;
  websiteUrl: string;
  googleReviewUrl: string;
  feedbackUrl: string;
  whatsappNumber: string;
  contactPhone: string;
  address: string;
  locationUrl: string;
  openingHours: string;
  productsServices: string;
  instagram: string;
  facebook: string;
  youtube: string;
  linkedin: string;
  twitter: string;
  feedbackEnabled: boolean;
}

type FormErrors = Partial<Record<keyof FormState, string>>;

function toFormState(profile: MemberProfile): FormState {
  return {
    businessName: profile.businessName ?? "",
    ownerName: profile.ownerName ?? "",
    category: profile.category ?? "",
    logoUrl: profile.logoUrl ?? "",
    description: profile.description ?? "",
    websiteUrl: profile.websiteUrl ?? "",
    googleReviewUrl: profile.googleReviewUrl ?? "",
    feedbackUrl: profile.feedbackUrl ?? "",
    whatsappNumber: profile.whatsappNumber ?? "",
    contactPhone: profile.contactPhone ?? "",
    address: profile.address ?? "",
    locationUrl: profile.locationUrl ?? "",
    openingHours: profile.openingHours ?? "",
    productsServices: profile.productsServices ?? "",
    instagram: profile.socialLinks?.instagram ?? "",
    facebook: profile.socialLinks?.facebook ?? "",
    youtube: profile.socialLinks?.youtube ?? "",
    linkedin: profile.socialLinks?.linkedin ?? "",
    twitter: profile.socialLinks?.twitter ?? "",
    feedbackEnabled: profile.feedbackEnabled ?? true,
  };
}

function validateForm(form: FormState): FormErrors {
  const errors: FormErrors = {};

  if (!form.businessName.trim()) {
    errors.businessName = "Business name is required.";
  }

  if (!form.category.trim()) {
    errors.category = "Business category is required.";
  }

  const urlFields: Array<{ key: keyof FormState; label: string }> = [
    { key: "logoUrl", label: "Logo URL" },
    { key: "websiteUrl", label: "Website URL" },
    { key: "googleReviewUrl", label: "Google Reviews URL" },
    { key: "feedbackUrl", label: "Customer Feedback URL" },
    { key: "locationUrl", label: "Google Maps / Location URL" },
    { key: "instagram", label: "Instagram URL" },
    { key: "facebook", label: "Facebook URL" },
    { key: "youtube", label: "YouTube URL" },
    { key: "linkedin", label: "LinkedIn URL" },
    { key: "twitter", label: "Twitter/X URL" },
  ];

  for (const field of urlFields) {
    const value = form[field.key];
    if (typeof value === "string" && value.trim() && !isValidHttpUrl(value)) {
      errors[field.key] = `${field.label} must start with http:// or https://`;
    }
  }

  return errors;
}

const INPUT_BASE =
  "mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] outline-none transition-colors focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15";

const INPUT_ERROR =
  "border-[#EF4444] focus:border-[#EF4444] focus:ring-[#EF4444]/15";

export function BusinessProfileEditor({
  profile,
  isAuthenticated,
  onProfileSaved,
  fallbackBannerSrc,
}: BusinessProfileEditorProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(profile));
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveBanner, setSaveBanner] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    setForm(toFormState(profile));
  }, [profile]);

  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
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

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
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

    const socialLinks: SocialLinks = {
      instagram: form.instagram.trim() || null,
      facebook: form.facebook.trim() || null,
      youtube: form.youtube.trim() || null,
      linkedin: form.linkedin.trim() || null,
      twitter: form.twitter.trim() || null,
    };

    const hasAnySocial = Object.values(socialLinks).some(Boolean);

    const payload: UpdateMemberProfilePayload = {
      businessName: form.businessName.trim(),
      ownerName: form.ownerName.trim() || null,
      category: form.category.trim(),
      logoUrl: form.logoUrl.trim() || null,
      description: form.description.trim() || null,
      websiteUrl: form.websiteUrl.trim() || null,
      googleReviewUrl: form.googleReviewUrl.trim() || null,
      feedbackUrl: form.feedbackUrl.trim() || null,
      whatsappNumber: form.whatsappNumber.trim() || null,
      contactPhone: form.contactPhone.trim() || null,
      address: form.address.trim() || null,
      locationUrl: form.locationUrl.trim() || null,
      openingHours: form.openingHours.trim() || null,
      productsServices: form.productsServices.trim() || null,
      socialLinks: hasAnySocial ? socialLinks : null,
      feedbackEnabled: form.feedbackEnabled,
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

  const liveSocialLinks: SocialLinks = {
    instagram: form.instagram,
    facebook: form.facebook,
    youtube: form.youtube,
    linkedin: form.linkedin,
    twitter: form.twitter,
  };

  return (
    <div className="mt-6 grid grid-cols-1 items-start gap-6 xl:grid-cols-[1fr_290px]">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-[22px] border border-[#F1EDE8] bg-white p-6 shadow-[0_6px_24px_rgba(17,24,39,0.035)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3F4F6] pb-4">
          <div>
            <h2 className="text-[18px] font-extrabold text-[#111827]">
              Business Profile
            </h2>
            <p className="mt-0.5 text-[13px] text-[#6B7280]">
              Changes preview live on the right and appear instantly when customers scan your QR.
            </p>
          </div>
          {!isAuthenticated ? (
            <Link
              href="/"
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

        <div className="mt-5 space-y-6">
          <section>
            <h3 className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#EA580C]">
              Basic Information
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label
                  htmlFor="businessName"
                  className="block text-[12.5px] font-semibold text-[#374151]"
                >
                  Business Name <span className="text-[#EF4444]">*</span>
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

              <div>
                <label
                  htmlFor="ownerName"
                  className="block text-[12.5px] font-semibold text-[#374151]"
                >
                  Owner Name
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

              <div>
                <label
                  htmlFor="category"
                  className="block text-[12.5px] font-semibold text-[#374151]"
                >
                  Category <span className="text-[#EF4444]">*</span>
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

              <div>
                <label
                  htmlFor="logoUrl"
                  className="block text-[12.5px] font-semibold text-[#374151]"
                >
                  Logo / Banner Image URL
                </label>
                <input
                  id="logoUrl"
                  type="url"
                  value={form.logoUrl}
                  onChange={(e) => updateField("logoUrl", e.target.value)}
                  placeholder="https://example.com/logo.jpg"
                  className={cn(INPUT_BASE, errors.logoUrl && INPUT_ERROR)}
                />
                {errors.logoUrl ? (
                  <p className="mt-1 text-[11.5px] font-medium text-[#DC2626]">
                    {errors.logoUrl}
                  </p>
                ) : null}
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="description"
                  className="block text-[12.5px] font-semibold text-[#374151]"
                >
                  Description
                </label>
                <textarea
                  id="description"
                  rows={3}
                  value={form.description}
                  onChange={(e) => updateField("description", e.target.value)}
                  placeholder="Short tagline or description shown on your public QR page"
                  className="mt-1.5 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] outline-none transition-colors focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15"
                />
              </div>
            </div>
          </section>

          <section className="border-t border-[#F3F4F6] pt-5">
            <h3 className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#EA580C]">
              Customer Links &amp; Reviews
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label
                  htmlFor="websiteUrl"
                  className="block text-[12.5px] font-semibold text-[#374151]"
                >
                  Website URL
                </label>
                <input
                  id="websiteUrl"
                  type="url"
                  value={form.websiteUrl}
                  onChange={(e) => updateField("websiteUrl", e.target.value)}
                  placeholder="https://yourbusiness.com"
                  className={cn(INPUT_BASE, errors.websiteUrl && INPUT_ERROR)}
                />
                {errors.websiteUrl ? (
                  <p className="mt-1 text-[11.5px] font-medium text-[#DC2626]">
                    {errors.websiteUrl}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="googleReviewUrl"
                  className="block text-[12.5px] font-semibold text-[#374151]"
                >
                  Google Reviews URL
                </label>
                <input
                  id="googleReviewUrl"
                  type="url"
                  value={form.googleReviewUrl}
                  onChange={(e) => updateField("googleReviewUrl", e.target.value)}
                  placeholder="https://g.page/yourbusiness/review"
                  className={cn(INPUT_BASE, errors.googleReviewUrl && INPUT_ERROR)}
                />
                {errors.googleReviewUrl ? (
                  <p className="mt-1 text-[11.5px] font-medium text-[#DC2626]">
                    {errors.googleReviewUrl}
                  </p>
                ) : null}
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="feedbackUrl"
                  className="block text-[12.5px] font-semibold text-[#374151]"
                >
                  Customer Feedback URL
                </label>
                <input
                  id="feedbackUrl"
                  type="url"
                  value={form.feedbackUrl}
                  onChange={(e) => updateField("feedbackUrl", e.target.value)}
                  placeholder="https://forms.gle/your-feedback-form"
                  className={cn(INPUT_BASE, errors.feedbackUrl && INPUT_ERROR)}
                />
                {errors.feedbackUrl ? (
                  <p className="mt-1 text-[11.5px] font-medium text-[#DC2626]">
                    {errors.feedbackUrl}
                  </p>
                ) : null}
              </div>

              <div className="flex items-center justify-between rounded-xl border border-[#F1EDE8] bg-[#FFFBF7] px-4 py-3 md:col-span-2">
                <div>
                  <div className="text-[13px] font-bold text-[#111827]">
                    Feedback Form Enabled
                  </div>
                  <div className="text-[12px] text-[#6B7280]">
                    Show the Feedback action and primary CTA button on your public QR page.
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
            </div>
          </section>

          <section className="border-t border-[#F3F4F6] pt-5">
            <h3 className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#EA580C]">
              Contact &amp; Location
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label
                  htmlFor="whatsappNumber"
                  className="block text-[12.5px] font-semibold text-[#374151]"
                >
                  WhatsApp Number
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

              <div>
                <label
                  htmlFor="contactPhone"
                  className="block text-[12.5px] font-semibold text-[#374151]"
                >
                  Contact Phone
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

              <div className="md:col-span-2">
                <label
                  htmlFor="locationUrl"
                  className="block text-[12.5px] font-semibold text-[#374151]"
                >
                  Google Maps / Location URL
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

              <div className="md:col-span-2">
                <label
                  htmlFor="address"
                  className="block text-[12.5px] font-semibold text-[#374151]"
                >
                  Business Address
                </label>
                <input
                  id="address"
                  type="text"
                  value={form.address}
                  onChange={(e) => updateField("address", e.target.value)}
                  placeholder="Street, Area, City, PIN"
                  className={INPUT_BASE}
                />
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="openingHours"
                  className="block text-[12.5px] font-semibold text-[#374151]"
                >
                  Opening Hours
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

              <div className="md:col-span-2">
                <label
                  htmlFor="productsServices"
                  className="block text-[12.5px] font-semibold text-[#374151]"
                >
                  Products &amp; Services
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
          </section>

          <section className="border-t border-[#F3F4F6] pt-5">
            <h3 className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#EA580C]">
              Social Links
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
              {(
                [
                  { key: "instagram", label: "Instagram", placeholder: "https://instagram.com/..." },
                  { key: "facebook", label: "Facebook", placeholder: "https://facebook.com/..." },
                  { key: "youtube", label: "YouTube", placeholder: "https://youtube.com/@..." },
                  { key: "linkedin", label: "LinkedIn", placeholder: "https://linkedin.com/company/..." },
                  { key: "twitter", label: "Twitter / X", placeholder: "https://x.com/..." },
                ] as const
              ).map((item) => (
                <div key={item.key} className={item.key === "twitter" ? "md:col-span-2" : undefined}>
                  <label
                    htmlFor={item.key}
                    className="block text-[12.5px] font-semibold text-[#374151]"
                  >
                    {item.label}
                  </label>
                  <input
                    id={item.key}
                    type="url"
                    value={form[item.key]}
                    onChange={(e) => updateField(item.key, e.target.value)}
                    placeholder={item.placeholder}
                    className={cn(INPUT_BASE, errors[item.key] && INPUT_ERROR)}
                  />
                  {errors[item.key] ? (
                    <p className="mt-1 text-[11.5px] font-medium text-[#DC2626]">
                      {errors[item.key]}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          </section>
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
          logoUrl={form.logoUrl}
          description={form.description}
          websiteUrl={form.websiteUrl}
          googleReviewUrl={form.googleReviewUrl}
          feedbackUrl={form.feedbackUrl}
          whatsappNumber={form.whatsappNumber}
          contactPhone={form.contactPhone}
          locationUrl={form.locationUrl}
          socialLinks={liveSocialLinks}
          feedbackEnabled={form.feedbackEnabled}
          fallbackBannerSrc={fallbackBannerSrc}
        />
      </aside>
    </div>
  );
}
