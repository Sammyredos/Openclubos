"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Pause,
  Play,
  ExternalLink,
  Trophy,
  Globe,
  Check,
  AlertCircle,
} from "lucide-react";
import { MegaphoneIcon } from "@heroicons/react/24/solid";
import {
  listAdminSpotlightAds,
  updateSpotlightAd,
  deleteSpotlightAd,
  type SpotlightAdItem,
  type SpotlightAdStatus,
  type SpotlightAdSummary,
} from "@/lib/api/spotlight-ads";
import { ActionModal } from "@/components/ui/action-modal";
import { formatNumber } from "@/lib/utils";

const STATUS_TABS: Array<{ id: string; label: string }> = [
  { id: "ALL", label: "All Campaigns" },
  { id: "ACTIVE", label: "Active" },
  { id: "PAUSED", label: "Paused" },
  { id: "DRAFT", label: "Draft" },
  { id: "ENDED", label: "Ended" },
];

function statusPillClasses(status: SpotlightAdStatus): string {
  switch (status) {
    case "ACTIVE":
      return "bg-[#E8F5ED] text-[#009A60]";
    case "PAUSED":
      return "bg-amber-50 text-amber-700";
    case "DRAFT":
      return "bg-sky-50 text-sky-700";
    case "ENDED":
      return "bg-gray-100 text-[#64748B]";
    default:
      return "bg-gray-100 text-[#64748B]";
  }
}

