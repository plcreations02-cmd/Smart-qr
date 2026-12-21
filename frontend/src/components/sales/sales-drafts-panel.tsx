"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  FileEdit,
  Loader2,
  MessageCircle,
  Phone,
  Plus,
  RefreshCw,
  Search,
  UserPlus,
  X,
  XCircle,
} from "lucide-react";
import {
  SALES_LEAD_STATUS_OPTIONS,
  formatLeadDate,
  formatLeadDateTime,
  fromDateTimeLocalValue,
  getSalesLeadStatusMeta,
  getSalesLeads,
  getShortLeadId,
  toDateTimeLocalValue,
  toTelHref,
  toWhatsAppHref,
  updateSalesLead,
  type SalesLeadItem,
  type SalesLeadStatus,
} from "@/lib/sales-leads-api";
import { cn } from "@/lib/utils";

interface SalesDraftsPanelProps {
  refreshKey?: number;
  onCompleteRegistration: (lead: SalesLeadItem) => void;
  onNewDraft: () => void;
  onNotify?: (banner: { type: "success" | "error"; text: string }) => void;
  onCountChange?: (activeCount: number) => void;
}

const INPUT_CLASS =
  "mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] outline-none transition-colors focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15";

const TEXTAREA_CLASS =
  "mt-1.5 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] outline-none transition-colors focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15";

