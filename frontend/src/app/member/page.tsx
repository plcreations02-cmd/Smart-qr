/* eslint-disable @next/next/no-img-element */
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  CalendarCheck,
  Check,
  ChevronDown,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Gift,
  Globe,
  Home,
  ListChecks,
  Loader2,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  Pencil,
  QrCode,
  Settings,
  Share2,
  Wallet,
  X,
} from "lucide-react";
import { PlLogo } from "@/components/brand/pl-logo";
import { ChangePasswordCard } from "@/components/auth/change-password-card";
import { QrCodeMatrix } from "@/components/member/qr-code-matrix";
import { PhonePreview } from "@/components/member/phone-preview";
import { BusinessProfileEditor } from "@/components/member/business-profile-editor";
import { MemberFeedbackPanel } from "@/components/member/member-feedback-panel";
import { MemberPaymentPanel } from "@/components/member/member-payment-panel";
import { MemberReferralPanel } from "@/components/member/member-referral-panel";
import { MemberWalletPanel } from "@/components/member/member-wallet-panel";
import { QrContentSelector } from "@/components/member/qr-content-selector";
import { clearAuthSession, getAuthSession } from "@/lib/auth";
import {
  downloadQrFile,
  formatShortDateTime,
  generateMyQr,
  getInitials,
  getMyBusinessSites,
  getMyFeedback,
  getMyProfile,
  getMyQr,
  type MemberBusinessSite,
  type MemberProfile,
  type MemberQrCode,
} from "@/lib/member-api";
import { cn } from "@/lib/utils";

const MEMBER_NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: Home },
  { id: "business-profile", label: "Business Profile", icon: Briefcase },
  { id: "payment", label: "Payment", icon: CreditCard },
  { id: "qr-content", label: "QR Content", icon: ListChecks },
  { id: "generate-qr", label: "Generate QR", icon: QrCode },
  { id: "my-qr-codes", label: "My QR Codes", icon: QrCode },
  { id: "wallet", label: "Wallet", icon: Wallet },
  { id: "refer-earn", label: "Refer & Earn", icon: Gift },
  { id: "feedbacks", label: "Feedbacks", icon: MessageSquare },
  { id: "settings", label: "Settings", icon: Settings },
] as const;

type NavTabId = (typeof MEMBER_NAV_ITEMS)[number]["id"];

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function buildPublicPath(qr: MemberQrCode | null): string {
  if (!qr) {
    return "";
  }
  return `/q/${encodeURIComponent(qr.uniqueCode)}`;
}

function resolveFullPublicUrl(qr: MemberQrCode | null): string {
  if (!qr) {
    return "";
  }
  if (qr.publicUrl?.trim()) {
    return qr.publicUrl.trim();
  }
  if (typeof window !== "undefined") {
    return `${window.location.origin}/q/${encodeURIComponent(qr.uniqueCode)}`;
  }
  return `/q/${encodeURIComponent(qr.uniqueCode)}`;
}

interface LifecycleBadge {
  label: string;
  className: string;
}

function getLifecycleBadges(
  applicationStatus: string | undefined,
  qrConfigConfirmed: boolean,
  qrCode: MemberQrCode | null
): LifecycleBadge[] {
  const badges: LifecycleBadge[] = [
    { label: "Account Created", className: "bg-[#F3F4F6] text-[#374151]" },
  ];

  if (applicationStatus === "APPROVED") {
    badges.push({
      label: "Payment Approved",
      className: "bg-[#DCFCE7] text-[#15803D]",
    });
    if (qrConfigConfirmed) {
      badges.push({
        label: "QR Ready",
        className: "bg-[#DCFCE7] text-[#15803D]",
      });
      if (qrCode) {
        badges.push({
          label: "Download Available",
          className: "bg-[#E0F2FE] text-[#0369A1]",
        });
      }
    } else {
      badges.push({
        label: "QR Configuration Pending",
        className: "bg-[#FEF3C7] text-[#B45309]",
      });
    }
  } else if (applicationStatus === "PAYMENT_SUBMITTED") {
    badges.push({
      label: "Payment Submitted",
      className: "bg-[#FFF7ED] text-[#EA580C]",
    });
    badges.push({
      label: "Awaiting Admin Verification",
      className: "bg-[#FEF3C7] text-[#B45309]",
    });
  } else if (applicationStatus === "REJECTED") {
    badges.push({
      label: "Payment Rejected",
      className: "bg-[#FEE2E2] text-[#B91C1C]",
    });
  } else {
    badges.push({
      label: "Payment Pending",
      className: "bg-[#FEF3C7] text-[#B45309]",
    });
  }

  return badges;
}

