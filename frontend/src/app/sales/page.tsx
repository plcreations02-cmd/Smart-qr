"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  Eye,
  FileEdit,
  FileText,
  Home,
  Loader2,
  LogOut,
  Menu,
  Plus,
  Save,
  Search,
  Settings,
  UserPlus,
  Users,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { PlLogo } from "@/components/brand/pl-logo";
import { ChangePasswordCard } from "@/components/auth/change-password-card";
import { BusinessAssetUpload } from "@/components/sales/business-asset-upload";
import { QrThemeSelector } from "@/components/sales/qr-theme-selector";
import { SalesDraftsPanel } from "@/components/sales/sales-drafts-panel";
import { SalesWalletPanel } from "@/components/sales/sales-wallet-panel";
import { QR_THEME_OPTIONS, type QrThemeKey } from "@/components/qr/qr-theme-landing";
import { clearAuthSession, getAuthSession } from "@/lib/auth";
import { getInitials, type ChangeRequestItem } from "@/lib/member-api";
import {
  createSalesBusinessSite,
  createSalesMember,
  decideSalesChangeRequest,
  getSalesChangeRequests,
  getSalesMembers,
  getSalesStats,
  type SalesMemberListItem,
  type SalesStatsResponse,
} from "@/lib/sales-api";
import {
  convertSalesLead,
  createSalesLead,
  fromDateTimeLocalValue,
  getShortLeadId,
  toDateTimeLocalValue,
  updateSalesLead,
  type SalesLeadItem,
} from "@/lib/sales-leads-api";
import { cn } from "@/lib/utils";

type SalesNavId =
  | "dashboard"
  | "add-member"
  | "my-drafts"
  | "my-members"
  | "change-requests"
  | "wallet"
  | "settings";

const SALES_NAV_ITEMS: ReadonlyArray<{
  id: SalesNavId;
  label: string;
  icon: typeof Home;
}> = [
  { id: "dashboard", label: "Dashboard", icon: Home },
  { id: "add-member", label: "Add Member", icon: UserPlus },
  { id: "my-drafts", label: "My Drafts", icon: FileText },
  { id: "my-members", label: "My Members", icon: Users },
  { id: "change-requests", label: "Change Requests", icon: FileEdit },
  { id: "wallet", label: "Wallet", icon: Wallet },
  { id: "settings", label: "Settings", icon: Settings },
];

const INPUT_CLASS =
  "mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] outline-none transition-colors focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15";

const TEXTAREA_CLASS =
  "mt-1.5 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] outline-none transition-colors focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15";

function StatusPill({
  value,
  kind,
}: {
  value?: string | null;
  kind: "registration" | "payment" | "request";
}) {
  const normalized = (value ?? "").toUpperCase();
  let label = value || (kind === "payment" ? "Pending" : "Pending");
  let cls = "bg-[#FEF3C7] text-[#B45309]";

  if (normalized === "APPROVED" || normalized === "VERIFIED") {
    cls = "bg-[#DCFCE7] text-[#15803D]";
    label = normalized === "VERIFIED" ? "Approved" : "Approved";
  } else if (normalized === "REJECTED") {
    cls = "bg-[#FEE2E2] text-[#B91C1C]";
    label = "Rejected";
  } else if (normalized === "PAYMENT_SUBMITTED") {
    cls = "bg-[#FFF7ED] text-[#EA580C]";
    label = "Payment Submitted";
  } else if (normalized === "PENDING_PAYMENT") {
    label = "Pending";
  }

  return (
    <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold", cls)}>
      {label}
    </span>
  );
}

