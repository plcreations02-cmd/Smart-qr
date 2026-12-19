"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, PieChart as PieChartIcon, QrCode, Star, TrendingUp } from "lucide-react";

export interface TrendPoint {
  date?: string;
  label?: string;
  month?: string;
  count?: number;
  value?: number;
  scans?: number;
  registrations?: number;
}

export interface RatingDistributionItem {
  rating?: number | string;
  star?: number | string;
  label?: string;
  count?: number;
}

export interface AccountBreakdown {
  active?: number;
  suspended?: number;
  deactivated?: number;
}

export interface AdminStatsPayload {
  totalRegistrations?: number;
  pendingApprovals?: number;
  activeMembers?: number;
  rejectedCount?: number;
  qrGenerated?: number;
  suspendedMembers?: number;
  deactivatedMembers?: number;
  registrationTrends?: TrendPoint[];
  scanTrends?: TrendPoint[];
  qrScanTrends?: TrendPoint[];
  ratingDistribution?: RatingDistributionItem[] | Record<string | number, number>;
  feedbackRatingDistribution?: RatingDistributionItem[] | Record<string | number, number>;
  accountStatusBreakdown?: {
    active?: number;
    suspended?: number;
    deactivated?: number;
    ACTIVE?: number;
    SUSPENDED?: number;
    DEACTIVATED?: number;
  };
}

interface AdminAnalyticsChartsProps {
  stats: AdminStatsPayload | null;
}

const CHART_COLORS = {
  orange: "#F97316",
  orangeLight: "#FB923C",
  orangePale: "#FDBA74",
  green: "#16A34A",
  red: "#EF4444",
  gray: "#6B7280",
} as const;

interface NormalizedTrend {
  label: string;
  value: number;
}

interface NormalizedRating {
  label: string;
  count: number;
  star: number;
}

interface NormalizedAccountSlice {
  name: string;
  value: number;
  color: string;
}

function normalizeTrendSeries(
  items: TrendPoint[] | undefined,
  valueKey: "registrations" | "scans"
): NormalizedTrend[] {
  if (!Array.isArray(items) || items.length === 0) {
    return [];
  }

  return items
    .map((point) => {
      const label = (point.label ?? point.date ?? point.month ?? "").toString().trim();
      const rawValue =
        point.count ?? point.value ?? (valueKey === "scans" ? point.scans : point.registrations) ?? 0;
      const value = typeof rawValue === "number" && Number.isFinite(rawValue) ? rawValue : 0;
      return { label: label || "—", value };
    })
    .filter((point) => point.label.length > 0);
}

function normalizeRatings(
  input: AdminStatsPayload["feedbackRatingDistribution"]
): NormalizedRating[] {
  if (!input) {
    return [];
  }

  const starCounts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let hasAnyData = false;

  if (Array.isArray(input)) {
    for (const item of input) {
      const rawStar = Number(item.rating ?? item.star ?? 0);
      const count = typeof item.count === "number" && Number.isFinite(item.count) ? item.count : 0;
      if (rawStar >= 1 && rawStar <= 5) {
        starCounts[rawStar] = count;
        hasAnyData = hasAnyData || count > 0;
      }
    }
  } else if (typeof input === "object") {
    for (const star of [1, 2, 3, 4, 5]) {
      const raw = input[String(star)];
      const count = typeof raw === "number" && Number.isFinite(raw) ? raw : 0;
      starCounts[star] = count;
      hasAnyData = hasAnyData || count > 0;
    }
  }

  if (!hasAnyData) {
    return [];
  }

  return [5, 4, 3, 2, 1].map((star) => ({
    star,
    label: `${star}★`,
    count: starCounts[star] ?? 0,
  }));
}

