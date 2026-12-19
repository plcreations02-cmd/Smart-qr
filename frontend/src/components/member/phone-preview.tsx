/* eslint-disable @next/next/no-img-element */
"use client";

import { useState, useEffect } from "react";
import {
  Globe,
  MapPin,
  MessageCircle,
  MessageSquare,
  PhoneCall,
  Signal,
  Wifi,
} from "lucide-react";
import type { SocialLinks } from "@/lib/member-api";
import { getInitials } from "@/lib/member-api";
import { cn } from "@/lib/utils";

export interface PhonePreviewProps {
  businessName: string;
  category?: string | null;
  logoUrl?: string | null;
  description?: string | null;
  websiteUrl?: string | null;
  googleReviewUrl?: string | null;
  feedbackUrl?: string | null;
  whatsappNumber?: string | null;
  contactPhone?: string | null;
  locationUrl?: string | null;
  socialLinks?: SocialLinks | null;
  feedbackEnabled?: boolean;
  fallbackBannerSrc?: string;
  className?: string;
}

const SOCIAL_CHIP_LABELS: Array<{ key: keyof SocialLinks; label: string }> = [
  { key: "instagram", label: "IG" },
  { key: "facebook", label: "FB" },
  { key: "youtube", label: "YT" },
  { key: "linkedin", label: "IN" },
  { key: "twitter", label: "X" },
];

