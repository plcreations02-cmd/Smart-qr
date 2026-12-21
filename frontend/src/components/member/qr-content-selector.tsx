/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  Globe,
  Loader2,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Package,
  PhoneCall,
  Save,
  Star,
} from "lucide-react";
import {
  QR_FIELD_OPTIONS,
  confirmMyQrConfig,
  getInitials,
  getMyQrConfig,
  isValidHttpUrl,
  sanitizeWhatsappDigits,
  updateMyQrConfig,
  type MemberProfile,
  type QrFieldKey,
} from "@/lib/member-api";
import { cn } from "@/lib/utils";

interface QrContentSelectorProps {
  profile: MemberProfile;
  onEditProfile: () => void;
  onConfigConfirmed: (selectedFields: string[], confirmedAt: string | null) => void;
}

const MANDATORY_KEYS = new Set<QrFieldKey>(
  QR_FIELD_OPTIONS.filter((opt) => opt.mandatory).map((opt) => opt.key)
);

function getFieldValue(profile: MemberProfile, key: QrFieldKey): string {
  switch (key) {
    case "businessName":
      return profile.businessName?.trim() || "";
    case "logoUrl":
      return profile.logoUrl?.trim() || "";
    case "description":
      return profile.description?.trim() || "";
    case "category":
      return profile.category?.trim() || "";
    case "mobile":
      return profile.mobile?.trim() || profile.contactPhone?.trim() || "";
    case "whatsappNumber":
      return profile.whatsappNumber?.trim() || "";
    case "email":
      return profile.email?.trim() || "";
    case "address":
      return profile.address?.trim() || "";
    case "locationUrl":
      return profile.locationUrl?.trim() || "";
    case "websiteUrl":
      return profile.websiteUrl?.trim() || "";
    case "instagram":
      return profile.socialLinks?.instagram?.trim() || "";
    case "facebook":
      return profile.socialLinks?.facebook?.trim() || "";
    case "youtube":
      return profile.socialLinks?.youtube?.trim() || "";
    case "openingHours":
      return profile.openingHours?.trim() || "";
    case "productsServices":
      return profile.productsServices?.trim() || "";
    case "googleReviewUrl":
      return profile.googleReviewUrl?.trim() || "";
    default:
      return "";
  }
}

function normalizeSelectedFields(raw: string[] | undefined): QrFieldKey[] {
  const validKeys = new Set<string>(QR_FIELD_OPTIONS.map((opt) => opt.key));
  const result = new Set<QrFieldKey>(["businessName", "category"]);
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (validKeys.has(item)) {
        result.add(item as QrFieldKey);
      }
    }
  }
  return Array.from(result);
}