function normalizeAccounts(stats: AdminStatsPayload | null): NormalizedAccountSlice[] {
  if (!stats) {
    return [];
  }

  const active =
    stats.accountStatusBreakdown?.ACTIVE ??
    stats.accountStatusBreakdown?.active ??
    (typeof stats.activeMembers === "number" ? stats.activeMembers : 0);
  const suspended =
    stats.accountStatusBreakdown?.SUSPENDED ??
    stats.accountStatusBreakdown?.suspended ??
    (typeof stats.suspendedMembers === "number" ? stats.suspendedMembers : 0);
  const deactivated =
    stats.accountStatusBreakdown?.DEACTIVATED ??
    stats.accountStatusBreakdown?.deactivated ??
    (typeof stats.deactivatedMembers === "number" ? stats.deactivatedMembers : 0);

  const slices: NormalizedAccountSlice[] = [
    { name: "Active", value: Math.max(0, active), color: CHART_COLORS.green },
    { name: "Suspended", value: Math.max(0, suspended), color: CHART_COLORS.orangeLight },
    { name: "Deactivated", value: Math.max(0, deactivated), color: CHART_COLORS.gray },
  ].filter((slice) => slice.value > 0);

  return slices;
}

function EmptyChartState({
  icon: Icon,
  message,
}: {
  icon: typeof BarChart3;
  message: string;
}) {
  return (
    <div className="flex h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-[#EAE6E0] bg-[#FAF9F7] px-4 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF3E8] text-[#F97316]">
        <Icon className="h-5 w-5" />
      </div>
      <p className="mt-2.5 max-w-[240px] text-[12.5px] font-medium text-[#6B7280]">
        {message}
      </p>
    </div>
  );
}