export function PhonePreview({
  businessName,
  category,
  logoUrl,
  description,
  websiteUrl,
  googleReviewUrl,
  feedbackUrl,
  whatsappNumber,
  contactPhone,
  locationUrl,
  socialLinks,
  feedbackEnabled = true,
  fallbackBannerSrc,
  className,
}: PhonePreviewProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [logoUrl]);

  const resolvedBannerSrc =
    logoUrl?.trim() && !imgFailed ? logoUrl.trim() : fallbackBannerSrc;

  const activeSocials = SOCIAL_CHIP_LABELS.filter(({ key }) =>
    Boolean(socialLinks?.[key]?.trim())
  );

  const hasWebsite = Boolean(websiteUrl?.trim());
  const hasGoogle = Boolean(googleReviewUrl?.trim());
  const hasFeedback = feedbackEnabled && Boolean(feedbackUrl?.trim());
  const hasWhatsapp = Boolean(whatsappNumber?.trim());
  const hasCall = Boolean(contactPhone?.trim());
  const hasLocation = Boolean(locationUrl?.trim());

  const displayName = businessName.trim() || "Your Business";
  const displayCategory = category?.trim() || "Business Category";

  return (
    <div
      className={cn(
        "w-full max-w-[260px] rounded-[36px] bg-[#111111] p-[9px] shadow-[0_18px_40px_rgba(17,24,39,0.2)]",
        className
      )}
    >
      <div className="flex min-h-[465px] flex-col overflow-hidden rounded-[28px] bg-white">
        <div className="relative h-[138px] w-full overflow-hidden">
          {resolvedBannerSrc ? (
            <img
              src={resolvedBannerSrc}
              alt={`${displayName} Banner`}
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#F97316] via-[#FB923C] to-[#FDBA74]">
              <span className="text-[34px] font-black tracking-tight text-white/95 drop-shadow-sm">
                {getInitials(displayName)}
              </span>
            </div>
          )}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-black/45 to-transparent"
            aria-hidden="true"
          />

          <div className="absolute inset-x-0 top-2 flex items-center justify-between px-4 text-white">
            <span className="text-[11px] font-semibold tracking-tight">9:41</span>
            <span
              className="h-[15px] w-[58px] rounded-full bg-black"
              aria-hidden="true"
            />
            <span className="flex items-center gap-1">
              <Signal className="h-3 w-3" />
              <Wifi className="h-3 w-3" />
              <span className="inline-flex h-2.5 w-4 items-center rounded-[2px] border border-white/90 p-[1px]">
                <span className="h-full w-full rounded-[1px] bg-white" />
              </span>
            </span>
          </div>
        </div>

        <div className="relative -mt-6 flex flex-1 flex-col justify-between rounded-t-[24px] bg-white px-4 pt-4 pb-4">
          <div>
            <div className="text-center">
              <h3 className="truncate text-[19px] font-extrabold leading-tight text-[#111827]">
                {displayName}
              </h3>
              <p className="mt-0.5 truncate text-[11.5px] font-medium text-[#6B7280]">
                {displayCategory}
              </p>
              {description?.trim() ? (
                <p className="mt-1.5 line-clamp-2 text-[10.5px] leading-relaxed text-[#6B7280]">
                  {description.trim()}
                </p>
              ) : null}
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              <div
                className={cn(
                  "flex flex-col items-center justify-center gap-1.5 rounded-xl border border-[#F0F0F0] px-1 py-2.5 transition-colors",
                  hasWebsite ? "bg-[#FAFAFA]" : "bg-[#FAFAFA]/50 opacity-45"
                )}
              >
                <Globe className="h-5 w-5 text-[#F97316]" />
                <span className="text-[10px] font-semibold text-[#1F2937]">
                  Website
                </span>
              </div>

              <div
                className={cn(
                  "flex flex-col items-center justify-center gap-1 rounded-xl border border-[#F0F0F0] px-1 py-2.5 transition-colors",
                  hasGoogle ? "bg-[#FAFAFA]" : "bg-[#FAFAFA]/50 opacity-45"
                )}
              >
                <span className="text-[18px] font-black leading-none text-[#111827]">
                  G
                </span>
                <span className="text-center text-[9.5px] font-semibold leading-tight text-[#1F2937]">
                  Google
                  <br />
                  Reviews
                </span>
              </div>

              <div
                className={cn(
                  "flex flex-col items-center justify-center gap-1.5 rounded-xl border border-[#F0F0F0] px-1 py-2.5 transition-colors",
                  hasFeedback ? "bg-[#FAFAFA]" : "bg-[#FAFAFA]/50 opacity-45"
                )}
              >
                <MessageSquare className="h-5 w-5 text-[#F97316]" />
                <span className="text-[10px] font-semibold text-[#1F2937]">
                  Feedback
                </span>
              </div>

              <div
                className={cn(
                  "flex flex-col items-center justify-center gap-1.5 rounded-xl border border-[#F0F0F0] px-1 py-2.5 transition-colors",
                  hasWhatsapp ? "bg-[#FAFAFA]" : "bg-[#FAFAFA]/50 opacity-45"
                )}
              >
                <MessageCircle className="h-5 w-5 text-[#22C55E]" />
                <span className="text-[10px] font-semibold text-[#1F2937]">
                  WhatsApp
                </span>
              </div>

              <div
                className={cn(
                  "flex flex-col items-center justify-center gap-1.5 rounded-xl border border-[#F0F0F0] px-1 py-2.5 transition-colors",
                  hasCall ? "bg-[#FAFAFA]" : "bg-[#FAFAFA]/50 opacity-45"
                )}
              >
                <PhoneCall className="h-5 w-5 text-[#111827]" />
                <span className="text-[10px] font-semibold text-[#1F2937]">
                  Call
                </span>
              </div>

              <div
                className={cn(
                  "flex flex-col items-center justify-center gap-1.5 rounded-xl border border-[#F0F0F0] px-1 py-2.5 transition-colors",
                  hasLocation ? "bg-[#FAFAFA]" : "bg-[#FAFAFA]/50 opacity-45"
                )}
              >
                <MapPin className="h-5 w-5 text-[#EF4444]" />
                <span className="text-[10px] font-semibold text-[#1F2937]">
                  Location
                </span>
              </div>
            </div>

            {activeSocials.length > 0 ? (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                {activeSocials.map(({ key, label }) => (
                  <span
                    key={key}
                    className="inline-flex h-6 min-w-6 items-center justify-center rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-2 text-[9.5px] font-bold text-[#EA580C]"
                  >
                    {label}
                  </span>
                ))}
              </div>
            ) : null}
          </div>

          <div
            className={cn(
              "mt-4 flex h-10 w-full items-center justify-center rounded-full text-[12.5px] font-bold text-white shadow-[0_6px_14px_rgba(249,115,22,0.3)] transition-colors",
              hasFeedback ? "bg-[#F97316]" : "bg-[#FDBA74]"
            )}
          >
            Leave Your Feedback
          </div>
        </div>
      </div>
    </div>
  );
}
