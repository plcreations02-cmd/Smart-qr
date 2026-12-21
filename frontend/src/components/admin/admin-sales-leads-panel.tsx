"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  CreditCard,
  Eye,
  FileText,
  Loader2,
  MessageCircle,
  Phone,
  RefreshCw,
  Search,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
  X,
  XCircle,
} from "lucide-react";
import {
  getAdminSalesExecutives,
  type AdminSalesExecutiveItem,
} from "@/lib/admin-api";
import {
  QR_THEME_OPTIONS,
  type QrThemeKey,
} from "@/components/qr/qr-theme-landing";
import {
  SALES_LEAD_STATUS_OPTIONS,
  computeLeadSummary,
  convertAdminSalesLead,
  formatLeadDate,
  formatLeadDateTime,
  fromDateTimeLocalValue,
  getAdminSalesLeads,
  getSalesLeadStatusMeta,
  getShortLeadId,
  toDateTimeLocalValue,
  toTelHref,
  toWhatsAppHref,
  updateAdminSalesLead,
  type SalesLeadItem,
  type SalesLeadStatus,
  type SalesLeadSummaryCounts,
} from "@/lib/sales-leads-api";
import { cn } from "@/lib/utils";

interface AdminSalesLeadsPanelProps {
  isAuthenticated: boolean;
}

const INPUT_CLASS =
  "mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] outline-none transition-colors focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15";

const TEXTAREA_CLASS =
  "mt-1.5 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] outline-none transition-colors focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15";

interface AdminEditState {
  businessName: string;
  ownerName: string;
  mobile: string;
  whatsappNumber: string;
  email: string;
  category: string;
  address: string;
  status: SalesLeadStatus;
  followUpAt: string;
  notes: string;
  reasonForPostponing: string;
  adminNotes: string;
  salesExecutiveId: string;
}

interface ConvertFormState {
  ownerName: string;
  username: string;
  email: string;
  password: string;
  mobile: string;
  whatsappNumber: string;
  businessName: string;
  category: string;
  address: string;
  qrTheme: QrThemeKey;
}

function isFollowUpDue(iso?: string | null, status?: string): boolean {
  if (!iso) return false;
  const upper = (status ?? "").toUpperCase();
  if (upper === "CONVERTED" || upper === "NOT_INTERESTED") return false;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);
  return d.getTime() <= endOfToday.getTime();
}

