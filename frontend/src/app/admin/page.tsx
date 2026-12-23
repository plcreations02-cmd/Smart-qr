/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  Clock,
  Gift,
  History,
  Home,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  PhoneCall,
  QrCode,
  Search,
  Settings,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { AdminAnalyticsCharts } from "@/components/admin/admin-analytics-charts";
import { AdminFeedbackPanel } from "@/components/admin/admin-feedback-panel";
import { AdminRewardsPanel } from "@/components/admin/admin-rewards-panel";
import { AdminSalesLeadsPanel } from "@/components/admin/admin-sales-leads-panel";
import { AuditLogsPanel } from "@/components/admin/audit-logs-panel";
import { MembersPanel } from "@/components/admin/members-panel";
import { QrCodesPanel } from "@/components/admin/qr-codes-panel";
import { RegistrationsPanel } from "@/components/admin/registrations-panel";
import { ReportsPanel } from "@/components/admin/reports-panel";
import { SalesManagementPanel } from "@/components/admin/sales-management-panel";
import { SalesReportsPanel } from "@/components/admin/sales-reports-panel";
import { SettingsPanel } from "@/components/admin/settings-panel";
import { PlLogo } from "@/components/brand/pl-logo";
import {
  formatInr,
  getAdminRegistrations,
  getAdminStats,
  type AdminStatsResponse,
} from "@/lib/admin-api";
import { clearAuthSession, getAuthSession } from "@/lib/auth";
import { cn } from "@/lib/utils";

interface RegistrationRow {
  id: string;
  displayIndex: number;
  businessName: string;
  mobile: string;
  payment: string;
  status: "Pending" | "Approved" | "Rejected";
}

type NavId =
  | "dashboard"
  | "registrations"
  | "members"
  | "approvals"
  | "qr-codes"
  | "feedbacks"
  | "sales-management"
  | "sales-follow-ups"
  | "sales-reports"
  | "rewards"
  | "reports"
  | "settings"
  | "audit-logs";

const NAV_ITEMS: ReadonlyArray<{
  id: NavId;
  label: string;
  icon: typeof Home;
  hasBadge?: boolean;
}> = [
  { id: "dashboard", label: "Dashboard", icon: Home },
  { id: "registrations", label: "Registrations", icon: UserPlus, hasBadge: true },
  { id: "members", label: "Members", icon: Users },
  { id: "sales-management", label: "Sales Management", icon: Briefcase },
  { id: "sales-follow-ups", label: "Sales Follow-ups", icon: PhoneCall },
  { id: "sales-reports", label: "Sales Reports", icon: BarChart3 },
  { id: "rewards", label: "Referral & Rewards", icon: Gift },
  { id: "approvals", label: "Approvals", icon: CheckCircle2 },
  { id: "qr-codes", label: "QR Codes", icon: QrCode },
  { id: "feedbacks", label: "Feedbacks", icon: MessageSquare },
  { id: "reports", label: "Reports", icon: BarChart3 },
  { id: "settings", label: "Settings", icon: Settings },
  { id: "audit-logs", label: "Audit Logs", icon: History },
];

const QUICK_ACTIONS: ReadonlyArray<{
  label: string;
  icon: typeof CheckCircle2;
  target: NavId;
}> = [
  { label: "Approve Payments", icon: CheckCircle2, target: "approvals" },
  { label: "Create Member Manually", icon: UserPlus, target: "members" },
  { label: "Generate QR Code", icon: QrCode, target: "qr-codes" },
  { label: "View Reports", icon: BarChart3, target: "reports" },
];

