"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Trophy,
  Sparkles,
  Upload,
  Calendar,
  AlertCircle,
  Loader2,
} from "lucide-react";
import {
  createSpotlightAd,
  listAdminSpotlightAds,
  updateSpotlightAd,
  SPOTLIGHT_AD_THEME_LIST,
  getSpotlightTheme,
  type SpotlightAdStatus,
  type SpotlightAdTheme,
} from "@/lib/api/spotlight-ads";
import { getTournaments, type Tournament } from "@/lib/api/tournaments";
import { DatePicker } from "@/components/ui/date-picker";
import { cn } from "@/lib/utils";

const STEPS = [
  "Campaign & Destination",
  "Card Copy & Logo",
  "Schedule & Publish",
] as const;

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

function toDateInputValue(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function SpotlightAdWizard({
  adId,
  redirectPath = "/super-admin/spotlight-ads",
}: {
  adId?: string;
  redirectPath?: string;
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<number>(1);
  const [initialLoading, setInitialLoading] = useState<boolean>(Boolean(adId));
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);

  // Form fields
  const [adType, setAdType] = useState<"tournament" | "sponsor">("tournament");
  const [tournamentId, setTournamentId] = useState<string>("");
  const [targetUrl, setTargetUrl] = useState<string>("");
  const [eyebrow, setEyebrow] = useState<string>("FEATURED TOUR");
  const [badgeText, setBadgeText] = useState<string>("AD");
  const [headline, setHeadline] = useState<string>("");
  const [subtitle, setSubtitle] = useState<string>("");
  const [ctaLabel, setCtaLabel] = useState<string>("REGISTER NOW");
  const [theme, setTheme] = useState<SpotlightAdTheme>("WARM_PAPER");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [targetCountry, setTargetCountry] = useState<string>("");
  const [status, setStatus] = useState<SpotlightAdStatus>("ACTIVE");
  const [priority, setPriority] = useState<number>(10);
  const [startsAt, setStartsAt] = useState<string>("");
  const [endsAt, setEndsAt] = useState<string>("");

  useEffect(() => {
    getTournaments()
      .then((list) => {
        const activeList = (Array.isArray(list) ? list : []).filter(
          (t) =>
            t.status !== "ONGOING" &&
            t.status !== "COMPLETED" &&
            t.status !== "CANCELLED",
        );
        setTournaments(activeList);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!adId) return;
    let cancelled = false;
    setInitialLoading(true);
    listAdminSpotlightAds()
      .then((res) => {
        if (cancelled) return;
        const found = (res.items || []).find((item) => item.id === adId);
        if (!found) {
          setFormError("Spotlight Ad not found.");
          return;
        }
        setAdType(found.tournamentId ? "tournament" : "sponsor");
        setTournamentId(found.tournamentId || "");
        setTargetUrl(found.targetUrl || "");
        setEyebrow(found.eyebrow || "FEATURED TOUR");
        setBadgeText(found.badgeText || "AD");
        setHeadline(found.headline || "");
        setSubtitle(found.subtitle || "");
        setCtaLabel(found.ctaLabel || "REGISTER NOW");
        setTheme(found.theme || "WARM_PAPER");
        setImageUrl(found.customImageUrl || null);
        setTargetCountry(found.targetCountry || "");
        setStatus(found.status);
        setPriority(found.priority || 10);
        setStartsAt(toDateInputValue(found.startsAt));
        setEndsAt(toDateInputValue(found.endsAt));
      })
      .catch((e: any) => {
        if (!cancelled) setFormError(e?.message || "Failed to load Spotlight Ad.");
      })
      .finally(() => {
        if (!cancelled) setInitialLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [adId]);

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

  const validateStep = (s: number): string | null => {
    if (s === 1) {
      if (adType === "tournament" && !tournamentId) {
        return "Select an official tournament to promote, or switch to Custom Sponsor Ad.";
      }
      if (adType === "sponsor" && targetUrl.trim() && !/^https?:\/\//i.test(targetUrl.trim())) {
        return "Sponsor destination URL must start with https:// or http://";
      }
    }
    if (s === 2) {
      if (headline.trim().length < 2) return "Headline must be at least 2 characters.";
      if (subtitle.trim().length < 2) return "Orange subtitle must be at least 2 characters.";
    }
    if (s === 3) {
      if (startsAt && endsAt && new Date(endsAt) < new Date(startsAt)) {
        return "End date must be on or after the start date.";
      }
    }
    return null;
  };

  const handleNext = () => {
    const err = validateStep(step);
    if (err) {
      setFormError(err);
      return;
    }
    setFormError(null);
    setStep((prev) => Math.min(STEPS.length, prev + 1));
  };

  const handleStepClick = (targetStep: number) => {
    if (targetStep <= step) {
      setFormError(null);
      setStep(targetStep);
      return;
    }
    for (let s = step; s < targetStep; s++) {
      const err = validateStep(s);
      if (err) {
        setFormError(err);
        return;
      }
    }
    setFormError(null);
    setStep(targetStep);
  };

  const handleSubmit = async () => {
    for (let s = 1; s <= STEPS.length; s++) {
      const err = validateStep(s);
      if (err) {
        setStep(s);
        setFormError(err);
        return;
      }
    }
    setFormError(null);
    setSaving(true);
    try {
      const payload = {
        eyebrow: eyebrow.trim().slice(0, LIMITS.eyebrow) || "FEATURED TOUR",
        badgeText: badgeText.trim().slice(0, LIMITS.badgeText) || "AD",
        headline: headline.trim().slice(0, LIMITS.headline),
        subtitle: subtitle.trim().slice(0, LIMITS.subtitle),
        ctaLabel: ctaLabel.trim().slice(0, LIMITS.ctaLabel) || "REGISTER NOW",
        theme,
        imageUrl,
        tournamentId: adType === "tournament" ? tournamentId : null,
        targetUrl: adType === "sponsor" ? targetUrl.trim() || null : null,
        targetCountry: targetCountry || null,
        status,
        priority: Number(priority) || 10,
        startsAt: startsAt ? new Date(`${startsAt}T00:00:00`).toISOString() : null,
        endsAt: endsAt ? new Date(`${endsAt}T23:59:59`).toISOString() : null,
      };
      if (adId) {
        await updateSpotlightAd(adId, payload);
      } else {
        await createSpotlightAd(payload);
      }
      router.push(redirectPath);
    } catch (e: any) {
      setFormError(e?.message || "Failed to save Spotlight Ad.");
    } finally {
      setSaving(false);
    }
  };

  const progressPct = Math.round((step / STEPS.length) * 100);

  return (
    <div className="space-y-6">
      {/* Page Header — Exact Tournament Wizard Style */}
      <div className="flex items-center justify-between bg-white border border-[#E1EFE5] rounded-3xl p-5 sm:p-6 shadow-xs">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => router.push(redirectPath)}
            className="w-10 h-10 border border-[#E1EFE5] hover:border-[#009A60] hover:bg-[#E8F5ED] text-[#64748B] hover:text-[#009A60] rounded-xl flex items-center justify-center transition-all cursor-pointer"
            aria-label="Back to Spotlight Ads"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-[20px] font-semibold text-[#0F172A]">
              {adId ? "Edit Spotlight Ad" : "New Spotlight Ad"}
            </h1>
            <p className="text-[14px] font-normal text-[#64748B] mt-0.5">
              {adId
                ? "Update and configure your Home Spotlight campaign step by step"
                : "Configure a featured tournament or sponsor card for the mobile Home screen step by step"}
            </p>
          </div>
        </div>
      </div>

      {/* Main 2-Column Wizard Layout — Exact Tournament Wizard Style */}
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Left Column — Steps Navigation */}
        <div className="w-full lg:w-[270px] shrink-0">
          <div className="bg-white border border-[#E1EFE5] rounded-3xl p-5 shadow-xs sticky top-6">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] px-2 mb-3">
              Setup Steps
            </p>
            <div className="space-y-1.5">
              {STEPS.map((name, i) => {
                const idx = i + 1;
                const active = step === idx;
                const past = step > idx;
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => handleStepClick(idx)}
                    className={cn(
                      "w-full flex items-center gap-3.5 px-3.5 py-3 border rounded-2xl transition-all duration-200 cursor-pointer text-left",
                      active
                        ? "bg-[#EAF7EF] border-[#009A60] text-[#009A60]"
                        : "bg-transparent border-transparent text-[#64748B] hover:bg-[#F8FBF9]",
                    )}
                  >
                    <div
                      className={cn(
                        "w-7 h-7 rounded-lg flex items-center justify-center text-[12px] font-semibold shrink-0",
                        active
                          ? "bg-[#009A60] text-white"
                          : past
                            ? "bg-[#E8F5ED] text-[#009A60]"
                            : "bg-[#F4F7F5] text-[#64748B]",
                      )}
                    >
                      {past ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : idx}
                    </div>
                    <span
                      className={cn(
                        "text-[14px] leading-snug",
                        active ? "font-semibold text-[#009A60]" : "font-medium",
                      )}
                    >
                      {name}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="border-t border-[#E1EFE5] mt-5 pt-4 px-1 space-y-2">
              <div className="flex items-center justify-between text-[12px]">
                <span className="text-[#64748B] font-medium">Progress</span>
                <span className="font-semibold text-[#009A60] tabular-nums">
                  Step {step} of {STEPS.length}
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#E8F5ED] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#009A60] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Column — Step Form Card + Live Mobile Preview */}
        <div className="flex-1 min-w-0">
          <div className="bg-white border border-[#E1EFE5] rounded-3xl shadow-xs overflow-hidden">
            {initialLoading ? (
              <div className="p-8 space-y-4 animate-pulse">
                <div className="h-6 w-48 rounded bg-[#F4F7F5]" />
                <div className="h-4 w-72 rounded bg-[#F4F7F5]" />
                <div className="grid grid-cols-2 gap-4 pt-4">
                  <div className="h-24 rounded-2xl bg-[#F4F7F5]" />
                  <div className="h-24 rounded-2xl bg-[#F4F7F5]" />
                </div>
              </div>
            ) : (
              <>
                <div className="p-6 sm:p-8 space-y-6">
                  {/* Step Header */}
                  <div className="border-b border-[#E1EFE5] pb-4">
                    <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#009A60]">
                      STEP {step} OF {STEPS.length}
                    </span>
                    <h2 className="text-[18px] font-semibold text-[#0F172A] mt-1">
                      {STEPS[step - 1]}
                    </h2>
                  </div>

                  {/* STEP 1: CAMPAIGN TYPE & DESTINATION */}
                  {step === 1 && (
                    <div className="space-y-5">
                      <div>
                        <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                          CAMPAIGN TYPE
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <button
                            type="button"
                            onClick={() => setAdType("tournament")}
                            className={cn(
                              "rounded-2xl border p-4 text-left transition-all cursor-pointer",
                              adType === "tournament"
                                ? "border-[#009A60] bg-[#E8F5ED]"
                                : "border-[#E1EFE5] bg-white hover:bg-[#FAFCFB]",
                            )}
                          >
                            <div className="w-10 h-10 rounded-xl bg-white border border-[#E1EFE5] flex items-center justify-center text-[#009A60] mb-3">
                              <Trophy className="w-5 h-5" />
                            </div>
                            <div className="text-[15px] font-semibold text-[#0F172A]">
                              Promote Official Tournament
                            </div>
                            <p className="text-[13px] text-[#64748B] mt-1 leading-relaxed">
                              Link an upcoming or live tournament. Auto-fills title, club crest, and
                              opens registration directly inside the app.
                            </p>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setAdType("sponsor");
                              setTournamentId("");
                            }}
                            className={cn(
                              "rounded-2xl border p-4 text-left transition-all cursor-pointer",
                              adType === "sponsor"
                                ? "border-[#009A60] bg-[#E8F5ED]"
                                : "border-[#E1EFE5] bg-white hover:bg-[#FAFCFB]",
                            )}
                          >
                            <div className="w-10 h-10 rounded-xl bg-white border border-[#E1EFE5] flex items-center justify-center text-[#009A60] mb-3">
                              <Sparkles className="w-5 h-5" />
                            </div>
                            <div className="text-[15px] font-semibold text-[#0F172A]">
                              Custom Brand / Sponsor Ad
                            </div>
                            <p className="text-[13px] text-[#64748B] mt-1 leading-relaxed">
                              Feature a corporate partner, bank, or golf brand with their logo and
                              an external destination link.
                            </p>
                          </button>
                        </div>
                      </div>

                      {adType === "tournament" ? (
                        <div>
                          <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                            SELECT OFFICIAL TOURNAMENT
                          </label>
                          <select
                            value={tournamentId}
                            onChange={(e) => handleSelectTournament(e.target.value)}
                            className="w-full rounded-xl border border-[#E1EFE5] px-4 py-3 text-[14px] text-[#0F172A] bg-white focus:outline-none focus:border-[#009A60] focus:ring-4 focus:ring-[#009A60]/10"
                          >
                            <option value="">Choose a tournament to auto-fill details...</option>
                            {tournaments.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name} ({t.status.replace(/_/g, " ")})
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <div>
                          <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                            SPONSOR DESTINATION URL (OPTIONAL)
                          </label>
                          <input
                            type="url"
                            value={targetUrl}
                            onChange={(e) => setTargetUrl(e.target.value)}
                            placeholder="https://sponsor-website.com/championship"
                            className="w-full rounded-xl border border-[#E1EFE5] px-4 py-3 text-[14px] text-[#0F172A] focus:outline-none focus:border-[#009A60] focus:ring-4 focus:ring-[#009A60]/10"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* STEP 2: CARD COPY, LOGO & LIVE PREVIEW */}
                  {step === 2 && (() => {
                    const activeTheme = getSpotlightTheme(theme);
                    return (
                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                      <div className="xl:col-span-7 space-y-4">
                        {/* Curated Card Theme Presets */}
                        <div>
                          <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                            CARD COLOR THEME
                          </label>
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                            {SPOTLIGHT_AD_THEME_LIST.map((preset) => {
                              const selected = theme === preset.id;
                              return (
                                <button
                                  key={preset.id}
                                  type="button"
                                  onClick={() => setTheme(preset.id)}
                                  className={cn(
                                    "rounded-xl border p-2.5 text-left transition-all cursor-pointer flex flex-col gap-1.5",
                                    selected
                                      ? "border-[#009A60] bg-[#E8F5ED] ring-2 ring-[#009A60]/20"
                                      : "border-[#E1EFE5] bg-white hover:bg-[#FAFCFB]",
                                  )}
                                >
                                  <div className="flex items-center justify-between gap-1">
                                    <span
                                      className="w-6 h-6 rounded-lg border border-black/10 flex items-center justify-center shrink-0"
                                      style={{ backgroundColor: preset.swatchBg }}
                                    >
                                      <span
                                        className="w-2.5 h-2.5 rounded-full"
                                        style={{ backgroundColor: preset.swatchAccent }}
                                      />
                                    </span>
                                    <span className="text-[9.5px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                                      {preset.tierHint}
                                    </span>
                                  </div>
                                  <span className="text-[11.5px] font-semibold text-[#0F172A] leading-tight truncate">
                                    {preset.label}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3.5">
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
                              className="w-full rounded-xl border border-[#E1EFE5] px-4 py-2.5 text-[14px] text-[#0F172A] uppercase focus:outline-none focus:border-[#009A60] focus:ring-4 focus:ring-[#009A60]/10"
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
                              className="w-full rounded-xl border border-[#E1EFE5] px-4 py-2.5 text-[14px] text-[#0F172A] uppercase focus:outline-none focus:border-[#009A60] focus:ring-4 focus:ring-[#009A60]/10"
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                              SERIF HEADLINE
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
                            className="w-full rounded-xl border border-[#E1EFE5] px-4 py-2.5 text-[14px] text-[#0F172A] focus:outline-none focus:border-[#009A60] focus:ring-4 focus:ring-[#009A60]/10"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
                              className="w-full rounded-xl border border-[#E1EFE5] px-4 py-2.5 text-[14px] text-[#0F172A] focus:outline-none focus:border-[#009A60] focus:ring-4 focus:ring-[#009A60]/10"
                            />
                          </div>
                          <div>
                            <div className="flex items-center justify-between mb-1.5">
                              <label className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                                ACTION BUTTON LABEL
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
                              className="w-full rounded-xl border border-[#E1EFE5] px-4 py-2.5 text-[14px] text-[#0F172A] uppercase focus:outline-none focus:border-[#009A60] focus:ring-4 focus:ring-[#009A60]/10"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                            RIGHT TILE LOGO / CREST (OPTIONAL)
                          </label>
                          <div className="flex items-center gap-3 flex-wrap">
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
                              className="px-4 py-2.5 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#009A60] text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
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
                                Uses the linked tournament&apos;s club crest automatically
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Live Mobile Card Preview */}
                      <div className="xl:col-span-5">
                        <div className="rounded-2xl bg-[#F4F7F5] border border-[#E1EFE5] p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                              LIVE MOBILE PREVIEW
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-[#E8F5ED] text-[#009A60] text-[10px] font-semibold">
                              EXACT LAYOUT
                            </span>
                          </div>
                          <div className="rounded-[24px] bg-[#f5f1e6] p-3 border border-[#0f3d2e]/10">
                            <div
                              className={cn(
                                "w-full rounded-[24px] border shadow-[0_6px_20px_rgba(15,61,46,0.08)] p-5 flex items-center justify-between gap-4 select-none transition-colors",
                                activeTheme.cardBg,
                                activeTheme.cardBorder,
                              )}
                            >
                              <div className="flex flex-col min-w-0 flex-1">
                                <div className="flex items-center gap-2 mb-1.5">
                                  <span
                                    className={cn(
                                      "text-[11px] font-bold tracking-[0.14em] uppercase truncate",
                                      activeTheme.eyebrowText,
                                    )}
                                  >
                                    {eyebrow.trim() || "FEATURED TOUR"}
                                  </span>
                                  <span
                                    className={cn(
                                      "inline-flex items-center px-2 py-0.5 rounded-md text-[9.5px] font-bold uppercase tracking-wider shrink-0",
                                      activeTheme.pillBg,
                                      activeTheme.pillText,
                                    )}
                                  >
                                    {badgeText.trim() || "AD"}
                                  </span>
                                </div>
                                <h3
                                  className={cn(
                                    "font-serif text-[21px] font-bold tracking-tight leading-tight break-words",
                                    activeTheme.headlineText,
                                  )}
                                  style={{ fontFamily: "'TikTok Sans Variable', 'TikTok Sans', sans-serif" }}
                                >
                                  {headline.trim() || "Lagos Open 2027"}
                                </h3>
                                <p
                                  className={cn(
                                    "text-[13.5px] font-semibold tracking-tight mt-1 mb-3.5 truncate",
                                    activeTheme.subtitleText,
                                  )}
                                >
                                  {subtitle.trim() || "₦50M Purse · Dec 20"}
                                </p>
                                <div>
                                  <span
                                    className={cn(
                                      "h-10 px-5 rounded-xl font-bold text-[11px] tracking-[0.1em] uppercase inline-flex items-center justify-center",
                                      activeTheme.buttonBg,
                                      activeTheme.buttonText,
                                    )}
                                  >
                                    {ctaLabel.trim() || "REGISTER NOW"}
                                  </span>
                                </div>
                              </div>
                              <div
                                className={cn(
                                  "w-[100px] h-[104px] rounded-[18px] border p-2.5 flex flex-col justify-center items-center gap-2.5 shrink-0 overflow-hidden",
                                  activeTheme.tileBg,
                                  activeTheme.tileBorder,
                                )}
                              >
                                {previewLogoUrl ? (
                                  <div
                                    className={cn(
                                      "w-full h-full rounded-xl p-1.5 flex items-center justify-center overflow-hidden",
                                      activeTheme.logoFrameBg,
                                    )}
                                  >
                                    <img
                                      src={previewLogoUrl}
                                      alt="Preview Logo"
                                      className="w-full h-full object-contain"
                                    />
                                  </div>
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
                        </div>
                      </div>
                    </div>
                    );
                  })()}

                  {/* STEP 3: SCHEDULE, TARGETING & PUBLISH */}
                  {step === 3 && (
                    <div className="space-y-5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                            START DATE (OPTIONAL)
                          </label>
                          <DatePicker
                            value={startsAt}
                            onValueChange={(next) => {
                              setStartsAt(next);
                              if (next && endsAt && endsAt < next) {
                                setEndsAt("");
                              }
                            }}
                            placeholder="Select start date..."
                            disablePast
                            allowClear
                            rangeStart={startsAt}
                            rangeEnd={endsAt}
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                            END DATE (OPTIONAL)
                          </label>
                          <DatePicker
                            value={endsAt}
                            onValueChange={setEndsAt}
                            placeholder="Select end date..."
                            disablePast
                            minDate={startsAt || undefined}
                            allowClear
                            rangeStart={startsAt}
                            rangeEnd={endsAt}
                            defaultMonth={startsAt || undefined}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                            TARGET COUNTRY
                          </label>
                          <select
                            value={targetCountry}
                            onChange={(e) => setTargetCountry(e.target.value)}
                            className="w-full rounded-xl border border-[#E1EFE5] px-4 py-2.5 text-[14px] text-[#0F172A] bg-white focus:outline-none focus:border-[#009A60]"
                          >
                            {COUNTRY_OPTIONS.map((c) => (
                              <option key={c.value} value={c.value}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                            PRIORITY (1–100)
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={100}
                            value={priority}
                            onChange={(e) => setPriority(Number(e.target.value) || 1)}
                            className="w-full rounded-xl border border-[#E1EFE5] px-4 py-2.5 text-[14px] text-[#0F172A] focus:outline-none focus:border-[#009A60]"
                          />
                          <p className="text-[11.5px] text-[#94A3B8] mt-1">
                            Higher number appears first when multiple ads run at once.
                          </p>
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                            STATUS
                          </label>
                          <select
                            value={status}
                            onChange={(e) => setStatus(e.target.value as SpotlightAdStatus)}
                            className="w-full rounded-xl border border-[#E1EFE5] px-4 py-2.5 text-[14px] text-[#0F172A] bg-white focus:outline-none focus:border-[#009A60]"
                          >
                            <option value="ACTIVE">Active (Live Now)</option>
                            <option value="PAUSED">Paused</option>
                            <option value="DRAFT">Draft</option>
                            <option value="ENDED">Ended</option>
                          </select>
                        </div>
                      </div>

                      <div className="rounded-2xl bg-[#F4F7F5] border border-[#E1EFE5] p-4 flex items-start gap-3 text-[13px] text-[#64748B]">
                        <Calendar className="w-4 h-4 text-[#009A60] shrink-0 mt-0.5" />
                        <span>
                          Leave Start/End dates blank to run immediately until paused. When no
                          campaign is active, golfers automatically see the default{" "}
                          <strong className="text-[#0F172A]">Openclub Golf Live</strong> card.
                        </span>
                      </div>
                    </div>
                  )}

                  {formError && (
                    <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-[13px] text-rose-700 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{formError}</span>
                    </div>
                  )}
                </div>

                {/* Wizard Footer Bar */}
                <div className="px-6 sm:px-8 py-4 border-t border-[#E1EFE5] bg-[#FAFCFB] flex items-center justify-between">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      if (step === 1) {
                        router.push(redirectPath);
                      } else {
                        setFormError(null);
                        setStep((prev) => prev - 1);
                      }
                    }}
                    className="px-5 py-2.5 rounded-xl border border-[#E1EFE5] bg-white hover:bg-slate-50 text-[#334155] text-[14px] font-medium cursor-pointer transition-colors"
                  >
                    {step === 1 ? "Cancel" : "Previous Step"}
                  </button>

                  {step < STEPS.length ? (
                    <button
                      type="button"
                      onClick={handleNext}
                      className="px-5 py-2.5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium shadow-lg shadow-[#009A60]/25 inline-flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <span>Continue</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSubmit()}
                      className="px-6 py-2.5 rounded-xl bg-[#009A60] hover:bg-[#008754] disabled:opacity-60 text-white text-[14px] font-medium shadow-lg shadow-[#009A60]/25 inline-flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>
                        {saving
                          ? "Saving..."
                          : adId
                            ? "Save Changes"
                            : "Publish Spotlight Ad"}
                      </span>
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