export function AdminSalesLeadsPanel({ isAuthenticated }: AdminSalesLeadsPanelProps) {
  const [leads, setLeads] = useState<SalesLeadItem[]>([]);
  const [summary, setSummary] = useState<SalesLeadSummaryCounts>(() => computeLeadSummary([]));
  const [executives, setExecutives] = useState<AdminSalesExecutiveItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [search, setSearch] = useState("");
  const [executiveFilter, setExecutiveFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<SalesLeadStatus | "">("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [createdDate, setCreatedDate] = useState("");

  const [selectedLead, setSelectedLead] = useState<SalesLeadItem | null>(null);
  const [editState, setEditState] = useState<AdminEditState>({
    businessName: "",
    ownerName: "",
    mobile: "",
    whatsappNumber: "",
    email: "",
    category: "",
    address: "",
    status: "NEW",
    followUpAt: "",
    notes: "",
    reasonForPostponing: "",
    adminNotes: "",
    salesExecutiveId: "",
  });
  const [saving, setSaving] = useState(false);
  const [quickUpdating, setQuickUpdating] = useState<SalesLeadStatus | null>(null);

  const [convertTarget, setConvertTarget] = useState<SalesLeadItem | null>(null);
  const [convertForm, setConvertForm] = useState<ConvertFormState>({
    ownerName: "",
    username: "",
    email: "",
    password: "",
    mobile: "",
    whatsappNumber: "",
    businessName: "",
    category: "",
    address: "",
    qrTheme: "MODERN_BUSINESS",
  });
  const [converting, setConverting] = useState(false);

  const loadExecutives = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const list = await getAdminSalesExecutives();
      setExecutives(list);
    } catch {
      // non-fatal for table rendering
    }
  }, [isAuthenticated]);

  const loadLeads = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    try {
      const res = await getAdminSalesLeads({
        search: search.trim() || undefined,
        salesExecutiveId: executiveFilter || undefined,
        status: statusFilter || undefined,
        followUpDate: followUpDate || undefined,
        createdDate: createdDate || undefined,
      });
      setLeads(res.items);
      setSummary(res.summary);
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to load sales follow-ups.",
      });
    } finally {
      setLoading(false);
    }
  }, [createdDate, executiveFilter, followUpDate, isAuthenticated, search, statusFilter]);

  useEffect(() => {
    void loadExecutives();
  }, [loadExecutives]);

  useEffect(() => {
    void loadLeads();
  }, [loadLeads]);

  function openDetailModal(lead: SalesLeadItem) {
    setSelectedLead(lead);
    setEditState({
      businessName: lead.businessName ?? "",
      ownerName: lead.ownerName ?? "",
      mobile: lead.mobile ?? "",
      whatsappNumber: lead.whatsappNumber ?? "",
      email: lead.email ?? "",
      category: lead.category ?? "",
      address: lead.address ?? "",
      status: lead.status ?? "NEW",
      followUpAt: toDateTimeLocalValue(lead.followUpAt),
      notes: lead.notes ?? "",
      reasonForPostponing: lead.reasonForPostponing ?? "",
      adminNotes: lead.adminNotes ?? "",
      salesExecutiveId: lead.salesExecutiveId ?? lead.salesExecutive?.id ?? "",
    });
  }

  function openConvertModal(lead: SalesLeadItem) {
    setConvertTarget(lead);
    const fallbackUsername = (lead.businessName || lead.ownerName || "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .slice(0, 20);
    const validThemes = new Set<string>(QR_THEME_OPTIONS.map((t) => t.key));
    const theme: QrThemeKey = validThemes.has(String(lead.qrTheme ?? ""))
      ? (lead.qrTheme as QrThemeKey)
      : "MODERN_BUSINESS";

    setConvertForm({
      ownerName: lead.ownerName ?? "",
      username: lead.username ?? fallbackUsername,
      email: lead.email ?? "",
      password: "",
      mobile: lead.mobile ?? "",
      whatsappNumber: lead.whatsappNumber ?? "",
      businessName: lead.businessName ?? "",
      category: lead.category ?? "",
      address: lead.address ?? "",
      qrTheme: theme,
    });
  }

  async function handleSaveAdminUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedLead) return;
    setSaving(true);
    setBanner(null);
    try {
      const updated = await updateAdminSalesLead(selectedLead.id, {
        businessName: editState.businessName.trim() || undefined,
        ownerName: editState.ownerName.trim() || undefined,
        mobile: editState.mobile.trim() || undefined,
        whatsappNumber: editState.whatsappNumber.trim() || undefined,
        email: editState.email.trim() || undefined,
        category: editState.category.trim() || undefined,
        address: editState.address.trim() || undefined,
        status: editState.status,
        followUpAt: fromDateTimeLocalValue(editState.followUpAt),
        notes: editState.notes.trim() || undefined,
        reasonForPostponing: editState.reasonForPostponing.trim() || undefined,
        adminNotes: editState.adminNotes.trim() || undefined,
        salesExecutiveId: editState.salesExecutiveId || undefined,
      });
      setSelectedLead(updated);
      setBanner({
        type: "success",
        text: `Lead ${getShortLeadId(updated)} updated successfully.`,
      });
      await loadLeads();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save lead updates.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickStatus(nextStatus: SalesLeadStatus) {
    if (!selectedLead) return;
    setQuickUpdating(nextStatus);
    setBanner(null);
    try {
      const updated = await updateAdminSalesLead(selectedLead.id, {
        status: nextStatus,
        adminNotes: editState.adminNotes.trim() || undefined,
      });
      setSelectedLead(updated);
      setEditState((prev) => ({ ...prev, status: nextStatus }));
      const meta = getSalesLeadStatusMeta(nextStatus);
      setBanner({
        type: "success",
        text: `Marked ${getShortLeadId(updated)} as ${meta.label}.`,
      });
      await loadLeads();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update lead status.",
      });
    } finally {
      setQuickUpdating(null);
    }
  }

  async function handleConvertSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!convertTarget) return;
    setBanner(null);

    if (
      !convertForm.ownerName.trim() ||
      !convertForm.username.trim() ||
      !convertForm.email.trim() ||
      !convertForm.businessName.trim() ||
      !convertForm.category.trim()
    ) {
      setBanner({
        type: "error",
        text: "Owner name, username, email, business name, and category are required to convert.",
      });
      return;
    }
    if (convertForm.password.length < 6) {
      setBanner({
        type: "error",
        text: "Password must be at least 6 characters.",
      });
      return;
    }

    setConverting(true);
    try {
      await convertAdminSalesLead(convertTarget.id, {
        ownerName: convertForm.ownerName.trim(),
        username: convertForm.username.trim(),
        email: convertForm.email.trim(),
        password: convertForm.password,
        mobile: convertForm.mobile.trim() || undefined,
        contactPhone: convertForm.mobile.trim() || undefined,
        whatsappNumber: convertForm.whatsappNumber.trim() || undefined,
        businessName: convertForm.businessName.trim(),
        category: convertForm.category.trim(),
        address: convertForm.address.trim() || undefined,
        qrTheme: convertForm.qrTheme,
        logoUrl: convertTarget.logoUrl ?? null,
        bannerUrl: convertTarget.bannerUrl ?? null,
        description: convertTarget.description ?? undefined,
        locationUrl: convertTarget.locationUrl ?? undefined,
        websiteUrl: convertTarget.websiteUrl ?? undefined,
        googleReviewUrl: convertTarget.googleReviewUrl ?? undefined,
        openingHours: convertTarget.openingHours ?? undefined,
        productsServices: convertTarget.productsServices ?? undefined,
        referralCode: convertTarget.referralCode ?? undefined,
        feedbackEnabled: convertTarget.feedbackEnabled ?? true,
      });
      const label = convertForm.businessName.trim() || getShortLeadId(convertTarget);
      setConvertTarget(null);
      setSelectedLead(null);
      setBanner({
        type: "success",
        text: `Successfully converted "${label}" into a member registration!`,
      });
      await loadLeads();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to convert lead to registration.",
      });
    } finally {
      setConverting(false);
    }
  }

  const kpiCards = [
    {
      label: "Total Leads",
      value: summary.total,
      icon: Users,
      iconBg: "bg-[#111827]/5 text-[#111827]",
    },
    {
      label: "New",
      value: summary.NEW,
      icon: Sparkles,
      iconBg: "bg-[#EFF6FF] text-[#1D4ED8]",
    },
    {
      label: "Follow-up Req.",
      value: summary.FOLLOW_UP_REQUIRED,
      icon: Clock,
      iconBg: "bg-[#FFF7ED] text-[#EA580C]",
    },
    {
      label: "Interested",
      value: summary.INTERESTED,
      icon: UserCheck,
      iconBg: "bg-[#ECFDF5] text-[#047857]",
    },
    {
      label: "Waiting Payment",
      value: summary.WAITING_FOR_PAYMENT,
      icon: CreditCard,
      iconBg: "bg-[#FEF3C7] text-[#B45309]",
    },
    {
      label: "Converted",
      value: summary.CONVERTED,
      icon: CheckCircle2,
      iconBg: "bg-[#DCFCE7] text-[#15803D]",
    },
    {
      label: "Not Interested",
      value: summary.NOT_INTERESTED,
      icon: XCircle,
      iconBg: "bg-[#F3F4F6] text-[#4B5563]",
    },
  ];

  const hasFilters = Boolean(
    search.trim() || executiveFilter || statusFilter || followUpDate || createdDate
  );

  return (
    <div className="mt-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[19px] font-extrabold tracking-tight text-[#111827]">
            Sales Follow-ups &amp; Draft Leads
          </h2>
          <p className="mt-0.5 text-[13px] text-[#6B7280]">
            Track unfinished drafts, monitor executive follow-ups, add internal notes, and convert leads into registrations.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadLeads()}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E5E0D8] bg-white px-3.5 text-[12.5px] font-semibold text-[#374151] shadow-sm hover:border-[#F97316] hover:text-[#EA580C]"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
          Refresh
        </button>
      </div>

      {banner ? (
        <div
          role="status"
          className={cn(
            "flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-[13px] font-medium",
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
            aria-label="Dismiss message"
            className="opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {/* Summary KPI Cards */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="flex flex-col gap-2 rounded-[18px] border border-[#F1EDE8] bg-white p-3.5 shadow-[0_4px_18px_rgba(17,24,39,0.03)]"
            >
              <div className="flex items-center justify-between">
                <span
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-xl",
                    card.iconBg
                  )}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="text-[22px] font-extrabold leading-none text-[#111827]">
                  {card.value}
                </span>
              </div>
              <div className="text-[11.5px] font-semibold text-[#6B7280]">{card.label}</div>
            </div>
          );
        })}
      </section>

      {/* Filters */}
      <section className="flex flex-wrap items-center gap-2.5 rounded-[18px] border border-[#F1EDE8] bg-white p-3.5 shadow-[0_4px_18px_rgba(17,24,39,0.025)]">
        <div className="relative min-w-[210px] flex-1 sm:max-w-[270px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Org, contact name, mobile..."
            aria-label="Search sales leads"
            className="h-9 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] pl-9 pr-3 text-[13px] text-[#111827] placeholder:text-[#9CA3AF] outline-none focus:border-[#F97316] focus:bg-white"
          />
        </div>

        <select
          value={executiveFilter}
          onChange={(e) => setExecutiveFilter(e.target.value)}
          aria-label="Filter by Sales Executive"
          className="h-9 rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] px-3 text-[13px] text-[#111827] outline-none focus:border-[#F97316] focus:bg-white"
        >
          <option value="">All Executives</option>
          {executives.map((exec) => (
            <option key={exec.id} value={exec.id}>
              {exec.fullName || exec.email}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as SalesLeadStatus | "")}
          aria-label="Filter by lead status"
          className="h-9 rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] px-3 text-[13px] text-[#111827] outline-none focus:border-[#F97316] focus:bg-white"
        >
          <option value="">All Statuses</option>
          {SALES_LEAD_STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <label className="flex items-center gap-1.5 rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] px-2.5 text-[11.5px] font-medium text-[#6B7280]">
          <span>Follow-up:</span>
          <input
            type="date"
            value={followUpDate}
            onChange={(e) => setFollowUpDate(e.target.value)}
            className="h-9 bg-transparent text-[12.5px] text-[#111827] outline-none"
          />
        </label>

        <label className="flex items-center gap-1.5 rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] px-2.5 text-[11.5px] font-medium text-[#6B7280]">
          <span>Created:</span>
          <input
            type="date"
            value={createdDate}
            onChange={(e) => setCreatedDate(e.target.value)}
            className="h-9 bg-transparent text-[12.5px] text-[#111827] outline-none"
          />
        </label>

        {hasFilters ? (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setExecutiveFilter("");
              setStatusFilter("");
              setFollowUpDate("");
              setCreatedDate("");
            }}
            className="h-9 rounded-xl px-3 text-[12px] font-semibold text-[#EA580C] hover:bg-[#FFF7ED]"
          >
            Clear Filters
          </button>
        ) : null}
      </section>

      {/* Lead Table */}
      <section className="overflow-hidden rounded-[20px] border border-[#F1EDE8] bg-white shadow-[0_4px_18px_rgba(17,24,39,0.035)]">
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-2 py-16">
            <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
            <span className="text-[12.5px] text-[#6B7280]">Loading sales follow-ups...</span>
          </div>
        ) : leads.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF3E8] text-[#F97316]">
              <FileText className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-[15px] font-bold text-[#111827]">
              No sales follow-ups found
            </h3>
            <p className="mx-auto mt-1 max-w-sm text-[13px] text-[#6B7280]">
              {hasFilters
                ? "No leads match the selected filters. Try adjusting your search criteria."
                : "Draft leads saved by Sales Executives will appear here for follow-up and tracking."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-left text-[12.5px]">
              <thead className="border-b border-[#F1EDE8] bg-[#FAF9F7] text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                <tr>
                  <th className="px-4 py-3">Lead / Type</th>
                  <th className="px-4 py-3">Organization</th>
                  <th className="px-4 py-3">Contact &amp; Quick Call</th>
                  <th className="px-4 py-3">Executive</th>
                  <th className="px-4 py-3">Follow-up Date</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Notes</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6]">
                {leads.map((lead) => {
                  const statusMeta = getSalesLeadStatusMeta(lead.status);
                  const shortId = getShortLeadId(lead);
                  const isConverted = Boolean(lead.convertedMemberId || lead.status === "CONVERTED");
                  const telHref = toTelHref(lead.mobile);
                  const waHref = toWhatsAppHref(lead.whatsappNumber || lead.mobile);
                  const due = isFollowUpDue(lead.followUpAt, lead.status);

                  return (
                    <tr key={lead.id} className="align-top transition-colors hover:bg-[#FFFBF7]">
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <div className="font-mono text-[11px] font-bold text-[#111827]">
                          {shortId}
                        </div>
                        <span
                          className={cn(
                            "mt-1 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                            isConverted
                              ? "bg-[#DCFCE7] text-[#15803D]"
                              : "bg-[#111827] text-white"
                          )}
                        >
                          {isConverted ? (
                            <>
                              <Building2 className="h-2.5 w-2.5" />
                              Registration
                            </>
                          ) : (
                            <>
                              <FileText className="h-2.5 w-2.5" />
                              Draft Lead
                            </>
                          )}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-[#111827]">
                          {lead.businessName || "Untitled Organization"}
                        </div>
                        <div className="text-[11px] text-[#6B7280]">{lead.category || "—"}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-[#111827]">{lead.ownerName || "—"}</div>
                        {lead.mobile ? (
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                            {telHref ? (
                              <a
                                href={telHref}
                                className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#374151] hover:text-[#EA580C]"
                              >
                                <Phone className="h-3 w-3 text-[#F97316]" />
                                {lead.mobile}
                              </a>
                            ) : (
                              <span className="text-[11.5px] text-[#4B5563]">{lead.mobile}</span>
                            )}
                            {waHref ? (
                              <a
                                href={waHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Message ${lead.mobile} on WhatsApp`}
                                className="inline-flex items-center gap-0.5 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10.5px] font-bold text-[#15803D] hover:bg-[#BBF7D0]"
                              >
                                <MessageCircle className="h-3 w-3" />
                                WhatsApp
                              </a>
                            ) : null}
                          </div>
                        ) : (
                          <div className="text-[11px] text-[#9CA3AF]">No phone</div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <div className="font-medium text-[#111827]">
                          {lead.salesExecutive?.fullName || "Unassigned"}
                        </div>
                        <div className="text-[11px] text-[#6B7280]">
                          {lead.salesExecutive?.email || "—"}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        {lead.followUpAt ? (
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11.5px] font-semibold",
                              due
                                ? "bg-[#FFF7ED] text-[#C2410C] ring-1 ring-[#FED7AA]"
                                : "text-[#374151]"
                            )}
                          >
                            <CalendarClock className="h-3 w-3" />
                            {formatLeadDateTime(lead.followUpAt)}
                          </span>
                        ) : (
                          <span className="text-[#9CA3AF]">Not set</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-[#6B7280]">
                        {formatLeadDate(lead.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                            statusMeta.badgeClass
                          )}
                        >
                          <span className={cn("h-1.5 w-1.5 rounded-full", statusMeta.dotClass)} />
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="max-w-[180px] px-4 py-3.5">
                        {lead.adminNotes ? (
                          <p
                            title={lead.adminNotes}
                            className="line-clamp-2 text-[11.5px] font-medium text-[#B45309]"
                          >
                            Admin: {lead.adminNotes}
                          </p>
                        ) : null}
                        <p
                          title={lead.notes || lead.reasonForPostponing || undefined}
                          className="line-clamp-2 text-[11.5px] text-[#6B7280]"
                        >
                          {lead.notes || lead.reasonForPostponing || (!lead.adminNotes ? "—" : "")}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openDetailModal(lead)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E5E0D8] bg-white px-2.5 text-[11.5px] font-semibold text-[#374151] hover:border-[#F97316] hover:text-[#EA580C]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Manage
                          </button>
                          {!isConverted ? (
                            <button
                              type="button"
                              onClick={() => openConvertModal(lead)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#F97316] px-2.5 text-[11.5px] font-bold text-white hover:bg-[#EA580C]"
                            >
                              <UserPlus className="h-3.5 w-3.5" />
                              Convert
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Detail / Edit Modal */}
      {selectedLead ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-lead-detail-title"
        >
          <form
            onSubmit={handleSaveAdminUpdate}
            className="max-h-[92vh] w-full max-w-3xl space-y-5 overflow-y-auto rounded-[22px] border border-[#F1EDE8] bg-white p-6 shadow-2xl"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F3F4F6] pb-3.5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 id="admin-lead-detail-title" className="text-[18px] font-extrabold text-[#111827]">
                    {selectedLead.businessName || "Draft Lead Details"}
                  </h3>
                  <span className="rounded-md bg-[#111827]/5 px-2 py-0.5 font-mono text-[11px] font-bold text-[#111827]">
                    {getShortLeadId(selectedLead)}
                  </span>
                  <span
                    className={cn(
                      "rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                      selectedLead.convertedMemberId || selectedLead.status === "CONVERTED"
                        ? "bg-[#DCFCE7] text-[#15803D]"
                        : "bg-[#111827] text-white"
                    )}
                  >
                    {selectedLead.convertedMemberId || selectedLead.status === "CONVERTED"
                      ? "Converted Registration"
                      : "Draft Lead"}
                  </span>
                </div>
                <p className="mt-1 text-[12px] text-[#6B7280]">
                  Created {formatLeadDateTime(selectedLead.createdAt)} · Updated{" "}
                  {formatLeadDateTime(selectedLead.updatedAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLead(null)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#FAF9F7] hover:text-[#111827]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Quick Status Action Buttons */}
            {selectedLead.status !== "CONVERTED" ? (
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#F1EDE8] bg-[#FAF9F7] p-3">
                <span className="text-[12px] font-bold text-[#374151]">Quick Actions:</span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={quickUpdating !== null}
                    onClick={() => void handleQuickStatus("CONTACTED")}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#E0F2FE] px-3 text-[12px] font-bold text-[#0369A1] hover:bg-[#BAE6FD] disabled:opacity-50"
                  >
                    {quickUpdating === "CONTACTED" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Phone className="h-3.5 w-3.5" />
                    )}
                    Mark Contacted
                  </button>
                  <button
                    type="button"
                    disabled={quickUpdating !== null}
                    onClick={() => void handleQuickStatus("INTERESTED")}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#DCFCE7] px-3 text-[12px] font-bold text-[#15803D] hover:bg-[#BBF7D0] disabled:opacity-50"
                  >
                    {quickUpdating === "INTERESTED" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    Mark Interested
                  </button>
                  <button
                    type="button"
                    disabled={quickUpdating !== null}
                    onClick={() => void handleQuickStatus("NOT_INTERESTED")}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#F3F4F6] px-3 text-[12px] font-bold text-[#4B5563] hover:bg-[#E5E7EB] disabled:opacity-50"
                  >
                    {quickUpdating === "NOT_INTERESTED" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5" />
                    )}
                    Mark Not Interested
                  </button>
                  <button
                    type="button"
                    onClick={() => openConvertModal(selectedLead)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#F97316] px-3 text-[12px] font-bold text-white hover:bg-[#EA580C]"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Convert to Registration
                  </button>
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-[12px] font-semibold text-[#374151]">
                  Organization / Business Name
                </label>
                <input
                  type="text"
                  value={editState.businessName}
                  onChange={(e) => setEditState((p) => ({ ...p, businessName: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#374151]">Category</label>
                <input
                  type="text"
                  value={editState.category}
                  onChange={(e) => setEditState((p) => ({ ...p, category: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#374151]">
                  Contact Person / Owner Name
                </label>
                <input
                  type="text"
                  value={editState.ownerName}
                  onChange={(e) => setEditState((p) => ({ ...p, ownerName: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#374151]">Email</label>
                <input
                  type="email"
                  value={editState.email}
                  onChange={(e) => setEditState((p) => ({ ...p, email: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#374151]">
                  Phone / Mobile
                </label>
                <input
                  type="tel"
                  value={editState.mobile}
                  onChange={(e) => setEditState((p) => ({ ...p, mobile: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#374151]">
                  WhatsApp Number
                </label>
                <input
                  type="tel"
                  value={editState.whatsappNumber}
                  onChange={(e) => setEditState((p) => ({ ...p, whatsappNumber: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#374151]">
                  Lead Status
                </label>
                <select
                  value={editState.status}
                  onChange={(e) =>
                    setEditState((p) => ({ ...p, status: e.target.value as SalesLeadStatus }))
                  }
                  className={INPUT_CLASS}
                >
                  {SALES_LEAD_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#374151]">
                  Preferred Follow-up Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  value={editState.followUpAt}
                  onChange={(e) => setEditState((p) => ({ ...p, followUpAt: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[12px] font-semibold text-[#374151]">
                  Reassign Sales Executive
                </label>
                <select
                  value={editState.salesExecutiveId}
                  onChange={(e) =>
                    setEditState((p) => ({ ...p, salesExecutiveId: e.target.value }))
                  }
                  className={INPUT_CLASS}
                >
                  <option value="">— Keep current / Unassigned —</option>
                  {executives.map((exec) => (
                    <option key={exec.id} value={exec.id}>
                      {exec.fullName} ({exec.email})
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[12px] font-semibold text-[#374151]">Address</label>
                <input
                  type="text"
                  value={editState.address}
                  onChange={(e) => setEditState((p) => ({ ...p, address: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#374151]">
                  Sales Requirements / Notes
                </label>
                <textarea
                  rows={2}
                  value={editState.notes}
                  onChange={(e) => setEditState((p) => ({ ...p, notes: e.target.value }))}
                  className={TEXTAREA_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#374151]">
                  Reason for Postponing
                </label>
                <textarea
                  rows={2}
                  value={editState.reasonForPostponing}
                  onChange={(e) =>
                    setEditState((p) => ({ ...p, reasonForPostponing: e.target.value }))
                  }
                  className={TEXTAREA_CLASS}
                />
              </div>
              <div className="sm:col-span-2 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5">
                <label className="block text-[12px] font-bold uppercase tracking-wide text-[#B45309]">
                  Internal Admin Notes (Super Admin Only)
                </label>
                <textarea
                  rows={3}
                  value={editState.adminNotes}
                  onChange={(e) => setEditState((p) => ({ ...p, adminNotes: e.target.value }))}
                  placeholder="Call summary, follow-up instructions for executive, pricing notes..."
                  className="mt-1.5 w-full rounded-xl border border-[#FCD34D] bg-white px-3.5 py-2.5 text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] outline-none focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#F3F4F6] pt-4">
              <button
                type="button"
                onClick={() => setSelectedLead(null)}
                className="h-10 rounded-full border border-[#E5E7EB] bg-white px-5 text-[13px] font-semibold text-[#374151] hover:bg-[#FAF9F7]"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#111827] px-6 text-[13px] font-bold text-white hover:bg-[#1F2937] disabled:opacity-60"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                <span>Save Updates</span>
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Convert to Registration Modal */}
      {convertTarget ? (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="convert-lead-modal-title"
        >
          <form
            onSubmit={handleConvertSubmit}
            noValidate
            className="max-h-[90vh] w-full max-w-2xl space-y-5 overflow-y-auto rounded-[22px] border border-[#F1EDE8] bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-[#F3F4F6] pb-3.5">
              <div>
                <h3
                  id="convert-lead-modal-title"
                  className="text-[17px] font-extrabold text-[#111827]"
                >
                  Convert Lead to Registration
                </h3>
                <p className="mt-0.5 text-[12.5px] text-[#6B7280]">
                  Finalize account credentials for{" "}
                  <strong>{convertTarget.businessName || getShortLeadId(convertTarget)}</strong> to
                  create a live member registration.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConvertTarget(null)}
                aria-label="Close convert modal"
                className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#FAF9F7] hover:text-[#111827]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-[12px] font-semibold text-[#374151]">
                  Owner Name <span className="text-[#EF4444]">*</span>
                </label>
                <input
                  type="text"
                  value={convertForm.ownerName}
                  onChange={(e) => setConvertForm((p) => ({ ...p, ownerName: e.target.value }))}
                  placeholder="Full name"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#374151]">
                  Username <span className="text-[#EF4444]">*</span>
                </label>
                <input
                  type="text"
                  value={convertForm.username}
                  onChange={(e) => setConvertForm((p) => ({ ...p, username: e.target.value }))}
                  placeholder="e.g. anbucafe"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#374151]">
                  Email Address <span className="text-[#EF4444]">*</span>
                </label>
                <input
                  type="email"
                  value={convertForm.email}
                  onChange={(e) => setConvertForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="owner@business.com"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#374151]">
                  Password <span className="text-[#EF4444]">*</span>
                </label>
                <input
                  type="password"
                  value={convertForm.password}
                  onChange={(e) => setConvertForm((p) => ({ ...p, password: e.target.value }))}
                  placeholder="Minimum 6 characters"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#374151]">
                  Business Name <span className="text-[#EF4444]">*</span>
                </label>
                <input
                  type="text"
                  value={convertForm.businessName}
                  onChange={(e) => setConvertForm((p) => ({ ...p, businessName: e.target.value }))}
                  placeholder="e.g. Anbu Cafe"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#374151]">
                  Category <span className="text-[#EF4444]">*</span>
                </label>
                <input
                  type="text"
                  value={convertForm.category}
                  onChange={(e) => setConvertForm((p) => ({ ...p, category: e.target.value }))}
                  placeholder="e.g. Food & Beverages"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#374151]">Mobile</label>
                <input
                  type="tel"
                  value={convertForm.mobile}
                  onChange={(e) => setConvertForm((p) => ({ ...p, mobile: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#374151]">WhatsApp</label>
                <input
                  type="tel"
                  value={convertForm.whatsappNumber}
                  onChange={(e) =>
                    setConvertForm((p) => ({ ...p, whatsappNumber: e.target.value }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#374151]">QR Theme</label>
                <select
                  value={convertForm.qrTheme}
                  onChange={(e) =>
                    setConvertForm((p) => ({ ...p, qrTheme: e.target.value as QrThemeKey }))
                  }
                  className={INPUT_CLASS}
                >
                  {QR_THEME_OPTIONS.map((t) => (
                    <option key={t.key} value={t.key}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#374151]">Address</label>
                <input
                  type="text"
                  value={convertForm.address}
                  onChange={(e) => setConvertForm((p) => ({ ...p, address: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#F3F4F6] pt-4">
              <button
                type="button"
                onClick={() => setConvertTarget(null)}
                className="h-10 rounded-full border border-[#E5E7EB] bg-white px-5 text-[13px] font-semibold text-[#374151] hover:bg-[#FAF9F7]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={converting}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#F97316] px-6 text-[13px] font-bold text-white shadow-[0_6px_14px_rgba(249,115,22,0.28)] hover:bg-[#EA580C] disabled:opacity-60"
              >
                {converting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Converting...</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4" />
                    <span>Confirm &amp; Register</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
