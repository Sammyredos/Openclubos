"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import NextLink from "next/link";
import {
  UserPlus,
  Wallet,
  Percent,
  RefreshCw,
  Hourglass,
  Users,
  Zap,
  Ban,
  Calendar,
  Download,
  ChevronDown,
  Coins,
  Building2,
  Flag,
  ShieldAlert,
  Info,
  Lightbulb,
  TrendingUp,
  FileSpreadsheet,
  FileText,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  ComposedChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { formatNumber, cn, subscribeAdminEvents } from "@/lib/utils";
import { getSuperAdminAnalytics, type AnalyticsOverviewResponse } from "@/lib/api/analytics";
import { toast } from "sonner";

type DatePreset = "7D" | "Last 30 Days" | "90D" | "12M" | "Custom";
type ClubSortKey = "revenue" | "tournaments" | "fillRate";
type FormatMetric = "turnout" | "revenue";

function formatShortNaira(val: number): string {
  if (!val) return "₦0";
  if (val >= 1_000_000) return `₦${(val / 1_000_000).toFixed(2)}m`;
  if (val >= 1_000) return `₦${Math.round(val / 1_000)}k`;
  return `₦${val.toLocaleString()}`;
}

function formatAxisNaira(val: number): string {
  if (!val) return "₦0.0";
  if (val >= 1_000_000) return `₦${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1_000) return `₦${Math.round(val / 1_000)}k`;
  return `₦${val}`;
}

function formatPeriodDate(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export default function AnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [analyticsData, setAnalyticsData] = useState<AnalyticsOverviewResponse | null>(null);
  const [lastRefreshed, setLastRefreshed] = useState<string>("just now");

  // Controls
  const [dateRange, setDateRange] = useState<DatePreset>("Last 30 Days");
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });
  const [customEnd, setCustomEnd] = useState(() => new Date().toISOString().slice(0, 10));
  const [appliedCustom, setAppliedCustom] = useState<{ start: string; end: string } | null>(null);
  const [showCustomPopover, setShowCustomPopover] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);

  // Interactive Card Toggles
  const [clubSort, setClubSort] = useState<ClubSortKey>("revenue");
  const [formatMetric, setFormatMetric] = useState<FormatMetric>("turnout");

  const customPopoverRef = useRef<HTMLDivElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (customPopoverRef.current && !customPopoverRef.current.contains(e.target as Node)) {
        setShowCustomPopover(false);
      }
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setShowExportMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const fetchAnalytics = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const data = await getSuperAdminAnalytics({
          dateRange,
          ...(dateRange === "Custom" && appliedCustom
            ? { startDate: appliedCustom.start, endDate: appliedCustom.end }
            : {}),
        });
        setAnalyticsData(data);
        setLastRefreshed("just now");
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed to load analytics data";
        toast.error(msg);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [dateRange, appliedCustom],
  );

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  useEffect(() => {
    const unsubscribe = subscribeAdminEvents((event) => {
      if (
        event.type === "tournaments-changed" ||
        event.type === "users-changed" ||
        event.type === "scores-changed"
      ) {
        fetchAnalytics(true);
      }
    });
    return () => unsubscribe();
  }, [fetchAnalytics]);

  const handleExportCsv = () => {
    setShowExportMenu(false);
    if (!analyticsData) return;
    const esc = (v: unknown) => `"${String(v ?? "").replaceAll('"', '""')}"`;
    const pf = analyticsData.platformFinance;
    const funnel = analyticsData.paymentFunnel;
    const ops = analyticsData.operationsHealth;
    const live = analyticsData.liveScoring;

    const csvRows: unknown[][] = [
      ["Section", "Metric", "Value", "Notes"],
      ["KPI", "Registrations", analyticsData.kpis.totalRegistrations, analyticsData.kpis.registrationsGrowth],
      ["KPI", "GMV (Entry Fees)", `NGN ${pf?.grossEntryFees ?? analyticsData.kpis.totalRevenue}`, analyticsData.kpis.revenueGrowth],
      ["KPI", "Platform Commission", `NGN ${pf?.platformCommission ?? 0}`, `${pf?.takeRate ?? 10}% take rate`],
      ["KPI", "Subscription MRR", `NGN ${pf?.subscriptionMrr ?? 0}`, `${pf?.organizerPlansCount ?? 0} organizer · ${pf?.playerPlansCount ?? 0} player plans`],
      ["KPI", "Pending Payouts", `NGN ${pf?.pendingPayoutsAmount ?? 0}`, `Owed to ${pf?.pendingPayoutsClubsCount ?? 0} clubs`],
      ["KPI", "Avg Fill Rate", `${ops?.avgFillRate ?? 0}%`, "Across active events"],
      ["KPI", "Live Scoring Adoption", `${live?.adoptionRate ?? 0}%`, `${live?.liveRounds ?? 0} in-app / ${live?.manualRounds ?? 0} manual`],
      ["KPI", "Cancel Rate", `${ops?.cancellationRate ?? 0}%`, `${ops?.cancelledTournaments ?? 0} events cancelled`],
      [],
      ["Payment Funnel", "Registered", funnel?.registered ?? 0, "100%"],
      ["Payment Funnel", "Approved", funnel?.approved ?? 0, `${funnel?.registered ? Math.round(((funnel?.approved ?? 0) / funnel.registered) * 100) : 0}%`],
      ["Payment Funnel", "Paid", funnel?.paid ?? 0, `${funnel?.conversionRate ?? 0}%`],
      ["Payment Funnel", "Unpaid Value", `NGN ${funnel?.unpaidValue ?? 0}`, `${funnel?.unpaidApprovedCount ?? 0} approved, not paid`],
      ["Payment Funnel", "Refunded Value", `NGN ${funnel?.refundedValue ?? 0}`, `${funnel?.refunded ?? 0} refunds issued`],
      [],
      ["Top Clubs", "Revenue (NGN)", "Events", "Fill Rate / Health"],
      ...(analyticsData.topOrganizers || []).map((c) => [
        c.name,
        c.totalRevenue,
        c.tournamentsCount,
        `${c.avgFillRate}% · ${c.health}`,
      ]),
      [],
      ["WHS Handicap", "Players", "Share", ""],
      ...(analyticsData.handicapDistribution || []).map((h) => [
        h.label,
        h.count,
        `${h.percentage}%`,
        "",
      ]),
    ];

    const csvContent =
      "data:text/csv;charset=utf-8," +
      csvRows.map((row) => row.map(esc).join(",")).join("\n");
    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csvContent));
    link.setAttribute("download", `openclub_analytics_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Full CSV analytics report downloaded");
  };

  const handleExportPdf = () => {
    setShowExportMenu(false);
    window.print();
  };

  // Derived data
  const kpis = analyticsData?.kpis;
  const finance = analyticsData?.platformFinance;
  const revenueSplit = analyticsData?.revenueSplitSeries || [];
  const funnel = analyticsData?.paymentFunnel;
  const ops = analyticsData?.operationsHealth;
  const live = analyticsData?.liveScoring;
  const handicapDist = analyticsData?.handicapDistribution || [];
  const formatTee = analyticsData?.formatTeePopularity || [];
  const fillRateEvents = analyticsData?.fillRateEvents || [];
  const safetySeries = analyticsData?.safetySeries || [];
  const flaggedEvents = analyticsData?.flaggedEvents || [];

  const sortedClubs = useMemo(() => {
    const list = [...(analyticsData?.topOrganizers || [])];
    if (clubSort === "tournaments") {
      return list.sort((a, b) => b.tournamentsCount - a.tournamentsCount || b.totalRevenue - a.totalRevenue);
    }
    if (clubSort === "fillRate") {
      return list.sort((a, b) => b.avgFillRate - a.avgFillRate || b.totalRevenue - a.totalRevenue);
    }
    return list.sort((a, b) => b.totalRevenue - a.totalRevenue || b.totalRegistrations - a.totalRegistrations);
  }, [analyticsData?.topOrganizers, clubSort]);

  const totalHandicapPlayers = useMemo(
    () => handicapDist.reduce((acc, item) => acc + item.count, 0),
    [handicapDist],
  );

  const periodLabel = useMemo(() => {
    if (analyticsData?.period?.startDate && analyticsData?.period?.endDate) {
      return {
        range: `${formatPeriodDate(analyticsData.period.startDate)} – ${formatPeriodDate(analyticsData.period.endDate)}`,
        days: `${analyticsData.period.days} ${analyticsData.period.days === 1 ? "day" : "days"}`,
      };
    }
    const end = new Date();
    const start = new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);
    return {
      range: `${formatPeriodDate(start.toISOString())} – ${formatPeriodDate(end.toISOString())}`,
      days: "30 days",
    };
  }, [analyticsData?.period]);

  if (loading && !analyticsData) {
    return <AnalyticsSkeleton />;
  }

  const gmvTotal = finance?.grossEntryFees ?? kpis?.totalRevenue ?? 0;
  const commissionTotal = finance?.platformCommission ?? Math.round(gmvTotal * 0.1);
  const mrrTotal = finance?.subscriptionMrr ?? 0;
  const pendingPayouts = finance?.pendingPayoutsAmount ?? 0;

  const regTotal = funnel?.registered ?? 0;
  const approvedTotal = funnel?.approved ?? 0;
  const paidTotal = funnel?.paid ?? 0;
  const approvedPct = regTotal > 0 ? Math.round((approvedTotal / regTotal) * 100) : 0;
  const paidPct = funnel?.conversionRate ?? (regTotal > 0 ? Math.round((paidTotal / regTotal) * 100) : 0);
  const dropOffPct = Math.max(0, 100 - paidPct);

  const livePct = live?.adoptionRate ?? 0;
  const liveDonutData = [
    { name: "Live In-App", value: Math.max(0, livePct), color: "#009A60" },
    { name: "Manual by Admin", value: Math.max(0, 100 - livePct), color: "#E2E8F0" },
  ];

  const kpiCards = [
    {
      label: "Registrations",
      value: formatNumber(kpis?.totalRegistrations ?? 0),
      sub: "New player entries",
      delta: kpis?.registrationsGrowth || "+0%",
      positive: !(kpis?.registrationsGrowth || "").startsWith("-"),
      icon: UserPlus,
      iconBg: "bg-[#E8F5ED] text-[#009A60]",
    },
    {
      label: "GMV (entry fees)",
      value: formatShortNaira(gmvTotal),
      sub: "Gross volume processed",
      delta: kpis?.revenueGrowth || "+0%",
      positive: !(kpis?.revenueGrowth || "").startsWith("-"),
      icon: Wallet,
      iconBg: "bg-[#E8F5ED] text-[#009A60]",
    },
    {
      label: "Platform commission",
      value: formatShortNaira(commissionTotal),
      sub: `${finance?.takeRate ?? 10}% take rate`,
      delta: kpis?.revenueGrowth || "+0%",
      positive: !(kpis?.revenueGrowth || "").startsWith("-"),
      icon: Percent,
      iconBg: "bg-[#E8F5ED] text-[#009A60]",
    },
    {
      label: "Subscription MRR",
      value: formatShortNaira(mrrTotal),
      sub: `${finance?.organizerPlansCount ?? 0} organizer · ${finance?.playerPlansCount ?? 0} player plans`,
      delta: `${finance?.activeSubscriptionsCount ?? 0} active`,
      positive: true,
      icon: RefreshCw,
      iconBg: "bg-[#E8F5ED] text-[#009A60]",
    },
    {
      label: "Pending payouts",
      value: formatShortNaira(pendingPayouts),
      sub: `Owed to ${finance?.pendingPayoutsClubsCount ?? 0} ${finance?.pendingPayoutsClubsCount === 1 ? "club" : "clubs"}`,
      delta: `${finance?.pendingPayoutsCount ?? 0} open`,
      positive: (finance?.pendingPayoutsCount ?? 0) === 0,
      icon: Hourglass,
      iconBg: "bg-amber-50 text-amber-600",
    },
    {
      label: "Avg fill rate",
      value: `${ops?.avgFillRate ?? 0}%`,
      sub: "Across active events",
      delta: `${ops?.waitlistedTotal ?? 0} waitlisted`,
      positive: true,
      icon: Users,
      iconBg: "bg-[#E8F5ED] text-[#009A60]",
    },
    {
      label: "Live scoring",
      value: `${livePct}%`,
      sub: "Rounds scored in-app",
      delta: `${live?.liveRounds ?? 0} rounds`,
      positive: true,
      icon: Zap,
      iconBg: "bg-[#E8F5ED] text-[#009A60]",
    },
    {
      label: "Cancel rate",
      value: `${ops?.cancellationRate ?? 0}%`,
      sub: "Events cancelled",
      delta: `${ops?.cancelledTournaments ?? 0} total`,
      positive: (ops?.cancellationRate ?? 0) <= 5,
      icon: Ban,
      iconBg: "bg-[#E8F5ED] text-[#009A60]",
    },
  ];

  return (
    <div className="space-y-8 w-full max-w-full pb-10 font-sans">
      {/* Top Action Bar & Context Row */}
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Date Context Left */}
          <div className="flex flex-wrap items-center gap-2 text-[13px]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A]">
              <Calendar className="w-4 h-4 text-[#009A60]" />
              {periodLabel.range}
            </span>
            <span className="text-[#94A3B8]">· {periodLabel.days}</span>
          </div>

          {/* Right Controls: Date Range Segmented Control + Export Dropdown */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative" ref={customPopoverRef}>
              <div className="inline-flex items-center bg-[#E8F1EC]/70 border border-[#E1EFE5] p-1 rounded-xl gap-0.5">
                {(["7D", "Last 30 Days", "90D", "12M"] as DatePreset[]).map((preset) => {
                  const active = dateRange === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setDateRange(preset);
                        setShowCustomPopover(false);
                      }}
                      className={cn(
                        "px-3 py-1.5 rounded-lg text-[13px] transition-all cursor-pointer whitespace-nowrap",
                        active
                          ? "bg-white text-[#009A60] font-semibold shadow-xs"
                          : "text-[#475569] font-medium hover:text-[#0F172A]",
                      )}
                    >
                      {preset}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setShowCustomPopover((v) => !v)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-[13px] transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5",
                    dateRange === "Custom"
                      ? "bg-white text-[#009A60] font-semibold shadow-xs"
                      : "text-[#475569] font-medium hover:text-[#0F172A]",
                  )}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Custom</span>
                </button>
              </div>

              {showCustomPopover && (
                <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl border border-[#E1EFE5] shadow-xl p-4 z-40 space-y-3">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] block">
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={customStart}
                      onChange={(e) => setCustomStart(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-[#E1EFE5] text-[14px] text-[#0F172A] focus:outline-none focus:border-[#009A60]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] block">
                      End Date
                    </label>
                    <input
                      type="date"
                      value={customEnd}
                      onChange={(e) => setCustomEnd(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-[#E1EFE5] text-[14px] text-[#0F172A] focus:outline-none focus:border-[#009A60]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedCustom({ start: customStart, end: customEnd });
                      setDateRange("Custom");
                      setShowCustomPopover(false);
                    }}
                    className="w-full h-10 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium transition-colors cursor-pointer"
                  >
                    Apply range
                  </button>
                </div>
              )}
            </div>

            {/* Export Primary Button + Dropdown */}
            <div className="relative" ref={exportMenuRef}>
              <button
                type="button"
                onClick={() => setShowExportMenu((v) => !v)}
                className="h-10 px-4 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium inline-flex items-center gap-2 shadow-lg shadow-[#009A60]/20 transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Export</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-85" />
              </button>

              {showExportMenu && (
                <div className="absolute right-0 mt-2 w-60 bg-white rounded-2xl border border-[#E1EFE5] shadow-xl p-1.5 z-40">
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-[#F5FAF6] flex items-start gap-2.5 transition-colors cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-[#009A60] mt-0.5 shrink-0" />
                    <div>
                      <div className="text-[13px] font-semibold text-[#0F172A]">Full CSV report</div>
                      <div className="text-[11px] text-[#94A3B8]">KPIs, clubs, tournaments, revenue</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportPdf}
                    className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-[#F5FAF6] flex items-start gap-2.5 transition-colors cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-[#0F172A] mt-0.5 shrink-0" />
                    <div>
                      <div className="text-[13px] font-semibold text-[#0F172A]">PDF board report</div>
                      <div className="text-[11px] text-[#94A3B8]">Print-ready, all charts</div>
                    </div>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sub-context comparison line */}
        <div className="flex items-center justify-end text-[12px] text-[#94A3B8] -mt-2">
          Compared with previous period · currency in ₦
        </div>

        {/* Section 0: Unified OpenClubOS KPI Stat Strip (2x4 divided card) */}
        <div className="w-full bg-white rounded-2xl border border-[#E1EFE5] shadow-xs overflow-hidden">
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-y divide-[#E1EFE5]/70">
            {kpiCards.map((card) => (
              <div key={card.label} className="p-5 flex flex-col">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-[#64748B] truncate">{card.label}</span>
                  <span
                    className={cn(
                      "px-1.5 py-0.5 rounded-md text-[11px] font-semibold leading-none whitespace-nowrap shrink-0",
                      card.positive
                        ? "bg-[#E8F5ED] text-[#009A60]"
                        : "bg-rose-50 text-rose-500",
                    )}
                  >
                    {card.positive ? "▲" : "▼"} {card.delta.replace(/^[+\-]\s*/, "")}
                  </span>
                </div>
                <div className="text-3xl font-semibold mt-3 text-[#009A60] truncate">
                  {card.value}
                </div>
                <div className="text-[12px] text-[#94A3B8] mt-1 font-normal truncate">
                  {card.sub}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Section 1: Financial & SaaS Health */}
      <section className="space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded-lg bg-[#E8F5ED] text-[#009A60] flex items-center justify-center">
            <Coins className="w-3.5 h-3.5" />
          </div>
          <h2 className="text-[15px] font-semibold text-[#0F172A]">Financial &amp; SaaS Health</h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 8 Cols: Platform Revenue Split */}
          <div className="lg:col-span-8 bg-white rounded-3xl border border-[#E1EFE5] shadow-xs p-6 sm:p-7 flex flex-col justify-between gap-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-[16px] font-semibold text-[#0F172A]">Platform Revenue Split</h3>
                <p className="text-[14px] text-[#64748B] font-normal mt-0.5">
                  Entry fee volume (GMV) vs. what the platform actually earns
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3.5 text-[12px] text-[#64748B]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#DFF2E8] border border-[#A7DEC2]" />
                  GMV
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#009A60]" />
                  Commission
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#0F172A]" />
                  Subscription MRR
                </span>
              </div>
            </div>

            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenueSplit} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={4}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEF3F0" />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "#94A3B8" }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={formatAxisNaira}
                    tick={{ fontSize: 11, fill: "#94A3B8" }}
                    width={54}
                  />
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => [
                      formatShortNaira(Number(value) || 0),
                      String(name),
                    ]}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E1EFE5",
                      boxShadow: "0 10px 25px rgba(15,23,42,0.08)",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="gmv" name="GMV" fill="#DFF2E8" stroke="#A7DEC2" strokeWidth={1} radius={[4, 4, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="commission" name="Commission" fill="#009A60" radius={[4, 4, 0, 0]} maxBarSize={22} />
                  <Bar dataKey="mrr" name="Subscription MRR" fill="#0F172A" radius={[4, 4, 0, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Bottom 4-col summary strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div className="rounded-2xl bg-[#FAFCFB] border border-[#E1EFE5] p-4">
                <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">GMV</div>
                <div className="text-[18px] font-semibold text-[#0F172A] mt-1">{formatShortNaira(gmvTotal)}</div>
              </div>
              <div className="rounded-2xl bg-[#FAFCFB] border border-[#E1EFE5] p-4">
                <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">Commission Earned</div>
                <div className="text-[18px] font-semibold text-[#009A60] mt-1">{formatShortNaira(commissionTotal)}</div>
              </div>
              <div className="rounded-2xl bg-[#FAFCFB] border border-[#E1EFE5] p-4">
                <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">Subscription MRR</div>
                <div className="text-[18px] font-semibold text-[#0F172A] mt-1">{formatShortNaira(mrrTotal)}</div>
              </div>
              <div className="rounded-2xl bg-[#FAFCFB] border border-[#E1EFE5] p-4">
                <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">Pending Payouts</div>
                <div className="text-[18px] font-semibold text-amber-600 mt-1">{formatShortNaira(pendingPayouts)}</div>
              </div>
            </div>
          </div>

          {/* Right 4 Cols: Payment Conversion Funnel */}
          <div className="lg:col-span-4 bg-white rounded-3xl border border-[#E1EFE5] shadow-xs p-6 sm:p-7 flex flex-col justify-between gap-4">
            <div>
              <h3 className="text-[16px] font-semibold text-[#0F172A]">Payment Conversion Funnel</h3>
              <p className="text-[14px] text-[#64748B] font-normal mt-0.5">Registered → Approved → Paid</p>
            </div>

            {/* 3-Stage Trapezoid SVG Funnel */}
            <div className="space-y-1 my-1">
              {[
                { label: "Registered", count: regTotal, pct: 100, width: 100, bg: "#B5E4CC", text: "#0F172A" },
                { label: "Approved", count: approvedTotal, pct: approvedPct, width: Math.max(58, approvedPct), bg: "#47BA83", text: "#0F172A" },
                { label: "Paid", count: paidTotal, pct: paidPct, width: Math.max(46, paidPct), bg: "#009A60", text: "#FFFFFF" },
              ].map((stage, i) => (
                <div key={stage.label} className="grid grid-cols-12 items-center gap-2">
                  <div className="col-span-3 text-[12px] text-[#64748B] text-right pr-1 font-medium">
                    {stage.label}
                  </div>
                  <div className="col-span-9 flex justify-center">
                    <div
                      className="h-12 rounded-lg flex flex-col items-center justify-center transition-all duration-500"
                      style={{
                        width: `${stage.width}%`,
                        backgroundColor: stage.bg,
                        color: stage.text,
                        clipPath:
                          i === 0
                            ? "polygon(0% 0%, 100% 0%, 96% 100%, 4% 100%)"
                            : i === 1
                              ? "polygon(0% 0%, 100% 0%, 95% 100%, 5% 100%)"
                              : "polygon(0% 0%, 100% 0%, 97% 100%, 3% 100%)",
                      }}
                    >
                      <span className="text-[14px] font-semibold leading-tight">{formatNumber(stage.count)}</span>
                      <span className="text-[11px] opacity-85 leading-tight">{stage.pct}%</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Unpaid & Refunded Cards */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#FFFBEB] border border-amber-200/70 p-3">
                <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-amber-700">Unpaid Value</div>
                <div className="text-[16px] font-semibold text-amber-700 mt-1">
                  {formatShortNaira(funnel?.unpaidValue ?? 0)}
                </div>
                <div className="text-[11px] text-amber-700/80 mt-0.5">
                  {formatNumber(funnel?.unpaidApprovedCount ?? 0)} approved, not paid
                </div>
              </div>
              <div className="rounded-xl bg-[#FFF1F2] border border-rose-200/70 p-3">
                <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-rose-600">Refunded Value</div>
                <div className="text-[16px] font-semibold text-rose-600 mt-1">
                  {formatShortNaira(funnel?.refundedValue ?? 0)}
                </div>
                <div className="text-[11px] text-rose-600/80 mt-0.5">
                  {formatNumber(funnel?.refunded ?? 0)} refunds issued
                </div>
              </div>
            </div>

            {/* Insight Note */}
            <div className="flex items-start gap-2 text-[11px] text-[#64748B] leading-relaxed">
              <Info className="w-3.5 h-3.5 text-[#009A60] shrink-0 mt-0.5" />
              <span>
                {dropOffPct}% of registrants haven&apos;t completed payment. Approved → Paid drop-off is{" "}
                <strong className="font-semibold text-[#0F172A]">{funnel?.approvedToPaidLeakPct ?? 0}%</strong>.
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Organizer (Club) Performance & Growth */}
      <section className="space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded-lg bg-[#E8F5ED] text-[#009A60] flex items-center justify-center">
            <Building2 className="w-3.5 h-3.5" />
          </div>
          <h2 className="text-[15px] font-semibold text-[#0F172A]">Organizer (Club) Performance &amp; Growth</h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 8 Cols: Top Clubs Leaderboard */}
          <div className="lg:col-span-8 bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden flex flex-col">
            <div className="p-6 sm:p-7 pb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-[16px] font-semibold text-[#0F172A]">Top Clubs Leaderboard</h3>
                <p className="text-[14px] text-[#64748B] font-normal mt-0.5">Ranked by revenue · flags churn risk</p>
              </div>
              <div className="inline-flex items-center bg-[#F4F7F5] border border-[#E1EFE5] p-1 rounded-xl gap-0.5">
                {(
                  [
                    { key: "revenue", label: "Revenue" },
                    { key: "tournaments", label: "Tournaments" },
                    { key: "fillRate", label: "Fill rate" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setClubSort(tab.key)}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-[12px] transition-all cursor-pointer",
                      clubSort === tab.key
                        ? "bg-white text-[#009A60] font-semibold shadow-xs"
                        : "text-[#64748B] font-medium hover:text-[#0F172A]",
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAFCFB] border-y border-[#E1EFE5]/80 text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                    <th className="py-3 pl-6 pr-2 w-10">#</th>
                    <th className="py-3 px-3">Club</th>
                    <th className="py-3 px-3">Revenue</th>
                    <th className="py-3 px-3">Events</th>
                    <th className="py-3 px-3">Fill Rate</th>
                    <th className="py-3 px-3">Last Event</th>
                    <th className="py-3 pl-3 pr-6 text-right">Health</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E1EFE5]/60">
                  {sortedClubs.length > 0 ? (
                    sortedClubs.map((club, idx) => {
                      const initials = club.name
                        .split(" ")
                        .map((w) => w[0])
                        .join("")
                        .slice(0, 2)
                        .toUpperCase();
                      const healthMeta =
                        club.health === "HEALTHY"
                          ? { bg: "bg-[#E8F5ED] text-[#009A60]", dot: "bg-[#009A60]", label: "HEALTHY" }
                          : club.health === "AT_RISK"
                            ? { bg: "bg-amber-50 text-amber-700", dot: "bg-amber-500", label: "AT RISK" }
                            : { bg: "bg-rose-50 text-rose-600", dot: "bg-rose-500", label: "INACTIVE" };
                      return (
                        <tr key={club.id} className="hover:bg-[#F8FBF9] transition-colors">
                          <td className="py-3.5 pl-6 pr-2 text-[13px] font-medium text-[#94A3B8]">{idx + 1}</td>
                          <td className="py-3.5 px-3">
                            <div className="flex items-center gap-2.5 min-w-[170px]">
                              {club.logo ? (
                                <img
                                  src={club.logo}
                                  alt={club.name}
                                  className="w-7 h-7 rounded-lg object-cover border border-[#E1EFE5] shrink-0"
                                />
                              ) : (
                                <div
                                  className={cn(
                                    "w-7 h-7 rounded-lg flex items-center justify-center text-[11px] font-semibold shrink-0",
                                    idx < 3
                                      ? "bg-[#009A60] text-white"
                                      : "bg-[#E8F5ED] text-[#009A60]",
                                  )}
                                >
                                  {initials || "OC"}
                                </div>
                              )}
                              <NextLink
                                href={`/super-admin/users/organizers/${club.id}`}
                                className="text-[14px] font-medium text-[#0F172A] hover:text-[#009A60] transition-colors truncate no-underline"
                              >
                                {club.name}
                              </NextLink>
                            </div>
                          </td>
                          <td className="py-3.5 px-3 text-[14px] font-semibold text-[#0F172A] whitespace-nowrap">
                            ₦{club.totalRevenue.toLocaleString()}
                          </td>
                          <td className="py-3.5 px-3 text-[14px] text-[#475569]">{club.tournamentsCount}</td>
                          <td className="py-3.5 px-3">
                            <div className="flex items-center gap-2.5 min-w-[110px]">
                              <div className="w-16 h-1.5 rounded-full bg-[#EEF3F0] overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[#009A60]"
                                  style={{ width: `${Math.min(100, club.avgFillRate)}%` }}
                                />
                              </div>
                              <span className="text-[13px] font-semibold text-[#0F172A]">{club.avgFillRate}%</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-3 text-[13px] text-[#64748B] whitespace-nowrap">
                            {club.lastEventLabel}
                          </td>
                          <td className="py-3.5 pl-3 pr-6 text-right">
                            <span
                              className={cn(
                                "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase whitespace-nowrap",
                                healthMeta.bg,
                              )}
                            >
                              <span className={cn("w-1.5 h-1.5 rounded-full", healthMeta.dot)} />
                              {healthMeta.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-[14px] text-[#94A3B8]">
                        No club activity recorded for this period.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right 4 Cols: Fill Rate & Waitlist Demand */}
          <div className="lg:col-span-4 bg-white rounded-3xl border border-[#E1EFE5] shadow-xs p-6 sm:p-7 flex flex-col justify-between gap-4">
            <div>
              <h3 className="text-[16px] font-semibold text-[#0F172A]">Fill Rate &amp; Waitlist Demand</h3>
              <p className="text-[14px] text-[#64748B] font-normal mt-0.5">% of maxPlayers filled per tournament</p>

              <div className="grid grid-cols-2 gap-3 mt-4">
                <div className="rounded-2xl bg-[#FAFCFB] border border-[#E1EFE5] p-4">
                  <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">Avg Fill Rate</div>
                  <div className="text-[20px] font-semibold text-[#009A60] mt-1">{ops?.avgFillRate ?? 0}%</div>
                </div>
                <div className="rounded-2xl bg-[#FAFCFB] border border-[#E1EFE5] p-4">
                  <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">On Waitlists</div>
                  <div className="text-[20px] font-semibold text-[#009A60] mt-1">
                    {formatNumber(ops?.waitlistedTotal ?? 0)} <span className="text-[13px] font-medium">players</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Horizontal Fill Bars */}
            <div className="space-y-2.5 my-1">
              {fillRateEvents.length > 0 ? (
                fillRateEvents.map((ev) => {
                  const barColor =
                    ev.fillRate >= 90 ? "#009A60" : ev.fillRate >= 70 ? "#47BA83" : "#F59E0B";
                  return (
                    <NextLink
                      key={ev.id}
                      href={`/super-admin/tournaments/${ev.id}`}
                      className="grid grid-cols-12 items-center gap-2 text-[12px] group no-underline rounded-lg py-0.5 hover:bg-[#F8FBF9] transition-colors"
                    >
                      <div className="col-span-4 text-[#475569] group-hover:text-[#009A60] truncate font-medium transition-colors" title={ev.name}>
                        {ev.shortName}
                      </div>
                      <div className="col-span-5 h-5 rounded-md bg-[#F4F7F5] overflow-hidden">
                        <div
                          className="h-full rounded-md transition-all duration-500"
                          style={{
                            width: `${Math.max(ev.fillRate > 0 ? 6 : 0, Math.min(100, ev.fillRate))}%`,
                            backgroundColor: barColor,
                          }}
                        />
                      </div>
                      <div className="col-span-3 text-[11px] font-semibold text-[#0F172A] whitespace-nowrap">
                        {ev.fillRate}%
                        {ev.waitlistCount > 0 && (
                          <span className="text-[#009A60] font-medium ml-1">+{ev.waitlistCount}</span>
                        )}
                      </div>
                    </NextLink>
                  );
                })
              ) : (
                <div className="py-10 text-center text-[13px] text-[#94A3B8]">
                  No capped tournaments found yet.
                </div>
              )}
            </div>

            {/* Footer Insight */}
            <div className="flex items-start gap-2 text-[11px] text-[#64748B] leading-relaxed">
              <Lightbulb className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
              <span>
                <strong className="font-semibold text-[#0F172A]">
                  {analyticsData?.fullEventsWithWaitlistCount ?? 0}{" "}
                  {analyticsData?.fullEventsWithWaitlistCount === 1 ? "event" : "events"}
                </strong>{" "}
                at 100% capacity with waitlists. Suggest clubs expand capacity or raise entry fees.
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Golf-Specific Insights */}
      <section className="space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded-lg bg-[#E8F5ED] text-[#009A60] flex items-center justify-center">
            <Flag className="w-3.5 h-3.5" />
          </div>
          <h2 className="text-[15px] font-semibold text-[#0F172A]">Golf-Specific Insights</h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Card 1: Handicap Distribution (WHS) */}
          <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs p-6 sm:p-7 flex flex-col justify-between gap-4">
            <div>
              <h3 className="text-[16px] font-semibold text-[#0F172A]">Handicap Distribution (WHS)</h3>
              <p className="text-[14px] text-[#64748B] font-normal mt-0.5">Player base by category</p>
            </div>

            <div className="relative h-[190px] w-full flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={
                      totalHandicapPlayers > 0
                        ? handicapDist
                        : [{ label: "No Players", count: 1, color: "#E2E8F0", percentage: 100 }]
                    }
                    dataKey="count"
                    nameKey="label"
                    innerRadius={56}
                    outerRadius={82}
                    paddingAngle={2}
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  >
                    {(totalHandicapPlayers > 0
                      ? handicapDist
                      : [{ label: "No Players", count: 1, color: "#E2E8F0", percentage: 100 }]
                    ).map((entry) => (
                      <Cell key={entry.label} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: unknown, name: unknown) => [`${formatNumber(Number(val) || 0)} players`, String(name)]}
                    contentStyle={{
                      borderRadius: "10px",
                      border: "1px solid #E1EFE5",
                      fontSize: "12px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-[20px] font-semibold text-[#0F172A] leading-none">
                  {formatNumber(totalHandicapPlayers)}
                </span>
                <span className="text-[11px] text-[#94A3B8] mt-1">players</span>
              </div>
            </div>

            <div className="space-y-2">
              {handicapDist.map((item) => (
                <div key={item.label} className="flex items-center justify-between text-[13px]">
                  <span className="inline-flex items-center gap-2 text-[#475569]">
                    <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: item.color }} />
                    {item.label}
                  </span>
                  <span className="text-[#94A3B8]">
                    <strong className="font-semibold text-[#0F172A]">{item.percentage}%</strong> · {formatNumber(item.count)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Card 2: Format & Tee Type Popularity */}
          <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs p-6 sm:p-7 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div>
                <h3 className="text-[16px] font-semibold text-[#0F172A]">Format &amp; Tee Type Popularity</h3>
                <p className="text-[14px] text-[#64748B] font-normal mt-0.5">Avg turnout and revenue by setup</p>
              </div>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="inline-flex items-center bg-[#F4F7F5] border border-[#E1EFE5] p-1 rounded-xl gap-0.5">
                  {(
                    [
                      { key: "turnout", label: "Turnout" },
                      { key: "revenue", label: "Revenue" },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => setFormatMetric(m.key)}
                      className={cn(
                        "px-3 py-1 rounded-lg text-[12px] transition-all cursor-pointer",
                        formatMetric === m.key
                          ? "bg-white text-[#009A60] font-semibold shadow-xs"
                          : "text-[#64748B] font-medium hover:text-[#0F172A]",
                      )}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-3 text-[11px] text-[#64748B]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#009A60]" />
                    Tee Time
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#0F172A]" />
                    Shotgun
                  </span>
                </div>
              </div>
            </div>

            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={formatTee} margin={{ top: 8, right: 6, left: -12, bottom: 0 }} barGap={4}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEF3F0" />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "#94A3B8" }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => (formatMetric === "revenue" ? formatAxisNaira(v) : String(v))}
                    tick={{ fontSize: 11, fill: "#94A3B8" }}
                  />
                  <Tooltip
                    formatter={(val: unknown, name: unknown) => [
                      formatMetric === "revenue"
                        ? formatShortNaira(Number(val) || 0)
                        : `${formatNumber(Number(val) || 0)} entries`,
                      String(name),
                    ]}
                    contentStyle={{
                      borderRadius: "10px",
                      border: "1px solid #E1EFE5",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    dataKey={formatMetric === "revenue" ? "teeTimeRevenue" : "teeTimeTurnout"}
                    name="Tee Time"
                    fill="#009A60"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={22}
                  />
                  <Bar
                    dataKey={formatMetric === "revenue" ? "shotgunRevenue" : "shotgunTurnout"}
                    name="Shotgun"
                    fill="#0F172A"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={22}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Card 3: Live Scoring Adoption */}
          <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs p-6 sm:p-7 flex flex-col justify-between gap-4">
            <div>
              <h3 className="text-[16px] font-semibold text-[#0F172A]">Live Scoring Adoption</h3>
              <p className="text-[14px] text-[#64748B] font-normal mt-0.5">
                Completed rounds scored in-app vs. entered by admins
              </p>
            </div>

            <div className="relative h-[190px] w-full flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={liveDonutData}
                    dataKey="value"
                    startAngle={90}
                    endAngle={-270}
                    innerRadius={64}
                    outerRadius={82}
                    stroke="none"
                  >
                    {liveDonutData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-[24px] font-semibold text-[#0F172A] leading-none">{livePct}%</span>
                <span className="text-[11px] text-[#94A3B8] mt-1">digital</span>
              </div>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#F5FAF6] border border-[#E1EFE5] p-3">
                  <div className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">Live In-App</div>
                  <div className="text-[16px] font-semibold text-[#009A60] mt-1">
                    {formatNumber(live?.liveRounds ?? 0)} rounds
                  </div>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] border border-[#E1EFE5] p-3">
                  <div className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">Manual by Admin</div>
                  <div className="text-[16px] font-semibold text-[#0F172A] mt-1">
                    {formatNumber(live?.manualRounds ?? 0)} rounds
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-[12px] text-[#64748B]">
                <TrendingUp className="w-3.5 h-3.5 text-[#009A60]" />
                <span className="font-semibold text-[#009A60]">{livePct}%</span>
                <span>of tracked tournament rounds scored digitally</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Trust, Safety & Operations */}
      <section className="space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
            <ShieldAlert className="w-3.5 h-3.5" />
          </div>
          <h2 className="text-[15px] font-semibold text-[#0F172A]">Trust, Safety &amp; Operations</h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 8 Cols: Cancellations, Withdrawals & Reports Combo Chart */}
          <div className="lg:col-span-8 bg-white rounded-3xl border border-[#E1EFE5] shadow-xs p-6 sm:p-7 flex flex-col justify-between gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-[16px] font-semibold text-[#0F172A]">
                  Cancellations, Withdrawals &amp; Reports
                </h3>
                <p className="text-[14px] text-[#64748B] font-normal mt-0.5">Spot problem events early</p>
              </div>
              <div className="flex flex-wrap items-center gap-3.5 text-[12px] text-[#64748B]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#F43F5E]" />
                  Cancelled events
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#FBBF24]" />
                  Withdrawals
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#0EA5E9]" />
                  No-shows / DQs
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-[#0F172A] inline-block" />
                  Open reports
                </span>
              </div>
            </div>

            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={safetySeries} margin={{ top: 10, right: 10, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEF3F0" />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "#94A3B8" }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "#94A3B8" }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E1EFE5",
                      boxShadow: "0 10px 25px rgba(15,23,42,0.08)",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="cancelledEvents" name="Cancelled events" stackId="a" fill="#F43F5E" maxBarSize={44} />
                  <Bar dataKey="withdrawals" name="Withdrawals" stackId="a" fill="#FBBF24" maxBarSize={44} />
                  <Bar dataKey="noShows" name="No-shows / DQs" stackId="a" fill="#0EA5E9" radius={[4, 4, 0, 0]} maxBarSize={44} />
                  <Line
                    type="monotone"
                    dataKey="openReports"
                    name="Open reports"
                    stroke="#0F172A"
                    strokeWidth={2}
                    dot={{ r: 3.5, fill: "#0F172A", strokeWidth: 0 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Right 4 Cols: Rates & Flagged Events */}
          <div className="lg:col-span-4 bg-white rounded-3xl border border-[#E1EFE5] shadow-xs p-6 sm:p-7 flex flex-col justify-between gap-5">
            <div>
              <h3 className="text-[16px] font-semibold text-[#0F172A]">Rates &amp; Flagged Events</h3>

              <div className="grid grid-cols-2 gap-3 mt-4">
                <div className="rounded-2xl bg-[#FAFCFB] border border-[#E1EFE5] p-3.5">
                  <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#94A3B8]">Cancellation Rate</div>
                  <div className="text-[18px] font-semibold text-rose-600 mt-1">{ops?.cancellationRate ?? 0}%</div>
                </div>
                <div className="rounded-2xl bg-[#FAFCFB] border border-[#E1EFE5] p-3.5">
                  <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#94A3B8]">Withdrawal Rate</div>
                  <div className="text-[18px] font-semibold text-amber-600 mt-1">{ops?.withdrawalRate ?? 0}%</div>
                </div>
                <div className="rounded-2xl bg-[#FAFCFB] border border-[#E1EFE5] p-3.5">
                  <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#94A3B8]">No-Show Rate</div>
                  <div className="text-[18px] font-semibold text-sky-600 mt-1">{ops?.noShowRate ?? 0}%</div>
                </div>
                <div className="rounded-2xl bg-[#FAFCFB] border border-[#E1EFE5] p-3.5">
                  <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#94A3B8]">Disqualifications</div>
                  <div className="text-[18px] font-semibold text-[#0F172A] mt-1">{ops?.disqualificationRate ?? 0}%</div>
                </div>
                <div className="rounded-2xl bg-[#FAFCFB] border border-[#E1EFE5] p-3.5">
                  <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#94A3B8]">Open Player Reports</div>
                  <div className="text-[18px] font-semibold text-[#0F172A] mt-1">{formatNumber(ops?.openPlayerReports ?? 0)}</div>
                </div>
                <div className="rounded-2xl bg-[#FAFCFB] border border-[#E1EFE5] p-3.5">
                  <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#94A3B8]">Avg Resolve Time</div>
                  <div className="text-[18px] font-semibold text-[#009A60] mt-1">
                    {ops?.avgResolveDays ? `${ops.avgResolveDays} days` : "—"}
                  </div>
                </div>
              </div>
            </div>

            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#94A3B8] mb-2.5">
                Needs Attention
              </div>
              {flaggedEvents.length > 0 ? (
                <div className="space-y-2">
                  {flaggedEvents.map((ev) => (
                    <NextLink
                      key={ev.id}
                      href={`/super-admin/tournaments/${ev.id}`}
                      className={cn(
                        "rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 border no-underline transition-opacity hover:opacity-90",
                        ev.severity === "HIGH"
                          ? "bg-[#FFF5F5] border-rose-100"
                          : "bg-[#FFFDF5] border-amber-100",
                      )}
                    >
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-[#0F172A] truncate">{ev.name}</div>
                        <div className="text-[11px] text-[#64748B] truncate">{ev.detail}</div>
                      </div>
                      <span
                        className={cn(
                          "text-[10px] font-semibold uppercase shrink-0",
                          ev.severity === "HIGH" ? "text-rose-600" : "text-amber-600",
                        )}
                      >
                        {ev.severity}
                      </span>
                    </NextLink>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl bg-[#F5FAF6] border border-[#E1EFE5] px-3.5 py-3 text-[12px] text-[#009A60] font-medium">
                  All active tournaments are healthy — no flagged events right now.
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <div className="text-center text-[12px] text-[#94A3B8] pt-2">
        OpenclubOS Analytics · Data refreshed {lastRefreshed}
      </div>
    </div>
  );
}

function AnalyticsSkeleton() {
  return (
    <div className="space-y-8 w-full pb-10">
      <div className="flex items-center justify-between gap-4">
        <Skeleton className="h-6 w-52 rounded-lg" />
        <div className="flex gap-2">
          <Skeleton className="h-10 w-80 rounded-xl" />
          <Skeleton className="h-10 w-28 rounded-xl" />
        </div>
      </div>
      <Skeleton className="h-52 w-full rounded-2xl" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Skeleton className="lg:col-span-8 h-96 rounded-3xl" />
        <Skeleton className="lg:col-span-4 h-96 rounded-3xl" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Skeleton className="lg:col-span-8 h-96 rounded-3xl" />
        <Skeleton className="lg:col-span-4 h-96 rounded-3xl" />
      </div>
    </div>
  );
}
