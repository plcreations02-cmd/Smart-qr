/* eslint-disable @next/next/no-img-element */
"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  FileImage,
  Link2,
  Loader2,
  Upload,
  User,
  X,
  XCircle,
} from "lucide-react";
import {
  formatShortDateTime,
  getMyPayments,
  isValidHttpUrl,
  submitMyPayment,
  type MemberPaymentRecord,
  type MemberPaymentsResponse,
  type MemberProfile,
} from "@/lib/member-api";
import { cn } from "@/lib/utils";

interface MemberPaymentPanelProps {
  profile: MemberProfile;
  onPaymentSubmitted: () => void;
}

const PAYMENT_METHODS = [
  { value: "UPI", label: "UPI" },
  { value: "NEFT", label: "NEFT" },
  { value: "IMPS", label: "IMPS" },
  { value: "BANK_TRANSFER", label: "Bank Transfer" },
] as const;

type PaymentMethod = (typeof PAYMENT_METHODS)[number]["value"];

const ALLOWED_PROOF_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);
const MAX_PROOF_FILE_BYTES = 512 * 1024;

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getStatusBannerInfo(status: string) {
  switch (status) {
    case "APPROVED":
      return {
        label: "Payment Approved",
        badgeClass: "bg-[#DCFCE7] text-[#15803D]",
        panelClass: "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]",
        description:
          "Your registration payment has been verified and approved. You can now configure your QR content and unlock downloads.",
        icon: CheckCircle2,
      };
    case "PAYMENT_SUBMITTED":
      return {
        label: "Awaiting Admin Verification",
        badgeClass: "bg-[#FFF7ED] text-[#EA580C]",
        panelClass: "border-[#FED7AA] bg-[#FFF7ED] text-[#9A3412]",
        description:
          "Payment Submitted — awaiting admin verification. Our team will review your transaction details and approve your account shortly.",
        icon: Clock,
      };
    case "REJECTED":
      return {
        label: "Payment Rejected",
        badgeClass: "bg-[#FEE2E2] text-[#B91C1C]",
        panelClass: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]",
        description:
          "Your previous payment submission was rejected. Please review the reason below and resubmit valid payment details.",
        icon: XCircle,
      };
    default:
      return {
        label: "Payment Pending",
        badgeClass: "bg-[#FEF3C7] text-[#B45309]",
        panelClass: "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]",
        description:
          "Complete your one-time registration fee and submit your transaction reference below to unlock your Smart QR.",
        icon: Clock,
      };
  }
}

