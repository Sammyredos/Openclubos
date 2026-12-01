"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Upload,
  X,
  Loader2,
  Image as ImageIcon,
  Eye,
  EyeOff,
  Lock,
  Unlock,
} from "lucide-react";
import {
  TvIcon as SolidTv,
  SparklesIcon as SolidSparkles,
  TrophyIcon as SolidTrophy,
  StarIcon as SolidStar,
  CheckCircleIcon as SolidCheckCircle,
} from "@heroicons/react/24/solid";
import {
  updateTournament,
  type TournamentSponsor,
  type TvSponsorSettings,
} from "@/lib/api/tournaments";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface TvSponsorsModalProps {
  isOpen: boolean;
  onClose: () => void;
  tournamentId: string;
  tournamentName: string;
  isSuperAdmin?: boolean;
  initialSponsors?: TournamentSponsor[] | null;
  initialSettings?: TvSponsorSettings | null;
  onSaved: (
    sponsors: TournamentSponsor[],
    settings: TvSponsorSettings
  ) => void;
}

const DEFAULT_SETTINGS: Required<TvSponsorSettings> = {
  showHeaderBadge: true,
  showFooterTicker: true,
  rotationSeconds: 8,
};

const TIER_META: Record<
  TournamentSponsor["tier"],
  { label: string; badgeClass: string; desc: string }
> = {
  TITLE: {
    label: "Title Sponsor",
    badgeClass: "bg-[#0F172A] text-white",
    desc: "Header lockup + PDF Cart Signs",
  },
  GOLD: {
    label: "Gold Sponsor",
    badgeClass: "bg-amber-50 text-amber-700 border border-amber-200",
    desc: "Highlighted in TV ticker",
  },
  PARTNER: {
    label: "Partner",
    badgeClass: "bg-[#E8F5ED] text-[#009A60] border border-[#E1EFE5]",
    desc: "Rotating TV ticker",
  },
};