export function QrContentSelector({
  profile,
  onEditProfile,
  onConfigConfirmed,
}: QrContentSelectorProps) {
  const [step, setStep] = useState<"select" | "preview">("select");
  const [selectedFields, setSelectedFields] = useState<QrFieldKey[]>(() =>
    normalizeSelectedFields(profile.qrSelectedFields)
  );
  const [isConfirmed, setIsConfirmed] = useState<boolean>(
    Boolean(profile.qrConfigConfirmed)
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    async function hydrateConfig() {
      if (profile.applicationStatus !== "APPROVED") {
        if (active) {
          setSelectedFields(normalizeSelectedFields(profile.qrSelectedFields));
          setIsConfirmed(Boolean(profile.qrConfigConfirmed));
          setLoading(false);
        }
        return;
      }
      setLoading(true);
      try {
        const config = await getMyQrConfig();
        if (!active) return;
        setSelectedFields(normalizeSelectedFields(config.selectedFields));
        setIsConfirmed(Boolean(config.qrConfigConfirmed));
      } catch {
        // Fallback to profile state if config fetch fails.
        if (!active) return;
        setSelectedFields(normalizeSelectedFields(profile.qrSelectedFields));
        setIsConfirmed(Boolean(profile.qrConfigConfirmed));
      } finally {
        if (active) setLoading(false);
      }
    }
    void hydrateConfig();
    return () => {
      active = false;
    };
  }, [profile.applicationStatus, profile.qrConfigConfirmed, profile.qrSelectedFields]);

  function toggleField(key: QrFieldKey) {
    if (MANDATORY_KEYS.has(key)) {
      return;
    }
    setBanner(null);
    setSelectedFields((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      next.add("businessName");
      next.add("category");
      return Array.from(next);
    });
  }

  async function handleSaveDraft(goToPreview = false) {
    setBanner(null);
    setSaving(true);
    try {
      const saved = await updateMyQrConfig(selectedFields);
      const normalized = normalizeSelectedFields(saved.selectedFields);
      setSelectedFields(normalized);
      setIsConfirmed(Boolean(saved.qrConfigConfirmed));
      if (goToPreview) {
        setStep("preview");
      } else {
        setBanner({
          type: "success",
          text: "QR content draft saved.",
        });
      }
    } catch (error) {
      setBanner({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Could not save your QR content selection.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirm() {
    setBanner(null);
    setConfirming(true);
    try {
      await updateMyQrConfig(selectedFields);
      const confirmed = await confirmMyQrConfig();
      const normalized = normalizeSelectedFields(confirmed.selectedFields);
      setSelectedFields(normalized);
      setIsConfirmed(true);
      onConfigConfirmed(normalized, confirmed.qrConfigConfirmedAt ?? null);
      setBanner({
        type: "success",
        text: "QR content confirmed! Your Permanent Smart QR and downloads are now unlocked.",
      });
    } catch (error) {
      setBanner({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Could not confirm QR configuration.",
      });
    } finally {
      setConfirming(false);
    }
  }

  const selectedSet = new Set<QrFieldKey>(selectedFields);
  const groups = Array.from(new Set(QR_FIELD_OPTIONS.map((opt) => opt.group)));

  const show = (key: QrFieldKey) =>
    selectedSet.has(key) && Boolean(getFieldValue(profile, key));

  const businessName = profile.businessName?.trim() || "Business";
  const category = profile.category?.trim() || "";
  const logoUrl =
    show("logoUrl") && isValidHttpUrl(getFieldValue(profile, "logoUrl"))
      ? getFieldValue(profile, "logoUrl")
      : "";
  const description = show("description") ? getFieldValue(profile, "description") : "";
  const websiteUrl =
    show("websiteUrl") && isValidHttpUrl(getFieldValue(profile, "websiteUrl"))
      ? getFieldValue(profile, "websiteUrl")
      : "";
  const googleReviewUrl =
    show("googleReviewUrl") && isValidHttpUrl(getFieldValue(profile, "googleReviewUrl"))
      ? getFieldValue(profile, "googleReviewUrl")
      : "";
  const whatsappDigits = show("whatsappNumber")
    ? sanitizeWhatsappDigits(getFieldValue(profile, "whatsappNumber"))
    : "";
  const mobile = show("mobile") ? getFieldValue(profile, "mobile") : "";
  const email = show("email") ? getFieldValue(profile, "email") : "";
  const address = show("address") ? getFieldValue(profile, "address") : "";
  const locationUrl =
    show("locationUrl") && isValidHttpUrl(getFieldValue(profile, "locationUrl"))
      ? getFieldValue(profile, "locationUrl")
      : "";
  const openingHours = show("openingHours") ? getFieldValue(profile, "openingHours") : "";
  const productsServices = show("productsServices")
    ? getFieldValue(profile, "productsServices")
    : "";
  const socials = [
    { key: "instagram" as const, label: "Instagram" },
    { key: "facebook" as const, label: "Facebook" },
    { key: "youtube" as const, label: "YouTube" },
  ]
    .filter((s) => show(s.key) && isValidHttpUrl(getFieldValue(profile, s.key)))
    .map((s) => ({ label: s.label, url: getFieldValue(profile, s.key) }));

  if (loading) {
    return (
      <div className="mt-6 flex items-center justify-center rounded-[22px] border border-[#F1EDE8] bg-white py-16 text-[#6B7280] shadow-[0_6px_24px_rgba(17,24,39,0.035)]">
        <Loader2 className="h-5 w-5 animate-spin text-[#F97316]" />
        <span className="ml-2 text-[13px]">Loading QR content options...</span>
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-5">
      <section className="rounded-[22px] border border-[#F1EDE8] bg-white p-6 shadow-[0_6px_24px_rgba(17,24,39,0.035)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3F4F6] pb-4">
          <div>
            <h2 className="text-[18px] font-extrabold text-[#111827]">
              QR Content Selector
            </h2>
            <p className="mt-0.5 text-[13px] text-[#6B7280]">
              Choose which of the 16 predefined profile details appear when customers scan your QR.
            </p>
          </div>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-bold",
              isConfirmed
                ? "bg-[#DCFCE7] text-[#15803D]"
                : "bg-[#FEF3C7] text-[#B45309]"
            )}
          >
            {isConfirmed ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Confirmed</span>
              </>
            ) : (
              <>
                <Clock className="h-3.5 w-3.5" />
                <span>QR Configuration Pending</span>
              </>
            )}
          </span>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setStep("select")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-bold transition-colors",
              step === "select"
                ? "bg-[#F97316] text-white"
                : "bg-[#F3F4F6] text-[#4B5563] hover:text-[#111827]"
            )}
          >
            <span>1. Select Fields ({selectedFields.length}/16)</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSaveDraft(true)}
            disabled={saving}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-bold transition-colors",
              step === "preview"
                ? "bg-[#F97316] text-white"
                : "bg-[#F3F4F6] text-[#4B5563] hover:text-[#111827]"
            )}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>2. Preview &amp; Confirm</span>
          </button>
        </div>

        {banner ? (
          <div
            role="status"
            className={cn(
              "mt-4 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-[13px] font-medium",
              banner.type === "success"
                ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]"
                : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
            )}
          >
            {banner.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
        ) : null}

        {step === "select" ? (
          <div className="mt-5 space-y-5">
            {groups.map((group) => {
              const items = QR_FIELD_OPTIONS.filter((opt) => opt.group === group);
              return (
                <div key={group}>
                  <h3 className="mb-2.5 text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#EA580C]">
                    {group}
                  </h3>
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    {items.map((option) => {
                      const isMandatory = Boolean(option.mandatory);
                      const checked = isMandatory || selectedSet.has(option.key);
                      const value = getFieldValue(profile, option.key);
                      const hasValue = Boolean(value);

                      return (
                        <label
                          key={option.key}
                          className={cn(
                            "flex items-start gap-3 rounded-xl border p-3.5 transition-colors",
                            isMandatory
                              ? "cursor-not-allowed border-[#FED7AA] bg-[#FFFBF7]"
                              : checked
                                ? "cursor-pointer border-[#FDBA74] bg-[#FFF7ED]"
                                : "cursor-pointer border-[#E5E7EB] bg-white hover:border-[#FDBA74]/70"
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={isMandatory}
                            onChange={() => toggleField(option.key)}
                            className="mt-0.5 h-4 w-4 rounded border-[#D1D5DB] text-[#F97316] accent-[#F97316]"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[13.5px] font-bold text-[#111827]">
                                {option.label}
                              </span>
                              {isMandatory ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#FFEDD5] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#C2410C]">
                                  <Lock className="h-2.5 w-2.5" />
                                  Mandatory
                                </span>
                              ) : null}
                            </div>
                            {hasValue ? (
                              <p className="mt-0.5 truncate text-[12px] text-[#4B5563]">
                                {value}
                              </p>
                            ) : (
                              <p className="mt-0.5 text-[12px] text-[#9CA3AF]">
                                Not added yet —{" "}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    onEditProfile();
                                  }}
                                  className="font-semibold text-[#EA580C] hover:underline"
                                >
                                  update Business Profile
                                </button>
                              </p>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#F3F4F6] pt-5">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveDraft(false)}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-5 text-[13px] font-semibold text-[#111827] transition-colors hover:border-[#F97316]/50 hover:bg-[#FFFBF7] disabled:opacity-65"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#F97316]" />
                ) : (
                  <Save className="h-4 w-4 text-[#F97316]" />
                )}
                <span>Save Draft</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveDraft(true)}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#F97316] px-6 text-[13px] font-bold text-white shadow-[0_6px_14px_rgba(249,115,22,0.28)] transition-colors hover:bg-[#EA580C] disabled:opacity-65"
              >
                <Eye className="h-4 w-4" />
                <span>Continue to Live Preview</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            <div className="mx-auto max-w-[420px] overflow-hidden rounded-[26px] border border-[#F1EDE8] bg-white shadow-[0_14px_38px_rgba(17,24,39,0.08)]">
              <div className="relative h-[155px] w-full overflow-hidden">
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt={businessName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#F97316] via-[#FB923C] to-[#FDBA74]">
                    <span className="text-[40px] font-black text-white/95">
                      {getInitials(businessName)}
                    </span>
                  </div>
                )}
              </div>
              <div className="relative -mt-6 rounded-t-[24px] bg-white px-5 pt-5 pb-6">
                <div className="text-center">
                  <h3 className="text-[21px] font-extrabold text-[#111827]">
                    {businessName}
                  </h3>
                  {category ? (
                    <span className="mt-1.5 inline-flex rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-3 py-0.5 text-[11.5px] font-bold text-[#EA580C]">
                      {category}
                    </span>
                  ) : null}
                  {description ? (
                    <p className="mt-2.5 text-[13px] leading-relaxed text-[#4B5563]">
                      {description}
                    </p>
                  ) : null}
                </div>

                <div className="mt-5 space-y-2.5">
                  {websiteUrl ? (
                    <div className="flex items-center gap-3 rounded-2xl border border-[#F1EDE8] bg-[#FAF9F7] px-4 py-3 text-[13px]">
                      <Globe className="h-4 w-4 text-[#F97316]" />
                      <span className="font-bold text-[#111827]">Website</span>
                    </div>
                  ) : null}
                  {googleReviewUrl ? (
                    <div className="flex items-center gap-3 rounded-2xl border border-[#F1EDE8] bg-[#FAF9F7] px-4 py-3 text-[13px]">
                      <Star className="h-4 w-4 text-[#F97316]" />
                      <span className="font-bold text-[#111827]">Google Reviews</span>
                    </div>
                  ) : null}
                  {whatsappDigits ? (
                    <div className="flex items-center gap-3 rounded-2xl border border-[#F1EDE8] bg-[#FAF9F7] px-4 py-3 text-[13px]">
                      <MessageCircle className="h-4 w-4 text-[#16A34A]" />
                      <span className="font-bold text-[#111827]">WhatsApp</span>
                    </div>
                  ) : null}
                  {mobile ? (
                    <div className="flex items-center gap-3 rounded-2xl border border-[#F1EDE8] bg-[#FAF9F7] px-4 py-3 text-[13px]">
                      <PhoneCall className="h-4 w-4 text-[#111827]" />
                      <span className="font-bold text-[#111827]">{mobile}</span>
                    </div>
                  ) : null}
                  {email ? (
                    <div className="flex items-center gap-3 rounded-2xl border border-[#F1EDE8] bg-[#FAF9F7] px-4 py-3 text-[13px]">
                      <Mail className="h-4 w-4 text-[#2563EB]" />
                      <span className="truncate font-bold text-[#111827]">{email}</span>
                    </div>
                  ) : null}
                  {locationUrl ? (
                    <div className="flex items-center gap-3 rounded-2xl border border-[#F1EDE8] bg-[#FAF9F7] px-4 py-3 text-[13px]">
                      <Navigation className="h-4 w-4 text-[#EF4444]" />
                      <span className="font-bold text-[#111827]">Directions</span>
                    </div>
                  ) : null}
                </div>

                {address ? (
                  <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-[#F1EDE8] p-3 text-[12.5px] text-[#374151]">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#F97316]" />
                    <span>{address}</span>
                  </div>
                ) : null}

                {openingHours ? (
                  <div className="mt-2.5 flex items-start gap-2.5 rounded-xl border border-[#F1EDE8] p-3 text-[12.5px] text-[#374151]">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#F97316]" />
                    <span>{openingHours}</span>
                  </div>
                ) : null}

                {productsServices ? (
                  <div className="mt-2.5 flex items-start gap-2.5 rounded-xl border border-[#F1EDE8] p-3 text-[12.5px] text-[#374151]">
                    <Package className="mt-0.5 h-4 w-4 shrink-0 text-[#F97316]" />
                    <span className="whitespace-pre-line">{productsServices}</span>
                  </div>
                ) : null}

                {socials.length > 0 ? (
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    {socials.map((s) => (
                      <span
                        key={s.label}
                        className="inline-flex items-center gap-1 rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-3 py-1 text-[11.5px] font-bold text-[#EA580C]"
                      >
                        {s.label}
                        <ExternalLink className="h-3 w-3" />
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F3F4F6] pt-5">
              <button
                type="button"
                onClick={() => setStep("select")}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-5 text-[13px] font-semibold text-[#374151] hover:bg-[#FAF9F7]"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back to Selection</span>
              </button>

              <button
                type="button"
                disabled={confirming}
                onClick={() => void handleConfirm()}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#15803D] px-6 text-[13.5px] font-bold text-white shadow-[0_6px_14px_rgba(21,128,61,0.25)] transition-colors hover:bg-[#166534] disabled:opacity-65"
              >
                {confirming ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Confirming...</span>
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Confirm &amp; Unlock QR</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
