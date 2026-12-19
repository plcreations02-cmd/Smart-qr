"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  LogIn,
  MessageSquare,
  RotateCcw,
  Star,
} from "lucide-react";
import {
  formatShortDateTime,
  getInitials,
  getMyFeedback,
} from "@/lib/member-api";
import { cn } from "@/lib/utils";

interface MemberFeedbackPanelProps {
  isAuthenticated: boolean;
  onTotalCountChange?: (count: number) => void;
}

type FeedbackResponse = Awaited<ReturnType<typeof getMyFeedback>>;
type FeedbackItem = FeedbackResponse["items"][number];
type RatingDistribution = FeedbackResponse["summary"]["ratingDistribution"];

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

export function MemberFeedbackPanel({
  isAuthenticated,
  onTotalCountChange,
}: MemberFeedbackPanelProps) {
  const [ratingFilter, setRatingFilter] = useState<string>("");
  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");
  const [page, setPage] = useState<number>(1);
  const [data, setData] = useState<FeedbackResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchFeedback = useCallback(async () => {
    if (!isAuthenticated) {
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const result = await getMyFeedback({
        rating: ratingFilter ? Number(ratingFilter) : undefined,
        from: fromDate || undefined,
        to: toDate || undefined,
        page,
        limit: PAGE_LIMIT,
      });
      setData(result);
      onTotalCountChange?.(result.summary.totalCount);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load customer feedback right now."
      );
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, ratingFilter, fromDate, toDate, page, onTotalCountChange]);

  useEffect(() => {
    if (!isAuthenticated) {
      setData(null);
      setError(null);
      setLoading(false);
      return;
    }
    void fetchFeedback();
  }, [isAuthenticated, fetchFeedback]);

  function handleClearFilters() {
    setRatingFilter("");
    setFromDate("");
    setToDate("");
    setPage(1);
  }

  const hasFilters = Boolean(ratingFilter || fromDate || toDate);

  if (!isAuthenticated) {
    return (
      <section className="mt-6 rounded-[22px] border border-[#F1EDE8] bg-white p-8 shadow-[0_6px_24px_rgba(17,24,39,0.035)]">
        <div className="mx-auto flex max-w-md flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF3E8] text-[#F97316]">
            <MessageSquare className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-[18px] font-extrabold text-[#111827]">
            Sign in to view customer feedback
          </h2>
          <p className="mt-1.5 text-[13.5px] text-[#6B7280]">
            Log in with your Member account to see real ratings, reviews, and
            messages submitted through your Smart QR code.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#F97316] px-6 text-[13px] font-semibold text-white shadow-[0_6px_14px_rgba(249,115,22,0.28)] transition-colors hover:bg-[#EA580C]"
          >
            <LogIn className="h-4 w-4" />
            <span>Sign in as Member</span>
          </Link>
        </div>
      </section>
    );
  }

  const summary = data?.summary;
  const totalCount = summary?.totalCount ?? 0;
  const averageRating = summary?.averageRating ?? 0;
  const items: FeedbackItem[] = data?.items ?? [];
  const pagination = data?.pagination;
  const currentPage = pagination?.page ?? page;
  const totalPages = Math.max(1, pagination?.totalPages ?? 1);

  return (
    <div className="mt-6 space-y-5">
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-[220px_200px_1fr]">
        <div className="flex flex-col justify-center rounded-[20px] border border-[#F1EDE8] bg-white p-5 shadow-[0_4px_18px_rgba(17,24,39,0.035)]">
          <div className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#6B7280]">
            Average Rating
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-[30px] font-extrabold leading-none text-[#111827]">
              {totalCount > 0 ? averageRating.toFixed(1) : "0.0"}
            </span>
            <span className="text-[13px] font-semibold text-[#6B7280]">/ 5</span>
          </div>
          <div className="mt-2.5">
            <RatingStars rating={totalCount > 0 ? averageRating : 0} size="md" />
          </div>
        </div>

        <div className="flex flex-col justify-center rounded-[20px] border border-[#F1EDE8] bg-white p-5 shadow-[0_4px_18px_rgba(17,24,39,0.035)]">
          <div className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#6B7280]">
            Total Feedback
          </div>
          <div className="mt-2 flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFF3E8] text-[#F97316]">
              <MessageSquare className="h-5 w-5" />
            </span>
            <span className="text-[30px] font-extrabold leading-none text-[#111827]">
              {totalCount}
            </span>
          </div>
          <p className="mt-2 text-[12px] text-[#6B7280]">
            Verified Smart QR submissions
          </p>
        </div>

        <div className="rounded-[20px] border border-[#F1EDE8] bg-white p-5 shadow-[0_4px_18px_rgba(17,24,39,0.035)]">
          <div className="mb-3 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#6B7280]">
            Rating Distribution
          </div>
          <div className="space-y-2">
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
                      className="h-full rounded-full bg-[#F97316] transition-all duration-300"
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
      </section>

      <section className="rounded-[20px] border border-[#F1EDE8] bg-white p-4 shadow-[0_4px_18px_rgba(17,24,39,0.035)] sm:p-5">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[140px]">
            <label
              htmlFor="member-feedback-rating"
              className="mb-1 block text-[11.5px] font-semibold text-[#4B5563]"
            >
              Rating
            </label>
            <select
              id="member-feedback-rating"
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

          <div className="min-w-[145px]">
            <label
              htmlFor="member-feedback-from"
              className="mb-1 block text-[11.5px] font-semibold text-[#4B5563]"
            >
              Date From
            </label>
            <input
              id="member-feedback-from"
              type="date"
              value={fromDate}
              onChange={(event) => {
                setFromDate(event.target.value);
                setPage(1);
              }}
              className="h-9 w-full rounded-xl border border-[#EAE6E0] bg-white px-3 text-[12.5px] text-[#111827] focus:border-[#F97316] focus:outline-none"
            />
          </div>

          <div className="min-w-[145px]">
            <label
              htmlFor="member-feedback-to"
              className="mb-1 block text-[11.5px] font-semibold text-[#4B5563]"
            >
              Date To
            </label>
            <input
              id="member-feedback-to"
              type="date"
              value={toDate}
              onChange={(event) => {
                setToDate(event.target.value);
                setPage(1);
              }}
              className="h-9 w-full rounded-xl border border-[#EAE6E0] bg-white px-3 text-[12.5px] text-[#111827] focus:border-[#F97316] focus:outline-none"
            />
          </div>

          <button
            type="button"
            disabled={!hasFilters}
            onClick={handleClearFilters}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 text-[12.5px] font-semibold text-[#374151] transition-colors hover:border-[#F97316]/50 hover:bg-[#FFF7ED] hover:text-[#EA580C] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </section>

      <section className="rounded-[20px] border border-[#F1EDE8] bg-white p-5 shadow-[0_4px_18px_rgba(17,24,39,0.035)]">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-[16px] font-bold text-[#111827]">
            Customer Feedback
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
              Loading customer feedback...
            </span>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#E5E7EB] bg-[#FAF9F7] px-6 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF3E8] text-[#F97316]">
              <MessageSquare className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-[15px] font-bold text-[#111827]">
              No feedback found
            </h3>
            <p className="mt-1 max-w-sm text-[12.5px] text-[#6B7280]">
              {hasFilters
                ? "No customer feedback matches your current filters. Try clearing the filters to see all submissions."
                : "Share your Smart QR code with customers to start collecting ratings and reviews here."}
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
          <div className="space-y-3">
            {items.map((item) => {
              const displayName = item.customerName?.trim() || "Anonymous";
              return (
                <article
                  key={item.id}
                  className="rounded-2xl border border-[#F1EDE8] bg-[#FAF9F7]/60 p-4 transition-colors hover:border-[#FDBA74]/60 hover:bg-[#FFFBF7]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFF3E8] text-[12px] font-bold text-[#EA580C]">
                        {getInitials(displayName)}
                      </span>
                      <div>
                        <div className="text-[13.5px] font-bold text-[#111827]">
                          {displayName}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2">
                          <RatingStars rating={item.rating} />
                          <span className="text-[11.5px] font-semibold text-[#4B5563]">
                            {item.rating}.0
                          </span>
                        </div>
                      </div>
                    </div>
                    <time className="text-[11.5px] font-medium text-[#6B7280]">
                      {formatShortDateTime(item.createdAt)}
                    </time>
                  </div>
                  {item.message?.trim() ? (
                    <p className="mt-3 whitespace-pre-wrap text-[13px] leading-relaxed text-[#374151]">
                      {item.message}
                    </p>
                  ) : (
                    <p className="mt-3 text-[12.5px] italic text-[#9CA3AF]">
                      No written message provided.
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {!loading && items.length > 0 && pagination ? (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#F3F4F6] pt-4">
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
    </div>
  );
}
