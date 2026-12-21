/* eslint-disable @next/next/no-img-element */
"use client";

import { useState, type ReactNode } from "react";
import {
  ChevronRight,
  Clock,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Navigation,
  Package,
  PhoneCall,
  Star,
} from "lucide-react";
import {
  getInitials,
  isValidHttpUrl,
  sanitizeWhatsappDigits,
  type PublicQrBusiness,
  type QrThemeKey,
  type SocialLinks,
} from "@/lib/member-api";
import { cn } from "@/lib/utils";

export type { QrThemeKey };

export interface QrThemeOption {
  key: QrThemeKey;
  label: string;
  description: string;
  swatches: [string, string, string];
}

export const QR_THEME_OPTIONS: readonly QrThemeOption[] = [
  {
    key: "MODERN_BUSINESS",
    label: "Modern Business",
    description: "Clean PL Creations orange & warm white card with crisp action tiles.",
    swatches: ["#F97316", "#FFF7ED", "#111827"],
  },
  {
    key: "PREMIUM",
    label: "Premium",
    description: "Executive dark obsidian & champagne gold luxury finish.",
    swatches: ["#0F172A", "#D4AF37", "#1E293B"],
  },
  {
    key: "MINIMAL",
    label: "Minimal",
    description: "Ultra-clean monochrome hairline layout with generous whitespace.",
    swatches: ["#111827", "#FFFFFF", "#E5E7EB"],
  },
  {
    key: "CREATIVE",
    label: "Creative",
    description: "Vibrant coral-to-violet gradient energy for studios & creators.",
    swatches: ["#EC4899", "#8B5CF6", "#FFF1F2"],
  },
  {
    key: "CORPORATE",
    label: "Corporate",
    description: "Structured navy & royal blue layout for offices & enterprises.",
    swatches: ["#1E3A8A", "#2563EB", "#EFF6FF"],
  },
  {
    key: "ELEGANT",
    label: "Elegant",
    description: "Warm ivory & forest emerald editorial style with refined borders.",
    swatches: ["#064E3B", "#B45309", "#FAF7F2"],
  },
] as const;

export function normalizeQrTheme(value: string | null | undefined): QrThemeKey {
  const upper = (value ?? "").trim().toUpperCase();
  if (
    upper === "MODERN_BUSINESS" ||
    upper === "PREMIUM" ||
    upper === "MINIMAL" ||
    upper === "CREATIVE" ||
    upper === "CORPORATE" ||
    upper === "ELEGANT"
  ) {
    return upper;
  }
  return "MODERN_BUSINESS";
}

function safeHttpUrl(value: string | null | undefined): string {
  const trimmed = value?.trim() ?? "";
  if (!trimmed || !isValidHttpUrl(trimmed)) {
    return "";
  }
  return trimmed;
}

const SAFE_DATA_IMAGE_URI_REGEX =
  /^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,[A-Za-z0-9+/=\r\n]+$/i;

function safeImageUrl(value: string | null | undefined): string {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) {
    return "";
  }
  if (trimmed.startsWith("/api/uploads/business-assets/")) {
    return trimmed;
  }
  if (SAFE_DATA_IMAGE_URI_REGEX.test(trimmed)) {
    return trimmed;
  }
  return safeHttpUrl(trimmed);
}

function sanitizeTelHref(phone: string): string {
  return phone.replace(/[^\d+\-()\s.]/g, "").trim();
}

const SOCIAL_PLATFORMS: Array<{
  key: keyof SocialLinks;
  label: string;
}> = [
  { key: "instagram", label: "Instagram" },
  { key: "facebook", label: "Facebook" },
  { key: "youtube", label: "YouTube" },
  { key: "linkedin", label: "LinkedIn" },
  { key: "twitter", label: "X / Twitter" },
];

interface ThemeStyles {
  pageBg: string;
  card: string;
  bannerFallback: string;
  bannerOverlay: string;
  logoFrame: string;
  logoFallback: string;
  bodyBg: string;
  heading: string;
  subtext: string;
  badge: string;
  actionTile: string;
  actionTitle: string;
  actionSub: string;
  actionChevron: string;
  infoCard: string;
  infoLabel: string;
  infoText: string;
  infoIcon: string;
  socialLabel: string;
  socialPill: string;
  reviewCta: string;
  footerText: string;
  emptyBox: string;
  roundedCard: string;
  roundedTile: string;
  roundedBtn: string;
  iconBgOverride?: string;
}

