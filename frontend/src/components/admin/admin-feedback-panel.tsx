"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Building2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  Loader2,
  LogIn,
  MessageSquare,
  RotateCcw,
  Search,
  Star,
  TrendingDown,
  X,
} from "lucide-react";
import {
  formatShortDateTime,
  getAdminFeedback,
  getAdminFeedbackDetail,
  isValidHttpUrl,
} from "@/lib/member-api";
import { cn } from "@/lib/utils";

interface AdminFeedbackPanelProps {
  isAuthenticated: boolean;
}

type AdminFeedbackResponse = Awaited<ReturnType<typeof getAdminFeedback>>;
type AdminFeedbackItem = AdminFeedbackResponse["items"][number];
type AdminFeedbackDetail = Awaited<ReturnType<typeof getAdminFeedbackDetail>>;
type RatingDistribution = AdminFeedbackResponse["summary"]["ratingDistribution"];

const STAR_LEVELS = [5, 4, 3, 2, 1] as const;
const PAGE_LIMIT = 10;

function getDistributionCount(
  distribution: RatingDistribution | undefined,
  star: number
): number {
  if (!distribution) {
    return 0;
  }
  const value = (distribution as Record<number | string, number | undefined>)[star];
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function getSafeExternalUrl(url: string | null | undefined): string | null {
  if (!url) {
    return null;
  }
  const trimmed = url.trim();
  if (!trimmed || !isValidHttpUrl(trimmed)) {
    return null;
  }
  return trimmed;
}

function RatingStars({
  rating,
  size = "sm",
}: {
  rating: number;
  size?: "sm" | "md";
}) {
  const iconClass = size === "md" ? "h-4 w-4" : "h-3.5 w-3.5";
  const rounded = Math.round(rating);
  return (
    <span
      className="inline-flex items-center gap-0.5"
      aria-label={`${rating} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={cn(
            iconClass,
            star <= rounded
              ? "fill-[#F59E0B] text-[#F59E0B]"
              : "fill-transparent text-[#D1D5DB]"
          )}
        />
      ))}
    </span>
  );
}

function resolveBusinessName(item: AdminFeedbackItem): string {
  const maybeItem = item as AdminFeedbackItem & {
    businessName?: string;
    business?: { businessName?: string | null };
  };
  return (
    maybeItem.business?.businessName?.trim() ||
    maybeItem.businessName?.trim() ||
    "Unknown Business"
  );
}

export function AdminFeedbackPanel({
  isAuthenticated,
}: AdminFeedbackPanelProps) {
  const [search, setSearch] = useState<string>("");
  const [businessId, setBusinessId] = useState<string>("");
  const [ratingFilter, setRatingFilter] = useState<string>("");
  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");
  const [page, setPage] = useState<number>(1);
  const [data, setData] = useState<AdminFeedbackResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminFeedbackDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const fetchFeedback = useCallback(async () => {
    if (!isAuthenticated) {
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const result = await getAdminFeedback({
        search: search.trim() || undefined,
        businessId: businessId || undefined,
        rating: ratingFilter ? Number(ratingFilter) : undefined,
        from: fromDate || undefined,
        to: toDate || undefined,
        page,
        limit: PAGE_LIMIT,
      });
      setData(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load feedback across businesses right now."
      );
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, search, businessId, ratingFilter, fromDate, toDate, page]);

  useEffect(() => {
    if (!isAuthenticated) {
      setData(null);
      setError(null);
      setLoading(false);
      return;
    }
    void fetchFeedback();
  }, [isAuthenticated, fetchFeedback]);

  async function handleViewDetail(id: string) {
    setSelectedId(id);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(true);
    try {
      const result = await getAdminFeedbackDetail(id);
      setDetail(result);
    } catch (err) {
      setDetailError(
        err instanceof Error
          ? err.message
          : "Failed to load feedback details."
      );
    } finally {
      setDetailLoading(false);
    }
  }

  function handleCloseModal() {
    setSelectedId(null);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(false);
  }

  function handleClearFilters() {
    setSearch("");
    setBusinessId("");
    setRatingFilter("");
    setFromDate("");
    setToDate("");
    setPage(1);
  }

  const hasFilters = Boolean(
    search.trim() || businessId || ratingFilter || fromDate || toDate
  );

  if (!isAuthenticated) {
    return (
      <section className="mt-5 rounded-[22px] border border-[#F1EDE8] bg-white p-8 shadow-[0_6px_24px_rgba(17,24,39,0.035)]">
        <div className="mx-auto flex max-w-md flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF3E8] text-[#F97316]">
            <MessageSquare className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-[18px] font-extrabold text-[#111827]">
            Sign in as Super Admin
          </h2>
          <p className="mt-1.5 text-[13.5px] text-[#6B7280]">
            Log in with your Super Admin credentials to monitor live customer
            feedback across all registered Smart QR businesses.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#F97316] px-6 text-[13px] font-semibold text-white shadow-[0_6px_14px_rgba(249,115,22,0.28)] transition-colors hover:bg-[#EA580C]"
          >
            <LogIn className="h-4 w-4" />
            <span>Go to Login</span>
          </Link>
        </div>
      </section>
    );
  }

  const summary = data?.summary;
  const totalCount = summary?.totalCount ?? 0;
  const averageRating = summary?.averageRating ?? 0;
  const fiveStarCount = getDistributionCount(summary?.ratingDistribution, 5);
  const lowRatingCount =
    getDistributionCount(summary?.ratingDistribution, 1) +
    getDistributionCount(summary?.ratingDistribution, 2);
  const businesses = data?.businesses ?? [];
  const items = data?.items ?? [];
  const pagination = data?.pagination;
  const currentPage = pagination?.page ?? page;
  const totalPages = Math.max(1, pagination?.totalPages ?? 1);
  const safeGoogleReviewUrl = getSafeExternalUrl(detail?.business?.googleReviewUrl);

  return (
    <div className="mt-4 space-y-4 xl:mt-5 xl:space-y-5">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 xl:gap-4">
        <div className="flex min-w-0 items-center gap-3 rounded-[18px] border border-[#F1EDE8] bg-white px-3.5 py-3.5 shadow-[0_4px_18px_rgba(17,24,39,0.035)]">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF3E8] text-[#F97316]">
            <MessageSquare className="h-[18px] w-[18px]" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-[11.5px] font-medium text-[#4B5563]">
              Total Feedback
            </div>
            <div className="mt-0.5 text-[22px] font-extrabold leading-tight text-[#111827]">
              {totalCount}
            </div>
          </div>
        </div>

        <div className="flex min-w-0 items-center gap-3 rounded-[18px] border border-[#F1EDE8] bg-white px-3.5 py-3.5 shadow-[0_4px_18px_rgba(17,24,39,0.035)]">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#D97706]">
            <Star className="h-[18px] w-[18px]" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-[11.5px] font-medium text-[#4B5563]">
              Average Rating
            </div>
            <div className="mt-0.5 text-[22px] font-extrabold leading-tight text-[#111827]">
              {totalCount > 0 ? averageRating.toFixed(1) : "0.0"}
            </div>
          </div>
        </div>

        <div className="flex min-w-0 items-center gap-3 rounded-[18px] border border-[#F1EDE8] bg-white px-3.5 py-3.5 shadow-[0_4px_18px_rgba(17,24,39,0.035)]">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ECFDF3] text-[#16A34A]">
            <Star className="h-[18px] w-[18px] fill-[#16A34A]" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-[11.5px] font-medium text-[#4B5563]">
              5-Star Reviews
            </div>
            <div className="mt-0.5 text-[22px] font-extrabold leading-tight text-[#111827]">
              {fiveStarCount}
            </div>
          </div>
        </div>

        <div className="flex min-w-0 items-center gap-3 rounded-[18px] border border-[#F1EDE8] bg-white px-3.5 py-3.5 shadow-[0_4px_18px_rgba(17,24,39,0.035)]">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEF2F2] text-[#DC2626]">
            <TrendingDown className="h-[18px] w-[18px]" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-[11.5px] font-medium text-[#4B5563]">
              Low Ratings (1-2★)
            </div>
            <div className="mt-0.5 text-[22px] font-extrabold leading-tight text-[#111827]">
              {lowRatingCount}
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-[300px_1fr]">
        <div className="rounded-[20px] border border-[#F1EDE8] bg-white p-4 shadow-[0_4px_18px_rgba(17,24,39,0.035)] xl:p-5">
          <h2 className="mb-3 text-[14px] font-bold text-[#111827]">
            Rating Distribution
          </h2>
          <div className="space-y-2.5">
            {STAR_LEVELS.map((star) => {
              const count = getDistributionCount(summary?.ratingDistribution, star);
              const pct = totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;
              return (
                <div key={star} className="flex items-center gap-2.5 text-[12px]">
                  <span className="flex w-9 shrink-0 items-center justify-end gap-0.5 font-semibold text-[#374151]">
                    <span>{star}</span>
                    <Star className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" />
                  </span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#F3F4F6]">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-300",
                        star <= 2 ? "bg-[#EF4444]" : "bg-[#F97316]"
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-8 shrink-0 text-right font-semibold text-[#6B7280]">
                    {count}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-[20px] border border-[#F1EDE8] bg-white p-4 shadow-[0_4px_18px_rgba(17,24,39,0.035)] xl:p-5">
          <h2 className="mb-3 text-[14px] font-bold text-[#111827]">
            Filter Feedback
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label
                htmlFor="admin-feedback-search"
                className="mb-1 block text-[11.5px] font-semibold text-[#4B5563]"
              >
                Search Business
              </label>
              <div className="flex h-9 items-center gap-2 rounded-xl border border-[#EAE6E0] bg-white px-3 focus-within:border-[#F97316]">
                <Search className="h-3.5 w-3.5 shrink-0 text-[#6B7280]" />
                <input
                  id="admin-feedback-search"
                  type="search"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPage(1);
                  }}
                  placeholder="Business name..."
                  className="w-full bg-transparent text-[12.5px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-feedback-business"
                className="mb-1 block text-[11.5px] font-semibold text-[#4B5563]"
              >
                Business
              </label>
              <select
                id="admin-feedback-business"
                value={businessId}
                onChange={(event) => {
                  setBusinessId(event.target.value);
                  setPage(1);
                }}
                className="h-9 w-full rounded-xl border border-[#EAE6E0] bg-white px-3 text-[12.5px] font-medium text-[#111827] focus:border-[#F97316] focus:outline-none"
              >
                <option value="">All businesses</option>
                {businesses.map((biz) => (
                  <option key={biz.id} value={biz.id}>
                    {biz.businessName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="admin-feedback-rating"
                className="mb-1 block text-[11.5px] font-semibold text-[#4B5563]"
              >
                Rating
              </label>
              <select
                id="admin-feedback-rating"
                value={ratingFilter}
                onChange={(event) => {
                  setRatingFilter(event.target.value);
                  setPage(1);
                }}
                className="h-9 w-full rounded-xl border border-[#EAE6E0] bg-white px-3 text-[12.5px] font-medium text-[#111827] focus:border-[#F97316] focus:outline-none"
              >
                <option value="">All ratings</option>
                <option value="5">5 Stars</option>
                <option value="4">4 Stars</option>
                <option value="3">3 Stars</option>
                <option value="2">2 Stars</option>
                <option value="1">1 Star</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="admin-feedback-from"
                className="mb-1 block text-[11.5px] font-semibold text-[#4B5563]"
              >
                Date From
              </label>
              <input
                id="admin-feedback-from"
                type="date"
                value={fromDate}
                onChange={(event) => {
                  setFromDate(event.target.value);
                  setPage(1);
                }}
                className="h-9 w-full rounded-xl border border-[#EAE6E0] bg-white px-3 text-[12.5px] text-[#111827] focus:border-[#F97316] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="admin-feedback-to"
                className="mb-1 block text-[11.5px] font-semibold text-[#4B5563]"
              >
                Date To
              </label>
              <input
                id="admin-feedback-to"
                type="date"
                value={toDate}
                onChange={(event) => {
                  setToDate(event.target.value);
                  setPage(1);
                }}
                className="h-9 w-full rounded-xl border border-[#EAE6E0] bg-white px-3 text-[12.5px] text-[#111827] focus:border-[#F97316] focus:outline-none"
              />
            </div>

            <div className="flex items-end">
              <button
                type="button"
                disabled={!hasFilters}
                onClick={handleClearFilters}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 text-[12.5px] font-semibold text-[#374151] transition-colors hover:border-[#F97316]/50 hover:bg-[#FFF7ED] hover:text-[#EA580C] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Clear filters</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-[20px] border border-[#F1EDE8] bg-white p-4 shadow-[0_4px_18px_rgba(17,24,39,0.035)] xl:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[15px] font-bold text-[#111827] xl:text-[16px]">
            All Customer Feedback
          </h2>
          {pagination ? (
            <span className="text-[12px] font-medium text-[#6B7280]">
              Showing {items.length} of {pagination.total}
            </span>
          ) : null}
        </div>

        {error ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] font-medium text-[#B91C1C]"
          >
            <span className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </span>
            <button
              type="button"
              onClick={() => void fetchFeedback()}
              className="rounded-lg bg-white px-3 py-1 text-[12px] font-semibold text-[#B91C1C] ring-1 ring-[#FECACA] transition-colors hover:bg-[#FEE2E2]"
            >
              Retry
            </button>
          </div>
        ) : loading ? (
          <div className="flex flex-col items-center justify-center py-12 text-[#6B7280]">
            <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
            <span className="mt-2 text-[13px] font-medium">
              Loading feedback...
            </span>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#E5E7EB] bg-[#FAF9F7] px-6 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF3E8] text-[#F97316]">
              <MessageSquare className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-[15px] font-bold text-[#111827]">
              No feedback records found
            </h3>
            <p className="mt-1 max-w-sm text-[12.5px] text-[#6B7280]">
              {hasFilters
                ? "Try adjusting or clearing your filters to view feedback from other businesses or dates."
                : "Feedback submitted by customers scanning Smart QR codes will appear here in real time."}
            </p>
            {hasFilters ? (
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-full border border-[#FDBA74] bg-white px-4 text-[12.5px] font-semibold text-[#EA580C] transition-colors hover:bg-[#FFF7ED]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Clear filters</span>
              </button>
            ) : null}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left">
              <thead>
                <tr className="rounded-lg bg-[#F7F8FA] text-[12px] font-semibold text-[#374151]">
                  <th className="rounded-l-lg py-2.5 pl-3 pr-2">Business Name</th>
                  <th className="px-2 py-2.5">Customer</th>
                  <th className="px-2 py-2.5">Rating</th>
                  <th className="px-2 py-2.5">Message</th>
                  <th className="px-2 py-2.5">Date</th>
                  <th className="rounded-r-lg py-2.5 pl-2 pr-3 text-center">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6] text-[12.5px] xl:text-[13px]">
                {items.map((item) => {
                  const snippet = item.message?.trim() || "No message";
                  return (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-[#FFFBF7]"
                    >
                      <td className="max-w-[180px] truncate py-3 pl-3 pr-2 font-semibold text-[#111827]">
                        {resolveBusinessName(item)}
                      </td>
                      <td className="max-w-[140px] truncate px-2 py-3 font-medium text-[#374151]">
                        {item.customerName?.trim() || "Anonymous"}
                      </td>
                      <td className="whitespace-nowrap px-2 py-3">
                        <div className="flex items-center gap-1.5">
                          <RatingStars rating={item.rating} />
                          <span className="text-[11.5px] font-semibold text-[#4B5563]">
                            {item.rating}
                          </span>
                        </div>
                      </td>
                      <td className="max-w-[240px] truncate px-2 py-3 text-[#4B5563]">
                        {snippet}
                      </td>
                      <td className="whitespace-nowrap px-2 py-3 text-[12px] text-[#6B7280]">
                        {formatShortDateTime(item.createdAt)}
                      </td>
                      <td className="py-3 pl-2 pr-3 text-center">
                        <button
                          type="button"
                          onClick={() => void handleViewDetail(item.id)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#EAE6E0] bg-white px-2.5 text-[12px] font-semibold text-[#111827] transition-colors hover:border-[#F97316]/50 hover:bg-[#FFF7ED] hover:text-[#EA580C]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && items.length > 0 && pagination ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#F3F4F6] pt-4">
            <span className="text-[12.5px] font-medium text-[#6B7280]">
              Page {currentPage} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#E5E7EB] bg-white px-3 text-[12.5px] font-semibold text-[#374151] transition-colors hover:border-[#F97316]/50 hover:bg-[#FFF7ED] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() =>
                  setPage((prev) => Math.min(totalPages, prev + 1))
                }
                className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#E5E7EB] bg-white px-3 text-[12.5px] font-semibold text-[#374151] transition-colors hover:border-[#F97316]/50 hover:bg-[#FFF7ED] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <span>Next</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : null}
      </section>

      {selectedId ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="feedback-detail-title"
          onClick={handleCloseModal}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-[22px] border border-[#F1EDE8] bg-white shadow-[0_24px_60px_rgba(17,24,39,0.22)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#F3F4F6] px-5 py-4">
              <h3
                id="feedback-detail-title"
                className="text-[16px] font-extrabold text-[#111827]"
              >
                Feedback Details
              </h3>
              <button
                type="button"
                onClick={handleCloseModal}
                aria-label="Close feedback details"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#6B7280] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5">
              {detailLoading ? (
                <div className="flex flex-col items-center justify-center py-10 text-[#6B7280]">
                  <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
                  <span className="mt-2 text-[13px]">Loading details...</span>
                </div>
              ) : detailError ? (
                <div className="flex items-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] font-medium text-[#B91C1C]">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{detailError}</span>
                </div>
              ) : detail ? (
                <div className="space-y-4">
                  <div className="flex items-start gap-3 rounded-2xl border border-[#F1EDE8] bg-[#FAF9F7] p-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF3E8] text-[#F97316]">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[14.5px] font-bold text-[#111827]">
                        {detail.business.businessName}
                      </div>
                      {detail.business.category ? (
                        <div className="text-[12px] text-[#6B7280]">
                          {detail.business.category}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-[#F1EDE8] p-3">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6B7280]">
                        Customer
                      </div>
                      <div className="mt-1 text-[13.5px] font-bold text-[#111827]">
                        {detail.customerName?.trim() || "Anonymous"}
                      </div>
                    </div>
                    <div className="rounded-xl border border-[#F1EDE8] p-3">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6B7280]">
                        Submitted
                      </div>
                      <div className="mt-1 text-[13px] font-semibold text-[#111827]">
                        {formatShortDateTime(detail.createdAt)}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#F1EDE8] p-3">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6B7280]">
                      Rating
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <RatingStars rating={detail.rating} size="md" />
                      <span className="text-[13px] font-bold text-[#111827]">
                        {detail.rating}.0 / 5
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#F1EDE8] p-3">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6B7280]">
                      Message
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap text-[13.5px] leading-relaxed text-[#374151]">
                      {detail.message?.trim() || "No written message provided."}
                    </p>
                  </div>

                  {safeGoogleReviewUrl ? (
                    <a
                      href={safeGoogleReviewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#F97316] px-5 text-[13px] font-semibold text-white shadow-[0_6px_14px_rgba(249,115,22,0.28)] transition-colors hover:bg-[#EA580C]"
                    >
                      <ExternalLink className="h-4 w-4" />
                      <span>Write a Google Review</span>
                    </a>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