export function AdminAnalyticsCharts({ stats }: AdminAnalyticsChartsProps) {
  const registrationSeries = normalizeTrendSeries(stats?.registrationTrends, "registrations");
  const scanSeries = normalizeTrendSeries(
    stats?.scanTrends ?? stats?.qrScanTrends,
    "scans"
  );
  const ratingSeries = normalizeRatings(
    stats?.ratingDistribution ?? stats?.feedbackRatingDistribution
  );
  const accountSlices = normalizeAccounts(stats);
  const totalAccounts = accountSlices.reduce((sum, slice) => sum + slice.value, 0);

  return (
    <section
      aria-label="Platform Analytics"
      className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2 xl:gap-5"
    >
      <div className="min-w-0 rounded-[20px] border border-[#F1EDE8] bg-white p-4 shadow-[0_4px_18px_rgba(17,24,39,0.035)] xl:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-[14.5px] font-bold text-[#111827] xl:text-[15.5px]">
              Member Registration Trends
            </h2>
            <p className="text-[11.5px] text-[#6B7280]">
              New business registrations over time
            </p>
          </div>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FFF3E8] text-[#F97316]">
            <TrendingUp className="h-4 w-4" />
          </span>
        </div>

        {registrationSeries.length > 0 ? (
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={registrationSeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="registrationAreaFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={CHART_COLORS.orange} stopOpacity={0.28} />
                    <stop offset="95%" stopColor={CHART_COLORS.orange} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1EDE8" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "#6B7280", fontSize: 11 }}
                  axisLine={{ stroke: "#EAE6E0" }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "#6B7280", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid #F1EDE8",
                    boxShadow: "0 8px 24px rgba(17,24,39,0.08)",
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  name="Registrations"
                  stroke={CHART_COLORS.orange}
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#registrationAreaFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <EmptyChartState
            icon={TrendingUp}
            message="No registration trend data recorded yet."
          />
        )}
      </div>

      <div className="min-w-0 rounded-[20px] border border-[#F1EDE8] bg-white p-4 shadow-[0_4px_18px_rgba(17,24,39,0.035)] xl:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-[14.5px] font-bold text-[#111827] xl:text-[15.5px]">
              QR Scan Trends
            </h2>
            <p className="text-[11.5px] text-[#6B7280]">
              Customer scans across active Smart QR codes
            </p>
          </div>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FFF3E8] text-[#F97316]">
            <QrCode className="h-4 w-4" />
          </span>
        </div>

        {scanSeries.length > 0 ? (
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={scanSeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="qrScanAreaFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={CHART_COLORS.orangeLight} stopOpacity={0.32} />
                    <stop offset="95%" stopColor={CHART_COLORS.orangePale} stopOpacity={0.04} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1EDE8" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "#6B7280", fontSize: 11 }}
                  axisLine={{ stroke: "#EAE6E0" }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "#6B7280", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid #F1EDE8",
                    boxShadow: "0 8px 24px rgba(17,24,39,0.08)",
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  name="Scans"
                  stroke={CHART_COLORS.orangeLight}
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#qrScanAreaFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <EmptyChartState
            icon={QrCode}
            message="No QR scan activity recorded yet."
          />
        )}
      </div>

      <div className="min-w-0 rounded-[20px] border border-[#F1EDE8] bg-white p-4 shadow-[0_4px_18px_rgba(17,24,39,0.035)] xl:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-[14.5px] font-bold text-[#111827] xl:text-[15.5px]">
              Feedback Rating Distribution
            </h2>
            <p className="text-[11.5px] text-[#6B7280]">
              Customer ratings from 1★ to 5★
            </p>
          </div>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FFF3E8] text-[#F97316]">
            <Star className="h-4 w-4" />
          </span>
        </div>

        {ratingSeries.length > 0 ? (
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ratingSeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1EDE8" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "#374151", fontSize: 12, fontWeight: 600 }}
                  axisLine={{ stroke: "#EAE6E0" }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "#6B7280", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "#FFF7ED" }}
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid #F1EDE8",
                    boxShadow: "0 8px 24px rgba(17,24,39,0.08)",
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" name="Reviews" radius={[8, 8, 0, 0]} maxBarSize={42}>
                  {ratingSeries.map((entry) => (
                    <Cell
                      key={entry.star}
                      fill={
                        entry.star >= 4
                          ? CHART_COLORS.green
                          : entry.star === 3
                            ? CHART_COLORS.orangeLight
                            : CHART_COLORS.red
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <EmptyChartState
            icon={Star}
            message="No customer feedback ratings submitted yet."
          />
        )}
      </div>

      <div className="min-w-0 rounded-[20px] border border-[#F1EDE8] bg-white p-4 shadow-[0_4px_18px_rgba(17,24,39,0.035)] xl:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-[14.5px] font-bold text-[#111827] xl:text-[15.5px]">
              Account Status Breakdown
            </h2>
            <p className="text-[11.5px] text-[#6B7280]">
              Active vs suspended vs deactivated accounts
            </p>
          </div>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#ECFDF3] text-[#16A34A]">
            <PieChartIcon className="h-4 w-4" />
          </span>
        </div>

        {accountSlices.length > 0 ? (
          <div className="flex h-[220px] flex-col items-center justify-center gap-3 sm:flex-row">
            <div className="h-[190px] w-full max-w-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={accountSlices}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={78}
                    paddingAngle={3}
                  >
                    {accountSlices.map((slice) => (
                      <Cell key={slice.name} fill={slice.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid #F1EDE8",
                      boxShadow: "0 8px 24px rgba(17,24,39,0.08)",
                      fontSize: 12,
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="flex flex-wrap justify-center gap-3 sm:flex-col sm:gap-2.5">
              {accountSlices.map((slice) => {
                const pct =
                  totalAccounts > 0 ? Math.round((slice.value / totalAccounts) * 100) : 0;
                return (
                  <div key={slice.name} className="flex items-center gap-2.5 text-[12.5px]">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: slice.color }}
                    />
                    <span className="font-semibold text-[#374151]">{slice.name}</span>
                    <span className="font-bold text-[#111827]">{slice.value}</span>
                    <span className="text-[11.5px] text-[#6B7280]">({pct}%)</span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <EmptyChartState
            icon={PieChartIcon}
            message="No member account status data available yet."
          />
        )}
      </div>
    </section>
  );
}