const THEME_STYLES: Record<QrThemeKey, ThemeStyles> = {
  MODERN_BUSINESS: {
    pageBg: "bg-gradient-to-b from-[#FFF3E6] via-[#FAF9F7] to-[#FFF7ED]",
    card: "border border-[#F1EDE8] bg-white shadow-[0_16px_42px_rgba(17,24,39,0.09)]",
    bannerFallback: "bg-gradient-to-br from-[#F97316] via-[#FB923C] to-[#FDBA74]",
    bannerOverlay: "bg-gradient-to-t from-black/30 to-transparent",
    logoFrame: "ring-4 ring-white bg-white shadow-md",
    logoFallback: "bg-gradient-to-br from-[#F97316] to-[#EA580C] text-white",
    bodyBg: "bg-white",
    heading: "text-[#111827] font-extrabold",
    subtext: "text-[#4B5563]",
    badge: "border border-[#FED7AA] bg-[#FFF7ED] text-[#EA580C]",
    actionTile:
      "border border-[#F1EDE8] bg-[#FAF9F7] hover:border-[#FDBA74] hover:bg-[#FFFBF7] hover:shadow-[0_6px_16px_rgba(249,115,22,0.08)]",
    actionTitle: "text-[#111827]",
    actionSub: "text-[#6B7280]",
    actionChevron: "text-[#9CA3AF] group-hover:text-[#F97316]",
    infoCard: "border border-[#F1EDE8] bg-white",
    infoLabel: "text-[#6B7280]",
    infoText: "text-[#374151]",
    infoIcon: "text-[#F97316]",
    socialLabel: "text-[#9CA3AF]",
    socialPill:
      "border border-[#FED7AA] bg-[#FFF7ED] text-[#EA580C] hover:bg-[#F97316] hover:text-white",
    reviewCta:
      "bg-[#F97316] text-white shadow-[0_8px_20px_rgba(249,115,22,0.3)] hover:bg-[#EA580C]",
    footerText: "text-[#6B7280]",
    emptyBox: "border border-[#F1EDE8] bg-[#FAF9F7] text-[#6B7280]",
    roundedCard: "rounded-[28px]",
    roundedTile: "rounded-2xl",
    roundedBtn: "rounded-full",
  },
  PREMIUM: {
    pageBg: "bg-gradient-to-b from-[#090D16] via-[#0F172A] to-[#111827]",
    card: "border border-[#D4AF37]/30 bg-[#111827] shadow-[0_24px_60px_rgba(0,0,0,0.55)]",
    bannerFallback: "bg-gradient-to-br from-[#1E293B] via-[#0F172A] to-[#785A17]",
    bannerOverlay: "bg-gradient-to-t from-[#111827] via-[#111827]/40 to-transparent",
    logoFrame: "ring-4 ring-[#D4AF37]/50 bg-[#0F172A] shadow-[0_8px_24px_rgba(212,175,55,0.2)]",
    logoFallback: "bg-gradient-to-br from-[#D4AF37] to-[#926F1A] text-[#0F172A]",
    bodyBg: "bg-[#111827]",
    heading: "text-[#F9FAFB] font-bold tracking-wide",
    subtext: "text-[#CBD5E1]",
    badge: "border border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#FDE68A]",
    actionTile:
      "border border-[#334155] bg-[#1E293B]/80 hover:border-[#D4AF37]/70 hover:bg-[#1E293B]",
    actionTitle: "text-[#F8FAFC]",
    actionSub: "text-[#94A3B8]",
    actionChevron: "text-[#64748B] group-hover:text-[#FDE68A]",
    infoCard: "border border-[#334155] bg-[#1E293B]/60",
    infoLabel: "text-[#FDE68A]",
    infoText: "text-[#E2E8F0]",
    infoIcon: "text-[#D4AF37]",
    socialLabel: "text-[#94A3B8]",
    socialPill:
      "border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#FDE68A] hover:bg-[#D4AF37] hover:text-[#0F172A]",
    reviewCta:
      "bg-gradient-to-r from-[#D4AF37] to-[#B8901E] text-[#0F172A] shadow-[0_8px_24px_rgba(212,175,55,0.3)] hover:opacity-95",
    footerText: "text-[#94A3B8]",
    emptyBox: "border border-[#334155] bg-[#1E293B]/60 text-[#94A3B8]",
    roundedCard: "rounded-[24px]",
    roundedTile: "rounded-xl",
    roundedBtn: "rounded-xl",
    iconBgOverride: "bg-[#D4AF37]/15 text-[#FDE68A]",
  },
  MINIMAL: {
    pageBg: "bg-[#FAFAFA]",
    card: "border border-[#E5E7EB] bg-white shadow-[0_4px_20px_rgba(0,0,0,0.03)]",
    bannerFallback: "bg-gradient-to-br from-[#F3F4F6] to-[#E5E7EB]",
    bannerOverlay: "bg-gradient-to-t from-black/15 to-transparent",
    logoFrame: "ring-2 ring-white border border-[#E5E7EB] bg-white",
    logoFallback: "bg-[#111827] text-white",
    bodyBg: "bg-white",
    heading: "text-[#111827] font-semibold tracking-tight",
    subtext: "text-[#52525B]",
    badge: "border border-[#E4E4E7] bg-[#F4F4F5] text-[#27272A]",
    actionTile: "border border-[#E5E7EB] bg-white hover:border-[#111827] hover:bg-[#FAFAFA]",
    actionTitle: "text-[#111827]",
    actionSub: "text-[#71717A]",
    actionChevron: "text-[#A1A1AA] group-hover:text-[#111827]",
    infoCard: "border border-[#F4F4F5] bg-[#FAFAFA]",
    infoLabel: "text-[#71717A]",
    infoText: "text-[#27272A]",
    infoIcon: "text-[#111827]",
    socialLabel: "text-[#A1A1AA]",
    socialPill:
      "border border-[#E5E7EB] bg-white text-[#111827] hover:bg-[#111827] hover:text-white",
    reviewCta: "bg-[#111827] text-white hover:bg-[#27272A]",
    footerText: "text-[#71717A]",
    emptyBox: "border border-[#E5E7EB] bg-[#FAFAFA] text-[#71717A]",
    roundedCard: "rounded-2xl",
    roundedTile: "rounded-xl",
    roundedBtn: "rounded-lg",
    iconBgOverride: "bg-[#F4F4F5] text-[#111827]",
  },
  CREATIVE: {
    pageBg: "bg-gradient-to-br from-[#FDF2F8] via-[#FAF5FF] to-[#FFF7ED]",
    card: "border border-white/80 bg-white/95 shadow-[0_20px_50px_rgba(139,92,246,0.16)] backdrop-blur-sm",
    bannerFallback: "bg-gradient-to-r from-[#EC4899] via-[#8B5CF6] to-[#F97316]",
    bannerOverlay: "bg-gradient-to-t from-[#3B0764]/45 to-transparent",
    logoFrame: "ring-4 ring-white bg-white shadow-[0_8px_22px_rgba(236,72,153,0.28)]",
    logoFallback: "bg-gradient-to-br from-[#EC4899] to-[#8B5CF6] text-white",
    bodyBg: "bg-white",
    heading: "text-[#1E1B4B] font-extrabold",
    subtext: "text-[#4C1D95]/80",
    badge: "border border-[#F5D0FE] bg-gradient-to-r from-[#FDF2F8] to-[#F3E8FF] text-[#9333EA]",
    actionTile:
      "border border-[#F3E8FF] bg-gradient-to-r from-[#FDF4FF] to-[#FFF7ED] hover:border-[#C084FC] hover:shadow-[0_8px_20px_rgba(139,92,246,0.14)]",
    actionTitle: "text-[#1E1B4B]",
    actionSub: "text-[#6D28D9]/75",
    actionChevron: "text-[#A78BFA] group-hover:text-[#EC4899]",
    infoCard: "border border-[#F3E8FF] bg-[#FAF5FF]",
    infoLabel: "text-[#9333EA]",
    infoText: "text-[#3B0764]",
    infoIcon: "text-[#EC4899]",
    socialLabel: "text-[#9333EA]/70",
    socialPill:
      "border border-[#E9D5FF] bg-[#FAF5FF] text-[#7E22CE] hover:bg-gradient-to-r hover:from-[#EC4899] hover:to-[#8B5CF6] hover:text-white",
    reviewCta:
      "bg-gradient-to-r from-[#EC4899] via-[#A855F7] to-[#8B5CF6] text-white shadow-[0_10px_24px_rgba(168,85,247,0.35)] hover:opacity-95",
    footerText: "text-[#6D28D9]/70",
    emptyBox: "border border-[#F3E8FF] bg-[#FAF5FF] text-[#6D28D9]/75",
    roundedCard: "rounded-[32px]",
    roundedTile: "rounded-2xl",
    roundedBtn: "rounded-full",
  },
  CORPORATE: {
    pageBg: "bg-gradient-to-b from-[#EFF6FF] via-[#F8FAFC] to-[#E2E8F0]",
    card: "border border-[#CBD5E1] bg-white shadow-[0_16px_40px_rgba(30,58,138,0.10)]",
    bannerFallback: "bg-gradient-to-r from-[#0F172A] via-[#1E3A8A] to-[#2563EB]",
    bannerOverlay: "bg-gradient-to-t from-[#0F172A]/50 to-transparent",
    logoFrame: "ring-4 ring-white border border-[#BFDBFE] bg-white shadow-md",
    logoFallback: "bg-[#1E3A8A] text-white",
    bodyBg: "bg-white",
    heading: "text-[#0F172A] font-bold tracking-tight",
    subtext: "text-[#475569]",
    badge: "border border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]",
    actionTile:
      "border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#60A5FA] hover:bg-[#EFF6FF]",
    actionTitle: "text-[#0F172A]",
    actionSub: "text-[#64748B]",
    actionChevron: "text-[#94A3B8] group-hover:text-[#1D4ED8]",
    infoCard: "border border-[#E2E8F0] bg-[#F8FAFC]",
    infoLabel: "text-[#1E3A8A]",
    infoText: "text-[#334155]",
    infoIcon: "text-[#2563EB]",
    socialLabel: "text-[#64748B]",
    socialPill:
      "border border-[#BFDBFE] bg-[#EFF6FF] text-[#1E3A8A] hover:bg-[#1E3A8A] hover:text-white",
    reviewCta:
      "bg-[#1E3A8A] text-white shadow-[0_8px_20px_rgba(30,58,138,0.28)] hover:bg-[#1D4ED8]",
    footerText: "text-[#64748B]",
    emptyBox: "border border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]",
    roundedCard: "rounded-2xl",
    roundedTile: "rounded-xl",
    roundedBtn: "rounded-lg",
  },
  ELEGANT: {
    pageBg: "bg-gradient-to-b from-[#F5EFE6] via-[#FAF7F2] to-[#EFE8DC]",
    card: "border border-[#DFD5C5] bg-[#FFFEFC] shadow-[0_16px_44px_rgba(6,78,59,0.08)]",
    bannerFallback: "bg-gradient-to-br from-[#064E3B] via-[#065F46] to-[#115E59]",
    bannerOverlay: "bg-gradient-to-t from-[#064E3B]/40 to-transparent",
    logoFrame: "ring-4 ring-[#FFFEFC] border border-[#D4C5AA] bg-[#FFFEFC] shadow-md",
    logoFallback: "bg-[#064E3B] text-[#FDE68A]",
    bodyBg: "bg-[#FFFEFC]",
    heading: "text-[#064E3B] font-serif font-bold tracking-tight",
    subtext: "text-[#57534E]",
    badge: "border border-[#D6C7AE] bg-[#F5EFE6] text-[#92400E]",
    actionTile:
      "border border-[#E7DED0] bg-[#FAF7F2] hover:border-[#065F46]/40 hover:bg-[#F5EFE6]",
    actionTitle: "text-[#1C1917]",
    actionSub: "text-[#78716C]",
    actionChevron: "text-[#A8A29E] group-hover:text-[#064E3B]",
    infoCard: "border border-[#E7DED0] bg-[#FAF7F2]",
    infoLabel: "text-[#92400E]",
    infoText: "text-[#292524]",
    infoIcon: "text-[#064E3B]",
    socialLabel: "text-[#78716C]",
    socialPill:
      "border border-[#D6C7AE] bg-[#F5EFE6] text-[#064E3B] hover:bg-[#064E3B] hover:text-[#FEF3C7]",
    reviewCta:
      "bg-[#064E3B] text-[#FEF3C7] shadow-[0_8px_20px_rgba(6,78,59,0.25)] hover:bg-[#065F46]",
    footerText: "text-[#78716C]",
    emptyBox: "border border-[#E7DED0] bg-[#FAF7F2] text-[#78716C]",
    roundedCard: "rounded-[24px]",
    roundedTile: "rounded-xl",
    roundedBtn: "rounded-full",
  },
};

