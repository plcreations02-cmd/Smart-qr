/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  ExternalLink,
  Globe,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Navigation,
  Package,
  PhoneCall,
  QrCode,
  Star,
} from "lucide-react";
import {
  getInitials,
  getPublicQr,
  isValidHttpUrl,
  MemberApiError,
  sanitizeWhatsappDigits,
  submitPublicFeedback,
  type PublicQrData,
  type SocialLinks,
} from "@/lib/member-api";

const RATING_LABELS: Record<number, string> = {
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Very Good",
  5: "Excellent",
};

function safeHttpUrl(value: string | null | undefined): string {
  const trimmed = value?.trim() ?? "";
  if (!trimmed || !isValidHttpUrl(trimmed)) {
    return "";
  }
  return trimmed;
}

function sanitizeTelHref(phone: string): string {
  return phone.replace(/[^\d+\-()\s.]/g, "").trim();
}

const SOCIAL_PLATFORMS: Array<{
  key: keyof SocialLinks;
  label: string;
  badge: string;
}> = [
  { key: "instagram", label: "Instagram", badge: "IG" },
  { key: "facebook", label: "Facebook", badge: "FB" },
  { key: "youtube", label: "YouTube", badge: "YT" },
  { key: "linkedin", label: "LinkedIn", badge: "IN" },
  { key: "twitter", label: "X / Twitter", badge: "X" },
];