interface EditDraftState {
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

export function SalesDraftsPanel({
  refreshKey = 0,
  onCompleteRegistration,
  onNewDraft,
  onNotify,
  onCountChange,
}: SalesDraftsPanelProps) {
  const [leads, setLeads] = useState<SalesLeadItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<SalesLeadStatus | "">("");
  const [followUpDate, setFollowUpDate] = useState("");

  const [editingLead, setEditingLead] = useState<SalesLeadItem | null>(null);
  const [editForm, setEditForm] = useState<EditDraftState>({
    businessName: "",
    ownerName: "",
    mobile: "",
    whatsappNumber: "",
    email: "",
    category: "",
    address: "",
    status: "FOLLOW_UP_REQUIRED",
    followUpAt: "",
    notes: "",
    reasonForPostponing: "",
  });
  const [savingEdit, setSavingEdit] = useState(false);
  const [markingId, setMarkingId] = useState<string | null>(null);

  const loadLeads = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getSalesLeads({
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        followUpDate: followUpDate || undefined,
      });
      setLeads(data);
      if (onCountChange && !search.trim() && !statusFilter && !followUpDate) {
        const active = data.filter(
          (l) => l.status !== "CONVERTED" && l.status !== "NOT_INTERESTED"
        ).length;
        onCountChange(active);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load drafts.");
    } finally {
      setLoading(false);
    }
  }, [followUpDate, onCountChange, search, statusFilter]);

  useEffect(() => {
    void loadLeads();
  }, [loadLeads, refreshKey]);

  function openEditModal(lead: SalesLeadItem) {
    setEditingLead(lead);
    setEditForm({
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
    });
  }

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingLead) return;
    setSavingEdit(true);
    try {
      const updated = await updateSalesLead(editingLead.id, {
        businessName: editForm.businessName.trim() || undefined,
        ownerName: editForm.ownerName.trim() || undefined,
        mobile: editForm.mobile.trim() || undefined,
        whatsappNumber: editForm.whatsappNumber.trim() || undefined,
        email: editForm.email.trim() || undefined,
        category: editForm.category.trim() || undefined,
        address: editForm.address.trim() || undefined,
        status: editForm.status,
        followUpAt: fromDateTimeLocalValue(editForm.followUpAt),
        notes: editForm.notes.trim() || undefined,
        reasonForPostponing: editForm.reasonForPostponing.trim() || undefined,
      });
      setLeads((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setEditingLead(null);
      onNotify?.({
        type: "success",
        text: `Draft ${getShortLeadId(updated)} updated successfully.`,
      });
    } catch (err) {
      onNotify?.({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update draft.",
      });
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleMarkNotInterested(lead: SalesLeadItem) {
    setMarkingId(lead.id);
    try {
      const updated = await updateSalesLead(lead.id, {
        status: "NOT_INTERESTED",
      });
      setLeads((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      onNotify?.({
        type: "success",
        text: `${lead.businessName || getShortLeadId(lead)} marked as Not Interested.`,
      });
    } catch (err) {
      onNotify?.({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update draft status.",
      });
    } finally {
      setMarkingId(null);
    }
  }

  const hasActiveFilters = Boolean(search.trim() || statusFilter || followUpDate);

  return (
    <div className="mt-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-[#F1EDE8] bg-white p-4 shadow-[0_4px_18px_rgba(17,24,39,0.03)]">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative w-full min-w-[200px] sm:max-w-[260px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search org, contact, phone..."
              aria-label="Search drafts"
              className="h-9 w-full rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] pl-9 pr-3 text-[13px] text-[#111827] placeholder:text-[#9CA3AF] outline-none transition-colors focus:border-[#F97316] focus:bg-white"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as SalesLeadStatus | "")}
            aria-label="Filter by status"
            className="h-9 rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] px-3 text-[13px] text-[#111827] outline-none focus:border-[#F97316] focus:bg-white"
          >
            <option value="">All Statuses</option>
            {SALES_LEAD_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5 rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] px-2.5">
            <CalendarClock className="h-3.5 w-3.5 shrink-0 text-[#6B7280]" />
            <input
              type="date"
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
              aria-label="Filter by follow-up date"
              className="h-9 bg-transparent text-[12.5px] text-[#111827] outline-none"
            />
          </div>

          {hasActiveFilters ? (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setStatusFilter("");
                setFollowUpDate("");
              }}
              className="h-9 rounded-xl px-2.5 text-[12px] font-semibold text-[#6B7280] hover:bg-[#FAF9F7] hover:text-[#111827]"
            >
              Clear
            </button>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadLeads()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E5E0D8] bg-white px-3 text-[12.5px] font-semibold text-[#374151] hover:border-[#F97316] hover:text-[#EA580C]"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            Refresh
          </button>
          <button
            type="button"
            onClick={onNewDraft}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#F97316] px-4 text-[12.5px] font-bold text-white shadow-[0_4px_10px_rgba(249,115,22,0.22)] hover:bg-[#EA580C]"
          >
            <Plus className="h-4 w-4" />
            New Draft
          </button>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] font-medium text-[#B91C1C]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="overflow-hidden rounded-[20px] border border-[#F1EDE8] bg-white shadow-[0_4px_18px_rgba(17,24,39,0.035)]">
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-2 py-16">
            <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
            <span className="text-[12.5px] text-[#6B7280]">Loading your drafts...</span>
          </div>
        ) : leads.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF3E8] text-[#F97316]">
              <FileEdit className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-[15px] font-bold text-[#111827]">
              {hasActiveFilters ? "No drafts match your filters" : "No saved drafts yet"}
            </h3>
            <p className="mx-auto mt-1 max-w-sm text-[13px] text-[#6B7280]">
              {hasActiveFilters
                ? "Try clearing your search or status filter to view all follow-ups."
                : "Use Save as Draft on the Add Member form to capture partial business leads and follow up later."}
            </p>
            {!hasActiveFilters ? (
              <button
                type="button"
                onClick={onNewDraft}
                className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-full bg-[#F97316] px-5 text-[13px] font-bold text-white hover:bg-[#EA580C]"
              >
                <Plus className="h-4 w-4" />
                Add Lead / Draft
              </button>
            ) : null}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1060px] text-left text-[12.5px]">
              <thead className="border-b border-[#F1EDE8] bg-[#FAF9F7] text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                <tr>
                  <th className="px-4 py-3">Draft ID</th>
                  <th className="px-4 py-3">Organization</th>
                  <th className="px-4 py-3">Contact Person</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3">Follow-up Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Notes</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6]">
                {leads.map((lead) => {
                  const statusMeta = getSalesLeadStatusMeta(lead.status);
                  const shortId = getShortLeadId(lead);
                  const telHref = toTelHref(lead.mobile);
                  const waHref = toWhatsAppHref(lead.whatsappNumber || lead.mobile);
                  const due = isFollowUpDue(lead.followUpAt, lead.status);
                  const isConverted = lead.status === "CONVERTED";
                  const isNotInterested = lead.status === "NOT_INTERESTED";
                  const combinedNotes = [lead.notes, lead.reasonForPostponing]
                    .filter(Boolean)
                    .join(" · ");

                  return (
                    <tr key={lead.id} className="align-top transition-colors hover:bg-[#FFFBF7]">
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span className="rounded-md bg-[#111827]/5 px-2 py-0.5 font-mono text-[11px] font-bold text-[#111827]">
                          {shortId}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-[#111827]">
                          {lead.businessName || "Untitled Organization"}
                        </div>
                        <div className="text-[11px] text-[#6B7280]">{lead.category || "—"}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-[#111827]">
                          {lead.ownerName || "—"}
                        </div>
                        <div className="text-[11px] text-[#6B7280]">{lead.email || "—"}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        {lead.mobile ? (
                          <div className="flex items-center gap-1.5">
                            {telHref ? (
                              <a
                                href={telHref}
                                className="inline-flex items-center gap-1 font-medium text-[#111827] hover:text-[#EA580C]"
                              >
                                <Phone className="h-3 w-3 text-[#6B7280]" />
                                {lead.mobile}
                              </a>
                            ) : (
                              <span className="text-[#374151]">{lead.mobile}</span>
                            )}
                            {waHref ? (
                              <a
                                href={waHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`WhatsApp ${lead.mobile}`}
                                className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#DCFCE7] text-[#15803D] hover:bg-[#BBF7D0]"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                              </a>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-[#9CA3AF]">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-[#6B7280]">
                        {formatLeadDate(lead.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-[#6B7280]">
                        {formatLeadDate(lead.updatedAt)}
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
                        <p
                          title={combinedNotes || undefined}
                          className="line-clamp-2 text-[12px] text-[#4B5563]"
                        >
                          {combinedNotes || "—"}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(lead)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E5E0D8] bg-white px-2.5 text-[11.5px] font-semibold text-[#374151] hover:border-[#F97316] hover:text-[#EA580C]"
                          >
                            <FileEdit className="h-3.5 w-3.5" />
                            Edit
                          </button>

                          {!isConverted && !isNotInterested ? (
                            <button
                              type="button"
                              disabled={markingId === lead.id}
                              onClick={() => void handleMarkNotInterested(lead)}
                              title="Mark Not Interested"
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 text-[11.5px] font-semibold text-[#4B5563] hover:border-[#D1D5DB] hover:bg-[#F3F4F6] disabled:opacity-50"
                            >
                              {markingId === lead.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <XCircle className="h-3.5 w-3.5" />
                              )}
                              Not Interested
                            </button>
                          ) : null}

                          {!isConverted ? (
                            <button
                              type="button"
                              onClick={() => onCompleteRegistration(lead)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#F97316] px-2.5 text-[11.5px] font-bold text-white shadow-sm hover:bg-[#EA580C]"
                            >
                              <UserPlus className="h-3.5 w-3.5" />
                              Complete Reg.
                            </button>
                          ) : (
                            <span className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#DCFCE7] px-2.5 text-[11.5px] font-bold text-[#15803D]">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Converted
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Draft Modal */}
      {editingLead ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-draft-modal-title"
        >
          <form
            onSubmit={handleSaveEdit}
            className="max-h-[90vh] w-full max-w-2xl space-y-5 overflow-y-auto rounded-[22px] border border-[#F1EDE8] bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-[#F3F4F6] pb-3.5">
              <div>
                <div className="flex items-center gap-2">
                  <h3 id="edit-draft-modal-title" className="text-[17px] font-extrabold text-[#111827]">
                    Edit Draft Follow-up
                  </h3>
                  <span className="rounded-md bg-[#111827]/5 px-2 py-0.5 font-mono text-[11px] font-bold text-[#111827]">
                    {getShortLeadId(editingLead)}
                  </span>
                </div>
                <p className="mt-0.5 text-[12.5px] text-[#6B7280]">
                  Update customer details, follow-up schedule, or notes without finalizing registration.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingLead(null)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#FAF9F7] hover:text-[#111827]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-[12px] font-semibold text-[#374151]">
                  Organization / Business Name
                </label>
                <input
                  type="text"
                  value={editForm.businessName}
                  onChange={(e) => setEditForm((p) => ({ ...p, businessName: e.target.value }))}
                  placeholder="e.g. Anbu Cafe"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#374151]">
                  Category
                </label>
                <input
                  type="text"
                  value={editForm.category}
                  onChange={(e) => setEditForm((p) => ({ ...p, category: e.target.value }))}
                  placeholder="e.g. Food & Beverages"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#374151]">
                  Contact Person / Owner Name
                </label>
                <input
                  type="text"
                  value={editForm.ownerName}
                  onChange={(e) => setEditForm((p) => ({ ...p, ownerName: e.target.value }))}
                  placeholder="Full name"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#374151]">
                  Email Address
                </label>
                <input
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="owner@business.com"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#374151]">
                  Phone / Mobile
                </label>
                <input
                  type="tel"
                  value={editForm.mobile}
                  onChange={(e) => setEditForm((p) => ({ ...p, mobile: e.target.value }))}
                  placeholder="+91 98765 43210"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#374151]">
                  WhatsApp Number
                </label>
                <input
                  type="tel"
                  value={editForm.whatsappNumber}
                  onChange={(e) => setEditForm((p) => ({ ...p, whatsappNumber: e.target.value }))}
                  placeholder="+91 98765 43210"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#374151]">
                  Status
                </label>
                <select
                  value={editForm.status}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, status: e.target.value as SalesLeadStatus }))
                  }
                  className={INPUT_CLASS}
                >
                  {SALES_LEAD_STATUS_OPTIONS.filter((opt) => opt.value !== "CONVERTED").map(
                    (opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#374151]">
                  Preferred Follow-up Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  value={editForm.followUpAt}
                  onChange={(e) => setEditForm((p) => ({ ...p, followUpAt: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[12px] font-semibold text-[#374151]">
                  Address
                </label>
                <input
                  type="text"
                  value={editForm.address}
                  onChange={(e) => setEditForm((p) => ({ ...p, address: e.target.value }))}
                  placeholder="Street, City, PIN"
                  className={INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[12px] font-semibold text-[#374151]">
                  Requirements / Notes
                </label>
                <textarea
                  rows={2}
                  value={editForm.notes}
                  onChange={(e) => setEditForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Customer requirements, requested theme, remarks..."
                  className={TEXTAREA_CLASS}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[12px] font-semibold text-[#374151]">
                  Reason for Postponing
                </label>
                <textarea
                  rows={2}
                  value={editForm.reasonForPostponing}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, reasonForPostponing: e.target.value }))
                  }
                  placeholder="e.g. Waiting for owner approval, payment next week..."
                  className={TEXTAREA_CLASS}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#F3F4F6] pt-4">
              <button
                type="button"
                onClick={() => setEditingLead(null)}
                className="h-10 rounded-full border border-[#E5E7EB] bg-white px-5 text-[13px] font-semibold text-[#374151] hover:bg-[#FAF9F7]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#111827] px-6 text-[13px] font-bold text-white hover:bg-[#1F2937] disabled:opacity-60"
              >
                {savingEdit ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                <span>Save Changes</span>
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
