"use client";

import React, { useEffect, useMemo, useState, useCallback } from "react";
import Link from "next/link";
import {
  Calendar,
  Download,
  RefreshCw,
  ArrowUpRight,
  Users,
  Wallet,
  Banknote,
  Repeat,
  Clock,
  Target,
  Activity,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
} from "lucide-react";
import {
  getOrganizerAnalytics,
  type OrganizerAnalyticsOverviewResponse,
} from "@/lib/api/analytics";
import { formatCurrency, formatNumber, cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { AnalyticsPageSkeleton } from "@/components/analytics/AnalyticsPageSkeleton";
import { toast } from "sonner";

type DatePreset = "7D" | "Last 30 Days" | "90D" | "12M" | "Custom";

const DATE_PRESETS: Array<{ key: DatePreset; label: string }> = [
  { key: "7D", label: "7D" },
  { key: "Last 30 Days", label: "30D" },
  { key: "90D", label: "90D" },
  { key: "12M", label: "12M" },
  { key: "Custom", label: "Custom" },
];

const STATUS_PILLS: Record<string, { bg: string; dot: string; label: string }> = {
  ONGOING: { bg: "bg-[#E8F5ED] text-[#009A60]", dot: "bg-[#009A60]", label: "ONGOING" },
  UPCOMING: { bg: "bg-sky-50 text-sky-700", dot: "bg-sky-500", label: "UPCOMING" },
  COMPLETED: { bg: "bg-gray-100 text-[#64748B]", dot: "bg-[#64748B]", label: "COMPLETED" },
  CANCELLED: { bg: "bg-rose-50 text-rose-600", dot: "bg-rose-500", label: "CANCELLED" },
};

export default function OrganizerAnalyticsPage() {
  const [dateRange, setDateRange] = useState<DatePreset>("Last 30 Days");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [data, setData] = useState<OrganizerAnalyticsOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [activeTab, setActiveTab] = useState<"revenue" | "tournaments" | "players" | "operations">("revenue");
  const [tournamentSort, setTournamentSort] = useState<"revenue" | "registrations" | "fillRate">("revenue");
  const [formatMetric, setFormatMetric] = useState<"turnout" | "revenue">("turnout");

  const fetchAnalytics = useCallback(
    async (silent = false) => {
      if (dateRange === "Custom" && (!customStart || !customEnd)) return;
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await getOrganizerAnalytics({
          dateRange,
          startDate: dateRange === "Custom" ? customStart : undefined,
          endDate: dateRange === "Custom" ? customEnd : undefined,
        });
        setData(res);
      } catch (err: any) {
        toast.error(err?.message || "Failed to load club analytics");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [dateRange, customStart, customEnd],
  );

  useEffect(() => {
    fetchAnalytics(false);
  }, [fetchAnalytics]);

  const handleExportCsv = () => {
    if (!data) return;
    const rows = [
      ["Club", data.club?.name || "My Club"],
      ["Date Range", data.dateRange],
      ["Total Tournaments", String(data.kpis.totalTournaments)],
      ["Total Registrations", String(data.kpis.totalRegistrations)],
      ["Gross Entry Revenue (NGN)", String(data.kpis.grossEntryRevenue)],
      ["Net Club Earnings (NGN)", String(data.kpis.netClubEarnings)],
      ["Repeat Player Rate (%)", String(data.kpis.repeatPlayerRate)],
      ["Pending Payouts (NGN)", String(data.kpis.pendingPayoutsAmount)],
      ["Avg Fill Rate (%)", String(data.kpis.avgFillRate)],
      ["Live Scoring Adoption (%)", String(data.kpis.liveScoringAdoption)],
      ["Drop-Off Rate (%)", String(data.kpis.dropOffRate)],
      [],
      ["Tournament", "Status", "Registrations", "Paid", "Revenue (NGN)", "Fill Rate (%)", "Waitlist"],
      ...data.topTournaments.map((t) => [
        `"${t.name.replace(/"/g, '""')}"`,
        t.status,
        String(t.registrationsCount),
        String(t.paidCount),
        String(t.revenue),
        String(t.fillRate),
        String(t.waitlistCount),
      ]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `club-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Analytics exported to CSV");
  };

  const kpiCards = useMemo(() => {
    const k = data?.kpis;
    return [
      {
        label: "Registrations",
        value: formatNumber(k?.totalRegistrations ?? 0),
        delta: k?.registrationsGrowth || "0%",
        caption: `${k?.totalTournaments ?? 0} tournaments in period`,
        icon: Users,
      },
      {
        label: "Gross entry revenue",
        value: formatCurrency(k?.grossEntryRevenue ?? 0),
        delta: k?.revenueGrowth || "0%",
        caption: "Paid entry fees collected",
        icon: Banknote,
      },
      {
        label: "Net club earnings",
        value: formatCurrency(k?.netClubEarnings ?? 0),
        delta: `${100 - (k?.takeRatePct ?? 5)}% net`,
        caption: `After ${k?.takeRatePct ?? 5}% platform fee`,
        icon: Wallet,
      },
      {
        label: "Repeat player rate",
        value: `${k?.repeatPlayerRate ?? 0}%`,
        delta: `${k?.repeatPlayersCount ?? 0} returning`,
        caption: `Of ${formatNumber(k?.totalUniquePlayers ?? 0)} unique players`,
        icon: Repeat,
      },
      {
        label: "Pending payouts",
        value: formatCurrency(k?.pendingPayoutsAmount ?? 0),
        delta: `${k?.pendingPayoutsCount ?? 0} req`,
        caption: `Paid out: ${formatCurrency(k?.completedPayoutsAmount ?? 0)}`,
        icon: Clock,
      },
      {
        label: "Avg fill rate",
        value: `${k?.avgFillRate ?? 0}%`,
        delta: `${k?.waitlistedTotal ?? 0} waitlist`,
        caption: "Across capped tournaments",
        icon: Target,
      },
      {
        label: "Live scoring",
        value: `${k?.liveScoringAdoption ?? 0}%`,
        delta: `${data?.liveScoring.liveRounds ?? 0} rounds`,
        caption: `${formatNumber(data?.liveScoring.totalScoresCount ?? 0)} hole scores`,
        icon: Activity,
      },
      {
        label: "Drop-off rate",
        value: `${k?.dropOffRate ?? 0}%`,
        delta: `${k?.dropOffCount ?? 0} players`,
        caption: "DQ, forfeited & cancelled",
        icon: AlertTriangle,
        isNegativeWarning: (k?.dropOffRate ?? 0) > 10,
      },
    ];
  }, [data]);

  const sortedTournaments = useMemo(() => {
    const list = [...(data?.topTournaments || [])];
    if (tournamentSort === "revenue") return list.sort((a, b) => b.revenue - a.revenue);
    if (tournamentSort === "registrations") return list.sort((a, b) => b.registrationsCount - a.registrationsCount);
    return list.sort((a, b) => b.fillRate - a.fillRate);
  }, [data?.topTournaments, tournamentSort]);

  // SVG Revenue Area Chart geometry
  const revenueSeries = data?.revenueSeries || [];
  const maxRev = Math.max(1, ...revenueSeries.map((p) => Math.max(p.gross, p.net)));
  const chartW = 640;
  const chartH = 210;
  const padX = 28;
  const padY = 20;
  const plotW = chartW - padX * 2;
  const plotH = chartH - padY * 2;

  const buildPath = (values: number[]) => {
    if (values.length === 0) return "";
    return values
      .map((v, i) => {
        const x = padX + (values.length === 1 ? plotW / 2 : (i / (values.length - 1)) * plotW);
        const y = padY + plotH - (v / maxRev) * plotH;
        return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  };

  const grossPath = buildPath(revenueSeries.map((p) => p.gross));
  const netPath = buildPath(revenueSeries.map((p) => p.net));
  const grossAreaPath =
    grossPath && revenueSeries.length > 0
      ? `${grossPath} L${(padX + (revenueSeries.length === 1 ? plotW / 2 : plotW)).toFixed(1)},${(padY + plotH).toFixed(1)} L${padX.toFixed(1)},${(padY + plotH).toFixed(1)} Z`
      : "";

  const funnel = data?.paymentFunnel;
  const regTotal = funnel?.registered ?? 0;
  const approvedTotal = funnel?.approved ?? 0;
  const paidTotal = funnel?.paid ?? 0;
  const approvedPct = regTotal > 0 ? Math.round((approvedTotal / regTotal) * 100) : 0;
  const paidPct = regTotal > 0 ? Math.round((paidTotal / regTotal) * 100) : 0;

  // WHS Donut calculations
  const hcpSlices = data?.handicapDistribution || [];
  const totalHcpPlayers = hcpSlices.reduce((s, b) => s + b.count, 0);
  const donutSlices =
    totalHcpPlayers > 0
      ? hcpSlices.filter((s) => s.count > 0)
      : [{ label: "No Players", count: 1, color: "#E2E8F0", percentage: 100 }];

  let cumulativePct = 0;
  const donutGradient = donutSlices
    .map((s) => {
      const start = cumulativePct;
      const span = totalHcpPlayers > 0 ? (s.count / totalHcpPlayers) * 100 : 100;
      cumulativePct += span;
      return `${s.color} ${start.toFixed(1)}% ${cumulativePct.toFixed(1)}%`;
    })
    .join(", ");

  if (loading && !data) {
    return <AnalyticsPageSkeleton />;
  }

  return (
    <div className="space-y-8 font-sans">
      {/* Top Filter & Actions Bar (exact same layout as Super Admin Analytics) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-[20px] font-semibold text-[#0F172A]">
            {data?.club?.name ? `${data.club.name} Analytics` : "Club Analytics"}
          </h1>
          <p className="text-[14px] font-normal text-[#64748B] mt-0.5">
            Performance, revenue, player turnout, and scoring health for your club&apos;s tournaments.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="p-1 bg-[#F4F7F5] rounded-xl border border-[#E1EFE5] inline-flex items-center gap-0.5">
            {DATE_PRESETS.map((preset) => (
              <button
                key={preset.key}
                type="button"
                onClick={() => setDateRange(preset.key)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-[13px] font-medium transition-all cursor-pointer",
                  dateRange === preset.key
                    ? "bg-white text-[#009A60] font-semibold shadow-xs"
                    : "text-[#64748B] hover:text-[#0F172A]",
                )}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {dateRange === "Custom" && (
            <div className="flex items-center gap-2 bg-white border border-[#E1EFE5] rounded-xl px-3 py-1.5">
              <Calendar className="w-4 h-4 text-[#94A3B8]" />
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="text-[13px] text-[#0F172A] focus:outline-none bg-transparent"
              />
              <span className="text-[#94A3B8] text-[12px]">to</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="text-[13px] text-[#0F172A] focus:outline-none bg-transparent"
              />
            </div>
          )}

          <button
            type="button"
            onClick={() => fetchAnalytics(true)}
            disabled={refreshing}
            className="h-10 px-3.5 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#F5FAF6] text-[#334155] text-[14px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={cn("w-4 h-4 text-[#009A60]", refreshing && "animate-spin")} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!data}
            className="h-10 px-4 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Unified 2x4 Divided KPI Strip (exact Super Admin Analytics card style) */}
      <div className="bg-white border border-[#E1EFE5] rounded-2xl overflow-hidden shadow-xs">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-[#E1EFE5]/70">
          {loading
            ? Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className={cn(
                    "p-5 space-y-3",
                    idx >= 4 && "lg:border-t lg:border-[#E1EFE5]/70",
                    idx % 4 !== 0 && "lg:border-l lg:border-[#E1EFE5]/70",
                  )}
                >
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-8 w-24" />
                  <Skeleton className="h-3 w-36" />
                </div>
              ))
            : kpiCards.map((item, idx) => {
                const Icon = item.icon;
                const isNeg =
                  item.isNegativeWarning || String(item.delta).startsWith("-");
                return (
                  <div
                    key={item.label}
                    className={cn(
                      "p-5 flex flex-col justify-between transition-colors hover:bg-[#F8FBF9]",
                      idx >= 4 && "lg:border-t lg:border-[#E1EFE5]/70",
                      idx % 4 !== 0 && "lg:border-l lg:border-[#E1EFE5]/70",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-medium text-[#64748B] flex items-center gap-1.5">
                        <Icon className="w-3.5 h-3.5 text-[#009A60]" />
                        {item.label}
                      </span>
                      <span
                        className={cn(
                          "text-[11px] font-semibold rounded-md px-1.5 py-0.5 whitespace-nowrap",
                          isNeg
                            ? "bg-rose-50 text-rose-500"
                            : "bg-[#E8F5ED] text-[#009A60]",
                        )}
                      >
                        {item.delta}
                      </span>
                    </div>
                    <div className="text-[28px] leading-tight font-semibold text-[#009A60] mt-3 tracking-tight">
                      {item.value}
                    </div>
                    <p className="text-[12px] font-normal text-[#94A3B8] mt-1">
                      {item.caption}
                    </p>
                  </div>
                );
              })}
        </div>
      </div>

      {/* Analytics Section Tabs */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div
          role="tablist"
          aria-label="Club analytics sections"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-white rounded-2xl border border-[#E1EFE5] shadow-xs"
        >
          {(
            [
              { id: "revenue", label: "Revenue & Funnel" },
              { id: "tournaments", label: "Tournaments & Capacity" },
              { id: "players", label: "Players & Formats" },
              { id: "operations", label: "Scoring & Health" },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "px-4 py-2 rounded-xl text-[13.5px] transition-all cursor-pointer whitespace-nowrap",
                  active
                    ? "bg-[#E8F5ED] text-[#009A60] font-semibold shadow-2xs"
                    : "text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FBF9] font-medium",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 1: Club Revenue Over Time (2/3) + Registration-to-Paid Funnel (1/3) */}
      {activeTab === "revenue" && (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-[#E1EFE5] rounded-3xl p-6 shadow-xs flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="text-[16px] font-semibold text-[#0F172A]">
                Club Revenue Over Time
              </h3>
              <p className="text-[13px] font-normal text-[#64748B] mt-0.5">
                Gross tournament entry fees vs. net club earnings
              </p>
            </div>
            <div className="flex items-center gap-4 text-[12px] font-medium text-[#64748B]">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#009A60]" />
                Gross Revenue
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8]" />
                Net Earnings
              </span>
            </div>
          </div>

          {loading ? (
            <Skeleton className="h-[210px] w-full rounded-2xl" />
          ) : revenueSeries.length === 0 ? (
            <div className="h-[210px] flex items-center justify-center text-[14px] text-[#94A3B8]">
              No revenue recorded for this period.
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="w-full h-[210px]"
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient id="orgRevGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#009A60" stopOpacity="0.24" />
                    <stop offset="100%" stopColor="#009A60" stopOpacity="0" />
                  </linearGradient>
                </defs>
                {[0.25, 0.5, 0.75, 1].map((t) => {
                  const y = padY + plotH * (1 - t);
                  return (
                    <line
                      key={t}
                      x1={padX}
                      x2={chartW - padX}
                      y1={y}
                      y2={y}
                      stroke="#E1EFE5"
                      strokeDasharray="4 4"
                    />
                  );
                })}
                {grossAreaPath && <path d={grossAreaPath} fill="url(#orgRevGrad)" />}
                {grossPath && (
                  <path
                    d={grossPath}
                    fill="none"
                    stroke="#009A60"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                {netPath && (
                  <path
                    d={netPath}
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth="2.5"
                    strokeDasharray="6 4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
              </svg>
              <div className="flex items-center justify-between px-4 pt-2 text-[11px] font-medium uppercase tracking-[0.12em] text-[#94A3B8]">
                {revenueSeries.map((pt, i) => (
                  <span key={`${pt.label}-${i}`}>{pt.label}</span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E1EFE5] rounded-3xl p-6 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-[16px] font-semibold text-[#0F172A]">
              Payment Conversion Funnel
            </h3>
            <p className="text-[13px] font-normal text-[#64748B] mt-0.5">
              Registration-to-paid completion across your events
            </p>
          </div>

          {loading ? (
            <div className="space-y-3 my-6">
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-12 w-5/6 rounded-xl" />
              <Skeleton className="h-12 w-4/6 rounded-xl" />
            </div>
          ) : (
            <div className="space-y-3 my-5">
              {[
                { label: "Registered", count: regTotal, pct: 100, width: 100, bg: "#B5E4CC", text: "#0F172A" },
                { label: "Approved", count: approvedTotal, pct: approvedPct, width: Math.max(58, approvedPct), bg: "#47BA83", text: "#0F172A" },
                { label: "Paid", count: paidTotal, pct: paidPct, width: Math.max(46, paidPct), bg: "#009A60", text: "#FFFFFF" },
              ].map((step) => (
                <div key={step.label} className="space-y-1">
                  <div
                    className="h-11 rounded-xl px-4 flex items-center justify-between transition-all"
                    style={{
                      width: `${step.width}%`,
                      backgroundColor: step.bg,
                      color: step.text,
                    }}
                  >
                    <span className="text-[13px] font-medium">{step.label}</span>
                    <span className="text-[13px] font-semibold">
                      {formatNumber(step.count)} ({step.pct}%)
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="pt-4 border-t border-[#E1EFE5] grid grid-cols-1 gap-3 text-[12px]">
            <div className="rounded-xl bg-[#FAFCFB] border border-[#E1EFE5] p-3">
              <p className="text-[#94A3B8] font-normal">Unpaid approved</p>
              <p className="text-[15px] font-semibold text-[#0F172A] mt-0.5">
                {funnel?.unpaidApprovedCount ?? 0}{" "}
                <span className="text-[12px] font-normal text-[#64748B]">
                  ({formatCurrency(funnel?.unpaidValue ?? 0)})
                </span>
              </p>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Row 2: Top Tournaments Performance + Fill Rate & Waitlist Demand */}
      {activeTab === "tournaments" && (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E1EFE5] rounded-3xl p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="text-[16px] font-semibold text-[#0F172A]">
                Top Tournaments Performance
              </h3>
              <p className="text-[13px] font-normal text-[#64748B] mt-0.5">
                Your highest-performing events in this period
              </p>
            </div>
            <div className="p-1 bg-[#F4F7F5] rounded-xl border border-[#E1EFE5] inline-flex items-center gap-0.5">
              {[
                { key: "revenue" as const, label: "Revenue" },
                { key: "registrations" as const, label: "Players" },
                { key: "fillRate" as const, label: "Fill rate" },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setTournamentSort(opt.key)}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-[12px] font-medium transition-colors cursor-pointer",
                    tournamentSort === opt.key
                      ? "bg-white text-[#009A60] font-semibold shadow-xs"
                      : "text-[#64748B] hover:text-[#0F172A]",
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : sortedTournaments.length === 0 ? (
            <p className="text-[14px] text-[#94A3B8] py-8 text-center">
              No tournaments found in this period.
            </p>
          ) : (
            <div className="divide-y divide-[#E1EFE5]/60">
              {sortedTournaments.slice(0, 6).map((t) => {
                const pill = STATUS_PILLS[t.status] || STATUS_PILLS.UPCOMING;
                return (
                  <Link
                    key={t.id}
                    href={`/organizer-admin/tournaments/${t.id}`}
                    className="py-3.5 flex items-center justify-between gap-3 hover:bg-[#F8FBF9] -mx-3 px-3 rounded-xl transition-colors group no-underline"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[15px] font-medium text-[#0F172A] truncate group-hover:text-[#009A60] transition-colors">
                          {t.name}
                        </span>
                        <ArrowUpRight className="w-3.5 h-3.5 text-[#94A3B8] group-hover:text-[#009A60] shrink-0" />
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5",
                            pill.bg,
                          )}
                        >
                          <span className={cn("w-1.5 h-1.5 rounded-full", pill.dot)} />
                          {pill.label}
                        </span>
                        <span className="text-[12px] text-[#94A3B8]">
                          {t.registrationsCount} players · {t.fillRate}% full
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[15px] font-semibold text-[#0F172A]">
                        {formatCurrency(t.revenue)}
                      </p>
                      <p className="text-[12px] text-[#94A3B8]">
                        {t.paidCount} paid
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E1EFE5] rounded-3xl p-6 shadow-xs">
          <div className="flex items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="text-[16px] font-semibold text-[#0F172A]">
                Fill Rate &amp; Waitlist Demand
              </h3>
              <p className="text-[13px] font-normal text-[#64748B] mt-0.5">
                Capacity utilization across your capped tournaments
              </p>
            </div>
            {(data?.fullEventsWithWaitlistCount ?? 0) > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-[#E8F5ED] text-[#009A60] text-[12px] font-semibold">
                {data?.fullEventsWithWaitlistCount} sold out
              </span>
            )}
          </div>

          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-10 w-full rounded-xl" />
              ))}
            </div>
          ) : (data?.fillRateEvents?.length ?? 0) === 0 ? (
            <p className="text-[14px] text-[#94A3B8] py-8 text-center">
              No capped tournaments in this period.
            </p>
          ) : (
            <div className="space-y-4">
              {data!.fillRateEvents.map((ev) => (
                <Link
                  key={ev.id}
                  href={`/organizer-admin/tournaments/${ev.id}`}
                  className="block group no-underline"
                >
                  <div className="flex items-center justify-between text-[13px] mb-1.5">
                    <span className="font-medium text-[#0F172A] group-hover:text-[#009A60] truncate pr-3">
                      {ev.shortName}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      {ev.waitlistCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[11px] font-semibold">
                          +{ev.waitlistCount} waitlist
                        </span>
                      )}
                      <span className="font-semibold text-[#0F172A]">
                        {ev.registered}/{ev.maxPlayers} ({ev.fillRate}%)
                      </span>
                    </div>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#F4F7F5] overflow-hidden border border-[#E1EFE5]/60">
                    <div
                      className="h-full rounded-full bg-[#009A60] transition-all"
                      style={{ width: `${Math.min(100, ev.fillRate)}%` }}
                    />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
      )}

      {/* Row 3: Handicap Distribution (WHS) + Format & Tee Type Popularity */}
      {activeTab === "players" && (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E1EFE5] rounded-3xl p-6 shadow-xs">
          <div className="mb-5">
            <h3 className="text-[16px] font-semibold text-[#0F172A]">
              Handicap Distribution (WHS)
            </h3>
            <p className="text-[13px] font-normal text-[#64748B] mt-0.5">
              Skill tiers &amp; membership mix of players entering your events
            </p>
          </div>

          {loading ? (
            <Skeleton className="h-44 w-full rounded-2xl" />
          ) : (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row items-center gap-6">
                <div
                  className="w-36 h-36 rounded-full shrink-0 relative flex items-center justify-center"
                  style={{ background: `conic-gradient(${donutGradient})` }}
                >
                  <div className="w-24 h-24 rounded-full bg-white flex flex-col items-center justify-center">
                    <span className="text-[20px] font-semibold text-[#0F172A]">
                      {formatNumber(totalHcpPlayers)}
                    </span>
                    <span className="text-[11px] text-[#94A3B8]">Players</span>
                  </div>
                </div>
                <div className="flex-1 w-full space-y-2.5">
                  {hcpSlices.map((bucket) => (
                    <div
                      key={bucket.label}
                      className="flex items-center justify-between text-[13px]"
                    >
                      <span className="flex items-center gap-2 text-[#475569]">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: bucket.color }}
                        />
                        {bucket.label}
                      </span>
                      <span className="font-semibold text-[#0F172A]">
                        {bucket.count}{" "}
                        <span className="text-[#94A3B8] font-normal">
                          ({bucket.percentage}%)
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-[#E1EFE5] grid grid-cols-3 gap-3">
                {(data?.playerTypeMix || []).map((pt) => (
                  <div
                    key={pt.label}
                    className="rounded-xl bg-[#FAFCFB] border border-[#E1EFE5] p-3"
                  >
                    <p className="text-[12px] text-[#94A3B8]">{pt.label}</p>
                    <p className="text-[16px] font-semibold text-[#0F172A] mt-0.5">
                      {formatNumber(pt.count)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E1EFE5] rounded-3xl p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="text-[16px] font-semibold text-[#0F172A]">
                Format &amp; Tee Type Popularity
              </h3>
              <p className="text-[13px] font-normal text-[#64748B] mt-0.5">
                Tee Times vs. Shotgun performance by tournament format
              </p>
            </div>
            <div className="p-1 bg-[#F4F7F5] rounded-xl border border-[#E1EFE5] inline-flex items-center gap-0.5">
              {[
                { key: "turnout" as const, label: "Turnout" },
                { key: "revenue" as const, label: "Revenue" },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setFormatMetric(opt.key)}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-[12px] font-medium transition-colors cursor-pointer",
                    formatMetric === opt.key
                      ? "bg-white text-[#009A60] font-semibold shadow-xs"
                      : "text-[#64748B] hover:text-[#0F172A]",
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-12 w-full rounded-xl" />
              ))}
            </div>
          ) : (data?.formatTeePopularity?.length ?? 0) === 0 ? (
            <p className="text-[14px] text-[#94A3B8] py-8 text-center">
              No format data available for this period.
            </p>
          ) : (
            <div className="space-y-4">
              {(() => {
                const items = data!.formatTeePopularity;
                const maxVal = Math.max(
                  1,
                  ...items.map((it) =>
                    formatMetric === "turnout"
                      ? it.teeTimeTurnout + it.shotgunTurnout
                      : it.teeTimeRevenue + it.shotgunRevenue,
                  ),
                );
                return items.map((it) => {
                  const teeVal =
                    formatMetric === "turnout" ? it.teeTimeTurnout : it.teeTimeRevenue;
                  const shotVal =
                    formatMetric === "turnout" ? it.shotgunTurnout : it.shotgunRevenue;
                  const total = teeVal + shotVal;
                  const teePct = Math.round((teeVal / maxVal) * 100);
                  const shotPct = Math.round((shotVal / maxVal) * 100);
                  return (
                    <div key={it.format} className="space-y-1.5">
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="font-medium text-[#0F172A]">
                          {it.label}{" "}
                          <span className="text-[12px] text-[#94A3B8] font-normal">
                            ({it.tournaments} events)
                          </span>
                        </span>
                        <span className="font-semibold text-[#0F172A]">
                          {formatMetric === "turnout"
                            ? `${formatNumber(total)} players`
                            : formatCurrency(total)}
                        </span>
                      </div>
                      <div className="h-3 w-full rounded-full bg-[#F4F7F5] overflow-hidden flex border border-[#E1EFE5]/60">
                        <div
                          className="h-full bg-[#009A60]"
                          style={{ width: `${teePct}%` }}
                          title={`Tee Times: ${teeVal}`}
                        />
                        <div
                          className="h-full bg-[#38BDF8]"
                          style={{ width: `${shotPct}%` }}
                          title={`Shotgun: ${shotVal}`}
                        />
                      </div>
                    </div>
                  );
                });
              })()}
              <div className="flex items-center gap-4 pt-2 text-[12px] text-[#64748B]">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#009A60]" />
                  Tee Times
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8]" />
                  Shotgun Start
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
      )}

      {/* Row 4: Live Scoring Adoption + Tournament Health & Exceptions */}
      {activeTab === "operations" && (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E1EFE5] rounded-3xl p-6 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-[16px] font-semibold text-[#0F172A]">
              Live Scoring Adoption
            </h3>
            <p className="text-[13px] font-normal text-[#64748B] mt-0.5">
              Mobile live marker scoring vs. manual admin entry across your rounds
            </p>
          </div>

          {loading ? (
            <Skeleton className="h-32 w-full rounded-2xl my-4" />
          ) : (
            <div className="my-5 space-y-4">
              <div className="flex items-baseline justify-between">
                <span className="text-[36px] font-semibold text-[#009A60] tracking-tight">
                  {data?.liveScoring.adoptionRate ?? 0}%
                </span>
                <span className="text-[13px] text-[#64748B]">
                  {formatNumber(data?.liveScoring.confirmedScoresCount ?? 0)} /{" "}
                  {formatNumber(data?.liveScoring.totalScoresCount ?? 0)} hole scores confirmed
                </span>
              </div>
              <div className="h-3 w-full rounded-full bg-[#F4F7F5] overflow-hidden border border-[#E1EFE5]">
                <div
                  className="h-full rounded-full bg-[#009A60]"
                  style={{ width: `${data?.liveScoring.adoptionRate ?? 0}%` }}
                />
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB] p-4">
                  <p className="text-[12px] text-[#94A3B8]">Live Marker Rounds</p>
                  <p className="text-[20px] font-semibold text-[#0F172A] mt-1">
                    {formatNumber(data?.liveScoring.liveRounds ?? 0)}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB] p-4">
                  <p className="text-[12px] text-[#94A3B8]">Admin-Entered Rounds</p>
                  <p className="text-[20px] font-semibold text-[#0F172A] mt-1">
                    {formatNumber(data?.liveScoring.manualRounds ?? 0)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E1EFE5] rounded-3xl p-6 shadow-xs">
          <div className="mb-5">
            <h3 className="text-[16px] font-semibold text-[#0F172A]">
              Tournament Health &amp; Exceptions
            </h3>
            <p className="text-[13px] font-normal text-[#64748B] mt-0.5">
              Penalties, disqualifications, unpaid entries, and cut-off outcomes
            </p>
          </div>

          {loading ? (
            <Skeleton className="h-44 w-full rounded-2xl" />
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB] p-3.5">
                  <p className="text-[11px] font-medium text-[#94A3B8]">Unpaid Approved</p>
                  <p className="text-[18px] font-semibold text-[#0F172A] mt-1">
                    {data?.healthSummary.unpaidApprovedCount ?? 0}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB] p-3.5">
                  <p className="text-[11px] font-medium text-[#94A3B8]">Penalties</p>
                  <p className="text-[18px] font-semibold text-[#0F172A] mt-1">
                    {data?.healthSummary.penaltiesCount ?? 0}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB] p-3.5">
                  <p className="text-[11px] font-medium text-[#94A3B8]">Disqualified</p>
                  <p className="text-[18px] font-semibold text-[#0F172A] mt-1">
                    {data?.healthSummary.disqualifiedCount ?? 0}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB] p-3.5">
                  <p className="text-[11px] font-medium text-[#94A3B8]">Cut Eliminated</p>
                  <p className="text-[18px] font-semibold text-[#009A60] mt-1">
                    {data?.healthSummary.cutEliminationRate ?? 0}%
                  </p>
                </div>
              </div>

              {(data?.flaggedEvents?.length ?? 0) === 0 ? (
                <div className="rounded-2xl border border-[#E1EFE5] bg-[#F5FAF6] p-4 flex items-center gap-3 text-[13px] text-[#009A60]">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span>All tournaments in this period have clean operational records.</span>
                </div>
              ) : (
                <div className="divide-y divide-[#E1EFE5]/60">
                  {data!.flaggedEvents.map((ev) => (
                    <Link
                      key={ev.id}
                      href={`/organizer-admin/tournaments/${ev.id}`}
                      className="py-2.5 flex items-center justify-between gap-3 hover:bg-[#F8FBF9] -mx-2 px-2 rounded-xl transition-colors no-underline"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0" />
                        <span className="text-[14px] font-medium text-[#0F172A] truncate">
                          {ev.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 text-[11px] font-semibold">
                        {ev.unpaidCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">
                            {ev.unpaidCount} unpaid
                          </span>
                        )}
                        {ev.penaltiesCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700">
                            {ev.penaltiesCount} pen
                          </span>
                        )}
                        {ev.dqCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-600">
                            {ev.dqCount} DQ
                          </span>
                        )}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      )}
    </div>
  );
}
