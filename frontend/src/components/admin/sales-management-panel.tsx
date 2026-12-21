"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileEdit,
  KeyRound,
  Loader2,
  Pencil,
  Power,
  UserPlus,
  Users,
  X,
  XCircle,
} from "lucide-react";
import {
  createAdminSalesExecutive,
  decideAdminChangeRequest,
  formatAdminDate,
  getAdminChangeRequests,
  getAdminSalesExecutives,
  resetAdminSalesExecutivePassword,
  updateAdminSalesExecutive,
  updateAdminSalesExecutiveStatus,
  type AdminChangeRequestItem,
  type AdminSalesExecutiveItem,
} from "@/lib/admin-api";
import { cn } from "@/lib/utils";

interface SalesManagementPanelProps {
  isAuthenticated: boolean;
}

const INPUT_CLASS =
  "mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] outline-none focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15";

export function SalesManagementPanel({ isAuthenticated }: SalesManagementPanelProps) {
  const [subTab, setSubTab] = useState<"executives" | "requests">("executives");
  const [executives, setExecutives] = useState<AdminSalesExecutiveItem[]>([]);
  const [requests, setRequests] = useState<AdminChangeRequestItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [editingExec, setEditingExec] = useState<AdminSalesExecutiveItem | null>(null);
  const [resetExec, setResetExec] = useState<AdminSalesExecutiveItem | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [formState, setFormState] = useState({
    fullName: "",
    email: "",
    username: "",
    phone: "",
    password: "",
  });

  const loadAll = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    const [execRes, reqRes] = await Promise.allSettled([
      getAdminSalesExecutives(),
      getAdminChangeRequests(),
    ]);
    if (execRes.status === "fulfilled") {
      setExecutives(execRes.value);
    }
    if (reqRes.status === "fulfilled") {
      setRequests(reqRes.value);
    }
    setLoading(false);
  }, [isAuthenticated]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleCreateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBanner(null);
    if (!formState.fullName.trim() || !formState.email.trim() || formState.password.length < 6) {
      setBanner({
        type: "error",
        text: "Full name, email, and a password (min 6 chars) are required.",
      });
      return;
    }
    setSubmitting(true);
    try {
      await createAdminSalesExecutive({
        fullName: formState.fullName.trim(),
        email: formState.email.trim(),
        username: formState.username.trim() || undefined,
        phone: formState.phone.trim() || undefined,
        password: formState.password,
      });
      setCreateOpen(false);
      setFormState({ fullName: "", email: "", username: "", phone: "", password: "" });
      setBanner({ type: "success", text: "Sales Executive created successfully." });
      await loadAll();
    } catch (error) {
      setBanner({
        type: "error",
        text: error instanceof Error ? error.message : "Failed to create Sales Executive.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEditSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingExec) return;
    setBanner(null);
    setSubmitting(true);
    try {
      await updateAdminSalesExecutive(editingExec.id, {
        fullName: formState.fullName.trim(),
        email: formState.email.trim(),
        username: formState.username.trim() || undefined,
        phone: formState.phone.trim() || undefined,
      });
      setEditingExec(null);
      setBanner({ type: "success", text: "Sales Executive updated successfully." });
      await loadAll();
    } catch (error) {
      setBanner({
        type: "error",
        text: error instanceof Error ? error.message : "Failed to update Sales Executive.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleStatus(exec: AdminSalesExecutiveItem) {
    setBanner(null);
    try {
      await updateAdminSalesExecutiveStatus(exec.id, !exec.isActive);
      setBanner({
        type: "success",
        text: `${exec.fullName} is now ${!exec.isActive ? "Active" : "Inactive"}.`,
      });
      await loadAll();
    } catch (error) {
      setBanner({
        type: "error",
        text: error instanceof Error ? error.message : "Failed to update status.",
      });
    }
  }

  async function handleResetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!resetExec) return;
    if (newPassword.length < 6) {
      setBanner({ type: "error", text: "New password must be at least 6 characters." });
      return;
    }
    setSubmitting(true);
    try {
      await resetAdminSalesExecutivePassword(resetExec.id, newPassword);
      setResetExec(null);
      setNewPassword("");
      setBanner({ type: "success", text: `Password reset for ${resetExec.fullName}.` });
    } catch (error) {
      setBanner({
        type: "error",
        text: error instanceof Error ? error.message : "Failed to reset password.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDecideRequest(id: string, decision: "APPROVED" | "REJECTED") {
    setBanner(null);
    try {
      await decideAdminChangeRequest(id, { decision });
      setBanner({
        type: "success",
        text: `Change request ${decision === "APPROVED" ? "approved" : "rejected"}.`,
      });
      const next = await getAdminChangeRequests();
      setRequests(next);
    } catch (error) {
      setBanner({
        type: "error",
        text: error instanceof Error ? error.message : "Failed to decide change request.",
      });
    }
  }

  const pendingRequestsCount = requests.filter(
    (r) => (r.status ?? "").toUpperCase() === "PENDING"
  ).length;

  return (
    <div className="mt-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-[#F1EDE8] bg-white p-4 shadow-sm">
        <div className="inline-flex rounded-xl border border-[#F1EDE8] bg-[#FAF9F7] p-1">
          <button
            type="button"
            onClick={() => setSubTab("executives")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-[12.5px] font-semibold transition",
              subTab === "executives"
                ? "bg-white text-[#EA580C] shadow-sm"
                : "text-[#6B7280] hover:text-[#111827]"
            )}
          >
            <Users className="h-3.5 w-3.5" />
            Sales Executives ({executives.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("requests")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-[12.5px] font-semibold transition",
              subTab === "requests"
                ? "bg-white text-[#EA580C] shadow-sm"
                : "text-[#6B7280] hover:text-[#111827]"
            )}
          >
            <FileEdit className="h-3.5 w-3.5" />
            Change Requests
            {pendingRequestsCount > 0 ? (
              <span className="rounded-full bg-[#F97316] px-1.5 py-0.5 text-[10px] font-bold text-white">
                {pendingRequestsCount}
              </span>
            ) : null}
          </button>
        </div>

        {subTab === "executives" ? (
          <button
            type="button"
            onClick={() => {
              setFormState({ fullName: "", email: "", username: "", phone: "", password: "" });
              setCreateOpen(true);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#F97316] px-4 text-[12.5px] font-bold text-white hover:bg-[#EA580C]"
          >
            <UserPlus className="h-4 w-4" />
            Add Sales Executive
          </button>
        ) : null}
      </div>

      {banner ? (
        <div
          role="status"
          className={cn(
            "flex items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-[13px] font-medium",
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
          <button type="button" onClick={() => setBanner(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {subTab === "executives" ? (
        <div className="overflow-hidden rounded-[18px] border border-[#F1EDE8] bg-white shadow-sm">
          {loading ? (
            <div className="flex justify-center py-14">
              <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
            </div>
          ) : executives.length === 0 ? (
            <div className="py-14 text-center text-[13.5px] text-[#6B7280]">
              No sales executives added yet. Click &ldquo;Add Sales Executive&rdquo; to create one.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-[13px]">
                <thead className="border-b border-[#F1EDE8] bg-[#FAF9F7] text-[11.5px] font-semibold uppercase tracking-wide text-[#6B7280]">
                  <tr>
                    <th className="px-5 py-3.5">Executive</th>
                    <th className="px-5 py-3.5">Contact</th>
                    <th className="px-5 py-3.5">Members</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Created</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F6]">
                  {executives.map((exec) => {
                    const count =
                      exec.counts?.totalMembers ??
                      exec.memberCount ??
                      exec._count?.assignedMembers ??
                      exec._count?.members ??
                      0;
                    return (
                      <tr key={exec.id} className="hover:bg-[#FFFBF7]">
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-[#111827]">{exec.fullName}</div>
                          {exec.username ? (
                            <div className="text-[11.5px] text-[#EA580C]">@{exec.username}</div>
                          ) : null}
                        </td>
                        <td className="px-5 py-3.5 text-[#374151]">
                          <div>{exec.email}</div>
                          {exec.phone ? (
                            <div className="text-[11.5px] text-[#6B7280]">{exec.phone}</div>
                          ) : null}
                        </td>
                        <td className="px-5 py-3.5 font-bold text-[#111827]">{count}</td>
                        <td className="px-5 py-3.5">
                          <span
                            className={cn(
                              "inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                              exec.isActive
                                ? "bg-[#DCFCE7] text-[#15803D]"
                                : "bg-[#FEE2E2] text-[#B91C1C]"
                            )}
                          >
                            {exec.isActive ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-[12px] text-[#6B7280]">
                          {formatAdminDate(exec.createdAt)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingExec(exec);
                                setFormState({
                                  fullName: exec.fullName,
                                  email: exec.email,
                                  username: exec.username ?? "",
                                  phone: exec.phone ?? "",
                                  password: "",
                                });
                              }}
                              title="Edit"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E0D8] bg-white text-[#374151] hover:border-[#F97316] hover:text-[#EA580C]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setResetExec(exec);
                                setNewPassword("");
                              }}
                              title="Reset Password"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E0D8] bg-white text-[#374151] hover:border-[#F97316] hover:text-[#EA580C]"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleToggleStatus(exec)}
                              title={exec.isActive ? "Deactivate" : "Activate"}
                              className={cn(
                                "inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11.5px] font-semibold",
                                exec.isActive
                                  ? "border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]"
                                  : "border border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D] hover:bg-[#DCFCE7]"
                              )}
                            >
                              <Power className="h-3.5 w-3.5" />
                              {exec.isActive ? "Deactivate" : "Activate"}
                            </button>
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
      ) : (
        <div className="rounded-[18px] border border-[#F1EDE8] bg-white p-5 shadow-sm">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
            </div>
          ) : requests.length === 0 ? (
            <div className="py-12 text-center text-[13.5px] text-[#6B7280]">
              No locked-field change requests pending right now.
            </div>
          ) : (
            <div className="space-y-3">
              {requests.map((req) => {
                const isPending = (req.status ?? "").toUpperCase() === "PENDING";
                return (
                  <div
                    key={req.id}
                    className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-[#F1EDE8] bg-[#FAF9F7] p-4"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#111827]">
                          {req.member?.businessName || "Member"}
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10.5px] font-bold",
                            req.status === "APPROVED"
                              ? "bg-[#DCFCE7] text-[#15803D]"
                              : req.status === "REJECTED"
                                ? "bg-[#FEE2E2] text-[#B91C1C]"
                                : "bg-[#FEF3C7] text-[#B45309]"
                          )}
                        >
                          {req.status}
                        </span>
                        <span className="text-[11.5px] text-[#6B7280]">
                          {formatAdminDate(req.createdAt)}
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
                        {req.reason || req.message || "—"}
                      </div>
                    </div>

                    {isPending ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleDecideRequest(req.id, "REJECTED")}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 text-[12px] font-semibold text-[#B91C1C] hover:bg-[#FEE2E2]"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDecideRequest(req.id, "APPROVED")}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#15803D] px-3 text-[12px] font-semibold text-white hover:bg-[#166534]"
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
        </div>
      )}

      {/* Create / Edit Modal */}
      {createOpen || editingExec ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={editingExec ? handleEditSubmit : handleCreateSubmit}
            className="w-full max-w-md space-y-4 rounded-[18px] border border-[#F1EDE8] bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#F3F4F6] pb-3">
              <h3 className="text-[16px] font-extrabold text-[#111827]">
                {editingExec ? "Edit Sales Executive" : "Add Sales Executive"}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setCreateOpen(false);
                  setEditingExec(null);
                }}
              >
                <X className="h-4 w-4 text-[#6B7280]" />
              </button>
            </div>
            <div>
              <label className="text-[12.5px] font-semibold text-[#374151]">Full Name *</label>
              <input
                type="text"
                required
                value={formState.fullName}
                onChange={(e) => setFormState((p) => ({ ...p, fullName: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="text-[12.5px] font-semibold text-[#374151]">Email *</label>
              <input
                type="email"
                required
                value={formState.email}
                onChange={(e) => setFormState((p) => ({ ...p, email: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[12.5px] font-semibold text-[#374151]">Username</label>
                <input
                  type="text"
                  value={formState.username}
                  onChange={(e) => setFormState((p) => ({ ...p, username: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="text-[12.5px] font-semibold text-[#374151]">Phone</label>
                <input
                  type="tel"
                  value={formState.phone}
                  onChange={(e) => setFormState((p) => ({ ...p, phone: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            {!editingExec ? (
              <div>
                <label className="text-[12.5px] font-semibold text-[#374151]">Password *</label>
                <input
                  type="password"
                  required
                  value={formState.password}
                  onChange={(e) => setFormState((p) => ({ ...p, password: e.target.value }))}
                  placeholder="Min 6 characters"
                  className={INPUT_CLASS}
                />
              </div>
            ) : null}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setCreateOpen(false);
                  setEditingExec(null);
                }}
                className="h-9 rounded-full border border-[#E5E7EB] px-4 text-[12.5px] font-semibold text-[#374151]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#F97316] px-5 text-[12.5px] font-bold text-white hover:bg-[#EA580C] disabled:opacity-65"
              >
                {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {editingExec ? "Save Changes" : "Create"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Reset Password Modal */}
      {resetExec ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleResetPassword}
            className="w-full max-w-sm space-y-4 rounded-[18px] border border-[#F1EDE8] bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#F3F4F6] pb-3">
              <h3 className="text-[16px] font-extrabold text-[#111827]">
                Reset Password
              </h3>
              <button type="button" onClick={() => setResetExec(null)}>
                <X className="h-4 w-4 text-[#6B7280]" />
              </button>
            </div>
            <p className="text-[12.5px] text-[#6B7280]">
              Set a new password for <strong>{resetExec.fullName}</strong>.
            </p>
            <div>
              <label className="text-[12.5px] font-semibold text-[#374151]">New Password</label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 6 characters"
                className={INPUT_CLASS}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetExec(null)}
                className="h-9 rounded-full border border-[#E5E7EB] px-4 text-[12.5px] font-semibold text-[#374151]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#F97316] px-5 text-[12.5px] font-bold text-white hover:bg-[#EA580C] disabled:opacity-65"
              >
                {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Reset Password
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