export function TvSponsorsModal({
  isOpen,
  onClose,
  tournamentId,
  tournamentName,
  isSuperAdmin = false,
  initialSponsors,
  initialSettings,
  onSaved,
}: TvSponsorsModalProps) {
  const [sponsors, setSponsors] = useState<TournamentSponsor[]>([]);
  const [settings, setSettings] =
    useState<Required<TvSponsorSettings>>(DEFAULT_SETTINGS);
  const [saving, setSaving] = useState(false);

  // New sponsor form state
  const [name, setName] = useState("");
  const [tier, setTier] = useState<TournamentSponsor["tier"]>("TITLE");
  const [logoUrl, setLogoUrl] = useState("");
  const [tagline, setTagline] = useState("");
  const [lockedByPlatform, setLockedByPlatform] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSponsors(Array.isArray(initialSponsors) ? initialSponsors : []);
    setSettings({
      showHeaderBadge: initialSettings?.showHeaderBadge ?? true,
      showFooterTicker: initialSettings?.showFooterTicker ?? true,
      rotationSeconds: initialSettings?.rotationSeconds ?? 8,
    });
    setName("");
    setTier(
      Array.isArray(initialSponsors) &&
        initialSponsors.some((s) => s.tier === "TITLE" && s.isActive !== false)
        ? "GOLD"
        : "TITLE"
    );
    setLogoUrl("");
    setTagline("");
    setLockedByPlatform(false);
  }, [isOpen, initialSponsors, initialSettings]);

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a PNG, JPG, SVG, or WebP logo image.");
      return;
    }
    if (file.size > 1.5 * 1024 * 1024) {
      toast.error("Logo image must be under 1.5MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setLogoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleAddSponsor = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.error("Enter a sponsor name.");
      return;
    }
    const newSponsor: TournamentSponsor = {
      id: `sp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: trimmedName,
      tier,
      logoUrl: logoUrl.trim() || undefined,
      tagline: tagline.trim() || undefined,
      isActive: true,
      ...(isSuperAdmin && lockedByPlatform ? { lockedByPlatform: true } : {}),
    };
    setSponsors((prev) => [...prev, newSponsor]);
    setName("");
    setLogoUrl("");
    setTagline("");
    setLockedByPlatform(false);
    if (tier === "TITLE") setTier("GOLD");
  };

  const handleToggleLock = (id: string) => {
    if (!isSuperAdmin) return;
    setSponsors((prev) =>
      prev.map((s) =>
        s.id === id ? { ...s, lockedByPlatform: !s.lockedByPlatform } : s
      )
    );
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= sponsors.length) return;
    setSponsors((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(nextIndex, 0, item);
      return copy;
    });
  };

  const handleToggleActive = (id: string) => {
    setSponsors((prev) =>
      prev.map((s) =>
        s.id === id ? { ...s, isActive: s.isActive === false ? true : false } : s
      )
    );
  };

  const handleRemove = (id: string) => {
    setSponsors((prev) => prev.filter((s) => s.id !== id));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateTournament(tournamentId, {
        sponsors,
        tvSponsorSettings: settings,
      });
      onSaved(sponsors, settings);
      toast.success("TV sponsors & broadcast settings saved");
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save sponsors");
    } finally {
      setSaving(false);
    }
  };

  const activeSponsors = sponsors.filter((s) => s.isActive !== false);
  const titleSponsor = activeSponsors.find((s) => s.tier === "TITLE");

  return (
    <div className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-3xl bg-white border border-[#E1EFE5] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E1EFE5] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center shrink-0">
              <SolidTv className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-[18px] font-semibold text-[#0F172A] truncate">
                TV Sponsors &amp; Broadcast Overlays
              </h3>
              <p className="text-[12px] font-normal text-[#94A3B8] truncate">
                Clubhouse TV Leaderboard, TV Flights &amp; Print Pack ·{" "}
                {tournamentName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!saving) onClose();
            }}
            className="w-9 h-9 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#F8FBF9] flex items-center justify-center text-[#64748B] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* Live TV Preview */}
          <div className="rounded-2xl bg-[#0B1117] border border-white/10 p-4 text-white">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
              <div className="min-w-0">
                <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#00D084]">
                  TV Broadcast Preview
                </p>
                <p className="text-[14px] font-semibold text-white truncate">
                  {tournamentName}
                </p>
              </div>
              {settings.showHeaderBadge && titleSponsor ? (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 shrink-0">
                  <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-white/60">
                    Presented by
                  </span>
                  {titleSponsor.logoUrl ? (
                    <img
                      src={titleSponsor.logoUrl}
                      alt={titleSponsor.name}
                      className="h-5 max-w-[90px] object-contain"
                    />
                  ) : (
                    <span className="text-[12px] font-semibold text-white">
                      {titleSponsor.name}
                    </span>
                  )}
                </div>
              ) : (
                <span className="text-[11px] text-white/40">
                  {settings.showHeaderBadge
                    ? "Add a Title Sponsor for header badge"
                    : "Header badge hidden"}
                </span>
              )}
            </div>

            {settings.showFooterTicker ? (
              <div className="pt-3 flex items-center justify-between gap-3">
                <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-white/50 shrink-0">
                  Official Partners
                </span>
                <div className="flex items-center gap-3 overflow-x-auto">
                  {activeSponsors.length > 0 ? (
                    activeSponsors.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 shrink-0"
                      >
                        {s.logoUrl && (
                          <img
                            src={s.logoUrl}
                            alt={s.name}
                            className="h-4 w-auto max-w-[60px] object-contain"
                          />
                        )}
                        <span className="text-[11px] font-medium text-white/90">
                          {s.name}
                        </span>
                        {s.tagline && (
                          <span className="text-[10px] text-[#00D084]">
                            · {s.tagline}
                          </span>
                        )}
                      </div>
                    ))
                  ) : (
                    <span className="text-[11px] text-white/40">
                      No active sponsors yet
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <p className="pt-3 text-[11px] text-white/40">
                Bottom sponsor ticker bar hidden on TV
              </p>
            )}
          </div>

          {/* Display Settings */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() =>
                setSettings((prev) => ({
                  ...prev,
                  showHeaderBadge: !prev.showHeaderBadge,
                }))
              }
              className={cn(
                "p-3 rounded-xl border text-left transition-all cursor-pointer",
                settings.showHeaderBadge
                  ? "bg-[#E8F5ED] border-[#009A60] text-[#0F172A]"
                  : "bg-white border-[#E1EFE5] text-[#64748B]"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold">Header Lockup</span>
                <SolidCheckCircle
                  className={cn(
                    "w-4 h-4",
                    settings.showHeaderBadge
                      ? "text-[#009A60]"
                      : "text-slate-300"
                  )}
                />
              </div>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                Title Sponsor in top bar
              </p>
            </button>

            <button
              type="button"
              onClick={() =>
                setSettings((prev) => ({
                  ...prev,
                  showFooterTicker: !prev.showFooterTicker,
                }))
              }
              className={cn(
                "p-3 rounded-xl border text-left transition-all cursor-pointer",
                settings.showFooterTicker
                  ? "bg-[#E8F5ED] border-[#009A60] text-[#0F172A]"
                  : "bg-white border-[#E1EFE5] text-[#64748B]"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold">Bottom Ticker</span>
                <SolidCheckCircle
                  className={cn(
                    "w-4 h-4",
                    settings.showFooterTicker
                      ? "text-[#009A60]"
                      : "text-slate-300"
                  )}
                />
              </div>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                Rotating partner strip
              </p>
            </button>

            <div className="p-3 rounded-xl border border-[#E1EFE5] bg-[#FAFCFB]">
              <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] mb-1">
                Rotation Speed
              </label>
              <div className="grid grid-cols-4 gap-1">
                {[5, 8, 12, 15].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() =>
                      setSettings((prev) => ({ ...prev, rotationSeconds: sec }))
                    }
                    className={cn(
                      "h-7 rounded-lg text-[11px] font-medium cursor-pointer transition-all",
                      settings.rotationSeconds === sec
                        ? "bg-[#009A60] text-white font-semibold"
                        : "bg-white border border-[#E1EFE5] text-[#475569] hover:bg-[#F5FAF6]"
                    )}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Add Sponsor Form */}
          <div className="rounded-2xl border border-[#E1EFE5] bg-[#F8FBF9] p-4 space-y-3">
            <p className="text-[12px] font-semibold text-[#0F172A]">
              Add Sponsor
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] mb-1">
                  Sponsor Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Access Bank, MTN Golf"
                  className="w-full h-10 rounded-xl border border-[#E1EFE5] bg-white px-3.5 text-[14px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#009A60] outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] mb-1">
                  Tagline (Optional)
                </label>
                <input
                  type="text"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="e.g., Official Hole-in-One Partner"
                  className="w-full h-10 rounded-xl border border-[#E1EFE5] bg-white px-3.5 text-[14px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#009A60] outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] mb-1.5">
                Sponsor Tier
              </label>
              <div className="grid grid-cols-3 p-1 bg-[#E8F1EC]/60 rounded-xl gap-1 border border-[#E1EFE5]">
                {(["TITLE", "GOLD", "PARTNER"] as const).map((t) => {
                  const active = tier === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTier(t)}
                      className={cn(
                        "py-2 px-3 rounded-lg text-[12px] transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer",
                        active
                          ? "bg-white text-[#009A60] font-semibold shadow-xs"
                          : "text-[#475569] font-medium hover:text-[#0F172A]"
                      )}
                    >
                      {t === "TITLE" && <SolidTrophy className="w-3.5 h-3.5" />}
                      {t === "GOLD" && <SolidStar className="w-3.5 h-3.5" />}
                      {t === "PARTNER" && (
                        <SolidSparkles className="w-3.5 h-3.5" />
                      )}
                      <span>{TIER_META[t].label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] mb-1">
                Logo (Upload or Paste URL)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="https://... or click Upload"
                  className="flex-1 h-10 rounded-xl border border-[#E1EFE5] bg-white px-3.5 text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#009A60] outline-none"
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-10 px-3.5 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#009A60] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Upload className="w-4 h-4" />
                  Upload
                </button>
                <button
                  type="button"
                  onClick={handleAddSponsor}
                  className="h-10 px-4 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  Add
                </button>
              </div>
              {isSuperAdmin && (
                <label className="mt-2.5 flex items-center gap-2 text-[12px] text-[#475569] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={lockedByPlatform}
                    onChange={(e) => setLockedByPlatform(e.target.checked)}
                    className="w-4 h-4 rounded border-[#E1EFE5] text-[#009A60] focus:ring-[#009A60] cursor-pointer"
                  />
                  <Lock className="w-3.5 h-3.5 text-[#0F172A]" />
                  <span>
                    <strong className="font-semibold text-[#0F172A]">Platform Lock</strong> — prevent organizer from hiding or deleting this sponsor
                  </span>
                </label>
              )}
            </div>
          </div>

          {/* Sponsors List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                Configured Sponsors ({sponsors.length})
              </p>
              <p className="text-[12px] text-[#64748B]">
                {activeSponsors.length} active on TV
              </p>
            </div>

            {sponsors.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#E1EFE5] py-8 text-center">
                <ImageIcon className="w-7 h-7 text-[#94A3B8] mx-auto mb-2" />
                <p className="text-[14px] font-medium text-[#475569]">
                  No sponsors configured yet
                </p>
                <p className="text-[12px] text-[#94A3B8] mt-0.5">
                  Add a Title Sponsor or Partner above to display on clubhouse
                  TVs and PDF Cart Signs.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#E1EFE5] rounded-2xl border border-[#E1EFE5] overflow-hidden bg-white">
                {sponsors.map((s, idx) => {
                  const isActive = s.isActive !== false;
                  const isLockedForRole = Boolean(s.lockedByPlatform) && !isSuperAdmin;
                  return (
                    <div
                      key={s.id}
                      className={cn(
                        "px-4 py-3 flex items-center justify-between gap-3",
                        !isActive && "opacity-55 bg-slate-50"
                      )}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-xl border border-[#E1EFE5] bg-[#0F172A] flex items-center justify-center overflow-hidden shrink-0 p-1.5">
                          {s.logoUrl ? (
                            <img
                              src={s.logoUrl}
                              alt={s.name}
                              className="max-w-full max-h-full object-contain"
                            />
                          ) : (
                            <span className="text-[11px] font-semibold text-white">
                              {s.name.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center flex-wrap gap-1.5">
                            <p className="text-[14px] font-medium text-[#0F172A] truncate">
                              {s.name}
                            </p>
                            <span
                              className={cn(
                                "text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full shrink-0",
                                TIER_META[s.tier].badgeClass
                              )}
                            >
                              {TIER_META[s.tier].label}
                            </span>
                            {s.lockedByPlatform && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-[#0F172A]/8 text-[#0F172A] border border-[#0F172A]/15 shrink-0">
                                <Lock className="w-2.5 h-2.5" />
                                Platform Locked
                              </span>
                            )}
                          </div>
                          {s.tagline && (
                            <p className="text-[12px] text-[#64748B] truncate mt-0.5">
                              {s.tagline}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleMove(idx, -1)}
                          disabled={idx === 0 || isLockedForRole}
                          title="Move up"
                          className="w-8 h-8 rounded-lg border border-[#E1EFE5] bg-white hover:bg-[#F5FAF6] disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center text-[#475569] cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMove(idx, 1)}
                          disabled={idx === sponsors.length - 1 || isLockedForRole}
                          title="Move down"
                          className="w-8 h-8 rounded-lg border border-[#E1EFE5] bg-white hover:bg-[#F5FAF6] disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center text-[#475569] cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        {isSuperAdmin && (
                          <button
                            type="button"
                            onClick={() => handleToggleLock(s.id)}
                            title={s.lockedByPlatform ? "Unlock sponsor (allow organizer edits)" : "Lock sponsor (platform override)"}
                            className={cn(
                              "w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer transition-colors",
                              s.lockedByPlatform
                                ? "border-[#0F172A] bg-[#0F172A] text-white"
                                : "border-[#E1EFE5] bg-white hover:bg-[#F5FAF6] text-[#475569]"
                            )}
                          >
                            {s.lockedByPlatform ? (
                              <Lock className="w-3.5 h-3.5" />
                            ) : (
                              <Unlock className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleToggleActive(s.id)}
                          disabled={isLockedForRole}
                          title={isLockedForRole ? "Locked by platform admin" : isActive ? "Hide on TV" : "Show on TV"}
                          className="w-8 h-8 rounded-lg border border-[#E1EFE5] bg-white hover:bg-[#F5FAF6] disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center text-[#475569] cursor-pointer"
                        >
                          {isActive ? (
                            <Eye className="w-3.5 h-3.5 text-[#009A60]" />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5 text-[#94A3B8]" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemove(s.id)}
                          disabled={isLockedForRole}
                          title={isLockedForRole ? "Locked by platform admin" : "Remove sponsor"}
                          className="w-8 h-8 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#E1EFE5] bg-[#FAFCFB] grid grid-cols-2 gap-3 shrink-0">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="h-11 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#F8FBF9] text-[14px] font-medium text-[#334155] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="h-11 rounded-xl bg-[#009A60] hover:bg-[#008754] disabled:opacity-60 text-white text-[14px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Save Sponsors</span>
          </button>
        </div>
      </div>
    </div>
  );
}