export default function SuperAdminDashboardPage() {
  const router = useRouter();
  const [activeNav, setActiveNav] = useState<NavId>("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isAdminSession, setIsAdminSession] = useState(false);
  const [liveStats, setLiveStats] = useState<AdminStatsResponse | null>(null);
  const [liveRegistrations, setLiveRegistrations] = useState<RegistrationRow[]>([]);

  useEffect(() => {
    const session = getAuthSession();
    const isAdmin = session?.user.role === "SUPER_ADMIN";

    if (!isAdmin) {
      setIsAdminSession(false);
      setLiveStats(null);
      setLiveRegistrations([]);
      router.replace("/login");
      return;
    }

    setIsAdminSession(true);
    setIsCheckingAuth(false);

    let cancelled = false;

    async function hydrateDashboard() {
      const [statsResult, registrationsResult] = await Promise.allSettled([
        getAdminStats(),
        getAdminRegistrations(),
      ]);

      if (cancelled) {
        return;
      }

      if (statsResult.status === "fulfilled") {
        setLiveStats(statsResult.value);
      }

      if (registrationsResult.status === "fulfilled") {
        const mapped: RegistrationRow[] = registrationsResult.value
          .slice(0, 5)
          .map((item, idx) => {
            const status: RegistrationRow["status"] =
              item.applicationStatus === "APPROVED"
                ? "Approved"
                : item.applicationStatus === "REJECTED"
                  ? "Rejected"
                  : "Pending";
            return {
              id: item.id,
              displayIndex: idx + 1,
              businessName: item.businessName,
              mobile: item.mobile?.trim() || "—",
              payment: formatInr(item.latestPayment?.amountInr ?? 100),
              status,
            };
          });
        setLiveRegistrations(mapped);
      }
    }

    void hydrateDashboard();

    return () => {
      cancelled = true;
    };
  }, [router]);

  const kpiCards = useMemo(() => {
    const totalRegistrations = liveStats ? String(liveStats.totalRegistrations) : "—";
    const pendingApprovals = liveStats ? String(liveStats.pendingApprovals) : "—";
    const activeMembers = liveStats ? String(liveStats.activeMembers) : "—";
    const qrGenerated = liveStats ? String(liveStats.qrGenerated) : "—";

    return [
      {
        label: "Total Registrations",
        value: totalRegistrations,
        icon: Users,
        iconBg: "bg-[#FFF3E8] text-[#F97316]",
      },
      {
        label: "Pending Approvals",
        value: pendingApprovals,
        icon: Clock,
        iconBg: "bg-[#FFF3E8] text-[#F97316]",
      },
      {
        label: "Active Members",
        value: activeMembers,
        icon: Users,
        iconBg: "bg-[#ECFDF3] text-[#16A34A]",
      },
      {
        label: "QR Generated",
        value: qrGenerated,
        icon: QrCode,
        iconBg: "bg-[#FFF3E8] text-[#F97316]",
      },
    ];
  }, [liveStats]);

  const registrationsBadge =
    liveStats && liveStats.pendingApprovals > 0
      ? String(liveStats.pendingApprovals)
      : null;

  const sourceRegistrations = liveRegistrations;

  const filteredRegistrations = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase();
    if (!normalized) return sourceRegistrations;
    const digitsOnly = normalized.replace(/\s+/g, "");
    return sourceRegistrations.filter((row) => {
      const nameMatch = row.businessName.toLowerCase().includes(normalized);
      const mobileMatch = row.mobile.replace(/\s+/g, "").includes(digitsOnly);
      return nameMatch || mobileMatch;
    });
  }, [searchQuery, sourceRegistrations]);

  function handleLogout() {
    clearAuthSession();
    setIsAdminSession(false);
    setLiveStats(null);
    setLiveRegistrations([]);
  }

  if (isCheckingAuth || !isAdminSession) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-[#FAF9F7]">
        <Loader2 className="h-7 w-7 animate-spin text-[#F97316]" />
      </div>
    );
  }

  const selectNav = (id: NavId) => {
    setActiveNav(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen w-full bg-[#FAF9F7] flex">
      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden print:hidden" role="dialog" aria-modal="true" aria-label="Super Admin Menu">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-[264px] max-w-[82vw] flex-col justify-between overflow-y-auto bg-white px-3.5 py-4 shadow-2xl">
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
              <div className="mt-4 mb-2 px-3 text-[11px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
                SUPER ADMIN
              </div>
              <nav className="space-y-1" aria-label="Super Admin Mobile Navigation">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeNav === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectNav(item.id)}
                      className={cn(
                        "flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-[13.5px] font-semibold transition-all",
                        isActive
                          ? "bg-[#F97316] text-white shadow-[0_6px_14px_rgba(249,115,22,0.25)]"
                          : "text-[#374151] hover:bg-[#FFF7ED] hover:text-[#111827]"
                      )}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className={cn("h-4 w-4", isActive ? "text-white" : "text-[#4B5563]")} />
                        <span>{item.label}</span>
                      </span>
                      {item.hasBadge && registrationsBadge ? (
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[11px] font-bold leading-none",
                            isActive ? "bg-white/25 text-white" : "bg-[#F97316] text-white"
                          )}
                        >
                          {registrationsBadge}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </nav>
            </div>
            <div className="mt-4 border-t border-[#F3F0EC] pt-3">
              <Link
                href="/"
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13.5px] font-semibold text-[#374151] transition-colors hover:bg-[#FFF7ED] hover:text-[#EA580C]"
              >
                <LogOut className="h-4 w-4 text-[#4B5563]" />
                <span>Logout</span>
              </Link>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[220px] shrink-0 flex-col justify-between overflow-y-auto border-r border-[#F1EDE8] bg-white px-3.5 py-4 lg:flex print:hidden">
        <div>
          <div className="px-1.5">
            <PlLogo variant="sidebar" />
          </div>

          <div className="mt-4 mb-2 px-3 text-[11px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
            SUPER ADMIN
          </div>

          <nav className="space-y-1" aria-label="Super Admin Navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectNav(item.id)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-xl px-3 py-2 text-[13.5px] font-semibold transition-all",
                    isActive
                      ? "bg-[#F97316] text-white shadow-[0_6px_14px_rgba(249,115,22,0.25)]"
                      : "text-[#374151] hover:bg-[#FFF7ED] hover:text-[#111827]"
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className={cn("h-4 w-4", isActive ? "text-white" : "text-[#4B5563]")} />
                    <span>{item.label}</span>
                  </span>
                  {item.hasBadge && registrationsBadge ? (
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[11px] font-bold leading-none",
                        isActive
                          ? "bg-white/25 text-white"
                          : "bg-[#F97316] text-white"
                      )}
                    >
                      {registrationsBadge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="mt-4 border-t border-[#F3F0EC] pt-3">
          <Link
            href="/"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13.5px] font-semibold text-[#374151] transition-colors hover:bg-[#FFF7ED] hover:text-[#EA580C]"
          >
            <LogOut className="h-4 w-4 text-[#4B5563]" />
            <span>Logout</span>
          </Link>
        </div>
      </aside>

      <main className="relative min-w-0 flex-1 overflow-x-hidden px-3.5 py-3.5 sm:px-5 sm:py-4 xl:px-6 xl:py-5">
        <div
          className="pointer-events-none fixed bottom-0 right-0 h-32 w-56 opacity-70 print:hidden"
          style={{
            background:
              "radial-gradient(ellipse at bottom right, rgba(253, 186, 116, 0.55) 0%, rgba(255, 247, 237, 0) 72%)",
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 mx-auto max-w-[1440px]">
          <header className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between print:hidden">
            <div className="flex items-start gap-2.5">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#EAE6E0] bg-white text-[#1F2937] shadow-sm hover:bg-[#FFF7ED] lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-[18px] font-extrabold tracking-tight text-[#111827] sm:text-[20px]">
                  Welcome back, Super Admin 👋
                </h1>
                <p className="mt-0.5 text-[12px] text-[#6B7280] sm:text-[12.5px]">
                  Manage registrations, approvals and member accounts
                </p>
              </div>
            </div>

            <div className="flex w-full items-center gap-2 sm:w-auto sm:gap-3">
              <div className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-xl border border-[#EAE6E0] bg-white px-3 shadow-[0_2px_8px_rgba(17,24,39,0.02)] transition-colors focus-within:border-[#F97316] sm:w-[220px] sm:flex-initial xl:w-[270px]">
                <Search className="h-4 w-4 shrink-0 text-[#6B7280]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search business, mobile..."
                  aria-label="Search by business name or mobile"
                  className="w-full min-w-0 bg-transparent text-[12.5px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
                />
              </div>

              <button
                type="button"
                aria-label="Notifications"
                className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#1F2937] shadow-[0_2px_8px_rgba(17,24,39,0.03)] ring-1 ring-[#F1EDE8] transition-colors hover:bg-[#FFF7ED]"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#F97316] ring-2 ring-white" />
              </button>

              <button
                type="button"
                className="flex shrink-0 items-center gap-2 rounded-full py-0.5 pl-0.5 pr-1 transition-colors hover:bg-white sm:pr-1.5"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F97316] text-[12.5px] font-bold text-white shadow-sm">
                  SA
                </span>
                <span className="hidden text-left leading-tight sm:block">
                  <span className="block text-[12.5px] font-bold text-[#111827]">
                    Super Admin
                  </span>
                  <span className="block text-[11px] text-[#6B7280]">
                    Super Admin
                  </span>
                </span>
                <ChevronDown className="hidden h-4 w-4 text-[#6B7280] sm:block" />
              </button>
            </div>
          </header>

          {activeNav === "registrations" ? (
            <RegistrationsPanel isAuthenticated={isAdminSession} initialView="registrations" />
          ) : activeNav === "approvals" ? (
            <RegistrationsPanel isAuthenticated={isAdminSession} initialView="approvals" />
          ) : activeNav === "members" ? (
            <MembersPanel isAuthenticated={isAdminSession} />
          ) : activeNav === "qr-codes" ? (
            <QrCodesPanel isAuthenticated={isAdminSession} />
          ) : activeNav === "feedbacks" ? (
            <AdminFeedbackPanel isAuthenticated={isAdminSession} />
          ) : activeNav === "sales-management" ? (
            <SalesManagementPanel isAuthenticated={isAdminSession} />
          ) : activeNav === "sales-follow-ups" ? (
            <AdminSalesLeadsPanel isAuthenticated={isAdminSession} />
          ) : activeNav === "sales-reports" ? (
            <SalesReportsPanel isAuthenticated={isAdminSession} />
          ) : activeNav === "rewards" ? (
            <AdminRewardsPanel isAuthenticated={isAdminSession} />
          ) : activeNav === "reports" ? (
            <ReportsPanel isAuthenticated={isAdminSession} />
          ) : activeNav === "settings" ? (
            <SettingsPanel isAuthenticated={isAdminSession} />
          ) : activeNav === "audit-logs" ? (
            <AuditLogsPanel isAuthenticated={isAdminSession} />
          ) : (
            <>
              <div className="mt-4 grid grid-cols-1 items-stretch gap-4 xl:mt-5 xl:grid-cols-[248px_1fr] xl:gap-5 2xl:grid-cols-[288px_1fr]">
                <section className="flex flex-col justify-between overflow-hidden rounded-[22px] border border-[#FBE7D3] bg-gradient-to-b from-[#FFF3E6] via-[#FFF6EC] to-[#FFF9F2] shadow-[0_6px_24px_rgba(17,24,39,0.03)]">
                  <div className="p-4 pb-1 xl:p-5 xl:pb-1">
                    <h2 className="text-[20px] font-extrabold leading-tight tracking-tight text-[#EA580C] xl:text-[22px]">
                      Smart QR Platform
                    </h2>
                    <p className="mt-1.5 text-[12.5px] font-medium leading-[1.5] text-[#374151] xl:text-[13px]">
                      Create business QR with website, reviews, feedback and more.
                    </p>
                  </div>

                  <div className="mt-2 w-full">
                    <img
                      src="/images/team-3d-hero.jpg"
                      alt="Smart QR Platform Team"
                      className="aspect-[4/3] w-full object-cover object-bottom"
                      style={{
                        maskImage:
                          "linear-gradient(to bottom, transparent 0%, black 14%, black 100%)",
                        WebkitMaskImage:
                          "linear-gradient(to bottom, transparent 0%, black 14%, black 100%)",
                      }}
                    />
                  </div>
                </section>

                <div className="flex min-w-0 flex-col gap-4 xl:gap-5">
                  <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 xl:gap-3.5 2xl:gap-4">
                    {kpiCards.map((kpi) => {
                      const Icon = kpi.icon;
                      return (
                        <div
                          key={kpi.label}
                          className="flex min-w-0 items-center gap-2 rounded-[18px] border border-[#F1EDE8] bg-white px-3 py-3 shadow-[0_4px_18px_rgba(17,24,39,0.035)] xl:gap-2.5 xl:px-3 xl:py-3.5 2xl:px-3.5"
                        >
                          <div
                            className={cn(
                              "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl xl:h-10 xl:w-10",
                              kpi.iconBg
                            )}
                          >
                            <Icon className="h-[17px] w-[17px] xl:h-[18px] xl:w-[18px]" />
                          </div>
                          <div className="min-w-0">
                            <div className="whitespace-nowrap text-[11px] font-medium text-[#4B5563] 2xl:text-[12px]">
                              {kpi.label}
                            </div>
                            <div className="mt-0.5 text-[21px] font-extrabold leading-tight tracking-tight text-[#111827] xl:text-[24px]">
                              {kpi.value}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </section>

                  <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-[1fr_228px] xl:grid-cols-[1fr_240px] xl:gap-5 2xl:grid-cols-[1fr_256px]">
                    <section className="min-w-0 rounded-[20px] border border-[#F1EDE8] bg-white p-4 shadow-[0_4px_18px_rgba(17,24,39,0.035)] xl:p-5">
                      <div className="mb-3 flex items-center justify-between xl:mb-3.5">
                        <h2 className="text-[15px] font-bold text-[#111827] xl:text-[16px]">
                          Recent Registrations
                        </h2>
                        <button
                          type="button"
                          onClick={() => setActiveNav("registrations")}
                          className="text-[12.5px] font-semibold text-[#F97316] transition-colors hover:text-[#EA580C] xl:text-[13px]"
                        >
                          View All &rarr;
                        </button>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[440px] border-collapse text-left">
                          <thead>
                            <tr className="rounded-lg bg-[#F7F8FA] text-[12px] font-semibold text-[#374151]">
                              <th className="rounded-l-lg py-2 pl-3 pr-2 xl:pl-3.5">#</th>
                              <th className="px-2 py-2">Business Name</th>
                              <th className="px-2 py-2">Mobile</th>
                              <th className="px-2 py-2">Payment</th>
                              <th className="rounded-r-lg py-2 pl-2 pr-3 text-center xl:pr-3.5">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F3F4F6] text-[12.5px] xl:text-[13px]">
                            {filteredRegistrations.length > 0 ? (
                              filteredRegistrations.map((row) => (
                                <tr
                                  key={row.id}
                                  className="transition-colors hover:bg-[#FFFBF7]"
                                >
                                  <td className="py-2.5 pl-3 pr-2 font-semibold text-[#374151] xl:py-3 xl:pl-3.5">
                                    {row.displayIndex}
                                  </td>
                                  <td className="px-2 py-2.5 font-semibold text-[#111827] xl:py-3">
                                    {row.businessName}
                                  </td>
                                  <td className="px-2 py-2.5 font-medium text-[#374151] xl:py-3">
                                    {row.mobile}
                                  </td>
                                  <td className="px-2 py-2.5 font-semibold text-[#111827] xl:py-3">
                                    {row.payment}
                                  </td>
                                  <td className="py-2.5 pl-2 pr-3 text-center xl:py-3 xl:pr-3.5">
                                    <span
                                      className={cn(
                                        "inline-flex min-w-[74px] items-center justify-center rounded-full px-2.5 py-0.5 text-[11px] font-bold xl:min-w-[78px] xl:px-3 xl:py-1 xl:text-[11.5px]",
                                        row.status === "Approved"
                                          ? "bg-[#E8F8EE] text-[#15803D]"
                                          : row.status === "Rejected"
                                            ? "bg-[#FEF2F2] text-[#B91C1C]"
                                            : "bg-[#FFF1E6] text-[#EA580C]"
                                      )}
                                    >
                                      {row.status}
                                    </span>
                                  </td>
                                </tr>
                              ))
                            ) : (
                              <tr>
                                <td
                                  colSpan={5}
                                  className="py-6 text-center text-[12.5px] text-[#6B7280] xl:text-[13px]"
                                >
                                  {searchQuery.trim()
                                    ? `No registrations match “${searchQuery}”.`
                                    : "No registrations recorded yet."}
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </section>

                    <section className="flex min-w-0 flex-col rounded-[20px] border border-[#F1EDE8] bg-white p-4 shadow-[0_4px_18px_rgba(17,24,39,0.035)] 2xl:p-5">
                      <h2 className="mb-3 text-[15px] font-bold text-[#111827] xl:text-[16px]">
                        Quick Actions
                      </h2>

                      <div className="flex flex-1 flex-col justify-between gap-2 xl:gap-2.5">
                        {QUICK_ACTIONS.map((action) => {
                          const Icon = action.icon;
                          return (
                            <button
                              key={action.label}
                              type="button"
                              onClick={() => setActiveNav(action.target)}
                              className="flex w-full items-center gap-2 rounded-xl border border-[#EFECE7] bg-white px-2.5 py-2 text-left text-[12px] font-semibold text-[#111827] transition-all hover:border-[#F97316]/40 hover:bg-[#FFF9F4] 2xl:gap-2.5 2xl:px-3 2xl:py-2.5 2xl:text-[12.5px]"
                            >
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF3E8] text-[#F97316] 2xl:h-8 2xl:w-8">
                                <Icon className="h-3.5 w-3.5 2xl:h-4 2xl:w-4" />
                              </span>
                              <span className="whitespace-nowrap leading-snug">{action.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  </div>
                </div>
              </div>

              {isAdminSession ? <AdminAnalyticsCharts stats={liveStats} /> : null}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