export default function MemberPortalDashboardPage() {
  const router = useRouter();
  const [activeNav, setActiveNav] = useState<NavTabId>("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [qrCode, setQrCode] = useState<MemberQrCode | null>(null);
  const [businessSites, setBusinessSites] = useState<MemberBusinessSite[]>([]);
  const [feedbackCount, setFeedbackCount] = useState<number | null>(null);
  const [qrImageUrl, setQrImageUrl] = useState<string | null>(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [generatingQr, setGeneratingQr] = useState(false);
  const [downloadingFormat, setDownloadingFormat] = useState<"png" | "pdf" | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [actionMessage, setActionMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadQrPreviewBlob = useCallback(async () => {
    setQrLoading(true);
    try {
      const blob = await downloadQrFile("png");
      const nextUrl = URL.createObjectURL(blob);
      setQrImageUrl((prev) => {
        if (prev) {
          URL.revokeObjectURL(prev);
        }
        return nextUrl;
      });
    } catch {
      // Keep fallback matrix if PNG preview cannot be fetched right now.
    } finally {
      setQrLoading(false);
    }
  }, []);

  const refreshProfileAndQr = useCallback(async () => {
    const session = getAuthSession();
    if (!session || session.user.role !== "MEMBER") {
      return;
    }

    const [fetchedProfile, fetchedQr] = await Promise.all([
      getMyProfile(session.accessToken),
      getMyQr(session.accessToken),
    ]);

    setProfile(fetchedProfile);
    setQrCode(fetchedQr);

    if (fetchedQr) {
      await loadQrPreviewBlob();
    }
  }, [loadQrPreviewBlob]);

  useEffect(() => {
    let active = true;

    async function hydrate() {
      const session = getAuthSession();
      if (!session || session.user.role !== "MEMBER") {
        if (active) {
          setIsAuthenticated(false);
          router.replace("/login");
        }
        return;
      }

      if (active) {
        setIsAuthenticated(true);
        setIsCheckingAuth(false);
      }

      try {
        const [fetchedProfile, fetchedQr] = await Promise.all([
          getMyProfile(session.accessToken),
          getMyQr(session.accessToken),
        ]);

        if (!active) {
          return;
        }

        setProfile(fetchedProfile);
        setQrCode(fetchedQr);
        if (Array.isArray(fetchedProfile.businessSites) && fetchedProfile.businessSites.length > 0) {
          setBusinessSites(fetchedProfile.businessSites);
        } else {
          try {
            const sites = await getMyBusinessSites(session.accessToken);
            if (active) {
              setBusinessSites(sites);
            }
          } catch {
            // Optional endpoint; leave empty if unavailable.
          }
        }

        try {
          const feedbackSummary = await getMyFeedback({ page: 1, limit: 1 });
          if (active) {
            setFeedbackCount(feedbackSummary.summary.totalCount);
          }
        } catch {
          // Leave feedbackCount null if feedback endpoint is temporarily unavailable.
        }

        if (fetchedQr) {
          await loadQrPreviewBlob();
        }
      } catch (error) {
        if (!active) {
          return;
        }
        const message =
          error instanceof Error
            ? error.message
            : "Unable to load your member data right now.";
        setActionMessage({ type: "error", text: message });
      }
    }

    void hydrate();

    return () => {
      active = false;
    };
  }, [loadQrPreviewBlob, router]);

  useEffect(() => {
    return () => {
      if (qrImageUrl) {
        URL.revokeObjectURL(qrImageUrl);
      }
    };
  }, [qrImageUrl]);

  if (isCheckingAuth || !isAuthenticated || !profile) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-[#FAF9F7]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-7 w-7 animate-spin text-[#F97316]" />
          {actionMessage?.type === "error" ? (
            <p className="text-[13px] font-medium text-[#B91C1C]">
              {actionMessage.text}
            </p>
          ) : null}
        </div>
      </div>
    );
  }

  const applicationStatus = profile.applicationStatus ?? "PENDING_PAYMENT";
  const isApproved = applicationStatus === "APPROVED";
  const isQrConfigConfirmed = Boolean(profile.qrConfigConfirmed);
  const isQrUnlocked = isApproved && isQrConfigConfirmed;
  const lifecycleBadges = getLifecycleBadges(
    applicationStatus,
    isQrConfigConfirmed,
    qrCode
  );

  async function handleGenerateQr() {
    setActionMessage(null);
    if (!isQrUnlocked) {
      setActionMessage({
        type: "error",
        text: !isApproved
          ? "Complete payment and wait for admin approval before generating your QR."
          : "Confirm your QR content selection first to unlock QR generation.",
      });
      return;
    }

    setGeneratingQr(true);
    try {
      const generated = await generateMyQr();
      setQrCode(generated);
      await loadQrPreviewBlob();
      setActionMessage({
        type: "success",
        text: "Permanent Smart QR generated and ready to download.",
      });
    } catch (error) {
      setActionMessage({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Could not generate QR code. Please try again.",
      });
    } finally {
      setGeneratingQr(false);
    }
  }

  async function handleDownload(format: "png" | "pdf") {
    setActionMessage(null);
    if (!isQrUnlocked) {
      setActionMessage({
        type: "error",
        text: !isApproved
          ? "QR download unlocks after payment approval."
          : "Confirm your QR content selection first to unlock downloads.",
      });
      return;
    }

    if (!qrCode) {
      setActionMessage({
        type: "error",
        text: "Generate your permanent QR code first before downloading.",
      });
      return;
    }

    setDownloadingFormat(format);
    try {
      const blob = await downloadQrFile(format);
      const safeName = (profile?.businessName || "smart-qr")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      triggerBlobDownload(blob, `${safeName || "smart-qr"}-${qrCode.uniqueCode}.${format}`);
    } catch (error) {
      setActionMessage({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : `Failed to download ${format.toUpperCase()} file.`,
      });
    } finally {
      setDownloadingFormat(null);
    }
  }

  async function handleShareLink() {
    setActionMessage(null);
    const linkToCopy = resolveFullPublicUrl(qrCode);

    if (!linkToCopy) {
      setActionMessage({
        type: "error",
        text: "Generate your permanent QR code first to share its link.",
      });
      return;
    }

    try {
      await navigator.clipboard.writeText(linkToCopy);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setActionMessage({
        type: "error",
        text: `Copy failed. Permanent link: ${linkToCopy}`,
      });
    }
  }

  function handleLogout() {
    clearAuthSession();
    router.push("/login");
  }

  const displayBusinessName = profile.businessName || "My Business";
  const displayCategory = profile.category || "Business";
  const displayInitials = getInitials(displayBusinessName);
  const displayLastUpdated = formatShortDateTime(profile.updatedAt);
  const displayScanCount = qrCode?.scanCount ?? 0;
  const displayQrStatus = !isApproved
    ? "Locked (Payment)"
    : !isQrConfigConfirmed
      ? "Config Pending"
      : qrCode
        ? qrCode.isActive
          ? "Active"
          : "Inactive"
        : "Ready to Generate";
  const isQrBadgeGreen = displayQrStatus === "Active";
  const cardThumbnailSrc = profile.logoUrl?.trim() || null;

  return (
    <div className="min-h-screen w-full bg-[#FAF9F7] flex">
      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Member Portal Menu">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-[264px] max-w-[82vw] flex-col justify-between overflow-y-auto bg-white px-3.5 py-5 shadow-2xl">
            <div>
              <div className="flex items-center justify-between gap-2 px-1.5">
                <PlLogo variant="sidebar" />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#EAE6E0] text-[#4B5563] hover:bg-[#FFF7ED]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-5 mb-2.5 px-3 text-[11px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
                MEMBER PORTAL
              </div>
              <nav className="space-y-1" aria-label="Member Portal Mobile Navigation">
                {MEMBER_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeNav === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveNav(item.id);
                        setActionMessage(null);
                        setMobileMenuOpen(false);
                      }}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13.5px] font-semibold transition-all",
                        isActive
                          ? "bg-[#F97316] text-white shadow-[0_6px_14px_rgba(249,115,22,0.25)]"
                          : "text-[#374151] hover:bg-[#FFF7ED] hover:text-[#111827]"
                      )}
                    >
                      <Icon className={cn("h-4 w-4", isActive ? "text-white" : "text-[#4B5563]")} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <div className="mt-4 border-t border-[#F3F0EC] pt-3">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13.5px] font-semibold text-[#374151] transition-colors hover:bg-[#FFF7ED] hover:text-[#EA580C]"
              >
                <LogOut className="h-4 w-4 text-[#4B5563]" />
                <span>Logout</span>
              </button>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[220px] shrink-0 flex-col justify-between overflow-y-auto border-r border-[#F1EDE8] bg-white px-3.5 py-5 lg:flex">
        <div>
          <div className="px-1.5">
            <PlLogo variant="sidebar" />
          </div>

          <div className="mt-6 mb-2.5 px-3 text-[11px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
            MEMBER PORTAL
          </div>

          <nav className="space-y-1" aria-label="Member Portal Navigation">
            {MEMBER_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveNav(item.id);
                    setActionMessage(null);
                  }}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13.5px] font-semibold transition-all",
                    isActive
                      ? "bg-[#F97316] text-white shadow-[0_6px_14px_rgba(249,115,22,0.25)]"
                      : "text-[#374151] hover:bg-[#FFF7ED] hover:text-[#111827]"
                  )}
                >
                  <Icon className={cn("h-4 w-4", isActive ? "text-white" : "text-[#4B5563]")} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="mt-4 border-t border-[#F3F0EC] pt-3">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13.5px] font-semibold text-[#374151] transition-colors hover:bg-[#FFF7ED] hover:text-[#EA580C]"
          >
            <LogOut className="h-4 w-4 text-[#4B5563]" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <main className="relative min-w-0 flex-1 overflow-x-hidden px-3.5 py-4 sm:px-6 sm:py-5 lg:px-8">
        <div className="relative z-10 mx-auto max-w-[1280px]">
          <header className="flex flex-wrap items-start justify-between gap-3 sm:items-center sm:gap-4">
            <div className="flex min-w-0 flex-1 items-start gap-2.5">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#EAE6E0] bg-white text-[#1F2937] shadow-sm hover:bg-[#FFF7ED] lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="break-words text-[18px] font-extrabold tracking-tight text-[#111827] sm:text-[22px]">
                  Welcome back, {displayBusinessName} 👋
                </h1>
                <p className="mt-0.5 text-[12px] text-[#6B7280] sm:text-[13px]">
                  Manage your business profile, payment status, QR content and downloads.
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  {lifecycleBadges.map((badge) => (
                    <span
                      key={badge.label}
                      className={cn(
                        "inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                        badge.className
                      )}
                    >
                      {badge.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-3.5">
              <button
                type="button"
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#1F2937] shadow-[0_2px_8px_rgba(17,24,39,0.03)] ring-1 ring-[#F1EDE8] transition-colors hover:bg-[#FFF7ED] sm:h-10 sm:w-10"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#F97316] ring-2 ring-white sm:right-2.5" />
              </button>

              <button
                type="button"
                onClick={() => setActiveNav("business-profile")}
                className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-1 transition-colors hover:bg-white sm:pr-2"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F97316] text-[13px] font-bold text-white shadow-sm">
                  {displayInitials}
                </span>
                <span className="hidden text-left leading-tight sm:block">
                  <span className="block max-w-[140px] truncate text-[13px] font-bold text-[#111827]">
                    {displayBusinessName}
                  </span>
                  <span className="block text-[11px] text-[#6B7280]">
                    Member
                  </span>
                </span>
                <ChevronDown className="hidden h-4 w-4 text-[#6B7280] sm:block" />
              </button>
            </div>
          </header>

          {actionMessage ? (
            <div
              role="status"
              className={cn(
                "mt-4 flex items-center gap-2.5 rounded-xl border px-4 py-2.5 text-[13px] font-medium",
                actionMessage.type === "success"
                  ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]"
                  : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
              )}
            >
              {actionMessage.type === "success" ? (
                <Check className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{actionMessage.text}</span>
            </div>
          ) : null}

          {activeNav === "business-profile" ? (
            <BusinessProfileEditor
              profile={profile}
              isAuthenticated={true}
              onProfileSaved={(updated) => setProfile(updated)}
            />
          ) : activeNav === "payment" ? (
            <MemberPaymentPanel
              profile={profile}
              onPaymentSubmitted={() => {
                void refreshProfileAndQr();
              }}
            />
          ) : activeNav === "qr-content" ? (
            <QrContentSelector
              profile={profile}
              onEditProfile={() => setActiveNav("business-profile")}
              onConfigConfirmed={(selectedFields, confirmedAt) => {
                setProfile((prev) =>
                  prev
                    ? {
                        ...prev,
                        qrSelectedFields: selectedFields,
                        qrConfigConfirmed: true,
                        qrConfigConfirmedAt: confirmedAt,
                      }
                    : prev
                );
              }}
            />
          ) : activeNav === "generate-qr" || activeNav === "my-qr-codes" ? (
            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.15fr_0.85fr]">
              <section className="rounded-[22px] border border-[#F1EDE8] bg-white p-6 shadow-[0_6px_24px_rgba(17,24,39,0.035)]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3F4F6] pb-4">
                  <div>
                    <h2 className="text-[18px] font-extrabold text-[#111827]">
                      Permanent Smart QR
                    </h2>
                    <p className="mt-0.5 text-[13px] text-[#6B7280]">
                      One permanent QR code linked to your live business profile.
                    </p>
                  </div>
                  <span
                    className={cn(
                      "rounded-full px-3 py-1 text-[12px] font-bold",
                      isQrBadgeGreen
                        ? "bg-[#DCFCE7] text-[#15803D]"
                        : "bg-[#FEF3C7] text-[#B45309]"
                    )}
                  >
                    {displayQrStatus}
                  </span>
                </div>

                {!isQrUnlocked ? (
                  <div className="mt-6 flex flex-col items-center rounded-2xl border border-dashed border-[#FDBA74] bg-[#FFFBF7] px-6 py-10 text-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF3E8] text-[#F97316]">
                      <Lock className="h-7 w-7" />
                    </div>
                    <h3 className="mt-4 text-[16px] font-bold text-[#111827]">
                      {!isApproved
                        ? "QR Generation Locked Until Payment Approval"
                        : "Confirm Your QR Content to Unlock"}
                    </h3>
                    <p className="mt-1.5 max-w-md text-[13px] text-[#6B7280]">
                      {!isApproved
                        ? "Submit your registration payment proof and wait for Super Admin approval to unlock QR generation and PNG/PDF downloads."
                        : "Review and confirm the 16 predefined business fields in QR Content to unlock your Permanent Smart QR and PNG/PDF downloads."}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveNav(!isApproved ? "payment" : "qr-content")
                      }
                      className="mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#F97316] px-6 text-[13.5px] font-bold text-white shadow-[0_6px_14px_rgba(249,115,22,0.28)] transition-colors hover:bg-[#EA580C]"
                    >
                      {!isApproved ? (
                        <>
                          <CreditCard className="h-4 w-4" />
                          <span>Go to Payment</span>
                        </>
                      ) : (
                        <>
                          <ListChecks className="h-4 w-4" />
                          <span>Configure &amp; Confirm QR Content</span>
                        </>
                      )}
                    </button>
                  </div>
                ) : !qrCode ? (
                  <div className="mt-6 flex flex-col items-center rounded-2xl border border-dashed border-[#FDBA74] bg-[#FFFBF7] px-6 py-10 text-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF3E8] text-[#F97316]">
                      <QrCode className="h-7 w-7" />
                    </div>
                    <h3 className="mt-4 text-[16px] font-bold text-[#111827]">
                      Ready to Generate Your Permanent QR
                    </h3>
                    <p className="mt-1.5 max-w-sm text-[13px] text-[#6B7280]">
                      Your payment is approved and QR content is confirmed. Generate your permanent Smart QR once and download it as PNG or PDF.
                    </p>
                    <button
                      type="button"
                      disabled={generatingQr}
                      onClick={() => void handleGenerateQr()}
                      className="mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#F97316] px-6 text-[13.5px] font-bold text-white shadow-[0_6px_14px_rgba(249,115,22,0.28)] transition-colors hover:bg-[#EA580C] disabled:opacity-65"
                    >
                      {generatingQr ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Generating...</span>
                        </>
                      ) : (
                        <>
                          <QrCode className="h-4 w-4" />
                          <span>Generate Permanent QR</span>
                        </>
                      )}
                    </button>
                  </div>
                ) : (
                  <div className="mt-5 space-y-5">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="rounded-xl border border-[#F1EDE8] bg-[#FAF9F7] p-4">
                        <div className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#6B7280]">
                          Unique Code
                        </div>
                        <div className="mt-1 font-mono text-[15px] font-bold text-[#111827]">
                          {qrCode.uniqueCode}
                        </div>
                      </div>

                      <div className="rounded-xl border border-[#F1EDE8] bg-[#FAF9F7] p-4">
                        <div className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#6B7280]">
                          Total Scans
                        </div>
                        <div className="mt-1 text-[22px] font-extrabold leading-none text-[#111827]">
                          {displayScanCount}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#F1EDE8] bg-[#FFFBF7] p-4">
                      <div className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#6B7280]">
                        Permanent Public URL
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <code className="min-w-0 flex-1 truncate rounded-lg border border-[#F1EDE8] bg-white px-3 py-2 text-[12.5px] font-medium text-[#EA580C]">
                          {resolveFullPublicUrl(qrCode)}
                        </code>
                        <button
                          type="button"
                          onClick={() => void handleShareLink()}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] font-semibold text-[#111827] transition-colors hover:border-[#F97316]/50 hover:bg-[#FFF7ED]"
                        >
                          {copiedLink ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-[#15803D]" />
                              <span className="text-[#15803D]">Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5 text-[#F97316]" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                        <Link
                          href={buildPublicPath(qrCode)}
                          target="_blank"
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#F97316] px-3 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#EA580C]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          <span>Open</span>
                        </Link>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-3 pt-1">
                      <button
                        type="button"
                        disabled={downloadingFormat !== null}
                        onClick={() => void handleDownload("png")}
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#F97316] px-5 text-[13px] font-semibold text-white shadow-[0_6px_14px_rgba(249,115,22,0.28)] transition-colors hover:bg-[#EA580C] disabled:opacity-65"
                      >
                        {downloadingFormat === "png" ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Download className="h-4 w-4" />
                        )}
                        <span>Download QR (PNG)</span>
                      </button>

                      <button
                        type="button"
                        disabled={downloadingFormat !== null}
                        onClick={() => void handleDownload("pdf")}
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-5 text-[13px] font-semibold text-[#111827] transition-colors hover:border-[#F97316]/50 hover:bg-[#FFFBF7] disabled:opacity-65"
                      >
                        {downloadingFormat === "pdf" ? (
                          <Loader2 className="h-4 w-4 animate-spin text-[#F97316]" />
                        ) : (
                          <Download className="h-4 w-4 text-[#F97316]" />
                        )}
                        <span>Download QR (PDF)</span>
                      </button>
                    </div>
                  </div>
                )}
              </section>

              <section className="flex flex-col items-center justify-center rounded-[22px] border border-[#F1EDE8] bg-white p-6 shadow-[0_6px_24px_rgba(17,24,39,0.035)]">
                <div className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#EA580C]">
                  QR Preview
                </div>
                <div className="mt-4 flex h-[220px] w-[220px] items-center justify-center rounded-2xl border border-[#F1EDE8] bg-white p-4 shadow-sm">
                  {qrLoading ? (
                    <Loader2 className="h-8 w-8 animate-spin text-[#F97316]" />
                  ) : qrImageUrl && isQrUnlocked ? (
                    <img
                      src={qrImageUrl}
                      alt={`${displayBusinessName} Permanent Smart QR`}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <div className={cn(!isQrUnlocked && "opacity-35")}>
                      <QrCodeMatrix />
                    </div>
                  )}
                </div>
                <p className="mt-4 text-center text-[12.5px] text-[#6B7280]">
                  {displayBusinessName} • {displayCategory}
                </p>
              </section>
            </div>
          ) : activeNav === "wallet" ? (
            <MemberWalletPanel onOpenReferrals={() => setActiveNav("refer-earn")} />
          ) : activeNav === "refer-earn" ? (
            <MemberReferralPanel />
          ) : activeNav === "feedbacks" ? (
            <MemberFeedbackPanel
              isAuthenticated={true}
              onTotalCountChange={setFeedbackCount}
            />
          ) : activeNav === "settings" ? (
            <div className="mt-6 space-y-6">
              <section className="rounded-[22px] border border-[#F1EDE8] bg-white p-6 shadow-[0_6px_24px_rgba(17,24,39,0.035)]">
                <div className="max-w-lg">
                  <h2 className="text-[18px] font-extrabold text-[#111827]">
                    Portal Settings
                  </h2>
                  <p className="mt-1.5 text-[13.5px] text-[#6B7280]">
                    Update your editable business contact details and feedback visibility anytime from Business Profile.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveNav("business-profile")}
                    className="mt-4 inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#F97316] px-5 text-[13px] font-semibold text-white shadow-[0_6px_14px_rgba(249,115,22,0.28)] transition-colors hover:bg-[#EA580C]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Go to Business Profile</span>
                  </button>
                </div>
              </section>

              <ChangePasswordCard
                title="Change Password"
                description="Enter your current password to set a new password. Your session stays signed in automatically."
              />
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 items-stretch gap-5 xl:grid-cols-[265px_1fr_260px]">
              <section className="flex flex-col justify-between overflow-hidden rounded-[22px] border border-[#FBE7D3] bg-gradient-to-b from-[#FFF3E6] via-[#FFF6EC] to-[#FFF9F2] shadow-[0_6px_24px_rgba(17,24,39,0.03)]">
                <div className="p-5 pb-2">
                  <h2 className="text-[22px] font-extrabold leading-tight tracking-tight text-[#EA580C]">
                    Your Business QR
                  </h2>
                  <p className="mt-2 text-[13px] font-medium leading-[1.5] text-[#374151]">
                    Complete payment, select your QR fields, then generate and share your Smart QR.
                  </p>
                </div>

                <div className="mt-2 w-full">
                  <img
                    src="/images/member-3d-hero.jpg"
                    alt="Your Business QR"
                    className="-scale-x-100 h-auto w-full object-cover object-bottom"
                    style={{
                      maskImage:
                        "linear-gradient(to bottom, transparent 0%, black 14%, black 100%)",
                      WebkitMaskImage:
                        "linear-gradient(to bottom, transparent 0%, black 14%, black 100%)",
                    }}
                  />
                </div>
              </section>

              <div className="flex flex-col gap-5">
                <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="flex items-center gap-3 rounded-[18px] border border-[#F1EDE8] bg-white p-4 shadow-[0_4px_18px_rgba(17,24,39,0.035)]">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFF3E8] text-[#F97316]">
                      <QrCode className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-[12px] font-medium text-[#4B5563]">
                        My QR Code
                      </div>
                      <span
                        className={cn(
                          "mt-1 inline-flex rounded-md px-2.5 py-0.5 text-[11.5px] font-bold",
                          isQrBadgeGreen
                            ? "bg-[#DCFCE7] text-[#15803D]"
                            : "bg-[#FEF3C7] text-[#B45309]"
                        )}
                      >
                        {displayQrStatus}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 rounded-[18px] border border-[#F1EDE8] bg-white p-4 shadow-[0_4px_18px_rgba(17,24,39,0.035)]">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFF3E8] text-[#F97316]">
                      <BarChart3 className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-[12px] font-medium text-[#4B5563]">
                        Total Scans
                      </div>
                      <div className="mt-0.5 text-[24px] font-extrabold leading-tight text-[#111827]">
                        {displayScanCount}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 rounded-[18px] border border-[#F1EDE8] bg-white p-4 shadow-[0_4px_18px_rgba(17,24,39,0.035)]">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFF3E8] text-[#F97316]">
                      <MessageSquare className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-[12px] font-medium text-[#4B5563]">
                        Total Feedback
                      </div>
                      <div className="mt-0.5 text-[24px] font-extrabold leading-tight text-[#111827]">
                        {feedbackCount !== null ? feedbackCount : "—"}
                      </div>
                    </div>
                  </div>
                </section>

                <div className="grid flex-1 grid-cols-1 gap-5 md:grid-cols-[0.92fr_1.08fr]">
                  <section className="flex flex-col justify-between rounded-[20px] border border-[#F1EDE8] bg-white p-5 shadow-[0_4px_18px_rgba(17,24,39,0.035)]">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-[15.5px] font-bold text-[#111827]">
                        My QR Code
                      </h2>
                      {qrCode ? (
                        <Link
                          href={buildPublicPath(qrCode)}
                          target="_blank"
                          className="text-[11.5px] font-semibold text-[#EA580C] hover:underline"
                        >
                          Open /q/{qrCode.uniqueCode}
                        </Link>
                      ) : null}
                    </div>

                    <div className="my-3 flex min-h-[156px] items-center justify-center">
                      {qrLoading ? (
                        <Loader2 className="h-7 w-7 animate-spin text-[#F97316]" />
                      ) : qrImageUrl && isQrUnlocked ? (
                        <img
                          src={qrImageUrl}
                          alt={`${displayBusinessName} Smart QR Code`}
                          className="h-[156px] w-[156px] rounded-xl object-contain"
                        />
                      ) : (
                        <div className={cn(!isQrUnlocked && "opacity-35")}>
                          <QrCodeMatrix />
                        </div>
                      )}
                    </div>

                    <div className="space-y-2.5">
                      {!isApproved ? (
                        <button
                          type="button"
                          onClick={() => setActiveNav("payment")}
                          className="flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#F97316] px-4 text-[13px] font-semibold text-white shadow-[0_6px_14px_rgba(249,115,22,0.28)] transition-colors hover:bg-[#EA580C]"
                        >
                          <CreditCard className="h-4 w-4" />
                          <span>Complete Payment</span>
                        </button>
                      ) : !isQrConfigConfirmed ? (
                        <button
                          type="button"
                          onClick={() => setActiveNav("qr-content")}
                          className="flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#F97316] px-4 text-[13px] font-semibold text-white shadow-[0_6px_14px_rgba(249,115,22,0.28)] transition-colors hover:bg-[#EA580C]"
                        >
                          <ListChecks className="h-4 w-4" />
                          <span>Configure QR Content</span>
                        </button>
                      ) : !qrCode ? (
                        <button
                          type="button"
                          disabled={generatingQr}
                          onClick={() => void handleGenerateQr()}
                          className="flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#F97316] px-4 text-[13px] font-semibold text-white shadow-[0_6px_14px_rgba(249,115,22,0.28)] transition-colors hover:bg-[#EA580C] disabled:opacity-65"
                        >
                          {generatingQr ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <QrCode className="h-4 w-4" />
                          )}
                          <span>Generate Permanent QR</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={downloadingFormat !== null}
                          onClick={() => void handleDownload("png")}
                          className="flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#F97316] px-4 text-[13px] font-semibold text-white shadow-[0_6px_14px_rgba(249,115,22,0.28)] transition-colors hover:bg-[#EA580C] disabled:opacity-65"
                        >
                          {downloadingFormat === "png" ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Download className="h-4 w-4" />
                          )}
                          <span>Download QR (PNG)</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={downloadingFormat !== null || !isQrUnlocked || !qrCode}
                        onClick={() => void handleDownload("pdf")}
                        className="flex h-10 w-full items-center justify-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-4 text-[13px] font-semibold text-[#111827] transition-colors hover:border-[#F97316]/50 hover:bg-[#FFFBF7] disabled:opacity-50"
                      >
                        {downloadingFormat === "pdf" ? (
                          <Loader2 className="h-4 w-4 animate-spin text-[#F97316]" />
                        ) : (
                          <Download className="h-4 w-4 text-[#F97316]" />
                        )}
                        <span>Download QR (PDF)</span>
                      </button>

                      <button
                        type="button"
                        disabled={!qrCode}
                        onClick={() => void handleShareLink()}
                        className="flex h-10 w-full items-center justify-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-4 text-[13px] font-semibold text-[#111827] transition-colors hover:border-[#F97316]/50 hover:bg-[#FFFBF7] disabled:opacity-50"
                      >
                        {copiedLink ? (
                          <>
                            <Check className="h-4 w-4 text-[#15803D]" />
                            <span className="text-[#15803D]">Copied!</span>
                          </>
                        ) : (
                          <>
                            <Share2 className="h-4 w-4 text-[#F97316]" />
                            <span>Share QR Link</span>
                          </>
                        )}
                      </button>
                    </div>
                  </section>

                  <section className="flex flex-col justify-between rounded-[20px] border border-[#F1EDE8] bg-white p-5 shadow-[0_4px_18px_rgba(17,24,39,0.035)]">
                    <div>
                      <h2 className="text-[15.5px] font-bold text-[#111827]">
                        Business Profile
                      </h2>

                      <div className="mt-3.5 flex items-center justify-between gap-2.5">
                        <div className="flex min-w-0 items-center gap-3">
                          {cardThumbnailSrc ? (
                            <img
                              src={cardThumbnailSrc}
                              alt={displayBusinessName}
                              className="h-11 w-14 shrink-0 rounded-xl object-cover"
                            />
                          ) : (
                            <div className="flex h-11 w-14 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#F97316] to-[#FB923C] text-[14px] font-extrabold text-white">
                              {displayInitials}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="truncate text-[15px] font-bold text-[#111827]">
                              {displayBusinessName}
                            </div>
                            <div className="truncate text-[12px] text-[#6B7280]">
                              {displayCategory}
                            </div>
                          </div>
                        </div>
                        <span
                          className={cn(
                            "shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-bold",
                            isApproved
                              ? "bg-[#DCFCE7] text-[#15803D]"
                              : "bg-[#FEF3C7] text-[#B45309]"
                          )}
                        >
                          {isApproved ? "Approved" : "Pending"}
                        </span>
                      </div>

                      <div className="mt-4 space-y-3 border-t border-[#F3F4F6] pt-4">
                        <div className="flex items-start gap-2.5">
                          <Globe className="mt-0.5 h-4 w-4 shrink-0 text-[#374151]" />
                          <div className="min-w-0">
                            <div className="text-[12px] font-bold text-[#111827]">Website</div>
                            {profile.websiteUrl?.trim() ? (
                              <a
                                href={profile.websiteUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="block truncate text-[12px] font-medium text-[#EA580C] hover:underline"
                              >
                                {profile.websiteUrl}
                              </a>
                            ) : (
                              <div className="text-[12px] text-[#9CA3AF]">Not added yet</div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-start gap-2.5">
                          <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center text-[14px] font-black leading-none text-[#111827]">
                            G
                          </span>
                          <div className="min-w-0">
                            <div className="text-[12px] font-bold text-[#111827]">
                              Google Reviews
                            </div>
                            {profile.googleReviewUrl?.trim() ? (
                              <a
                                href={profile.googleReviewUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="block truncate text-[12px] font-medium text-[#EA580C] hover:underline"
                              >
                                {profile.googleReviewUrl}
                              </a>
                            ) : (
                              <div className="text-[12px] text-[#9CA3AF]">Not added yet</div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-start gap-2.5">
                          <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-[#374151]" />
                          <div className="min-w-0">
                            <div className="text-[12px] font-bold text-[#111827]">
                              Feedback Form
                            </div>
                            <div className="text-[12px] font-medium text-[#4B5563]">
                              {profile.feedbackEnabled ? "Enabled" : "Disabled"}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-start gap-2.5">
                          <CalendarCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#374151]" />
                          <div className="min-w-0">
                            <div className="text-[12px] font-bold text-[#111827]">
                              Last Updated
                            </div>
                            <div className="text-[12px] font-medium text-[#4B5563]">
                              {displayLastUpdated}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveNav("business-profile")}
                      className="mt-5 flex h-10 w-full items-center justify-center gap-2 rounded-full border border-[#FDBA74] bg-white px-4 text-[13px] font-semibold text-[#EA580C] transition-colors hover:bg-[#FFF7ED]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit Business Profile</span>
                    </button>
                  </section>
                </div>
              </div>

              <section className="flex items-center justify-center">
                <PhonePreview
                  businessName={displayBusinessName}
                  category={displayCategory}
                  logoUrl={profile.logoUrl}
                  description={profile.description}
                  websiteUrl={profile.websiteUrl}
                  googleReviewUrl={profile.googleReviewUrl}
                  feedbackUrl={profile.feedbackUrl}
                  whatsappNumber={profile.whatsappNumber}
                  contactPhone={profile.contactPhone}
                  locationUrl={profile.locationUrl}
                  socialLinks={profile.socialLinks}
                  feedbackEnabled={profile.feedbackEnabled}
                />
              </section>

              {businessSites.length > 0 ? (
                <section className="col-span-full rounded-[22px] border border-[#F1EDE8] bg-white p-5 shadow-[0_6px_24px_rgba(17,24,39,0.035)]">
                  <div className="mb-3 flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-[#F97316]" />
                    <h2 className="text-[16px] font-extrabold text-[#111827]">
                      Additional Business Sites ({businessSites.length})
                    </h2>
                  </div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                    {businessSites.map((site) => {
                      const siteCode = site.qrCode?.uniqueCode ?? site.uniqueCode;
                      return (
                        <div
                          key={site.id}
                          className="flex flex-col justify-between rounded-2xl border border-[#F1EDE8] bg-[#FAF9F7] p-4"
                        >
                          <div>
                            <div className="flex items-center gap-3">
                              {site.logoUrl ? (
                                <img
                                  src={site.logoUrl}
                                  alt={site.businessName}
                                  className="h-10 w-10 rounded-xl border border-[#E5E7EB] bg-white object-contain p-0.5"
                                />
                              ) : (
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF3E8] text-[13px] font-extrabold text-[#EA580C]">
                                  {getInitials(site.businessName)}
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="truncate text-[14px] font-bold text-[#111827]">
                                  {site.businessName}
                                </div>
                                <div className="truncate text-[11.5px] text-[#6B7280]">
                                  {site.category || "Business"} •{" "}
                                  {site.qrTheme || "MODERN_BUSINESS"}
                                </div>
                              </div>
                            </div>
                          </div>
                          {siteCode ? (
                            <Link
                              href={`/q/${encodeURIComponent(siteCode)}`}
                              target="_blank"
                              className="mt-3 inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-[#FDBA74] bg-white px-3.5 text-[12px] font-bold text-[#EA580C] transition-colors hover:bg-[#FFF7ED]"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              <span>Open /q/{siteCode}</span>
                            </Link>
                          ) : (
                            <div className="mt-3 text-[11.5px] text-[#9CA3AF]">
                              QR code pending generation
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              ) : null}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