function formatDate(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

interface AddMemberFormState {
  ownerName: string;
  username: string;
  email: string;
  password: string;
  mobile: string;
  whatsappNumber: string;
  businessName: string;
  category: string;
  address: string;
  locationUrl: string;
  description: string;
  websiteUrl: string;
  googleReviewUrl: string;
  instagram: string;
  facebook: string;
  youtube: string;
  openingHours: string;
  productsServices: string;
  logoUrl: string;
  bannerUrl: string;
  qrTheme: QrThemeKey;
  feedbackEnabled: boolean;
  referralCode: string;
  notes: string;
  reasonForPostponing: string;
  followUpAt: string;
}

const INITIAL_MEMBER_FORM: AddMemberFormState = {
  ownerName: "",
  username: "",
  email: "",
  password: "",
  mobile: "",
  whatsappNumber: "",
  businessName: "",
  category: "",
  address: "",
  locationUrl: "",
  description: "",
  websiteUrl: "",
  googleReviewUrl: "",
  instagram: "",
  facebook: "",
  youtube: "",
  openingHours: "",
  productsServices: "",
  logoUrl: "",
  bannerUrl: "",
  qrTheme: "MODERN_BUSINESS",
  feedbackEnabled: true,
  referralCode: "",
  notes: "",
  reasonForPostponing: "",
  followUpAt: "",
};

interface SiteFormState {
  businessName: string;
  category: string;
  address: string;
  locationUrl: string;
  description: string;
  websiteUrl: string;
  googleReviewUrl: string;
  contactPhone: string;
  whatsappNumber: string;
  instagram: string;
  facebook: string;
  youtube: string;
  openingHours: string;
  productsServices: string;
  logoUrl: string;
  bannerUrl: string;
  qrTheme: QrThemeKey;
  feedbackEnabled: boolean;
}

const INITIAL_SITE_FORM: SiteFormState = {
  businessName: "",
  category: "",
  address: "",
  locationUrl: "",
  description: "",
  websiteUrl: "",
  googleReviewUrl: "",
  contactPhone: "",
  whatsappNumber: "",
  instagram: "",
  facebook: "",
  youtube: "",
  openingHours: "",
  productsServices: "",
  logoUrl: "",
  bannerUrl: "",
  qrTheme: "MODERN_BUSINESS",
  feedbackEnabled: true,
};

export default function SalesPortalPage() {
  const router = useRouter();
  const [activeNav, setActiveNav] = useState<SalesNavId>("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [userName, setUserName] = useState("Sales Executive");
  const [userEmail, setUserEmail] = useState("");

  const [stats, setStats] = useState<SalesStatsResponse | null>(null);
  const [members, setMembers] = useState<SalesMemberListItem[]>([]);
  const [membersSearch, setMembersSearch] = useState("");
  const [membersLoading, setMembersLoading] = useState(false);
  const [changeRequests, setChangeRequests] = useState<ChangeRequestItem[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [memberForm, setMemberForm] = useState<AddMemberFormState>(INITIAL_MEMBER_FORM);
  const [isCreatingMember, setIsCreatingMember] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [convertingLeadId, setConvertingLeadId] = useState<string | null>(null);
  const [convertingLeadLabel, setConvertingLeadLabel] = useState<string | null>(null);
  const [draftsRefreshKey, setDraftsRefreshKey] = useState(0);
  const [activeDraftsCount, setActiveDraftsCount] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const [viewMember, setViewMember] = useState<SalesMemberListItem | null>(null);
  const [siteTargetMember, setSiteTargetMember] = useState<SalesMemberListItem | null>(null);
  const [siteForm, setSiteForm] = useState<SiteFormState>(INITIAL_SITE_FORM);
  const [isCreatingSite, setIsCreatingSite] = useState(false);
  const [decidingRequestId, setDecidingRequestId] = useState<string | null>(null);

  const loadDashboardData = useCallback(async () => {
    setMembersLoading(true);
    setRequestsLoading(true);
    const [statsRes, membersRes, requestsRes] = await Promise.allSettled([
      getSalesStats(),
      getSalesMembers(),
      getSalesChangeRequests(),
    ]);
    if (statsRes.status === "fulfilled") {
      setStats(statsRes.value);
    }
    if (membersRes.status === "fulfilled") {
      setMembers(membersRes.value);
    }
    if (requestsRes.status === "fulfilled") {
      setChangeRequests(requestsRes.value);
    }
    setMembersLoading(false);
    setRequestsLoading(false);
  }, []);

  useEffect(() => {
    const session = getAuthSession();
    if (!session || session.user.role !== "SALES_EXECUTIVE") {
      setIsAuthorized(false);
      router.replace("/login");
      return;
    }

    setIsAuthorized(true);
    setIsCheckingAuth(false);
    setUserName(session.user.fullName || session.user.name || "Sales Executive");
    setUserEmail(session.user.email);
    void loadDashboardData();
  }, [loadDashboardData, router]);

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 4500);
  }

  function handleStartConvertDraft(lead: SalesLeadItem) {
    const allowedThemes = new Set<string>(QR_THEME_OPTIONS.map((t) => t.key));
    const theme: QrThemeKey = allowedThemes.has(String(lead.qrTheme ?? ""))
      ? (lead.qrTheme as QrThemeKey)
      : "MODERN_BUSINESS";

    setMemberForm({
      ownerName: lead.ownerName ?? "",
      username: lead.username ?? "",
      email: lead.email ?? "",
      password: "",
      mobile: lead.mobile ?? "",
      whatsappNumber: lead.whatsappNumber ?? "",
      businessName: lead.businessName ?? "",
      category: lead.category ?? "",
      address: lead.address ?? "",
      locationUrl: lead.locationUrl ?? "",
      description: lead.description ?? "",
      websiteUrl: lead.websiteUrl ?? "",
      googleReviewUrl: lead.googleReviewUrl ?? "",
      instagram: lead.instagram ?? "",
      facebook: lead.facebook ?? "",
      youtube: lead.youtube ?? "",
      openingHours: lead.openingHours ?? "",
      productsServices: lead.productsServices ?? "",
      logoUrl: lead.logoUrl ?? "",
      bannerUrl: lead.bannerUrl ?? "",
      qrTheme: theme,
      feedbackEnabled: lead.feedbackEnabled ?? true,
      referralCode: lead.referralCode ?? "",
      notes: lead.notes ?? "",
      reasonForPostponing: lead.reasonForPostponing ?? "",
      followUpAt: toDateTimeLocalValue(lead.followUpAt),
    });
    setConvertingLeadId(lead.id);
    setConvertingLeadLabel(getShortLeadId(lead));
    setBanner(null);
    setActiveNav("add-member");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSaveDraft() {
    setBanner(null);
    const hasAnyIdentifier = Boolean(
      memberForm.businessName.trim() ||
        memberForm.ownerName.trim() ||
        memberForm.mobile.trim() ||
        memberForm.whatsappNumber.trim() ||
        memberForm.email.trim()
    );
    if (!hasAnyIdentifier) {
      setBanner({
        type: "error",
        text: "Enter at least a Business Name, Owner Name, Phone, or Email before saving a draft.",
      });
      return;
    }

    setIsSavingDraft(true);
    try {
      const payload = {
        ownerName: memberForm.ownerName.trim() || undefined,
        username: memberForm.username.trim() || undefined,
        email: memberForm.email.trim() || undefined,
        mobile: memberForm.mobile.trim() || undefined,
        whatsappNumber: memberForm.whatsappNumber.trim() || undefined,
        businessName: memberForm.businessName.trim() || undefined,
        category: memberForm.category.trim() || undefined,
        address: memberForm.address.trim() || undefined,
        locationUrl: memberForm.locationUrl.trim() || undefined,
        description: memberForm.description.trim() || undefined,
        websiteUrl: memberForm.websiteUrl.trim() || undefined,
        googleReviewUrl: memberForm.googleReviewUrl.trim() || undefined,
        instagram: memberForm.instagram.trim() || undefined,
        facebook: memberForm.facebook.trim() || undefined,
        youtube: memberForm.youtube.trim() || undefined,
        openingHours: memberForm.openingHours.trim() || undefined,
        productsServices: memberForm.productsServices.trim() || undefined,
        logoUrl: memberForm.logoUrl.trim() || null,
        bannerUrl: memberForm.bannerUrl.trim() || null,
        qrTheme: memberForm.qrTheme,
        feedbackEnabled: memberForm.feedbackEnabled,
        referralCode: memberForm.referralCode.trim().toUpperCase() || undefined,
        notes: memberForm.notes.trim() || undefined,
        reasonForPostponing: memberForm.reasonForPostponing.trim() || undefined,
        followUpAt: fromDateTimeLocalValue(memberForm.followUpAt),
      };

      const saved = convertingLeadId
        ? await updateSalesLead(convertingLeadId, payload)
        : await createSalesLead({
            ...payload,
            status: payload.followUpAt || payload.reasonForPostponing ? "FOLLOW_UP_REQUIRED" : "NEW",
          });

      const shortId = getShortLeadId(saved);
      setMemberForm(INITIAL_MEMBER_FORM);
      setConvertingLeadId(null);
      setConvertingLeadLabel(null);
      setDraftsRefreshKey((k) => k + 1);
      const confirmationText = `Draft ${shortId} saved! You can view and follow up anytime in My Drafts.`;
      setBanner({ type: "success", text: confirmationText });
      showToast(confirmationText);
    } catch (error) {
      setBanner({
        type: "error",
        text: error instanceof Error ? error.message : "Failed to save draft.",
      });
    } finally {
      setIsSavingDraft(false);
    }
  }

  async function handleCreateMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBanner(null);

    if (!memberForm.ownerName.trim() || !memberForm.username.trim() || !memberForm.email.trim()) {
      setBanner({ type: "error", text: "Owner name, username, and email are required." });
      return;
    }
    if (memberForm.password.length < 6) {
      setBanner({ type: "error", text: "Password must be at least 6 characters." });
      return;
    }
    if (!memberForm.businessName.trim() || !memberForm.category.trim()) {
      setBanner({ type: "error", text: "Business name and category are required." });
      return;
    }

    setIsCreatingMember(true);
    try {
      const payload = {
        ownerName: memberForm.ownerName.trim(),
        username: memberForm.username.trim(),
        email: memberForm.email.trim(),
        password: memberForm.password,
        mobile: memberForm.mobile.trim() || undefined,
        contactPhone: memberForm.mobile.trim() || undefined,
        whatsappNumber: memberForm.whatsappNumber.trim() || undefined,
        businessName: memberForm.businessName.trim(),
        category: memberForm.category.trim(),
        address: memberForm.address.trim() || undefined,
        locationUrl: memberForm.locationUrl.trim() || undefined,
        description: memberForm.description.trim() || undefined,
        websiteUrl: memberForm.websiteUrl.trim() || undefined,
        googleReviewUrl: memberForm.googleReviewUrl.trim() || undefined,
        openingHours: memberForm.openingHours.trim() || undefined,
        productsServices: memberForm.productsServices.trim() || undefined,
        socialLinks: {
          instagram: memberForm.instagram.trim() || null,
          facebook: memberForm.facebook.trim() || null,
          youtube: memberForm.youtube.trim() || null,
        },
        logoUrl: memberForm.logoUrl.trim() || null,
        bannerUrl: memberForm.bannerUrl.trim() || null,
        qrTheme: memberForm.qrTheme,
        feedbackEnabled: memberForm.feedbackEnabled,
        referralCode: memberForm.referralCode.trim().toUpperCase() || undefined,
      };

      const wasDraft = Boolean(convertingLeadId);
      if (convertingLeadId) {
        await convertSalesLead(convertingLeadId, payload);
      } else {
        await createSalesMember(payload);
      }

      setMemberForm(INITIAL_MEMBER_FORM);
      setConvertingLeadId(null);
      setConvertingLeadLabel(null);
      setDraftsRefreshKey((k) => k + 1);
      const msg = wasDraft
        ? "Draft converted and member registered successfully! Visible under My Members."
        : "Member registered successfully! They are now visible under My Members.";
      setBanner({ type: "success", text: msg });
      showToast(msg);
      await loadDashboardData();
      setActiveNav("my-members");
    } catch (error) {
      setBanner({
        type: "error",
        text: error instanceof Error ? error.message : "Failed to register member.",
      });
    } finally {
      setIsCreatingMember(false);
    }
  }

  async function handleCreateSite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!siteTargetMember) return;
    setBanner(null);

    if (!siteForm.businessName.trim() || !siteForm.category.trim()) {
      setBanner({ type: "error", text: "Business name and category are required for the new site." });
      return;
    }

    setIsCreatingSite(true);
    try {
      await createSalesBusinessSite(siteTargetMember.id, {
        businessName: siteForm.businessName.trim(),
        category: siteForm.category.trim(),
        address: siteForm.address.trim() || undefined,
        locationUrl: siteForm.locationUrl.trim() || undefined,
        description: siteForm.description.trim() || undefined,
        websiteUrl: siteForm.websiteUrl.trim() || undefined,
        googleReviewUrl: siteForm.googleReviewUrl.trim() || undefined,
        contactPhone: siteForm.contactPhone.trim() || undefined,
        whatsappNumber: siteForm.whatsappNumber.trim() || undefined,
        openingHours: siteForm.openingHours.trim() || undefined,
        productsServices: siteForm.productsServices.trim() || undefined,
        socialLinks: {
          instagram: siteForm.instagram.trim() || null,
          facebook: siteForm.facebook.trim() || null,
          youtube: siteForm.youtube.trim() || null,
        },
        logoUrl: siteForm.logoUrl.trim() || null,
        bannerUrl: siteForm.bannerUrl.trim() || null,
        qrTheme: siteForm.qrTheme,
        feedbackEnabled: siteForm.feedbackEnabled,
      });
      setSiteTargetMember(null);
      setSiteForm(INITIAL_SITE_FORM);
      setBanner({
        type: "success",
        text: "Additional business site created with its own theme and permanent QR URL!",
      });
      await loadDashboardData();
    } catch (error) {
      setBanner({
        type: "error",
        text: error instanceof Error ? error.message : "Failed to create business site.",
      });
    } finally {
      setIsCreatingSite(false);
    }
  }

  async function handleRequestDecision(id: string, decision: "APPROVED" | "REJECTED") {
    setDecidingRequestId(id);
    setBanner(null);
    try {
      await decideSalesChangeRequest(id, { decision });
      setBanner({
        type: "success",
        text: `Change request ${decision === "APPROVED" ? "approved" : "rejected"}.`,
      });
      const updated = await getSalesChangeRequests();
      setChangeRequests(updated);
    } catch (error) {
      setBanner({
        type: "error",
        text: error instanceof Error ? error.message : "Failed to update change request.",
      });
    } finally {
      setDecidingRequestId(null);
    }
  }

  function handleLogout() {
    clearAuthSession();
    router.push("/login");
  }

  if (isCheckingAuth || !isAuthorized) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-[#FAF9F7]">
        <Loader2 className="h-7 w-7 animate-spin text-[#F97316]" />
      </div>
    );
  }

  const normalizedSearch = membersSearch.trim().toLowerCase();
  const filteredMembers = normalizedSearch
    ? members.filter((m) => {
        const name = m.businessName.toLowerCase();
        const owner = (m.ownerName ?? "").toLowerCase();
        const email = (m.email ?? m.user?.email ?? "").toLowerCase();
        const mobile = (m.mobile ?? "").toLowerCase();
        return (
          name.includes(normalizedSearch) ||
          owner.includes(normalizedSearch) ||
          email.includes(normalizedSearch) ||
          mobile.includes(normalizedSearch)
        );
      })
    : members;

  const pendingReqCount = changeRequests.filter(
    (r) => (r.status ?? "").toUpperCase() === "PENDING"
  ).length;

  const kpiCards = [
    {
      label: "Total Members",
      value: stats?.totalMembers ?? members.length,
      icon: Users,
      iconBg: "bg-[#FFF3E8] text-[#F97316]",
    },
    {
      label: "Pending Reg.",
      value:
        stats?.pendingRegistrations ??
        members.filter((m) =>
          ["PENDING", "PENDING_PAYMENT", "PAYMENT_SUBMITTED"].includes(
            (m.registrationStatus ?? m.applicationStatus ?? "").toUpperCase()
          )
        ).length,
      icon: Clock,
      iconBg: "bg-[#FEF3C7] text-[#B45309]",
    },
    {
      label: "Approved Reg.",
      value:
        stats?.approvedRegistrations ??
        members.filter(
          (m) =>
            (m.registrationStatus ?? m.applicationStatus ?? "").toUpperCase() ===
            "APPROVED"
        ).length,
      icon: CheckCircle2,
      iconBg: "bg-[#DCFCE7] text-[#15803D]",
    },
    {
      label: "Rejected Reg.",
      value:
        stats?.rejectedRegistrations ??
        members.filter(
          (m) =>
            (m.registrationStatus ?? m.applicationStatus ?? "").toUpperCase() ===
            "REJECTED"
        ).length,
      icon: XCircle,
      iconBg: "bg-[#FEE2E2] text-[#B91C1C]",
    },
    {
      label: "Payment Pending",
      value:
        stats?.paymentPending ??
        members.filter(
          (m) =>
            (m.paymentStatus ?? m.latestPayment?.status ?? "PENDING").toUpperCase() ===
            "PENDING"
        ).length,
      icon: CreditCard,
      iconBg: "bg-[#FFF7ED] text-[#EA580C]",
    },
    {
      label: "Payment Approved",
      value:
        stats?.paymentApproved ??
        members.filter((m) =>
          ["VERIFIED", "APPROVED"].includes(
            (m.paymentStatus ?? m.latestPayment?.status ?? "").toUpperCase()
          )
        ).length,
      icon: CheckCircle2,
      iconBg: "bg-[#DCFCE7] text-[#15803D]",
    },
    {
      label: "Business Profiles",
      value:
        stats?.totalBusinessProfiles ??
        members.reduce((sum, m) => sum + 1 + (m.businessSites?.length ?? 0), 0),
      icon: Building2,
      iconBg: "bg-[#EFF6FF] text-[#1D4ED8]",
    },
  ];

  return (
    <div className="flex min-h-screen w-full bg-[#FAF9F7]">
      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Sales Portal Menu">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-[264px] max-w-[82vw] flex-col justify-between overflow-y-auto bg-[#111827] px-3.5 py-5 text-white shadow-2xl">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1 rounded-xl bg-white px-2 py-2">
                  <PlLogo variant="sidebar" />
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 text-[#D1D5DB] hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-5 mb-2.5 px-3 text-[11px] font-bold uppercase tracking-[0.06em] text-[#9CA3AF]">
                SALES PORTAL
              </div>
              <nav className="space-y-1" aria-label="Sales Executive Mobile Navigation">
                {SALES_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeNav === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveNav(item.id);
                        setBanner(null);
                        setMobileMenuOpen(false);
                      }}
                      className={cn(
                        "flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-[13.5px] font-semibold transition-all",
                        isActive
                          ? "bg-[#F97316] text-white shadow-[0_6px_14px_rgba(249,115,22,0.3)]"
                          : "text-[#D1D5DB] hover:bg-white/10 hover:text-white"
                      )}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4" />
                        <span>{item.label}</span>
                      </span>
                      {item.id === "change-requests" && pendingReqCount > 0 ? (
                        <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-bold">
                          {pendingReqCount}
                        </span>
                      ) : item.id === "my-drafts" && activeDraftsCount > 0 ? (
                        <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-bold">
                          {activeDraftsCount}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </nav>
            </div>
            <div className="mt-4 border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13.5px] font-semibold text-[#D1D5DB] transition-colors hover:bg-white/10 hover:text-[#FDBA74]"
              >
                <LogOut className="h-4 w-4" />
                <span>Logout</span>
              </button>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[224px] shrink-0 flex-col justify-between overflow-y-auto border-r border-[#F1EDE8] bg-[#111827] px-3.5 py-5 text-white lg:flex">
        <div>
          <div className="rounded-xl bg-white px-2 py-2">
            <PlLogo variant="sidebar" />
          </div>

          <div className="mt-6 mb-2.5 px-3 text-[11px] font-bold uppercase tracking-[0.06em] text-[#9CA3AF]">
            SALES PORTAL
          </div>

          <nav className="space-y-1" aria-label="Sales Executive Navigation">
            {SALES_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveNav(item.id);
                    setBanner(null);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-[13.5px] font-semibold transition-all",
                    isActive
                      ? "bg-[#F97316] text-white shadow-[0_6px_14px_rgba(249,115,22,0.3)]"
                      : "text-[#D1D5DB] hover:bg-white/10 hover:text-white"
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === "change-requests" && pendingReqCount > 0 ? (
                    <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-bold">
                      {pendingReqCount}
                    </span>
                  ) : item.id === "my-drafts" && activeDraftsCount > 0 ? (
                    <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-bold">
                      {activeDraftsCount}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="mt-4 border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13.5px] font-semibold text-[#D1D5DB] transition-colors hover:bg-white/10 hover:text-[#FDBA74]"
          >
            <LogOut className="h-4 w-4" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-x-hidden px-3.5 py-4 sm:px-6 sm:py-5 lg:px-8">
        <div className="mx-auto max-w-[1320px]">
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
                  Welcome, {userName}
                </h1>
                <p className="mt-0.5 text-[12px] text-[#6B7280] sm:text-[13px]">
                  Onboard businesses, manage QR themes, additional sites, and member change requests.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2.5 rounded-full border border-[#F1EDE8] bg-white py-1 pl-1 pr-1 shadow-sm sm:pr-3.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F97316] text-[12.5px] font-bold text-white">
                {getInitials(userName)}
              </span>
              <div className="hidden leading-tight sm:block">
                <div className="text-[12.5px] font-bold text-[#111827]">{userName}</div>
                <div className="text-[11px] text-[#6B7280]">{userEmail || "Sales Executive"}</div>
              </div>
            </div>
          </header>

          {banner ? (
            <div
              role="status"
              className={cn(
                "mt-4 flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-[13px] font-medium",
                banner.type === "success"
                  ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]"
                  : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
              )}
            >
              <span className="flex items-center gap-2">
                {banner.type === "success" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                {banner.text}
              </span>
              <button
                type="button"
                onClick={() => setBanner(null)}
                aria-label="Dismiss notification"
                className="opacity-70 hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : null}

          {activeNav === "dashboard" ? (
            <div className="mt-6 space-y-6">
              <section className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
                {kpiCards.map((kpi) => {
                  const Icon = kpi.icon;
                  return (
                    <div
                      key={kpi.label}
                      className="flex items-center gap-3 rounded-[18px] border border-[#F1EDE8] bg-white p-4 shadow-[0_4px_18px_rgba(17,24,39,0.035)]"
                    >
                      <div
                        className={cn(
                          "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                          kpi.iconBg
                        )}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="text-[11.5px] font-medium text-[#6B7280]">
                          {kpi.label}
                        </div>
                        <div className="mt-0.5 text-[22px] font-extrabold leading-tight text-[#111827]">
                          {kpi.value}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </section>

              <section className="rounded-[20px] border border-[#F1EDE8] bg-white p-5 shadow-[0_4px_18px_rgba(17,24,39,0.035)]">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[16px] font-bold text-[#111827]">
                    Recent Registrations
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveNav("my-members")}
                    className="text-[13px] font-semibold text-[#F97316] hover:text-[#EA580C]"
                  >
                    View All &rarr;
                  </button>
                </div>

                {membersLoading ? (
                  <div className="flex justify-center py-10">
                    <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
                  </div>
                ) : members.length === 0 ? (
                  <div className="py-10 text-center">
                    <p className="text-[13.5px] text-[#6B7280]">
                      No members assigned yet. Add your first member to get started.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveNav("add-member")}
                      className="mt-3 inline-flex h-10 items-center gap-1.5 rounded-full bg-[#F97316] px-5 text-[13px] font-bold text-white hover:bg-[#EA580C]"
                    >
                      <UserPlus className="h-4 w-4" />
                      Add Member
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[680px] text-left text-[13px]">
                      <thead className="border-b border-[#F1EDE8] bg-[#FAF9F7] text-[11.5px] font-semibold uppercase tracking-wide text-[#6B7280]">
                        <tr>
                          <th className="px-4 py-3">Business</th>
                          <th className="px-4 py-3">Owner</th>
                          <th className="px-4 py-3">Registration</th>
                          <th className="px-4 py-3">Payment</th>
                          <th className="px-4 py-3">Theme</th>
                          <th className="px-4 py-3">Created</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F3F4F6]">
                        {members.slice(0, 8).map((member) => (
                          <tr key={member.id} className="hover:bg-[#FFFBF7]">
                            <td className="px-4 py-3 font-semibold text-[#111827]">
                              {member.businessName}
                              <div className="text-[11.5px] font-normal text-[#6B7280]">
                                {member.category || "—"}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-[#374151]">
                              {member.ownerName || "—"}
                              <div className="text-[11.5px] text-[#6B7280]">
                                {member.email || member.user?.email || "—"}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <StatusPill
                                value={member.registrationStatus ?? member.applicationStatus}
                                kind="registration"
                              />
                            </td>
                            <td className="px-4 py-3">
                              <StatusPill
                                value={member.paymentStatus ?? member.latestPayment?.status}
                                kind="payment"
                              />
                            </td>
                            <td className="px-4 py-3 text-[12px] font-medium text-[#4B5563]">
                              {member.qrTheme || "MODERN_BUSINESS"}
                            </td>
                            <td className="px-4 py-3 text-[12px] text-[#6B7280]">
                              {formatDate(member.createdAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          ) : activeNav === "add-member" ? (
            <form
              onSubmit={handleCreateMember}
              noValidate
              className="mt-6 space-y-6 rounded-[22px] border border-[#F1EDE8] bg-white p-6 shadow-[0_6px_24px_rgba(17,24,39,0.035)]"
            >
              <div className="border-b border-[#F3F4F6] pb-4">
                <h2 className="text-[18px] font-extrabold text-[#111827]">
                  {convertingLeadId ? "Complete Draft Registration" : "Add New Member"}
                </h2>
                <p className="mt-0.5 text-[13px] text-[#6B7280]">
                  Create a member account with business details, Logo &amp; Banner images, and a Smart QR theme — or save partial details as a draft to follow up later.
                </p>
              </div>

              {convertingLeadId ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FED7AA] bg-[#FFF7ED] px-4 py-3 text-[13px] text-[#C2410C]">
                  <span className="flex items-center gap-2 font-semibold">
                    <FileText className="h-4 w-4 shrink-0" />
                    Converting Draft{" "}
                    <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[11.5px] font-bold text-[#111827]">
                      {convertingLeadLabel || convertingLeadId}
                    </span>
                    — Fill missing required fields (e.g. password) and click Complete Registration.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setConvertingLeadId(null);
                      setConvertingLeadLabel(null);
                      setMemberForm(INITIAL_MEMBER_FORM);
                    }}
                    className="rounded-lg bg-white px-3 py-1 text-[12px] font-bold text-[#EA580C] ring-1 ring-[#FDBA74] hover:bg-[#FFEDD5]"
                  >
                    Cancel Draft
                  </button>
                </div>
              ) : null}

              <section>
                <h3 className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#EA580C]">
                  Account &amp; Owner Details
                </h3>
                <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#374151]">
                      Owner Name <span className="text-[#EF4444]">*</span>
                    </label>
                    <input
                      type="text"
                      value={memberForm.ownerName}
                      onChange={(e) => setMemberForm((p) => ({ ...p, ownerName: e.target.value }))}
                      placeholder="Full name"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#374151]">
                      Username <span className="text-[#EF4444]">*</span>
                    </label>
                    <input
                      type="text"
                      value={memberForm.username}
                      onChange={(e) => setMemberForm((p) => ({ ...p, username: e.target.value }))}
                      placeholder="e.g. anbucafe"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#374151]">
                      Email Address <span className="text-[#EF4444]">*</span>
                    </label>
                    <input
                      type="email"
                      value={memberForm.email}
                      onChange={(e) => setMemberForm((p) => ({ ...p, email: e.target.value }))}
                      placeholder="owner@business.com"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#374151]">
                      Password <span className="text-[#EF4444]">*</span>
                    </label>
                    <input
                      type="password"
                      value={memberForm.password}
                      onChange={(e) => setMemberForm((p) => ({ ...p, password: e.target.value }))}
                      placeholder="Minimum 6 characters"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#374151]">
                      Contact / Mobile Number
                    </label>
                    <input
                      type="tel"
                      value={memberForm.mobile}
                      onChange={(e) => setMemberForm((p) => ({ ...p, mobile: e.target.value }))}
                      placeholder="+91 98765 43210"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#374151]">
                      WhatsApp Number
                    </label>
                    <input
                      type="tel"
                      value={memberForm.whatsappNumber}
                      onChange={(e) =>
                        setMemberForm((p) => ({ ...p, whatsappNumber: e.target.value }))
                      }
                      placeholder="+91 98765 43210"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[12.5px] font-semibold text-[#374151]">
                      Referral Code{" "}
                      <span className="font-normal text-[#6B7280]">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      value={memberForm.referralCode}
                      onChange={(e) =>
                        setMemberForm((p) => ({
                          ...p,
                          referralCode: e.target.value.toUpperCase(),
                        }))
                      }
                      placeholder="Enter referring member's code to attribute referral"
                      className={cn(INPUT_CLASS, "font-mono uppercase placeholder:font-sans placeholder:normal-case")}
                    />
                  </div>
                </div>
              </section>

              <section className="border-t border-[#F3F4F6] pt-5">
                <h3 className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#EA580C]">
                  Business Branding (Logo &amp; Banner)
                </h3>
                <div className="mt-3 grid grid-cols-1 gap-5 md:grid-cols-2">
                  <BusinessAssetUpload
                    label="Business Logo"
                    helperText="Square logo recommended (512×512)"
                    assetType="logo"
                    value={memberForm.logoUrl}
                    onChange={(url) => setMemberForm((p) => ({ ...p, logoUrl: url }))}
                  />
                  <BusinessAssetUpload
                    label="Business Banner"
                    helperText="Wide cover image recommended (1200×500)"
                    assetType="banner"
                    value={memberForm.bannerUrl}
                    onChange={(url) => setMemberForm((p) => ({ ...p, bannerUrl: url }))}
                  />
                </div>
              </section>

              <section className="border-t border-[#F3F4F6] pt-5">
                <h3 className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#EA580C]">
                  Business Details &amp; Links
                </h3>
                <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#374151]">
                      Business Name <span className="text-[#EF4444]">*</span>
                    </label>
                    <input
                      type="text"
                      value={memberForm.businessName}
                      onChange={(e) =>
                        setMemberForm((p) => ({ ...p, businessName: e.target.value }))
                      }
                      placeholder="e.g. Anbu Cafe"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#374151]">
                      Category <span className="text-[#EF4444]">*</span>
                    </label>
                    <input
                      type="text"
                      value={memberForm.category}
                      onChange={(e) => setMemberForm((p) => ({ ...p, category: e.target.value }))}
                      placeholder="e.g. Food & Beverages"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[12.5px] font-semibold text-[#374151]">
                      Description
                    </label>
                    <textarea
                      rows={3}
                      value={memberForm.description}
                      onChange={(e) =>
                        setMemberForm((p) => ({ ...p, description: e.target.value }))
                      }
                      placeholder="Short business description"
                      className={TEXTAREA_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#374151]">
                      Address
                    </label>
                    <input
                      type="text"
                      value={memberForm.address}
                      onChange={(e) => setMemberForm((p) => ({ ...p, address: e.target.value }))}
                      placeholder="Street, City, PIN"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#374151]">
                      Google Maps Link
                    </label>
                    <input
                      type="url"
                      value={memberForm.locationUrl}
                      onChange={(e) =>
                        setMemberForm((p) => ({ ...p, locationUrl: e.target.value }))
                      }
                      placeholder="https://maps.google.com/..."
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#374151]">
                      Website URL
                    </label>
                    <input
                      type="url"
                      value={memberForm.websiteUrl}
                      onChange={(e) => setMemberForm((p) => ({ ...p, websiteUrl: e.target.value }))}
                      placeholder="https://yourbusiness.com"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#374151]">
                      Google Reviews Link
                    </label>
                    <input
                      type="url"
                      value={memberForm.googleReviewUrl}
                      onChange={(e) =>
                        setMemberForm((p) => ({ ...p, googleReviewUrl: e.target.value }))
                      }
                      placeholder="https://g.page/..."
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#374151]">
                      Instagram
                    </label>
                    <input
                      type="url"
                      value={memberForm.instagram}
                      onChange={(e) => setMemberForm((p) => ({ ...p, instagram: e.target.value }))}
                      placeholder="https://instagram.com/..."
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#374151]">
                      Facebook
                    </label>
                    <input
                      type="url"
                      value={memberForm.facebook}
                      onChange={(e) => setMemberForm((p) => ({ ...p, facebook: e.target.value }))}
                      placeholder="https://facebook.com/..."
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#374151]">
                      YouTube
                    </label>
                    <input
                      type="url"
                      value={memberForm.youtube}
                      onChange={(e) => setMemberForm((p) => ({ ...p, youtube: e.target.value }))}
                      placeholder="https://youtube.com/@..."
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#374151]">
                      Opening Hours
                    </label>
                    <input
                      type="text"
                      value={memberForm.openingHours}
                      onChange={(e) =>
                        setMemberForm((p) => ({ ...p, openingHours: e.target.value }))
                      }
                      placeholder="Mon–Sat: 9:00 AM – 8:00 PM"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[12.5px] font-semibold text-[#374151]">
                      Products &amp; Services
                    </label>
                    <textarea
                      rows={3}
                      value={memberForm.productsServices}
                      onChange={(e) =>
                        setMemberForm((p) => ({ ...p, productsServices: e.target.value }))
                      }
                      placeholder="Key products or services"
                      className={TEXTAREA_CLASS}
                    />
                  </div>
                </div>
              </section>

              <section className="border-t border-[#F3F4F6] pt-5">
                <h3 className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#EA580C]">
                  Select QR Theme (6 Themes)
                </h3>
                <div className="mt-3">
                  <QrThemeSelector
                    value={memberForm.qrTheme}
                    onChange={(theme) => setMemberForm((p) => ({ ...p, qrTheme: theme }))}
                  />
                </div>
              </section>

              <section className="border-t border-[#F3F4F6] pt-5">
                <h3 className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#EA580C]">
                  Draft &amp; Follow-up Details (Optional)
                </h3>
                <p className="mt-1 text-[12.5px] text-[#6B7280]">
                  If the customer is not ready to register today, fill these optional notes and click <strong>Save as Draft</strong>.
                </p>
                <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#374151]">
                      Preferred Follow-up Date &amp; Time
                    </label>
                    <input
                      type="datetime-local"
                      value={memberForm.followUpAt}
                      onChange={(e) => setMemberForm((p) => ({ ...p, followUpAt: e.target.value }))}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#374151]">
                      Reason for Postponing
                    </label>
                    <input
                      type="text"
                      value={memberForm.reasonForPostponing}
                      onChange={(e) =>
                        setMemberForm((p) => ({ ...p, reasonForPostponing: e.target.value }))
                      }
                      placeholder="e.g. Owner unavailable, payment next Friday..."
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[12.5px] font-semibold text-[#374151]">
                      Requirements / Notes
                    </label>
                    <textarea
                      rows={2}
                      value={memberForm.notes}
                      onChange={(e) => setMemberForm((p) => ({ ...p, notes: e.target.value }))}
                      placeholder="Custom QR requirements, branch count, pricing discussed..."
                      className={TEXTAREA_CLASS}
                    />
                  </div>
                </div>
              </section>

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#F3F4F6] pt-5">
                <button
                  type="button"
                  onClick={() => void handleSaveDraft()}
                  disabled={isSavingDraft || isCreatingMember}
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-[#111827] bg-white px-6 text-[14px] font-bold text-[#111827] transition-colors hover:bg-[#111827] hover:text-white disabled:opacity-60"
                >
                  {isSavingDraft ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Saving Draft...</span>
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" />
                      <span>Save as Draft</span>
                    </>
                  )}
                </button>
                <button
                  type="submit"
                  disabled={isCreatingMember || isSavingDraft}
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-[#F97316] px-7 text-[14px] font-bold text-white shadow-[0_6px_14px_rgba(249,115,22,0.28)] hover:bg-[#EA580C] disabled:opacity-65"
                >
                  {isCreatingMember ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>{convertingLeadId ? "Converting..." : "Registering..."}</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-4 w-4" />
                      <span>Complete Registration</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : activeNav === "my-drafts" ? (
            <SalesDraftsPanel
              refreshKey={draftsRefreshKey}
              onCompleteRegistration={handleStartConvertDraft}
              onNewDraft={() => {
                setConvertingLeadId(null);
                setConvertingLeadLabel(null);
                setMemberForm(INITIAL_MEMBER_FORM);
                setActiveNav("add-member");
              }}
              onNotify={(nextBanner) => {
                setBanner(nextBanner);
                if (nextBanner.type === "success") {
                  showToast(nextBanner.text);
                }
              }}
              onCountChange={setActiveDraftsCount}
            />
          ) : activeNav === "my-members" ? (
            <div className="mt-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-[#F1EDE8] bg-white p-4 shadow-sm">
                <div className="relative w-full max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                  <input
                    type="search"
                    value={membersSearch}
                    onChange={(e) => setMembersSearch(e.target.value)}
                    placeholder="Search business, owner, email..."
                    className="h-9 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] pl-9 pr-3 text-[13px] outline-none focus:border-[#F97316] focus:bg-white"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setActiveNav("add-member")}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#F97316] px-4 text-[12.5px] font-bold text-white hover:bg-[#EA580C]"
                >
                  <Plus className="h-4 w-4" />
                  Add Member
                </button>
              </div>

              <div className="overflow-hidden rounded-[20px] border border-[#F1EDE8] bg-white shadow-sm">
                {membersLoading ? (
                  <div className="flex justify-center py-14">
                    <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
                  </div>
                ) : filteredMembers.length === 0 ? (
                  <div className="py-14 text-center text-[13.5px] text-[#6B7280]">
                    No matching members found.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[820px] text-left text-[13px]">
                      <thead className="border-b border-[#F1EDE8] bg-[#FAF9F7] text-[11.5px] font-semibold uppercase tracking-wide text-[#6B7280]">
                        <tr>
                          <th className="px-4 py-3">Business</th>
                          <th className="px-4 py-3">Owner</th>
                          <th className="px-4 py-3">Registration</th>
                          <th className="px-4 py-3">Payment</th>
                          <th className="px-4 py-3">Sites / QR</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F3F4F6]">
                        {filteredMembers.map((member) => (
                          <tr key={member.id} className="hover:bg-[#FFFBF7]">
                            <td className="px-4 py-3.5">
                              <div className="font-semibold text-[#111827]">
                                {member.businessName}
                              </div>
                              <div className="text-[11.5px] text-[#6B7280]">
                                {member.category || "—"} · {member.qrTheme || "MODERN_BUSINESS"}
                              </div>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="font-medium text-[#111827]">
                                {member.ownerName || "—"}
                              </div>
                              <div className="text-[11.5px] text-[#6B7280]">
                                {member.email || member.user?.email || "—"}
                              </div>
                            </td>
                            <td className="px-4 py-3.5">
                              <StatusPill
                                value={member.registrationStatus ?? member.applicationStatus}
                                kind="registration"
                              />
                            </td>
                            <td className="px-4 py-3.5">
                              <StatusPill
                                value={member.paymentStatus ?? member.latestPayment?.status}
                                kind="payment"
                              />
                            </td>
                            <td className="px-4 py-3.5 text-[12px] text-[#4B5563]">
                              {1 + (member.businessSites?.length ?? 0)} profile(s)
                            </td>
                            <td className="px-4 py-3.5 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setViewMember(member)}
                                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E5E0D8] bg-white px-2.5 text-[12px] font-semibold text-[#374151] hover:border-[#F97316] hover:text-[#EA580C]"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  Details
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSiteTargetMember(member);
                                    setSiteForm(INITIAL_SITE_FORM);
                                  }}
                                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#FFF7ED] px-2.5 text-[12px] font-semibold text-[#EA580C] hover:bg-[#FFEDD5]"
                                >
                                  <Building2 className="h-3.5 w-3.5" />
                                  Add Site
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : activeNav === "change-requests" ? (
            <section className="mt-6 rounded-[20px] border border-[#F1EDE8] bg-white p-5 shadow-sm">
              <div className="mb-4 border-b border-[#F3F4F6] pb-3">
                <h2 className="text-[17px] font-extrabold text-[#111827]">
                  Member Change Requests
                </h2>
                <p className="mt-0.5 text-[12.5px] text-[#6B7280]">
                  Review locked-field correction requests submitted by your assigned members.
                </p>
              </div>

              {requestsLoading ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
                </div>
              ) : changeRequests.length === 0 ? (
                <div className="py-12 text-center text-[13.5px] text-[#6B7280]">
                  No change requests from your members right now.
                </div>
              ) : (
                <div className="space-y-3">
                  {changeRequests.map((req) => {
                    const isPending = (req.status ?? "").toUpperCase() === "PENDING";
                    return (
                      <div
                        key={req.id}
                        className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-[#F1EDE8] bg-[#FAF9F7] p-4"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[14px] font-bold text-[#111827]">
                              {req.member?.businessName || "Member"}
                            </span>
                            <StatusPill value={req.status} kind="request" />
                            <span className="text-[11.5px] text-[#6B7280]">
                              {formatDate(req.createdAt)}
                            </span>
                          </div>
                          <div className="text-[12.5px] font-semibold text-[#EA580C]">
                            Field: {req.fieldName || req.requestedFields?.join(", ") || "Profile"}
                          </div>
                          {req.requestedValue ? (
                            <div className="text-[12.5px] text-[#374151]">
                              <strong>Requested value:</strong> {req.requestedValue}
                            </div>
                          ) : null}
                          <div className="text-[12.5px] text-[#6B7280]">
                            {req.reason || req.message || "No reason provided."}
                          </div>
                        </div>

                        {isPending ? (
                          <div className="flex shrink-0 items-center gap-2">
                            <button
                              type="button"
                              disabled={decidingRequestId === req.id}
                              onClick={() => void handleRequestDecision(req.id, "REJECTED")}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 text-[12px] font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] disabled:opacity-50"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Reject
                            </button>
                            <button
                              type="button"
                              disabled={decidingRequestId === req.id}
                              onClick={() => void handleRequestDecision(req.id, "APPROVED")}
                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#15803D] px-3 text-[12px] font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Approve
                            </button>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          ) : activeNav === "wallet" ? (
            <SalesWalletPanel />
          ) : (
            <div className="mt-6">
              <ChangePasswordCard />
            </div>
          )}
        </div>
      </main>

      {/* View Member Details Modal */}
      {viewMember ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[20px] border border-[#F1EDE8] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-[#F3F4F6] pb-3">
              <div>
                <h3 className="text-[17px] font-extrabold text-[#111827]">
                  {viewMember.businessName}
                </h3>
                <p className="text-[12.5px] text-[#6B7280]">
                  {viewMember.ownerName || "Owner"} · {viewMember.email || viewMember.user?.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewMember(null)}
                className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#FAF9F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 text-[13px] sm:grid-cols-2">
              <div>
                <span className="text-[#6B7280]">Category:</span>{" "}
                <strong className="text-[#111827]">{viewMember.category || "—"}</strong>
              </div>
              <div>
                <span className="text-[#6B7280]">QR Theme:</span>{" "}
                <strong className="text-[#111827]">{viewMember.qrTheme || "MODERN_BUSINESS"}</strong>
              </div>
              <div>
                <span className="text-[#6B7280]">Registration Status:</span>{" "}
                <StatusPill
                  value={viewMember.registrationStatus ?? viewMember.applicationStatus}
                  kind="registration"
                />
              </div>
              <div>
                <span className="text-[#6B7280]">Payment Status:</span>{" "}
                <StatusPill
                  value={viewMember.paymentStatus ?? viewMember.latestPayment?.status}
                  kind="payment"
                />
              </div>
              <div>
                <span className="text-[#6B7280]">Mobile:</span>{" "}
                <span className="text-[#111827]">{viewMember.mobile || "—"}</span>
              </div>
              <div>
                <span className="text-[#6B7280]">WhatsApp:</span>{" "}
                <span className="text-[#111827]">{viewMember.whatsappNumber || "—"}</span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-[#6B7280]">Address:</span>{" "}
                <span className="text-[#111827]">{viewMember.address || "—"}</span>
              </div>
            </div>

            {viewMember.qrCode?.uniqueCode ? (
              <div className="mt-4 flex items-center justify-between rounded-xl border border-[#F1EDE8] bg-[#FFFBF7] p-3 text-[12.5px]">
                <span className="font-mono font-bold text-[#111827]">
                  /q/{viewMember.qrCode.uniqueCode}
                </span>
                <Link
                  href={`/q/${encodeURIComponent(viewMember.qrCode.uniqueCode)}`}
                  target="_blank"
                  className="inline-flex items-center gap-1 font-semibold text-[#EA580C] hover:underline"
                >
                  Open Live QR <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>
            ) : null}

            {viewMember.businessSites && viewMember.businessSites.length > 0 ? (
              <div className="mt-5 border-t border-[#F3F4F6] pt-4">
                <h4 className="text-[12px] font-bold uppercase tracking-wide text-[#6B7280]">
                  Additional Business Sites ({viewMember.businessSites.length})
                </h4>
                <div className="mt-2.5 space-y-2">
                  {viewMember.businessSites.map((site) => {
                    const code = site.qrCode?.uniqueCode ?? site.uniqueCode;
                    return (
                      <div
                        key={site.id}
                        className="flex items-center justify-between rounded-xl border border-[#F1EDE8] bg-[#FAF9F7] px-3.5 py-2.5 text-[12.5px]"
                      >
                        <div>
                          <div className="font-bold text-[#111827]">{site.businessName}</div>
                          <div className="text-[11px] text-[#6B7280]">
                            {site.category || "—"} · {site.qrTheme || "MODERN_BUSINESS"}
                          </div>
                        </div>
                        {code ? (
                          <Link
                            href={`/q/${encodeURIComponent(code)}`}
                            target="_blank"
                            className="inline-flex items-center gap-1 font-semibold text-[#EA580C] hover:underline"
                          >
                            /q/{code} <ExternalLink className="h-3 w-3" />
                          </Link>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Add Additional Business Site Modal */}
      {siteTargetMember ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateSite}
            noValidate
            className="max-h-[90vh] w-full max-w-3xl space-y-5 overflow-y-auto rounded-[20px] border border-[#F1EDE8] bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between border-b border-[#F3F4F6] pb-3">
              <div>
                <h3 className="text-[17px] font-extrabold text-[#111827]">
                  Add Additional Business Site
                </h3>
                <p className="text-[12.5px] text-[#6B7280]">
                  For member: <strong>{siteTargetMember.businessName}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSiteTargetMember(null)}
                className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#FAF9F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <BusinessAssetUpload
                label="Site Logo"
                helperText="Square logo recommended"
                assetType="logo"
                value={siteForm.logoUrl}
                onChange={(url) => setSiteForm((p) => ({ ...p, logoUrl: url }))}
              />
              <BusinessAssetUpload
                label="Site Banner"
                helperText="Wide cover image recommended"
                assetType="banner"
                value={siteForm.bannerUrl}
                onChange={(url) => setSiteForm((p) => ({ ...p, bannerUrl: url }))}
              />
              <div>
                <label className="block text-[12.5px] font-semibold text-[#374151]">
                  Site Business Name <span className="text-[#EF4444]">*</span>
                </label>
                <input
                  type="text"
                  value={siteForm.businessName}
                  onChange={(e) => setSiteForm((p) => ({ ...p, businessName: e.target.value }))}
                  placeholder="Branch or brand name"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-semibold text-[#374151]">
                  Category <span className="text-[#EF4444]">*</span>
                </label>
                <input
                  type="text"
                  value={siteForm.category}
                  onChange={(e) => setSiteForm((p) => ({ ...p, category: e.target.value }))}
                  placeholder="e.g. Retail"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-semibold text-[#374151]">
                  Contact Phone
                </label>
                <input
                  type="tel"
                  value={siteForm.contactPhone}
                  onChange={(e) => setSiteForm((p) => ({ ...p, contactPhone: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-semibold text-[#374151]">
                  WhatsApp Number
                </label>
                <input
                  type="tel"
                  value={siteForm.whatsappNumber}
                  onChange={(e) => setSiteForm((p) => ({ ...p, whatsappNumber: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-semibold text-[#374151]">
                  Address
                </label>
                <input
                  type="text"
                  value={siteForm.address}
                  onChange={(e) => setSiteForm((p) => ({ ...p, address: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-semibold text-[#374151]">
                  Google Maps Link
                </label>
                <input
                  type="url"
                  value={siteForm.locationUrl}
                  onChange={(e) => setSiteForm((p) => ({ ...p, locationUrl: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-semibold text-[#374151]">
                  Website URL
                </label>
                <input
                  type="url"
                  value={siteForm.websiteUrl}
                  onChange={(e) => setSiteForm((p) => ({ ...p, websiteUrl: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-semibold text-[#374151]">
                  Opening Hours
                </label>
                <input
                  type="text"
                  value={siteForm.openingHours}
                  onChange={(e) => setSiteForm((p) => ({ ...p, openingHours: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[12.5px] font-semibold text-[#374151]">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={siteForm.description}
                  onChange={(e) => setSiteForm((p) => ({ ...p, description: e.target.value }))}
                  className={TEXTAREA_CLASS}
                />
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-[12px] font-bold uppercase tracking-[0.06em] text-[#EA580C]">
                QR Theme
              </h4>
              <QrThemeSelector
                value={siteForm.qrTheme}
                onChange={(theme) => setSiteForm((p) => ({ ...p, qrTheme: theme }))}
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-[#F3F4F6] pt-4">
              <button
                type="button"
                onClick={() => setSiteTargetMember(null)}
                className="h-10 rounded-full border border-[#E5E7EB] bg-white px-5 text-[13px] font-semibold text-[#374151]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isCreatingSite}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#F97316] px-6 text-[13px] font-bold text-white hover:bg-[#EA580C] disabled:opacity-65"
              >
                {isCreatingSite ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                <span>Create Business Site</span>
              </button>
            </div>
          </form>
        </div>
      ) : null}
      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-[70] flex max-w-sm items-center gap-2.5 rounded-2xl border border-[#86EFAC] bg-[#15803D] px-4 py-3 text-[13px] font-semibold text-white shadow-[0_12px_28px_rgba(21,128,61,0.35)]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span className="flex-1">{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss toast"
            className="opacity-80 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