function PaymentRowBadge({ status }: { status: string }) {
  if (status === "VERIFIED") {
    return (
      <span className="inline-flex rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-bold text-[#15803D]">
        Approved
      </span>
    );
  }
  if (status === "REJECTED") {
    return (
      <span className="inline-flex rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-[11px] font-bold text-[#B91C1C]">
        Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-bold text-[#B45309]">
      Awaiting Verification
    </span>
  );
}

export function MemberPaymentPanel({
  profile,
  onPaymentSubmitted,
}: MemberPaymentPanelProps) {
  const [data, setData] = useState<MemberPaymentsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [transactionRef, setTransactionRef] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("UPI");
  const [payerName, setPayerName] = useState(profile.ownerName || "");
  const [paymentDate, setPaymentDate] = useState(getTodayIsoDate);
  const [proofNote, setProofNote] = useState("");
  const [proofUrlInput, setProofUrlInput] = useState("");
  const [proofFileDataUri, setProofFileDataUri] = useState("");
  const [proofFileName, setProofFileName] = useState("");
  const [proofFileError, setProofFileError] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const fetchPayments = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const response = await getMyPayments();
      setData(response);
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : "Unable to load payment details right now."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchPayments();
  }, [fetchPayments]);

  const applicationStatus =
    data?.applicationStatus ?? profile.applicationStatus ?? "PENDING_PAYMENT";
  const registrationFeeInr = data?.registrationFeeInr ?? 100;
  const decisionNote = data?.decisionNote ?? profile.decisionNote ?? null;
  const payments: MemberPaymentRecord[] = data?.payments ?? [];
  const canSubmit =
    applicationStatus === "PENDING_PAYMENT" || applicationStatus === "REJECTED";
  const banner = getStatusBannerInfo(applicationStatus);
  const BannerIcon = banner.icon;

  function handleProofFileChange(event: ChangeEvent<HTMLInputElement>) {
    setProofFileError("");
    setFormError(null);

    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    if (!ALLOWED_PROOF_MIME_TYPES.has(file.type)) {
      setProofFileError("Only PNG, JPEG, or WebP images are allowed.");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }

    if (file.size > MAX_PROOF_FILE_BYTES) {
      setProofFileError(
        `File is too large (${Math.round(file.size / 1024)} KB). Maximum size is 512 KB.`
      );
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setProofFileDataUri(reader.result);
        setProofFileName(file.name);
        setProofUrlInput("");
      } else {
        setProofFileError("Could not read the selected image file.");
      }
    };
    reader.onerror = () => {
      setProofFileError("Could not read the selected image file.");
    };
    reader.readAsDataURL(file);
  }

  function handleRemoveProofFile() {
    setProofFileDataUri("");
    setProofFileName("");
    setProofFileError("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    setFormError(null);
    setSuccessMessage(null);

    const trimmedRef = transactionRef.trim();
    const trimmedPayer = payerName.trim();
    const trimmedNote = proofNote.trim();
    const trimmedProofUrl = proofUrlInput.trim();

    if (!trimmedRef || trimmedRef.length < 4) {
      setFormError("Transaction ID / Receipt Number is required (minimum 4 characters).");
      return;
    }

    if (proofFileError) {
      setFormError(proofFileError);
      return;
    }

    if (!proofFileDataUri && trimmedProofUrl && !isValidHttpUrl(trimmedProofUrl)) {
      setFormError("Proof URL must start with http:// or https://");
      return;
    }

    const finalProofUrl = proofFileDataUri || trimmedProofUrl || undefined;

    setIsSubmitting(true);
    try {
      await submitMyPayment({
        transactionRef: trimmedRef,
        paymentMethod,
        payerName: trimmedPayer || undefined,
        paymentDate: paymentDate || undefined,
        proofUrl: finalProofUrl,
        proofNote: trimmedNote || undefined,
        amountInr: registrationFeeInr,
      });

      setTransactionRef("");
      setProofNote("");
      setProofUrlInput("");
      handleRemoveProofFile();
      setSuccessMessage(
        "Payment submitted successfully! Your submission is now awaiting admin verification."
      );
      await fetchPayments();
      onPaymentSubmitted();
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Unable to submit payment right now. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mt-6 space-y-6">
      <section className="rounded-[22px] border border-[#F1EDE8] bg-white p-6 shadow-[0_6px_24px_rgba(17,24,39,0.035)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3F4F6] pb-4">
          <div>
            <h2 className="text-[18px] font-extrabold text-[#111827]">
              Registration Payment
            </h2>
            <p className="mt-0.5 text-[13px] text-[#6B7280]">
              One-time registration fee to activate your Smart QR account.
            </p>
          </div>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-bold",
              banner.badgeClass
            )}
          >
            <BannerIcon className="h-3.5 w-3.5" />
            <span>{banner.label}</span>
          </span>
        </div>

        <div
          className={cn(
            "mt-5 flex items-start gap-3 rounded-2xl border p-4 text-[13px]",
            banner.panelClass
          )}
        >
          <BannerIcon className="mt-0.5 h-5 w-5 shrink-0" />
          <div className="space-y-1">
            <p className="font-semibold">{banner.description}</p>
            {applicationStatus === "REJECTED" && decisionNote ? (
              <p className="text-[12.5px]">
                <strong>Rejection reason:</strong> {decisionNote}
              </p>
            ) : null}
          </div>
        </div>

        <div className="mt-5 rounded-2xl border border-[#FFE4C8] bg-[#FFF7ED] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11.5px] font-bold uppercase tracking-[0.05em] text-[#9A3412]">
                Registration Fee
              </div>
              <div className="mt-0.5 text-[28px] font-extrabold leading-tight text-[#EA580C]">
                ₹{registrationFeeInr}
              </div>
            </div>
            <div className="max-w-md text-[12.5px] leading-relaxed text-[#7C2D12]">
              Transfer <strong>₹{registrationFeeInr}</strong> via UPI, NEFT, IMPS, or Bank
              Transfer. Then enter your Transaction ID / Receipt Number and upload an optional
              proof screenshot for admin verification.
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-10 text-[#6B7280]">
            <Loader2 className="h-5 w-5 animate-spin text-[#F97316]" />
            <span className="ml-2 text-[13px]">Loading payment details...</span>
          </div>
        ) : loadError ? (
          <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] text-[#B91C1C]">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={() => void fetchPayments()}
              className="rounded-lg bg-white px-3 py-1 text-[12px] font-semibold text-[#B91C1C] ring-1 ring-[#FECACA]"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            {successMessage ? (
              <div
                role="status"
                className="mt-5 flex items-center gap-2.5 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-[13px] font-medium text-[#15803D]"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{successMessage}</span>
              </div>
            ) : null}

            {canSubmit ? (
              <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
                <h3 className="text-[14px] font-bold text-[#111827]">
                  {applicationStatus === "REJECTED"
                    ? "Resubmit Payment Details"
                    : "Submit Payment Details"}
                </h3>

                {formError ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[12.5px] font-medium text-[#B91C1C]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                ) : null}

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <label
                      htmlFor="member-tx-ref"
                      className="mb-1 block text-[12.5px] font-semibold text-[#374151]"
                    >
                      Transaction ID / Receipt Number <span className="text-[#EF4444]">*</span>
                    </label>
                    <input
                      id="member-tx-ref"
                      type="text"
                      value={transactionRef}
                      onChange={(e) => {
                        setTransactionRef(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder="Enter UTR or receipt number"
                      className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] outline-none transition-colors focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="member-pay-method"
                      className="mb-1 block text-[12.5px] font-semibold text-[#374151]"
                    >
                      Payment Method <span className="text-[#EF4444]">*</span>
                    </label>
                    <div className="flex h-10 items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-3 transition-colors focus-within:border-[#F97316] focus-within:ring-2 focus-within:ring-[#F97316]/15">
                      <CreditCard className="h-4 w-4 shrink-0 text-[#6B7280]" />
                      <select
                        id="member-pay-method"
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                        className="w-full bg-transparent text-[13.5px] text-[#111827] outline-none"
                      >
                        {PAYMENT_METHODS.map((m) => (
                          <option key={m.value} value={m.value}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="member-payer-name"
                      className="mb-1 block text-[12.5px] font-semibold text-[#374151]"
                    >
                      Payer Name
                    </label>
                    <div className="flex h-10 items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-3 transition-colors focus-within:border-[#F97316] focus-within:ring-2 focus-within:ring-[#F97316]/15">
                      <User className="h-4 w-4 shrink-0 text-[#6B7280]" />
                      <input
                        id="member-payer-name"
                        type="text"
                        value={payerName}
                        onChange={(e) => setPayerName(e.target.value)}
                        placeholder="Account holder name"
                        className="w-full bg-transparent text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="member-pay-date"
                      className="mb-1 block text-[12.5px] font-semibold text-[#374151]"
                    >
                      Payment Date
                    </label>
                    <div className="flex h-10 items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-3 transition-colors focus-within:border-[#F97316] focus-within:ring-2 focus-within:ring-[#F97316]/15">
                      <Calendar className="h-4 w-4 shrink-0 text-[#6B7280]" />
                      <input
                        id="member-pay-date"
                        type="date"
                        value={paymentDate}
                        onChange={(e) => setPaymentDate(e.target.value)}
                        className="w-full bg-transparent text-[13.5px] text-[#111827] outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#374151]">
                    Proof Screenshot Upload{" "}
                    <span className="font-normal text-[#6B7280]">
                      (Optional — PNG, JPEG, WebP up to 512 KB)
                    </span>
                  </label>

                  {proofFileDataUri ? (
                    <div className="flex items-center gap-3 rounded-xl border border-[#E5E7EB] bg-[#FAF9F7] p-2.5">
                      <img
                        src={proofFileDataUri}
                        alt="Payment proof preview"
                        className="h-14 w-14 shrink-0 rounded-lg border border-[#E5E7EB] object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 truncate text-[13px] font-semibold text-[#111827]">
                          <FileImage className="h-4 w-4 shrink-0 text-[#F97316]" />
                          <span className="truncate">{proofFileName}</span>
                        </p>
                        <p className="text-[11.5px] text-[#6B7280]">
                          Attached and ready to submit
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemoveProofFile}
                        aria-label="Remove proof image"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#6B7280] hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <label
                        htmlFor="member-proof-file"
                        className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#D1D5DB] bg-[#FAF9F7] px-4 py-3 text-[13px] font-medium text-[#4B5563] transition-colors hover:border-[#F97316] hover:bg-[#FFF7ED] hover:text-[#EA580C]"
                      >
                        <Upload className="h-4 w-4" />
                        <span>Click to upload payment screenshot</span>
                        <input
                          ref={fileInputRef}
                          id="member-proof-file"
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={handleProofFileChange}
                          className="sr-only"
                        />
                      </label>

                      <div className="flex h-10 items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-3 transition-colors focus-within:border-[#F97316] focus-within:ring-2 focus-within:ring-[#F97316]/15">
                        <Link2 className="h-4 w-4 shrink-0 text-[#6B7280]" />
                        <input
                          id="member-proof-url"
                          type="url"
                          value={proofUrlInput}
                          onChange={(e) => setProofUrlInput(e.target.value)}
                          placeholder="Or paste an https:// proof URL (optional)"
                          className="w-full bg-transparent text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {proofFileError ? (
                    <p className="mt-1 text-[11.5px] font-medium text-[#DC2626]">
                      {proofFileError}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="member-proof-note"
                    className="mb-1 block text-[12.5px] font-semibold text-[#374151]"
                  >
                    Proof Note{" "}
                    <span className="font-normal text-[#6B7280]">(Optional)</span>
                  </label>
                  <input
                    id="member-proof-note"
                    type="text"
                    value={proofNote}
                    onChange={(e) => setProofNote(e.target.value)}
                    placeholder="Any helpful note for admin verification"
                    className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] outline-none transition-colors focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15"
                  />
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#F97316] px-6 text-[13.5px] font-bold text-white shadow-[0_6px_14px_rgba(249,115,22,0.28)] transition-colors hover:bg-[#EA580C] disabled:opacity-65"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Submitting...</span>
                      </>
                    ) : (
                      <span>Submit Payment</span>
                    )}
                  </button>
                </div>
              </form>
            ) : null}
          </>
        )}
      </section>

      <section className="rounded-[22px] border border-[#F1EDE8] bg-white p-6 shadow-[0_6px_24px_rgba(17,24,39,0.035)]">
        <h3 className="text-[15.5px] font-bold text-[#111827]">
          Payment History
        </h3>
        {payments.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-[#E5E7EB] bg-[#FAF9F7] px-4 py-6 text-center text-[13px] text-[#6B7280]">
            No payment submissions yet.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-[13px]">
              <thead className="border-b border-[#F1EDE8] bg-[#FAF9F7] text-[11.5px] font-semibold uppercase tracking-wide text-[#6B7280]">
                <tr>
                  <th className="px-4 py-2.5">Amount</th>
                  <th className="px-4 py-2.5">Transaction Ref</th>
                  <th className="px-4 py-2.5">Method</th>
                  <th className="px-4 py-2.5">Payment Date</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Submitted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6]">
                {payments.map((payment) => (
                  <tr key={payment.id}>
                    <td className="px-4 py-3 font-bold text-[#111827]">
                      ₹{payment.amountInr}
                    </td>
                    <td className="px-4 py-3 font-mono text-[12px] text-[#374151]">
                      {payment.transactionRef || "—"}
                    </td>
                    <td className="px-4 py-3 text-[#4B5563]">
                      {payment.paymentMethod || "—"}
                    </td>
                    <td className="px-4 py-3 text-[#4B5563]">
                      {payment.paymentDate ? payment.paymentDate.slice(0, 10) : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <PaymentRowBadge status={payment.status} />
                    </td>
                    <td className="px-4 py-3 text-[12px] text-[#6B7280]">
                      {formatShortDateTime(payment.submittedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
