"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Pause,
  Play,
  ExternalLink,
  Trophy,
  Upload,
  X,
  Calendar,
  Globe,
  Sparkles,
  Check,
  AlertCircle,
} from "lucide-react";
import { MegaphoneIcon } from "@heroicons/react/24/solid";
import {
  listAdminSpotlightAds,
  createSpotlightAd,
  updateSpotlightAd,
  deleteSpotlightAd,
  type SpotlightAdItem,
  type SpotlightAdStatus,
  type SpotlightAdSummary,
} from "@/lib/api/spotlight-ads";
import { getTournaments, type Tournament } from "@/lib/api/tournaments";
import { ActionModal } from "@/components/ui/action-modal";
import { formatNumber } from "@/lib/utils";

const LIMITS = {
  eyebrow: 16,
  badgeText: 8,
  headline: 24,
  subtitle: 26,
  ctaLabel: 14,
} as const;

const COUNTRY_OPTIONS = [
  { value: "", label: "All Countries" },
  { value: "NG", label: "Nigeria (NG)" },
  { value: "ZA", label: "South Africa (ZA)" },
  { value: "KE", label: "Kenya (KE)" },
  { value: "GH", label: "Ghana (GH)" },
  { value: "EG", label: "Egypt (EG)" },
  { value: "MA", label: "Morocco (MA)" },
  { value: "GB", label: "United Kingdom (GB)" },
  { value: "US", label: "United States (US)" },
];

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