export interface QrThemeLandingProps {
  business: PublicQrBusiness;
  theme?: QrThemeKey | string | null;
  bannerUrl?: string | null;
  selectedFields?: string[] | null;
  /** Slot rendered for the interactive feedback form when feedbackEnabled is true */
  children?: ReactNode;
  footer?: ReactNode;
}

export function QrThemeLanding({
  business,
  theme,
  bannerUrl: bannerUrlProp,
  selectedFields,
  children,
  footer,
}: QrThemeLandingProps) {
  const [bannerError, setBannerError] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const resolvedTheme = normalizeQrTheme(theme ?? business.qrTheme);
  const s = THEME_STYLES[resolvedTheme];

  const fieldSet =
    selectedFields && selectedFields.length > 0
      ? new Set(selectedFields)
      : business.qrSelectedFields && business.qrSelectedFields.length > 0
        ? new Set(business.qrSelectedFields)
        : null;

  const isAllowed = (key: string) => (fieldSet ? fieldSet.has(key) : true);

  const businessName = business.businessName?.trim() || "Business";
  const category = isAllowed("category") ? business.category?.trim() : "";
  const description = isAllowed("description") ? business.description?.trim() : "";
  const rawBanner = bannerUrlProp ?? business.bannerUrl ?? null;
  const resolvedBannerUrl = safeImageUrl(rawBanner);
  const logoUrl = isAllowed("logoUrl") ? safeImageUrl(business.logoUrl) : "";
  const websiteUrl = isAllowed("websiteUrl") ? safeHttpUrl(business.websiteUrl) : "";
  const googleReviewUrl = isAllowed("googleReviewUrl")
    ? safeHttpUrl(business.googleReviewUrl)
    : "";
  const feedbackUrl = business.feedbackEnabled
    ? safeHttpUrl(business.feedbackUrl)
    : "";
  const whatsappDigits = isAllowed("whatsappNumber")
    ? sanitizeWhatsappDigits(business.whatsappNumber)
    : "";
  const contactPhone = business.contactPhone?.trim() || "";
  const mobile = isAllowed("mobile") ? business.mobile?.trim() || "" : "";
  const primaryPhone = contactPhone || mobile || "";
  const sanitizedTel = primaryPhone ? sanitizeTelHref(primaryPhone) : "";
  const email = isAllowed("email") ? business.email?.trim() || "" : "";
  const openingHours = isAllowed("openingHours")
    ? business.openingHours?.trim() || ""
    : "";
  const productsServices = isAllowed("productsServices")
    ? business.productsServices?.trim() || ""
    : "";
  const locationUrl = isAllowed("locationUrl")
    ? safeHttpUrl(business.locationUrl)
    : "";
  const address = isAllowed("address") ? business.address?.trim() || "" : "";

  const activeSocials = SOCIAL_PLATFORMS.filter((platform) => {
    if (platform.key === "instagram" || platform.key === "facebook" || platform.key === "youtube") {
      return isAllowed(platform.key);
    }
    return true;
  })
    .map((platform) => ({
      ...platform,
      url: safeHttpUrl(business.socialLinks?.[platform.key]),
    }))
    .filter((item) => Boolean(item.url));

  const actions: Array<{
    key: string;
    label: string;
    subtitle: string;
    href: string;
    external: boolean;
    icon: ReactNode;
    iconBg: string;
  }> = [];

  if (websiteUrl) {
    actions.push({
      key: "website",
      label: "Website",
      subtitle: "Explore our official website",
      href: websiteUrl,
      external: true,
      icon: <Globe className="h-5 w-5" />,
      iconBg: s.iconBgOverride ?? "bg-[#FFF3E8] text-[#F97316]",
    });
  }

  if (googleReviewUrl) {
    actions.push({
      key: "google-reviews",
      label: "Google Reviews",
      subtitle: "Share your rating on Google",
      href: googleReviewUrl,
      external: true,
      icon: <span className="text-[19px] font-black leading-none">G</span>,
      iconBg: s.iconBgOverride ?? "bg-[#F3F4F6] text-[#111827]",
    });
  }

  if (feedbackUrl) {
    actions.push({
      key: "feedback",
      label: "Customer Feedback",
      subtitle: "Tell us about your experience",
      href: feedbackUrl,
      external: true,
      icon: <MessageSquare className="h-5 w-5" />,
      iconBg: s.iconBgOverride ?? "bg-[#FFF3E8] text-[#F97316]",
    });
  } else if (business.feedbackEnabled) {
    actions.push({
      key: "feedback-section",
      label: "Customer Feedback",
      subtitle: "Share your rating and comments below",
      href: "#feedback",
      external: false,
      icon: <MessageSquare className="h-5 w-5" />,
      iconBg: s.iconBgOverride ?? "bg-[#FFF3E8] text-[#F97316]",
    });
  }

  if (whatsappDigits) {
    actions.push({
      key: "whatsapp",
      label: "WhatsApp",
      subtitle: "Chat with us instantly",
      href: `https://wa.me/${whatsappDigits}`,
      external: true,
      icon: <MessageCircle className="h-5 w-5" />,
      iconBg: s.iconBgOverride ?? "bg-[#DCFCE7] text-[#16A34A]",
    });
  }

  if (primaryPhone && sanitizedTel) {
    actions.push({
      key: "call",
      label: contactPhone ? "Call" : "Mobile",
      subtitle: primaryPhone,
      href: `tel:${sanitizedTel}`,
      external: false,
      icon: <PhoneCall className="h-5 w-5" />,
      iconBg: s.iconBgOverride ?? "bg-[#F3F4F6] text-[#111827]",
    });
  }

  if (email) {
    actions.push({
      key: "email",
      label: "Email",
      subtitle: email,
      href: `mailto:${email}`,
      external: false,
      icon: <Mail className="h-5 w-5" />,
      iconBg: s.iconBgOverride ?? "bg-[#DBEAFE] text-[#2563EB]",
    });
  }

  if (locationUrl) {
    actions.push({
      key: "directions",
      label: "Directions",
      subtitle: "Open location in Google Maps",
      href: locationUrl,
      external: true,
      icon: <Navigation className="h-5 w-5" />,
      iconBg: s.iconBgOverride ?? "bg-[#FEE2E2] text-[#EF4444]",
    });
  }

  const showBannerImage = resolvedBannerUrl && !bannerError;
  const showLogoImage = logoUrl && !logoError;

  return (
    <main
      className={cn(
        "flex min-h-screen flex-col items-center px-4 py-6 sm:py-10",
        s.pageBg
      )}
    >
      <div
        className={cn("w-full max-w-[440px] overflow-hidden", s.card, s.roundedCard)}
      >
        {/* Banner Header */}
        <div className="relative h-[180px] w-full overflow-hidden">
          {showBannerImage ? (
            <img
              src={resolvedBannerUrl}
              alt={`${businessName} banner`}
              onError={() => setBannerError(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className={cn("flex h-full w-full items-center justify-center", s.bannerFallback)}>
              <span className="text-[44px] font-black tracking-tight text-white/25 select-none">
                {getInitials(businessName)}
              </span>
            </div>
          )}
          <div
            className={cn("pointer-events-none absolute inset-x-0 bottom-0 h-20", s.bannerOverlay)}
            aria-hidden="true"
          />
        </div>

        {/* Content Body */}
        <div className={cn("relative -mt-8 px-5 pb-6 pt-2 sm:px-6", s.bodyBg, s.roundedCard)}>
          {/* Floating Business Logo */}
          <div className="-mt-12 flex justify-center">
            <div
              className={cn(
                "flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl",
                s.logoFrame
              )}
            >
              {showLogoImage ? (
                <img
                  src={logoUrl}
                  alt={businessName}
                  onError={() => setLogoError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span
                  className={cn(
                    "flex h-full w-full items-center justify-center text-[26px] font-black tracking-tight",
                    s.logoFallback
                  )}
                >
                  {getInitials(businessName)}
                </span>
              )}
            </div>
          </div>

          <div className="mt-3 text-center">
            <h1 className={cn("text-[24px] leading-tight", s.heading)}>
              {businessName}
            </h1>
            {category ? (
              <span
                className={cn(
                  "mt-2 inline-flex rounded-full px-3 py-0.5 text-[12px] font-bold",
                  s.badge
                )}
              >
                {category}
              </span>
            ) : null}
            {description ? (
              <p className={cn("mt-3 text-[13.5px] leading-relaxed", s.subtext)}>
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
                  className={cn(
                    "group flex items-center justify-between gap-3.5 px-4 py-3.5 transition-all",
                    s.actionTile,
                    s.roundedTile
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span
                      className={cn(
                        "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
                        action.iconBg
                      )}
                    >
                      {action.icon}
                    </span>
                    <div className="min-w-0">
                      <div className={cn("text-[14.5px] font-bold", s.actionTitle)}>
                        {action.label}
                      </div>
                      <div className={cn("truncate text-[12px]", s.actionSub)}>
                        {action.subtitle}
                      </div>
                    </div>
                  </div>
                  <ChevronRight
                    className={cn(
                      "h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5",
                      s.actionChevron
                    )}
                  />
                </a>
              ))}
            </div>
          ) : (
            <div className={cn("mt-6 p-5 text-center text-[13px]", s.emptyBox, s.roundedTile)}>
              This business has not added contact links yet. Please check back soon.
            </div>
          )}

          {address ? (
            <div className={cn("mt-4 flex items-start gap-3 px-4 py-3.5", s.infoCard, s.roundedTile)}>
              <MapPin className={cn("mt-0.5 h-4 w-4 shrink-0", s.infoIcon)} />
              <div>
                <div className={cn("text-[11px] font-bold uppercase tracking-[0.05em]", s.infoLabel)}>
                  Address
                </div>
                <p className={cn("mt-0.5 text-[13px] leading-snug", s.infoText)}>
                  {address}
                </p>
              </div>
            </div>
          ) : null}

          {openingHours ? (
            <div className={cn("mt-3 flex items-start gap-3 px-4 py-3.5", s.infoCard, s.roundedTile)}>
              <Clock className={cn("mt-0.5 h-4 w-4 shrink-0", s.infoIcon)} />
              <div>
                <div className={cn("text-[11px] font-bold uppercase tracking-[0.05em]", s.infoLabel)}>
                  Opening Hours
                </div>
                <p className={cn("mt-0.5 whitespace-pre-line text-[13px] leading-snug", s.infoText)}>
                  {openingHours}
                </p>
              </div>
            </div>
          ) : null}

          {productsServices ? (
            <div className={cn("mt-3 flex items-start gap-3 px-4 py-3.5", s.infoCard, s.roundedTile)}>
              <Package className={cn("mt-0.5 h-4 w-4 shrink-0", s.infoIcon)} />
              <div>
                <div className={cn("text-[11px] font-bold uppercase tracking-[0.05em]", s.infoLabel)}>
                  Products &amp; Services
                </div>
                <p className={cn("mt-0.5 whitespace-pre-line text-[13px] leading-snug", s.infoText)}>
                  {productsServices}
                </p>
              </div>
            </div>
          ) : null}

          {activeSocials.length > 0 ? (
            <div className="mt-5">
              <div
                className={cn(
                  "mb-2.5 text-center text-[11px] font-bold uppercase tracking-[0.06em]",
                  s.socialLabel
                )}
              >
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
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-bold transition-colors",
                      s.socialPill
                    )}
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
              className={cn(
                "mt-6 flex h-12 w-full items-center justify-center gap-2 px-6 text-[14.5px] font-bold transition-all",
                s.reviewCta,
                s.roundedBtn
              )}
            >
              <Star className="h-4 w-4 fill-current" />
              <span>Write a Google Review</span>
              <ExternalLink className="h-3.5 w-3.5 opacity-90" />
            </a>
          ) : null}

          {business.feedbackEnabled ? children : null}
        </div>
      </div>

      {footer ? (
        <div className={cn("mt-7", s.footerText)}>{footer}</div>
      ) : (
        <footer className={cn("mt-7 flex items-center gap-2 text-[12px] font-medium", s.footerText)}>
          <img
            src="/images/pl-logo-mark.png"
            alt="PL Creations"
            width={18}
            height={18}
            className="h-[18px] w-[18px] object-contain"
          />
          <span>Powered by PL Creations Smart QR</span>
        </footer>
      )}
    </main>
  );
}