function formatShortDate(iso?: string | null): string {
  if (!iso) return "Anytime";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function SuperAdminSpotlightAdsPage() {
  const [items, setItems] = useState<SpotlightAdItem[]>([]);
  const [summary, setSummary] = useState<SpotlightAdSummary>({
    total: 0,
    activeCount: 0,
    totalImpressions: 0,
    totalClicks: 0,
    avgCtr: 0,
  });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<SpotlightAdItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const reqSeqRef = useRef(0);

  const showToastMessage = useCallback((message: string, type: "success" | "error" = "success") => {
    setToast({ message, type });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(search), 250);
    return () => window.clearTimeout(t);
  }, [search]);

  const fetchAds = useCallback(
    async (signal?: AbortSignal) => {
      const seq = ++reqSeqRef.current;
      setLoading(true);
      try {
        const res = await listAdminSpotlightAds({
          status: statusFilter,
          search: debouncedSearch,
          signal,
        });
        if (seq !== reqSeqRef.current) return;
        setItems(Array.isArray(res.items) ? res.items : []);
        if (res.summary) setSummary(res.summary);
      } catch (e: any) {
        if (e?.name === "AbortError") return;
        if (seq === reqSeqRef.current) {
          showToastMessage(e?.message || "Failed to load Spotlight Ads", "error");
        }
      } finally {
        if (seq === reqSeqRef.current) setLoading(false);
      }
    },
    [statusFilter, debouncedSearch, showToastMessage],
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchAds(controller.signal);
    return () => controller.abort();
  }, [fetchAds]);

  const handleTogglePause = async (ad: SpotlightAdItem) => {
    setTogglingId(ad.id);
    const nextStatus: SpotlightAdStatus = ad.status === "ACTIVE" ? "PAUSED" : "ACTIVE";
    try {
      await updateSpotlightAd(ad.id, { status: nextStatus });
      showToastMessage(
        nextStatus === "ACTIVE" ? `"${ad.headline}" is now Active.` : `"${ad.headline}" paused.`,
      );
      void fetchAds();
    } catch (err: any) {
      showToastMessage(err?.message || "Could not update status", "error");
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteSpotlightAd(deleteTarget.id);
      showToastMessage(`Deleted "${deleteTarget.headline}".`);
      setDeleteTarget(null);
      void fetchAds();
    } catch (err: any) {
      showToastMessage(err?.message || "Could not delete Spotlight Ad", "error");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="bg-white rounded-2xl border border-[#E1EFE5] shadow-xs grid grid-cols-2 xl:grid-cols-4 divide-y xl:divide-y-0 xl:divide-x divide-[#E1EFE5]/70 overflow-hidden">
        <div className="p-5">
          <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
            ACTIVE CAMPAIGNS
          </div>
          <div className="text-3xl font-semibold tracking-tight mt-3 text-[#009A60] tabular-nums">
            {formatNumber(summary.activeCount)}
          </div>
          <div className="text-[12px] text-[#94A3B8] mt-1">
            {summary.total} total configured
          </div>
        </div>
        <div className="p-5">
          <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
            TOTAL IMPRESSIONS
          </div>
          <div className="text-3xl font-semibold tracking-tight mt-3 text-[#009A60] tabular-nums">
            {formatNumber(summary.totalImpressions)}
          </div>
          <div className="text-[12px] text-[#94A3B8] mt-1">Mobile Home views</div>
        </div>
        <div className="p-5">
          <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
            TOTAL CLICKS
          </div>
          <div className="text-3xl font-semibold tracking-tight mt-3 text-[#009A60] tabular-nums">
            {formatNumber(summary.totalClicks)}
          </div>
          <div className="text-[12px] text-[#94A3B8] mt-1">CTA button taps</div>
        </div>
        <div className="p-5">
          <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
            AVERAGE CTR
          </div>
          <div className="text-3xl font-semibold tracking-tight mt-3 text-[#009A60] tabular-nums">
            {summary.avgCtr.toFixed(1)}%
          </div>
          <div className="text-[12px] text-[#94A3B8] mt-1">Click-through rate</div>
        </div>
      </div>

      {/* Action Row Directly Under Stats (Matches /super-admin/tournaments Layout) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-semibold text-[#0F172A]">Home Spotlight Campaigns</h2>
          <p className="text-[14px] text-[#64748B]">
            Promote major tournaments or brand sponsors in the mobile Home{" "}
            <span className="font-medium text-[#0F172A]">Openclub Golf Live</span> spotlight slot.
          </p>
        </div>
        <Link
          href="/super-admin/spotlight-ads/create"
          className="px-5 py-2.5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium shadow-lg shadow-[#009A60]/25 inline-flex items-center justify-center gap-2 transition-colors no-underline shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[2.4]" />
          <span>New Spotlight Ad</span>
        </Link>
      </div>

      {/* Filter Bar + Table Card */}
      <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden">
        <div className="p-5 border-b border-[#E1EFE5] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-[#F4F7F5] rounded-xl border border-[#E1EFE5] overflow-x-auto">
            {STATUS_TABS.map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3.5 py-2 rounded-lg text-[13px] whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? "bg-white text-[#009A60] font-semibold shadow-xs"
                      : "text-[#475569] font-medium hover:text-[#0F172A]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search campaigns..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F4F7F5] border border-[#E1EFE5] text-[15px] text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#009A60]"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5] text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                <th className="px-6 py-4">Campaign</th>
                <th className="px-6 py-4">Destination</th>
                <th className="px-6 py-4">Schedule & Region</th>
                <th className="px-6 py-4">Performance</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1EFE5]/60">
              {loading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-xl bg-[#F4F7F5]" />
                        <div className="space-y-1.5">
                          <div className="h-4 w-36 rounded bg-[#F4F7F5]" />
                          <div className="h-3 w-24 rounded bg-[#F4F7F5]" />
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-4 w-32 rounded bg-[#F4F7F5]" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-4 w-28 rounded bg-[#F4F7F5]" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-4 w-24 rounded bg-[#F4F7F5]" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-6 w-16 rounded-full bg-[#F4F7F5]" />
                    </td>
                    <td className="px-6 py-4" />
                  </tr>
                ))
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-14 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center mx-auto mb-3">
                      <MegaphoneIcon className="w-7 h-7" />
                    </div>
                    <h3 className="text-[16px] font-semibold text-[#0F172A]">
                      No Spotlight Ads Yet
                    </h3>
                    <p className="text-[14px] text-[#64748B] mt-1 max-w-md mx-auto">
                      When no campaign is active, golfers see the default{" "}
                      <span className="font-medium text-[#0F172A]">Openclub Golf Live</span>{" "}
                      leaderboard card.
                    </p>
                  </td>
                </tr>
              ) : (
                items.map((ad) => (
                  <tr key={ad.id} className="hover:bg-[#F8FBF9] transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3.5">
                        <div className="w-11 h-11 rounded-xl bg-[#E8F5ED] border border-[#E1EFE5] overflow-hidden flex items-center justify-center shrink-0 p-1">
                          {ad.imageUrl ? (
                            <img
                              src={ad.imageUrl}
                              alt={ad.headline}
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <MegaphoneIcon className="w-5 h-5 text-[#009A60]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#94A3B8]">
                              {ad.eyebrow}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-[#0F172A] text-white text-[9px] font-semibold uppercase">
                              {ad.badgeText}
                            </span>
                          </div>
                          <div className="text-[16px] font-medium text-[#0F172A] truncate mt-0.5">
                            {ad.headline}
                          </div>
                          <div className="text-[12px] text-[#F97316] font-medium truncate">
                            {ad.subtitle}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {ad.tournament ? (
                        <div className="space-y-0.5">
                          <div className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0F172A]">
                            <Trophy className="w-3.5 h-3.5 text-[#009A60] shrink-0" />
                            <span className="truncate max-w-[180px]">{ad.tournament.name}</span>
                          </div>
                          <div className="text-[12px] text-[#94A3B8]">
                            In-App Tournament · CTA: {ad.ctaLabel}
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-0.5">
                          <div className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0F172A]">
                            <ExternalLink className="w-3.5 h-3.5 text-[#009A60] shrink-0" />
                            <span className="truncate max-w-[180px]">
                              {ad.targetUrl || "Custom Sponsor Card"}
                            </span>
                          </div>
                          <div className="text-[12px] text-[#94A3B8]">CTA: {ad.ctaLabel}</div>
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-[13px] font-medium text-[#475569] whitespace-nowrap">
                        {formatShortDate(ad.startsAt)} → {formatShortDate(ad.endsAt)}
                      </div>
                      <div className="inline-flex items-center gap-1 text-[12px] text-[#94A3B8] mt-0.5">
                        <Globe className="w-3 h-3" />
                        <span>{ad.targetCountry || "All Countries"}</span>
                        <span>· Priority {ad.priority}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-[14px] font-semibold text-[#0F172A] tabular-nums">
                        {formatNumber(ad.impressions)}{" "}
                        <span className="text-[12px] font-normal text-[#94A3B8]">views</span>
                      </div>
                      <div className="text-[12px] text-[#64748B] tabular-nums">
                        {formatNumber(ad.clicks)} clicks ·{" "}
                        <span className="font-semibold text-[#009A60]">{ad.ctr}% CTR</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold uppercase tracking-wide ${statusPillClasses(ad.status)}`}
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-current" />
                        {ad.status}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={togglingId === ad.id}
                          onClick={() => void handleTogglePause(ad)}
                          title={ad.status === "ACTIVE" ? "Pause Campaign" : "Activate Campaign"}
                          className="w-9 h-9 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#475569] hover:text-[#009A60] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {ad.status === "ACTIVE" ? (
                            <Pause className="w-4 h-4" />
                          ) : (
                            <Play className="w-4 h-4" />
                          )}
                        </button>
                        <Link
                          href={`/super-admin/spotlight-ads/${ad.id}/edit`}
                          title="Edit Campaign"
                          className="w-9 h-9 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#475569] hover:text-[#009A60] flex items-center justify-center transition-colors no-underline"
                        >
                          <Pencil className="w-4 h-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(ad)}
                          title="Delete Campaign"
                          className="w-9 h-9 rounded-xl border border-[#E1EFE5] bg-white hover:bg-rose-50 text-[#475569] hover:text-rose-600 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <ActionModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Spotlight Ad"
        subtitle="Spotlight Ads · Openclub Golf"
        iconType="danger"
        heading={`Delete "${deleteTarget?.headline || ""}"?`}
        description="This campaign and its impression/click analytics will be permanently removed. If no other Spotlight Ad is active, the mobile Home screen will automatically show the default Openclub Golf Live card."
        actionLabel={deleting ? "Deleting..." : "Delete Campaign"}
        actionVariant="destructive"
        isActionLoading={deleting}
        onAction={() => void handleConfirmDelete()}
      />

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-[60] bg-[#0F172A] text-white rounded-2xl px-5 py-3.5 shadow-2xl text-[14px] font-semibold flex items-center gap-3">
          <div
            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
              toast.type === "error" ? "bg-rose-500" : "bg-[#009A60]"
            }`}
          >
            {toast.type === "error" ? (
              <AlertCircle className="w-4 h-4 text-white" />
            ) : (
              <Check className="w-4 h-4 text-white" />
            )}
          </div>
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