export default function PublicQrScanPage() {
  const params = useParams<{ code: string }>();
  const code = typeof params?.code === "string" ? params.code : "";

  const [data, setData] = useState<PublicQrData | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">("loading");
  const [bannerError, setBannerError] = useState(false);

  const [rating, setRating] = useState<number>(0);
  const [hoveredRating, setHoveredRating] = useState<number>(0);
  const [customerName, setCustomerName] = useState<string>("");
  const [feedbackMessage, setFeedbackMessage] = useState<string>("");
  const [websiteHp, setWebsiteHp] = useState<string>("");
  const [fieldErrors, setFieldErrors] = useState<{ rating?: string; message?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submittedSuccess, setSubmittedSuccess] = useState<boolean>(false);
  const [submittedRating, setSubmittedRating] = useState<number>(0);

  useEffect(() => {
    let active = true;

    async function load() {
      if (!code.trim()) {
        if (active) {
          setStatus("unavailable");
        }
        return;
      }

      setStatus("loading");
      setBannerError(false);

      try {
        const result = await getPublicQr(code);
        if (!active) {
          return;
        }
        if (!result) {
          setStatus("unavailable");
          return;
        }
        setData(result);
        setStatus("ready");
      } catch {
        if (active) {
          setStatus("unavailable");
        }
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [code]);

  if (status === "loading") {
    return (
      <main className="min-h-screen bg-gradient-to-b from-[#FFF3E6] via-[#FAF9F7] to-[#FFF7ED] px-4 py-8">
        <div className="mx-auto max-w-[440px] animate-pulse overflow-hidden rounded-[28px] border border-[#F1EDE8] bg-white shadow-[0_14px_38px_rgba(17,24,39,0.08)]">
          <div className="h-[180px] bg-[#FED7AA]/50" />
          <div className="space-y-4 p-6">
            <div className="mx-auto h-6 w-44 rounded-full bg-[#F3F4F6]" />
            <div className="mx-auto h-4 w-28 rounded-full bg-[#F3F4F6]" />
            <div className="space-y-3 pt-4">
              <div className="h-14 rounded-2xl bg-[#F9FAFB]" />
              <div className="h-14 rounded-2xl bg-[#F9FAFB]" />
              <div className="h-14 rounded-2xl bg-[#F9FAFB]" />
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (status === "unavailable" || !data) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-[#FFF3E6] via-[#FAF9F7] to-[#FFF7ED] px-4 py-10">
        <div className="w-full max-w-[420px] rounded-[28px] border border-[#F1EDE8] bg-white p-8 text-center shadow-[0_14px_38px_rgba(17,24,39,0.08)]">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FFF3E8] text-[#F97316]">
            <QrCode className="h-8 w-8" />
          </div>
          <h1 className="mt-5 text-[22px] font-extrabold text-[#111827]">
            QR Code Unavailable
          </h1>
          <p className="mt-2 text-[14px] leading-relaxed text-[#6B7280]">
            This Smart QR code is either invalid, expired, or currently paused by the business owner. Please ask the staff for an updated QR code.
          </p>
        </div>

        <footer className="mt-8 flex items-center gap-2 text-[12px] font-medium text-[#6B7280]">
          <img
            src="/images/pl-logo-mark.png"
            alt="PL Creations"
            width={18}
            height={18}
            className="h-[18px] w-[18px] object-contain"
          />
          <span>Powered by PL Creations Smart QR</span>
        </footer>
      </main>
    );
  }

  const { business } = data;
  const businessName = business.businessName?.trim() || "Business";
  const category = business.category?.trim();
  const description = business.description?.trim();
  const logoUrl = safeHttpUrl(business.logoUrl);
  const websiteUrl = safeHttpUrl(business.websiteUrl);
  const googleReviewUrl = safeHttpUrl(business.googleReviewUrl);
  const feedbackUrl = business.feedbackEnabled ? safeHttpUrl(business.feedbackUrl) : "";
  const whatsappDigits = sanitizeWhatsappDigits(business.whatsappNumber);
  const contactPhone = business.contactPhone?.trim();
  const mobile = business.mobile?.trim();
  const primaryPhone = contactPhone || mobile || "";
  const sanitizedTel = primaryPhone ? sanitizeTelHref(primaryPhone) : "";
  const email = business.email?.trim() || "";
  const openingHours = business.openingHours?.trim() || "";
  const productsServices = business.productsServices?.trim() || "";
  const locationUrl = safeHttpUrl(business.locationUrl);
  const address = business.address?.trim();
  const displayedRating = hoveredRating || rating;

  const activeSocials = SOCIAL_PLATFORMS.map((platform) => ({
    ...platform,
    url: safeHttpUrl(business.socialLinks?.[platform.key]),
  })).filter((item) => Boolean(item.url));

  async function handleFeedbackSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data || isSubmitting) {
      return;
    }

    const nextErrors: { rating?: string; message?: string } = {};
    const trimmedMessage = feedbackMessage.trim();

    if (rating < 1 || rating > 5) {
      nextErrors.rating = "Please select a star rating between 1 and 5.";
    }
    if (trimmedMessage.length < 3) {
      nextErrors.message = "Please enter at least 3 characters of feedback.";
    } else if (trimmedMessage.length > 1000) {
      nextErrors.message = "Feedback message must be 1000 characters or fewer.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setServerError(null);
      return;
    }

    setFieldErrors({});
    setServerError(null);
    setIsSubmitting(true);

    try {
      await submitPublicFeedback(data.uniqueCode, {
        customerName: customerName.trim() || undefined,
        rating,
        message: trimmedMessage,
        websiteHp: websiteHp || undefined,
      });
      setSubmittedRating(rating);
      setSubmittedSuccess(true);
      setRating(0);
      setHoveredRating(0);
      setCustomerName("");
      setFeedbackMessage("");
      setWebsiteHp("");
    } catch (err) {
      if (err instanceof MemberApiError && err.status === 429) {
        setServerError(
          "Too many feedback submissions right now. Please wait a few minutes and try again."
        );
      } else if (err instanceof MemberApiError && err.status === 400) {
        setServerError(
          err.message || "Please check your feedback details and try again."
        );
      } else {
        setServerError("We couldn't submit your feedback right now. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleResetFeedback() {
    setSubmittedSuccess(false);
    setSubmittedRating(0);
    setRating(0);
    setHoveredRating(0);
    setCustomerName("");
    setFeedbackMessage("");
    setWebsiteHp("");
    setFieldErrors({});
    setServerError(null);
  }

  const actions: Array<{
    key: string;
    label: string;
    subtitle: string;
    href: string;
    external: boolean;
    icon: React.ReactNode;
    iconBg: string;
  }> = [];

  if (websiteUrl) {
    actions.push({
      key: "website",
      label: "Website",
      subtitle: "Explore our official website",
      href: websiteUrl,
      external: true,
      icon: <Globe className="h-5 w-5 text-[#F97316]" />,
      iconBg: "bg-[#FFF3E8]",
    });
  }

  if (googleReviewUrl) {
    actions.push({
      key: "google-reviews",
      label: "Google Reviews",
      subtitle: "Share your rating on Google",
      href: googleReviewUrl,
      external: true,
      icon: <span className="text-[19px] font-black leading-none text-[#111827]">G</span>,
      iconBg: "bg-[#F3F4F6]",
    });
  }

  if (feedbackUrl) {
    actions.push({
      key: "feedback",
      label: "Customer Feedback",
      subtitle: "Tell us about your experience",
      href: feedbackUrl,
      external: true,
      icon: <MessageSquare className="h-5 w-5 text-[#F97316]" />,
      iconBg: "bg-[#FFF3E8]",
    });
  } else if (business.feedbackEnabled) {
    actions.push({
      key: "feedback-section",
      label: "Customer Feedback",
      subtitle: "Share your rating and comments below",
      href: "#feedback",
      external: false,
      icon: <MessageSquare className="h-5 w-5 text-[#F97316]" />,
      iconBg: "bg-[#FFF3E8]",
    });
  }

  if (whatsappDigits) {
    actions.push({
      key: "whatsapp",
      label: "WhatsApp",
      subtitle: "Chat with us instantly",
      href: `https://wa.me/${whatsappDigits}`,
      external: true,
      icon: <MessageCircle className="h-5 w-5 text-[#16A34A]" />,
      iconBg: "bg-[#DCFCE7]",
    });
  }

  if (primaryPhone && sanitizedTel) {
    actions.push({
      key: "call",
      label: contactPhone ? "Call" : "Mobile",
      subtitle: primaryPhone,
      href: `tel:${sanitizedTel}`,
      external: false,
      icon: <PhoneCall className="h-5 w-5 text-[#111827]" />,
      iconBg: "bg-[#F3F4F6]",
    });
  }

  if (email) {
    actions.push({
      key: "email",
      label: "Email",
      subtitle: email,
      href: `mailto:${email}`,
      external: false,
      icon: <Mail className="h-5 w-5 text-[#2563EB]" />,
      iconBg: "bg-[#DBEAFE]",
    });
  }

  if (locationUrl) {
    actions.push({
      key: "directions",
      label: "Directions",
      subtitle: "Open location in Google Maps",
      href: locationUrl,
      external: true,
      icon: <Navigation className="h-5 w-5 text-[#EF4444]" />,
      iconBg: "bg-[#FEE2E2]",
    });
  }

  return (
    <main className="flex min-h-screen flex-col items-center bg-gradient-to-b from-[#FFF3E6] via-[#FAF9F7] to-[#FFF7ED] px-4 py-6 sm:py-10">
      <div className="w-full max-w-[440px] overflow-hidden rounded-[28px] border border-[#F1EDE8] bg-white shadow-[0_16px_42px_rgba(17,24,39,0.09)]">
        <div className="relative h-[185px] w-full overflow-hidden">
          {logoUrl && !bannerError ? (
            <img
              src={logoUrl}
              alt={businessName}
              onError={() => setBannerError(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#F97316] via-[#FB923C] to-[#FDBA74]">
              <span className="text-[48px] font-black tracking-tight text-white/95 drop-shadow-sm">
                {getInitials(businessName)}
              </span>
            </div>
          )}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/25 to-transparent"
            aria-hidden="true"
          />
        </div>

        <div className="relative -mt-7 rounded-t-[28px] bg-white px-5 pt-6 pb-6 sm:px-6">
          <div className="text-center">
            <h1 className="text-[24px] font-extrabold leading-tight tracking-tight text-[#111827]">
              {businessName}
            </h1>
            {category ? (
              <span className="mt-2 inline-flex rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-3 py-0.5 text-[12px] font-bold text-[#EA580C]">
                {category}
              </span>
            ) : null}
            {description ? (
              <p className="mt-3 text-[13.5px] leading-relaxed text-[#4B5563]">
                {description}
              </p>
            ) : null}
          </div>

          {actions.length > 0 ? (
            <div className="mt-6 space-y-2.5">
              {actions.map((action) => (
                <a
                  key={action.key}
                  href={action.href}
                  target={action.external ? "_blank" : undefined}
                  rel={action.external ? "noopener noreferrer" : undefined}
                  className="group flex items-center justify-between gap-3.5 rounded-2xl border border-[#F1EDE8] bg-[#FAF9F7] px-4 py-3.5 transition-all hover:border-[#FDBA74] hover:bg-[#FFFBF7] hover:shadow-[0_6px_16px_rgba(249,115,22,0.08)]"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${action.iconBg}`}
                    >
                      {action.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[14.5px] font-bold text-[#111827]">
                        {action.label}
                      </div>
                      <div className="truncate text-[12px] text-[#6B7280]">
                        {action.subtitle}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#9CA3AF] transition-transform group-hover:translate-x-0.5 group-hover:text-[#F97316]" />
                </a>
              ))}
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-[#F1EDE8] bg-[#FAF9F7] p-5 text-center text-[13px] text-[#6B7280]">
              This business has not added contact links yet. Please check back soon.
            </div>
          )}

          {address ? (
            <div className="mt-4 flex items-start gap-3 rounded-2xl border border-[#F1EDE8] bg-white px-4 py-3.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#F97316]" />
              <div>
                <div className="text-[11.5px] font-bold uppercase tracking-[0.04em] text-[#6B7280]">
                  Address
                </div>
                <p className="mt-0.5 text-[13px] leading-snug text-[#374151]">
                  {address}
                </p>
              </div>
            </div>
          ) : null}

          {openingHours ? (
            <div className="mt-3 flex items-start gap-3 rounded-2xl border border-[#F1EDE8] bg-white px-4 py-3.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#F97316]" />
              <div>
                <div className="text-[11.5px] font-bold uppercase tracking-[0.04em] text-[#6B7280]">
                  Opening Hours
                </div>
                <p className="mt-0.5 text-[13px] leading-snug text-[#374151] whitespace-pre-line">
                  {openingHours}
                </p>
              </div>
            </div>
          ) : null}

          {productsServices ? (
            <div className="mt-3 flex items-start gap-3 rounded-2xl border border-[#F1EDE8] bg-white px-4 py-3.5">
              <Package className="mt-0.5 h-4 w-4 shrink-0 text-[#F97316]" />
              <div>
                <div className="text-[11.5px] font-bold uppercase tracking-[0.04em] text-[#6B7280]">
                  Products &amp; Services
                </div>
                <p className="mt-0.5 text-[13px] leading-snug text-[#374151] whitespace-pre-line">
                  {productsServices}
                </p>
              </div>
            </div>
          ) : null}

          {activeSocials.length > 0 ? (
            <div className="mt-5">
              <div className="mb-2.5 text-center text-[11px] font-bold uppercase tracking-[0.06em] text-[#9CA3AF]">
                Follow Us
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {activeSocials.map((social) => (
                  <a
                    key={social.key}
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={social.label}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-3.5 py-1.5 text-[12px] font-bold text-[#EA580C] transition-colors hover:bg-[#F97316] hover:text-white"
                  >
                    <span>{social.label}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ))}
              </div>
            </div>
          ) : null}

          {googleReviewUrl ? (
            <a
              href={googleReviewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#F97316] px-6 text-[14.5px] font-bold text-white shadow-[0_8px_20px_rgba(249,115,22,0.3)] transition-colors hover:bg-[#EA580C]"
            >
              <Star className="h-4 w-4 fill-white text-white" />
              <span>Write a Google Review</span>
              <ExternalLink className="h-3.5 w-3.5 opacity-90" />
            </a>
          ) : null}

          {business.feedbackEnabled ? (
            <section
              id="feedback"
              aria-labelledby="feedback-heading"
              className="mt-6 scroll-mt-6 rounded-2xl border border-[#F1EDE8] bg-[#FAF9F7] p-5"
            >
              {submittedSuccess ? (
                <div className="text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#DCFCE7] text-[#16A34A]">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <h2
                    id="feedback-heading"
                    className="mt-3 text-[18px] font-extrabold text-[#111827]"
                  >
                    Thank you for your feedback!
                  </h2>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[#4B5563]">
                    We appreciate you taking the time to share your experience with {businessName}.
                  </p>
                  {submittedRating > 0 ? (
                    <div
                      className="mt-3 inline-flex items-center gap-1 rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-3 py-1"
                      aria-label={`Submitted rating: ${submittedRating} out of 5`}
                    >
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`h-4 w-4 ${
                            star <= submittedRating
                              ? "fill-[#F59E0B] text-[#F59E0B]"
                              : "text-[#D1D5DB]"
                          }`}
                        />
                      ))}
                      <span className="ml-1 text-[12px] font-bold text-[#EA580C]">
                        {submittedRating} / 5
                      </span>
                    </div>
                  ) : null}

                  <div className="mt-5 space-y-2.5">
                    {googleReviewUrl ? (
                      <a
                        href={googleReviewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#F97316] px-5 text-[14px] font-bold text-white shadow-[0_6px_16px_rgba(249,115,22,0.25)] transition-colors hover:bg-[#EA580C]"
                      >
                        <Star className="h-4 w-4 fill-white text-white" />
                        <span>Write a Google Review</span>
                      </a>
                    ) : null}
                    <button
                      type="button"
                      onClick={handleResetFeedback}
                      className="flex h-11 w-full items-center justify-center rounded-full border border-[#E5E7EB] bg-white px-5 text-[13.5px] font-bold text-[#374151] transition-colors hover:border-[#FDBA74] hover:text-[#EA580C]"
                    >
                      Submit Another Response
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleFeedbackSubmit} noValidate>
                  <div className="text-center">
                    <h2
                      id="feedback-heading"
                      className="text-[18px] font-extrabold text-[#111827]"
                    >
                      Share Your Feedback
                    </h2>
                    <p className="mt-1 text-[12.5px] text-[#6B7280]">
                      Tell us how we did so we can serve you even better.
                    </p>
                  </div>

                  {serverError ? (
                    <div
                      role="alert"
                      className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[12.5px] font-medium text-[#B91C1C]"
                    >
                      {serverError}
                    </div>
                  ) : null}

                  <div className="mt-4">
                    <span className="block text-center text-[12px] font-bold text-[#374151]">
                      Your Rating <span className="text-[#EF4444]">*</span>
                    </span>
                    <div
                      role="group"
                      aria-label="Star rating"
                      className="mt-2 flex items-center justify-center gap-2"
                      onMouseLeave={() => setHoveredRating(0)}
                    >
                      {[1, 2, 3, 4, 5].map((star) => {
                        const active = star <= displayedRating;
                        return (
                          <button
                            key={star}
                            type="button"
                            onClick={() => {
                              setRating(star);
                              setFieldErrors((prev) => ({ ...prev, rating: undefined }));
                            }}
                            onMouseEnter={() => setHoveredRating(star)}
                            onFocus={() => setHoveredRating(star)}
                            onBlur={() => setHoveredRating(0)}
                            aria-label={`Rate ${star} out of 5 stars - ${RATING_LABELS[star]}`}
                            aria-pressed={rating === star}
                            className="rounded-lg p-1.5 transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]"
                          >
                            <Star
                              className={`h-8 w-8 transition-colors ${
                                active
                                  ? "fill-[#F59E0B] text-[#F97316]"
                                  : "text-[#D1D5DB] hover:text-[#FDBA74]"
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-1 min-h-[18px] text-center text-[12px] font-semibold text-[#EA580C]">
                      {displayedRating > 0
                        ? `${displayedRating} / 5 — ${RATING_LABELS[displayedRating]}`
                        : ""}
                    </div>
                    {fieldErrors.rating ? (
                      <p role="alert" className="mt-1 text-center text-[12px] font-medium text-[#DC2626]">
                        {fieldErrors.rating}
                      </p>
                    ) : null}
                  </div>

                  <div className="mt-3">
                    <label
                      htmlFor="feedback-name"
                      className="block text-[12px] font-bold text-[#374151]"
                    >
                      Your Name
                    </label>
                    <input
                      id="feedback-name"
                      type="text"
                      maxLength={80}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Optional"
                      autoComplete="name"
                      className="mt-1.5 h-11 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-[#F97316]/20"
                    />
                  </div>

                  <div className="mt-3.5">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="feedback-message"
                        className="block text-[12px] font-bold text-[#374151]"
                      >
                        Feedback Message <span className="text-[#EF4444]">*</span>
                      </label>
                      <span className="text-[11px] font-medium text-[#6B7280]">
                        {feedbackMessage.length}/1000
                      </span>
                    </div>
                    <textarea
                      id="feedback-message"
                      rows={4}
                      minLength={3}
                      maxLength={1000}
                      required
                      value={feedbackMessage}
                      onChange={(e) => {
                        setFeedbackMessage(e.target.value);
                        if (fieldErrors.message && e.target.value.trim().length >= 3) {
                          setFieldErrors((prev) => ({ ...prev, message: undefined }));
                        }
                      }}
                      placeholder="Tell us about your experience..."
                      className="mt-1.5 w-full resize-none rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-[13.5px] leading-relaxed text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-[#F97316]/20"
                    />
                    {fieldErrors.message ? (
                      <p role="alert" className="mt-1 text-[12px] font-medium text-[#DC2626]">
                        {fieldErrors.message}
                      </p>
                    ) : null}
                  </div>

                  <input
                    type="text"
                    name="websiteHp"
                    value={websiteHp}
                    onChange={(e) => setWebsiteHp(e.target.value)}
                    tabIndex={-1}
                    aria-hidden="true"
                    autoComplete="off"
                    className="hidden"
                  />

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#F97316] px-6 text-[14.5px] font-bold text-white shadow-[0_8px_20px_rgba(249,115,22,0.3)] transition-colors hover:bg-[#EA580C] disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Submitting...</span>
                      </>
                    ) : (
                      <>
                        <MessageSquare className="h-4 w-4" />
                        <span>Submit Feedback</span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </section>
          ) : null}
        </div>
      </div>

      <footer className="mt-7 flex items-center gap-2 text-[12px] font-medium text-[#6B7280]">
        <img
          src="/images/pl-logo-mark.png"
          alt="PL Creations"
          width={18}
          height={18}
          className="h-[18px] w-[18px] object-contain"
        />
        <span>Powered by PL Creations Smart QR</span>
      </footer>
    </main>
  );
}
