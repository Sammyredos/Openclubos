"use client";

import React, { useState, useMemo } from "react";
import { useDebounce } from "@/hooks/use-debounce";
import {
  CreditCard,
  Users,
  Search,
  Download,
  Plus,
  MoreVertical,
  Wallet,
  Banknote,
  AlertTriangle,
  CheckCircle2,
  FileText,
  FileSpreadsheet,
  TrendingUp,
} from "lucide-react";

import { StatCard } from "@/components/dashboard/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, SearchableSelect } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatCurrency, formatNumber } from "@/lib/utils";
import { FloatingMenu } from "@/components/ui/floating-menu";
import { exportToCsv, exportToPdf } from "@/lib/export";
import { addDays, format } from "date-fns";
import { toast } from "sonner";

import { getSubscriptionsAdmin, Subscription, SubscriptionStats } from "@/lib/api/subscriptions";


export default function SubscriptionsPage() {
  const [subscriptions, setSubscriptions] = React.useState<Subscription[]>([]);
  const [stats, setStats] = React.useState<SubscriptionStats | null>(null);
  const [loading, setLoading] = React.useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  const [statusFilter, setStatusFilter] = useState("All");
  const [planFilter, setPlanFilter] = useState("All");
  const [billingFilter, setBillingFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [exportAnchorEl, setExportAnchorEl] = useState<HTMLElement | null>(null);
  const itemsPerPage = 10;

  React.useEffect(() => {
    const fetchSubscriptions = async () => {
      try {
        const res = await getSubscriptionsAdmin('ORGANIZER');
        setSubscriptions(res.items);
        setStats(res.stats);
      } catch (e) {
        console.error("Failed to load subscriptions", e);
        toast.error("Failed to load subscriptions data");
      } finally {
        setLoading(false);
      }
    };
    fetchSubscriptions();
  }, []);

  // Filter & Search Logic
  const filteredSubscriptions = useMemo(() => {
    return subscriptions.filter((sub) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        sub.organizer.toLowerCase().includes(q) ||
        sub.email.toLowerCase().includes(q) ||
        sub.plan.toLowerCase().includes(q);

      const matchesStatus = statusFilter === "All" || sub.status === statusFilter;
      const matchesPlan = planFilter === "All" || sub.plan === planFilter;
      const matchesBilling = billingFilter === "All" || sub.billingCycle === billingFilter;

      return matchesSearch && matchesStatus && matchesPlan && matchesBilling;
    });
  }, [debouncedSearchQuery, statusFilter, planFilter, billingFilter]);

  // Paginated display
  const paginatedSubscriptions = useMemo(() => {
    const start = (page - 1) * itemsPerPage;
    return filteredSubscriptions.slice(start, start + itemsPerPage);
  }, [filteredSubscriptions, page]);

  return (
    <div className="space-y-8 w-full max-w-full px-2 pb-10 font-sans">


      {/* Stats Section */}
      <div className="w-full bg-white rounded-2xl border border-[#E1EFE5] shadow-xs overflow-x-auto font-sans">
        <div className="grid grid-cols-2 xl:grid-cols-4 divide-x divide-[#E1EFE5]/70 min-w-[760px]">
          {/* Stat 1: Total Active Subscriptions */}
          <div className="p-5 flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-medium text-[#64748B] whitespace-nowrap">Active Subscriptions</span>
            </div>
            {loading ? <Skeleton className="h-8 w-16 rounded-md mt-3" /> : <div className="text-3xl font-semibold mt-3 text-[#009A60]">{formatNumber(stats?.activeSubscriptions || 0)}</div>}
            <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">All Time</div>
          </div>

          {/* Stat 2: Total Monthly Revenue */}
          <div className="p-5 flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-medium text-[#64748B] whitespace-nowrap">Monthly Revenue</span>
            </div>
            {loading ? <Skeleton className="h-8 w-32 rounded-md mt-3" /> : <div className="text-3xl font-semibold mt-3 text-[#009A60]">{formatCurrency(stats?.monthlyRevenue || 0)}</div>}
            <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">This Month</div>
          </div>

          {/* Stat 3: Total Annual Revenue */}
          <div className="p-5 flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-medium text-[#64748B] whitespace-nowrap">Annual Revenue</span>
            </div>
            {loading ? <Skeleton className="h-8 w-32 rounded-md mt-3" /> : <div className="text-3xl font-semibold mt-3 text-[#009A60]">{formatCurrency(stats?.annualRevenue || 0)}</div>}
            <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">This Year</div>
          </div>

          {/* Stat 4: Past Due */}
          <div className="p-5 flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-medium text-[#64748B] whitespace-nowrap">Past Due</span>
              <span className="px-1.5 py-0.5 bg-rose-50 text-rose-500 rounded-md text-[11px] font-semibold whitespace-nowrap">
                Action Required
              </span>
            </div>
            {loading ? <Skeleton className="h-8 w-12 rounded-md mt-3" /> : <div className="text-3xl font-semibold mt-3 text-[#009A60]">{formatNumber(stats?.pastDue || 0)}</div>}
            <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">Overdue Accounts</div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden font-sans">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 border-b border-[#E1EFE5]">
          <div className="inline-flex items-center bg-[#E8F1EC]/60 border border-[#E1EFE5] p-1 rounded-xl gap-1 overflow-x-auto max-w-full">
            {["All Subscriptions", "Active", "Past Due", "Trialing", "Cancelled"].map((tab) => {
              const val = tab === "All Subscriptions" ? "All" : tab;
              const isSelected = statusFilter === val;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setStatusFilter(val);
                    setPage(1);
                  }}
                  className={cn(
                    "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap",
                    isSelected
                      ? "bg-white text-[#009A60] font-semibold shadow-xs"
                      : "text-[#475569] hover:text-[#0F172A] font-medium"
                  )}
                >
                  {tab}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={(e) => setExportAnchorEl(e.currentTarget)}
              className="h-10 px-4 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#334155] hover:text-[#009A60] hover:border-[#009A60] gap-2 text-[14px] font-medium flex items-center shadow-xs transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" /> Export
            </button>
            <FloatingMenu
              open={exportAnchorEl != null}
              anchorEl={exportAnchorEl}
              onClose={() => setExportAnchorEl(null)}
              placement="bottom-end"
              className="w-48 bg-white rounded-2xl shadow-xl border border-[#E1EFE5] py-2"
            >
              <button
                onClick={() => {
                  setExportAnchorEl(null);
                  exportToCsv(
                    filteredSubscriptions,
                    [
                      { header: "Organizer", key: "organizer" },
                      { header: "Email", key: "email" },
                      { header: "Plan", key: "plan" },
                      { header: "Limit", key: "planLimit" },
                      { header: "Billing Cycle", key: "billingCycle" },
                      { header: "Status", key: "status" },
                      { header: "Next Billing", key: "nextBillingDate" },
                      { header: "Amount", key: "amount" },
                    ],
                    "subscriptions-export.csv"
                  );
                  toast.success("CSV export downloaded successfully");
                }}
                className="w-full text-left px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] flex items-center gap-3"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#009A60]" />
                Export CSV
              </button>
              <button
                onClick={() => {
                  setExportAnchorEl(null);
                  exportToPdf(
                    filteredSubscriptions,
                    [
                      { header: "Organizer", key: "organizer" },
                      { header: "Plan", key: "plan" },
                      { header: "Status", key: "status" },
                      { header: "Amount", key: "amount" },
                    ],
                    "subscriptions-export.pdf",
                    "Subscriptions Export"
                  );
                  toast.success("PDF export downloaded successfully");
                }}
                className="w-full text-left px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] flex items-center gap-3"
              >
                <FileText className="w-4 h-4 text-rose-600" />
                Export PDF
              </button>
            </FloatingMenu>
            <button
              type="button"
              className="h-10 px-5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white gap-2 text-[14px] font-medium flex items-center shadow-lg shadow-[#009A60]/25 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Subscription
            </button>
          </div>
        </div>

        {/* Search & Filter Controls Row */}
        <div className="p-4 sm:p-5 border-b border-[#E1EFE5] bg-[#F8FBF9] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8] stroke-[2.2]" />
            <Input
              placeholder="Search by organizer, email or plan..."
              className="pl-10 h-10 rounded-xl text-[15px] font-normal border-[#E1EFE5] bg-white text-[#0F172A] focus:bg-white placeholder:text-[#94A3B8] focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/20 transition-all shadow-xs"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <SearchableSelect
              value={planFilter}
              onValueChange={(v) => {
                setPlanFilter(v);
                setPage(1);
              }}
              options={[
                { value: "All", label: "Plan: All" },
                { value: "Basic", label: "Basic" },
                { value: "Standard", label: "Standard" },
                { value: "Professional", label: "Professional" },
              ]}
              className="min-w-[160px]"
              triggerClassName="h-10 rounded-xl bg-white border-[#E1EFE5] text-[#475569] font-normal text-[15px] shadow-xs hover:border-[#009A60]"
              placeholder="All Plans"
            />
            <SearchableSelect
              value={billingFilter}
              onValueChange={(v) => {
                setBillingFilter(v);
                setPage(1);
              }}
              options={[
                { value: "All", label: "Billing Cycle: All" },
                { value: "Monthly", label: "Monthly" },
                { value: "Annual", label: "Annual" },
              ]}
              className="min-w-[160px]"
              triggerClassName="h-10 rounded-xl bg-white border-[#E1EFE5] text-[#475569] font-normal text-[15px] shadow-xs hover:border-[#009A60]"
              placeholder="All Cycles"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto relative">
          <table className="w-full text-left border-collapse text-sm whitespace-nowrap">
            <thead>
              <tr className="text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] bg-[#FAFCFB] border-b border-[#E1EFE5]/70">
                <th className="pl-6 pr-4 py-4 font-medium">Organizer Details</th>
                <th className="px-4 py-4 font-medium">Plan Information</th>
                <th className="px-4 py-4 font-medium">Billing Cycle</th>
                <th className="px-4 py-4 font-medium">Status</th>
                <th className="px-4 py-4 font-medium">Next Billing Date</th>
                <th className="px-4 py-4 text-right font-medium">Amount</th>
                <th className="px-4 py-4 text-right pr-6 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1EFE5]/60 bg-white">
              {paginatedSubscriptions.length > 0 ? (
                paginatedSubscriptions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-[#F8FBF9] border-b border-[#E1EFE5]/50 transition-colors group">
                    {/* Organizer Details */}
                    <td className="pl-6 pr-4 py-4">
                      <div className="inline-flex justify-start items-center gap-3.5 min-w-[250px]">
                        <div className={cn("size-10 rounded-full flex items-center justify-center text-[13px] font-semibold shrink-0 border border-[#E1EFE5] shadow-xs group-hover:scale-105 transition-transform", sub.avatarColor)}>
                          {sub.initials}
                        </div>
                        <div className="inline-flex flex-col justify-start items-start min-w-0">
                          <div className="text-[#0F172A] text-[16px] font-medium whitespace-nowrap leading-snug" title={sub.organizer}>
                            {sub.organizer}
                          </div>
                          <div className="text-[#94A3B8] text-[12px] font-normal truncate max-w-[200px] mt-0.5" title={sub.email}>
                            {sub.email}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Plan Information */}
                    <td className="px-4 py-4">
                      <div className="flex flex-col min-w-0 gap-1">
                        <span
                          className={cn(
                            "text-[12px] font-semibold px-2.5 py-0.5 rounded-md whitespace-nowrap inline-flex items-center gap-1.5 self-start",
                            sub.plan === "Professional" ? "bg-[#E8F5ED] text-[#009A60] border border-[#E1EFE5]" : sub.plan === "Standard" ? "bg-sky-50 text-sky-700 border border-sky-100" : "bg-slate-100 text-[#64748B] border border-[#E1EFE5]"
                          )}
                        >
                          <span className={cn("w-1.5 h-1.5 rounded-full", sub.plan === "Professional" ? "bg-[#009A60]" : sub.plan === "Standard" ? "bg-sky-500" : "bg-slate-400")} />
                          {sub.plan}
                        </span>
                        <span className="text-[12px] text-[#94A3B8] font-normal whitespace-nowrap">
                          {sub.planLimit}
                        </span>
                      </div>
                    </td>

                    {/* Billing Cycle */}
                    <td className="px-4 py-4">
                      <span className="text-[14px] text-[#64748B] font-normal">{sub.billingCycle}</span>
                    </td>

                    {/* Status */}
                    <td className="px-4 py-4">
                      <span
                        className={cn(
                          "text-[12px] font-semibold uppercase px-2.5 py-1 rounded-full whitespace-nowrap inline-flex items-center gap-1.5",
                          sub.status === "Active"
                            ? "bg-[#E8F5ED] text-[#009A60]"
                            : sub.status === "Past Due"
                              ? "bg-rose-50 text-rose-600"
                              : sub.status === "Trialing"
                                ? "bg-sky-50 text-sky-700"
                                : "bg-slate-100 text-[#64748B]"
                        )}
                      >
                        <span
                          className={cn(
                            "w-1.5 h-1.5 rounded-full",
                            sub.status === "Active" ? "bg-[#009A60]"
                              : sub.status === "Past Due" ? "bg-rose-500"
                                : sub.status === "Trialing" ? "bg-sky-500"
                                  : "bg-slate-400"
                          )}
                        />
                        {sub.status}
                      </span>
                    </td>

                    {/* Next Billing Date */}
                    <td className="px-4 py-4">
                      <div className="flex flex-col gap-0.5 items-start">
                        <span className="text-[14px] text-[#64748B] font-normal whitespace-nowrap">
                          {sub.nextBillingDate}
                        </span>
                        <span
                          className={cn(
                            "text-[11px] font-medium px-2 py-0.5 rounded border whitespace-nowrap",
                            sub.status === "Past Due" ? "bg-rose-50 text-rose-600 border-rose-100" : "bg-slate-50 text-[#94A3B8] border-[#E1EFE5]"
                          )}
                        >
                          {sub.nextBillingSub}
                        </span>
                      </div>
                    </td>

                    {/* Amount */}
                    <td className="px-4 py-4 text-right">
                      <span className="text-[15px] font-semibold text-[#0F172A] whitespace-nowrap">{sub.amount}</span>
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-4 text-right pr-6">
                      <div className="flex items-center justify-end">
                        <button className="h-9 w-9 inline-flex items-center justify-center rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#64748B] hover:text-[#009A60] transition-colors shadow-xs cursor-pointer">
                          <MoreVertical className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : loading ? (
                <>{[1, 2, 3, 4, 5].map((i) => (
                  <tr key={i} className="border-b border-[#E1EFE5]/50">
                    <td className="pl-6 pr-4 py-4">
                      <div className="flex items-center gap-3.5">
                        <Skeleton className="size-10 rounded-full shrink-0" />
                        <div className="flex flex-col gap-1.5">
                          <Skeleton className="h-4 w-32 rounded" />
                          <Skeleton className="h-3 w-40 rounded" />
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4"><Skeleton className="h-5 w-24 rounded-md" /></td>
                    <td className="px-4 py-4"><Skeleton className="h-4 w-16 rounded" /></td>
                    <td className="px-4 py-4"><Skeleton className="h-6 w-20 rounded-full" /></td>
                    <td className="px-4 py-4"><Skeleton className="h-4 w-24 rounded" /></td>
                    <td className="px-4 py-4 text-right"><Skeleton className="h-4 w-20 rounded ml-auto" /></td>
                    <td className="px-4 py-4 pr-6"><div className="flex justify-end"><Skeleton className="h-9 w-9 rounded-xl" /></div></td>
                  </tr>
                ))}</>
              ) : (
                <tr>
                  <td colSpan={7} className="px-6 py-20 text-center text-[#94A3B8] font-normal text-[14px]">
                    No subscriptions found matching your criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-6 py-4 border-t border-[#E1EFE5]/50 bg-[#FAFCFB] flex flex-col sm:flex-row items-center justify-between gap-3 font-sans">
          <p className="text-[12px] text-[#64748B] font-normal">
            Showing <strong className="text-[#0F172A] font-semibold">{(page - 1) * itemsPerPage + 1}</strong> to{" "}
            <strong className="text-[#0F172A] font-semibold">{Math.min(page * itemsPerPage, filteredSubscriptions.length)}</strong> of{" "}
            <strong className="text-[#0F172A] font-semibold">{filteredSubscriptions.length}</strong> subscriptions
          </p>
          <Pagination
            currentPage={page}
            totalPages={Math.max(1, Math.ceil(filteredSubscriptions.length / itemsPerPage))}
            onPageChange={(p) => setPage(p)}
          />
        </div>
      </div>
    </div>
  );
}