function toDateInputValue(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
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
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAd, setEditingAd] = useState<SpotlightAdItem | null>(null);
  const [adType, setAdType] = useState<"tournament" | "sponsor">("tournament");
  const [tournamentId, setTournamentId] = useState<string>("");
  const [eyebrow, setEyebrow] = useState("FEATURED TOUR");
  const [badgeText, setBadgeText] = useState("AD");
  const [headline, setHeadline] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [ctaLabel, setCtaLabel] = useState("REGISTER NOW");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [targetUrl, setTargetUrl] = useState("");
  const [targetCountry, setTargetCountry] = useState("");
  const [status, setStatus] = useState<SpotlightAdStatus>("ACTIVE");
  const [priority, setPriority] = useState<number>(10);
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<SpotlightAdItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const reqSeqRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  useEffect(() => {
    getTournaments()
      .then((list) => {
        const activeList = (Array.isArray(list) ? list : []).filter(
          (t) => t.status !== "CANCELLED" && t.status !== "COMPLETED",
        );
        setTournaments(activeList);
      })
      .catch(() => {});
  }, []);

  const selectedTournamentObj = useMemo(
    () => tournaments.find((t) => t.id === tournamentId) || null,
    [tournaments, tournamentId],
  );

  const previewLogoUrl = useMemo(() => {
    if (imageUrl) return imageUrl;
    if (adType === "tournament" && selectedTournamentObj) {
      return selectedTournamentObj.club?.logo || selectedTournamentObj.course?.coverImage || null;
    }
    return null;
  }, [imageUrl, adType, selectedTournamentObj]);

  const openCreateModal = () => {
    setEditingAd(null);
    setAdType("tournament");
    setTournamentId("");
    setEyebrow("FEATURED TOUR");
    setBadgeText("AD");
    setHeadline("");
    setSubtitle("");
    setCtaLabel("REGISTER NOW");
    setImageUrl(null);
    setTargetUrl("");
    setTargetCountry("");
    setStatus("ACTIVE");
    setPriority(10);
    setStartsAt("");
    setEndsAt("");
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (ad: SpotlightAdItem) => {
    setEditingAd(ad);
    setAdType(ad.tournamentId ? "tournament" : "sponsor");
    setTournamentId(ad.tournamentId || "");
    setEyebrow(ad.eyebrow || "FEATURED TOUR");
    setBadgeText(ad.badgeText || "AD");
    setHeadline(ad.headline || "");
    setSubtitle(ad.subtitle || "");
    setCtaLabel(ad.ctaLabel || "REGISTER NOW");
    setImageUrl(ad.customImageUrl || null);
    setTargetUrl(ad.targetUrl || "");
    setTargetCountry(ad.targetCountry || "");
    setStatus(ad.status);
    setPriority(ad.priority || 10);
    setStartsAt(toDateInputValue(ad.startsAt));
    setEndsAt(toDateInputValue(ad.endsAt));
    setFormError(null);
    setModalOpen(true);
  };

  const handleSelectTournament = (id: string) => {
    setTournamentId(id);
    const t = tournaments.find((item) => item.id === id);
    if (!t) return;
    setHeadline(t.name.slice(0, LIMITS.headline));
    const dateLabel = t.startDate
      ? new Date(t.startDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })
      : "";
    const sub = dateLabel ? `${dateLabel} · Register Now` : "Open for Registration";
    setSubtitle(sub.slice(0, LIMITS.subtitle));
    setEyebrow("FEATURED TOUR");
    setBadgeText(t.status === "ONGOING" ? "LIVE" : "OPEN");
    setCtaLabel(t.status === "ONGOING" ? "LEADERBOARD" : "REGISTER NOW");
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setFormError("Logo image must be under 4 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageUrl(reader.result);
        setFormError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (headline.trim().length < 2) {
      setFormError("Headline must be at least 2 characters.");
      return;
    }
    if (subtitle.trim().length < 2) {
      setFormError("Subtitle must be at least 2 characters.");
      return;
    }
    if (adType === "tournament" && !tournamentId) {
      setFormError("Please select a tournament to promote, or switch to Custom Sponsor Ad.");
      return;
    }
    if (adType === "sponsor" && targetUrl.trim() && !/^https?:\/\//i.test(targetUrl.trim())) {
      setFormError("Sponsor URL must start with https:// or http://");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        eyebrow: eyebrow.trim().slice(0, LIMITS.eyebrow) || "FEATURED TOUR",
        badgeText: badgeText.trim().slice(0, LIMITS.badgeText) || "AD",
        headline: headline.trim().slice(0, LIMITS.headline),
        subtitle: subtitle.trim().slice(0, LIMITS.subtitle),
        ctaLabel: ctaLabel.trim().slice(0, LIMITS.ctaLabel) || "REGISTER NOW",
        imageUrl: imageUrl,
        tournamentId: adType === "tournament" ? tournamentId : null,
        targetUrl: adType === "sponsor" ? targetUrl.trim() || null : null,
        targetCountry: targetCountry || null,
        status,
        priority: Number(priority) || 10,
        startsAt: startsAt ? new Date(`${startsAt}T00:00:00`).toISOString() : null,
        endsAt: endsAt ? new Date(`${endsAt}T23:59:59`).toISOString() : null,
      };

      if (editingAd) {
        await updateSpotlightAd(editingAd.id, payload);
        showToastMessage("Spotlight Ad updated successfully.");
      } else {
        await createSpotlightAd(payload);
        showToastMessage("Spotlight Ad published!");
      }
      setModalOpen(false);
      void fetchAds();
    } catch (err: any) {
      setFormError(err?.message || "Could not save Spotlight Ad.");
    } finally {
      setSaving(false);
    }
  };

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
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[20px] font-semibold text-[#0F172A]">Home Spotlight Ads</h1>
          <p className="text-[14px] text-[#64748B] mt-0.5">
            Promote major tournaments or brand sponsors in the mobile Home screen{" "}
            <span className="font-medium text-[#0F172A]">OpenClubOS Live</span> spotlight slot.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="px-5 py-2.5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium shadow-lg shadow-[#009A60]/25 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[2.4]" />
          <span>New Spotlight Ad</span>
        </button>
      </div>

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
                      <span className="font-medium text-[#0F172A]">OpenClubOS Live</span>{" "}
                      leaderboard card. Create your first campaign to promote a major tournament.
                    </p>
                    <button
                      type="button"
                      onClick={openCreateModal}
                      className="mt-4 px-5 py-2.5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Create First Spotlight Ad</span>
                    </button>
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
                        <button
                          type="button"
                          onClick={() => openEditModal(ad)}
                          title="Edit Campaign"
                          className="w-9 h-9 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#475569] hover:text-[#009A60] flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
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

      {/* Create / Edit Spotlight Ad Modal with Live Mobile Preview */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-4xl bg-white rounded-3xl border border-[#E1EFE5] shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
            {/* Header */}
            <div className="px-6 py-5 border-b border-[#E1EFE5] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center">
                  <MegaphoneIcon className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-[18px] font-semibold text-[#0F172A]">
                    {editingAd ? "Edit Spotlight Ad" : "Create Spotlight Ad"}
                  </h2>
                  <p className="text-[12px] text-[#94A3B8]">
                    Matches the exact 4-text-slot layout of the mobile Home OpenClubOS Live card
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-9 h-9 rounded-xl border border-[#E1EFE5] bg-white hover:bg-slate-50 text-[#64748B] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Form Fields */}
                <div className="lg:col-span-7 space-y-4">
                  {/* Campaign Type Toggle */}
                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                      CAMPAIGN TYPE
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setAdType("tournament")}
                        className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                          adType === "tournament"
                            ? "border-[#009A60] bg-[#E8F5ED]"
                            : "border-[#E1EFE5] bg-white hover:bg-[#FAFCFB]"
                        }`}
                      >
                        <div className="flex items-center gap-2 text-[14px] font-semibold text-[#0F172A]">
                          <Trophy className="w-4 h-4 text-[#009A60]" />
                          <span>Promote Tournament</span>
                        </div>
                        <p className="text-[12px] text-[#64748B] mt-0.5">
                          Opens tournament registration in-app
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAdType("sponsor");
                          setTournamentId("");
                        }}
                        className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                          adType === "sponsor"
                            ? "border-[#009A60] bg-[#E8F5ED]"
                            : "border-[#E1EFE5] bg-white hover:bg-[#FAFCFB]"
                        }`}
                      >
                        <div className="flex items-center gap-2 text-[14px] font-semibold text-[#0F172A]">
                          <Sparkles className="w-4 h-4 text-[#009A60]" />
                          <span>Custom Sponsor Ad</span>
                        </div>
                        <p className="text-[12px] text-[#64748B] mt-0.5">
                          Brand logo + external sponsor link
                        </p>
                      </button>
                    </div>
                  </div>

                  {/* Tournament Selector or Sponsor URL */}
                  {adType === "tournament" ? (
                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-1.5">
                        SELECT OFFICIAL TOURNAMENT
                      </label>
                      <select
                        value={tournamentId}
                        onChange={(e) => handleSelectTournament(e.target.value)}
                        className="w-full rounded-xl border border-[#E1EFE5] px-4 py-2.5 text-[14px] text-[#0F172A] bg-white focus:outline-none focus:border-[#009A60]"
                      >
                        <option value="">Choose a tournament to auto-fill...</option>
                        {tournaments.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name} ({t.status.replace(/_/g, " ")})
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-1.5">
                        DESTINATION URL (OPTIONAL)
                      </label>
                      <input
                        type="url"
                        value={targetUrl}
                        onChange={(e) => setTargetUrl(e.target.value)}
                        placeholder="https://sponsor-website.com/offer"
                        className="w-full rounded-xl border border-[#E1EFE5] px-4 py-2.5 text-[14px] text-[#0F172A] focus:outline-none focus:border-[#009A60]"
                      />
                    </div>
                  )}

                  {/* Row 1: Eyebrow + Badge Pill */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                          EYEBROW TEXT
                        </label>
                        <span className="text-[11px] text-[#94A3B8]">
                          {eyebrow.length}/{LIMITS.eyebrow}
                        </span>
                      </div>
                      <input
                        type="text"
                        maxLength={LIMITS.eyebrow}
                        value={eyebrow}
                        onChange={(e) => setEyebrow(e.target.value)}
                        placeholder="FEATURED TOUR"
                        className="w-full rounded-xl border border-[#E1EFE5] px-3.5 py-2.5 text-[14px] text-[#0F172A] uppercase focus:outline-none focus:border-[#009A60]"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                          PILL BADGE
                        </label>
                        <span className="text-[11px] text-[#94A3B8]">
                          {badgeText.length}/{LIMITS.badgeText}
                        </span>
                      </div>
                      <input
                        type="text"
                        maxLength={LIMITS.badgeText}
                        value={badgeText}
                        onChange={(e) => setBadgeText(e.target.value)}
                        placeholder="AD"
                        className="w-full rounded-xl border border-[#E1EFE5] px-3.5 py-2.5 text-[14px] text-[#0F172A] uppercase focus:outline-none focus:border-[#009A60]"
                      />
                    </div>
                  </div>

                  {/* Row 2: Headline + Subtitle */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                          HEADLINE
                        </label>
                        <span className="text-[11px] text-[#94A3B8]">
                          {headline.length}/{LIMITS.headline}
                        </span>
                      </div>
                      <input
                        type="text"
                        maxLength={LIMITS.headline}
                        value={headline}
                        onChange={(e) => setHeadline(e.target.value)}
                        placeholder="Lagos Open 2027"
                        className="w-full rounded-xl border border-[#E1EFE5] px-3.5 py-2.5 text-[14px] text-[#0F172A] focus:outline-none focus:border-[#009A60]"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                          ORANGE SUBTITLE
                        </label>
                        <span className="text-[11px] text-[#94A3B8]">
                          {subtitle.length}/{LIMITS.subtitle}
                        </span>
                      </div>
                      <input
                        type="text"
                        maxLength={LIMITS.subtitle}
                        value={subtitle}
                        onChange={(e) => setSubtitle(e.target.value)}
                        placeholder="₦50M Purse · Dec 20"
                        className="w-full rounded-xl border border-[#E1EFE5] px-3.5 py-2.5 text-[14px] text-[#0F172A] focus:outline-none focus:border-[#009A60]"
                      />
                    </div>
                  </div>

                  {/* Row 3: CTA Button + Status */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                          BUTTON LABEL
                        </label>
                        <span className="text-[11px] text-[#94A3B8]">
                          {ctaLabel.length}/{LIMITS.ctaLabel}
                        </span>
                      </div>
                      <input
                        type="text"
                        maxLength={LIMITS.ctaLabel}
                        value={ctaLabel}
                        onChange={(e) => setCtaLabel(e.target.value)}
                        placeholder="REGISTER NOW"
                        className="w-full rounded-xl border border-[#E1EFE5] px-3.5 py-2.5 text-[14px] text-[#0F172A] uppercase focus:outline-none focus:border-[#009A60]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-1.5">
                        CAMPAIGN STATUS
                      </label>
                      <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value as SpotlightAdStatus)}
                        className="w-full rounded-xl border border-[#E1EFE5] px-3.5 py-2.5 text-[14px] text-[#0F172A] bg-white focus:outline-none focus:border-[#009A60]"
                      >
                        <option value="ACTIVE">Active (Live Now)</option>
                        <option value="PAUSED">Paused</option>
                        <option value="DRAFT">Draft</option>
                        <option value="ENDED">Ended</option>
                      </select>
                    </div>
                  </div>

                  {/* Row 4: Schedule + Country + Priority */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-1.5">
                        START DATE
                      </label>
                      <input
                        type="date"
                        value={startsAt}
                        onChange={(e) => setStartsAt(e.target.value)}
                        className="w-full rounded-xl border border-[#E1EFE5] px-3 py-2 text-[13px] text-[#0F172A] focus:outline-none focus:border-[#009A60]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-1.5">
                        END DATE
                      </label>
                      <input
                        type="date"
                        value={endsAt}
                        onChange={(e) => setEndsAt(e.target.value)}
                        className="w-full rounded-xl border border-[#E1EFE5] px-3 py-2 text-[13px] text-[#0F172A] focus:outline-none focus:border-[#009A60]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-1.5">
                        COUNTRY
                      </label>
                      <select
                        value={targetCountry}
                        onChange={(e) => setTargetCountry(e.target.value)}
                        className="w-full rounded-xl border border-[#E1EFE5] px-3 py-2 text-[13px] text-[#0F172A] bg-white focus:outline-none focus:border-[#009A60]"
                      >
                        {COUNTRY_OPTIONS.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-1.5">
                        PRIORITY
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={priority}
                        onChange={(e) => setPriority(Number(e.target.value) || 1)}
                        className="w-full rounded-xl border border-[#E1EFE5] px-3 py-2 text-[13px] text-[#0F172A] focus:outline-none focus:border-[#009A60]"
                      />
                    </div>
                  </div>

                  {/* Custom Logo Upload */}
                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-1.5">
                      RIGHT TILE LOGO / BADGE (OPTIONAL)
                    </label>
                    <div className="flex items-center gap-3">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-4 py-2 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#009A60] text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
                      >
                        <Upload className="w-4 h-4" />
                        <span>{imageUrl ? "Change Logo" : "Upload Logo"}</span>
                      </button>
                      {imageUrl && (
                        <button
                          type="button"
                          onClick={() => setImageUrl(null)}
                          className="text-[12px] text-rose-600 hover:underline cursor-pointer"
                        >
                          Remove custom logo
                        </button>
                      )}
                      {!imageUrl && adType === "tournament" && (
                        <span className="text-[12px] text-[#94A3B8]">
                          Uses tournament&apos;s club crest automatically
                        </span>
                      )}
                    </div>
                  </div>

                  {formError && (
                    <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-[13px] text-rose-700 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{formError}</span>
                    </div>
                  )}
                </div>

                {/* Right Live Mobile Preview */}
                <div className="lg:col-span-5 flex flex-col justify-start">
                  <div className="rounded-2xl bg-[#F4F7F5] border border-[#E1EFE5] p-5 space-y-3 sticky top-0">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                        LIVE MOBILE CARD PREVIEW
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#E8F5ED] text-[#009A60] text-[10px] font-semibold">
                        EXACT SIZE
                      </span>
                    </div>

                    {/* Exact Replica of Mobile Home OpenClubOS Live Card */}
                    <div className="rounded-[24px] bg-[#f5f1e6] p-3.5 border border-[#0f3d2e]/10">
                      <div className="w-full bg-[#fffdf7] rounded-[24px] border border-[#0f3d2e]/10 shadow-[0_6px_20px_rgba(15,61,46,0.06)] p-5 flex items-center justify-between gap-4 select-none">
                        <div className="flex flex-col min-w-0 flex-1">
                          <div className="flex items-center gap-2 mb-1.5">
                            <span className="text-[11px] font-bold tracking-[0.14em] text-[#0f3d2e] uppercase truncate">
                              {eyebrow.trim() || "FEATURED TOUR"}
                            </span>
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[9.5px] font-bold uppercase tracking-wider bg-[#0f3d2e] text-white shrink-0">
                              {badgeText.trim() || "AD"}
                            </span>
                          </div>

                          <h3
                            className="font-serif text-[21px] font-bold text-[#0f3d2e] tracking-tight leading-tight break-words"
                            style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                          >
                            {headline.trim() || "Lagos Open 2027"}
                          </h3>

                          <p className="text-[13.5px] font-semibold text-[#F97316] tracking-tight mt-1 mb-3.5 truncate">
                            {subtitle.trim() || "₦50M Purse · Dec 20"}
                          </p>

                          <div>
                            <span className="h-10 px-5 rounded-xl bg-[#0f3d2e] text-white font-bold text-[11px] tracking-[0.1em] uppercase inline-flex items-center justify-center">
                              {ctaLabel.trim() || "REGISTER NOW"}
                            </span>
                          </div>
                        </div>

                        <div className="w-[100px] h-[104px] rounded-[18px] bg-[#E8F5ED] border border-[#C6F0DB] p-3 flex flex-col justify-center items-center gap-2.5 shrink-0 overflow-hidden">
                          {previewLogoUrl ? (
                            <img
                              src={previewLogoUrl}
                              alt="Preview Logo"
                              className="w-full h-full object-contain rounded-xl"
                            />
                          ) : (
                            <div className="w-full flex flex-col justify-start gap-2.5">
                              <span className="h-2.5 rounded-full bg-[#9FB3A6] w-full" />
                              <span className="h-2.5 rounded-full bg-[#7DD3FC] w-4/5" />
                              <span className="h-2.5 rounded-full bg-[#CAD6CE] w-3/5" />
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl bg-white border border-[#E1EFE5] p-3 text-[12px] text-[#64748B] leading-relaxed flex items-start gap-2">
                      <Calendar className="w-4 h-4 text-[#009A60] shrink-0 mt-0.5" />
                      <span>
                        Appears on the golfer Home screen in place of the default{" "}
                        <strong className="text-[#0F172A]">OpenClubOS Live</strong> card while
                        active and within its schedule window.
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </form>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-[#E1EFE5] bg-[#FAFCFB] flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                disabled={saving}
                onClick={() => setModalOpen(false)}
                className="px-5 py-2.5 rounded-xl border border-[#E1EFE5] bg-white hover:bg-slate-50 text-[#334155] text-[14px] font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={(e) => void handleSave(e as any)}
                className="px-5 py-2.5 rounded-xl bg-[#009A60] hover:bg-[#008754] disabled:opacity-60 text-white text-[14px] font-medium shadow-lg shadow-[#009A60]/25 cursor-pointer"
              >
                {saving
                  ? "Saving..."
                  : editingAd
                    ? "Save Changes"
                    : "Publish Spotlight Ad"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ActionModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Spotlight Ad"
        subtitle="Spotlight Ads · OpenClubOS"
        iconType="danger"
        heading={`Delete "${deleteTarget?.headline || ""}"?`}
        description="This campaign and its impression/click analytics will be permanently removed. If no other Spotlight Ad is active, the mobile Home screen will automatically show the default OpenClubOS Live card."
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
