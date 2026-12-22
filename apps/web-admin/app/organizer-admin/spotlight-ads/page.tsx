"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  ExternalLink,
  Lock,
  Megaphone,
  Pause,
  Play,
  Plus,
  Search,
  Trophy,
  X,
} from "lucide-react";
import {
  getSpotlightTiers,
  initializeOrganizerSpotlight,
  listMySpotlightAds,
  toggleOrganizerSpotlightStatus,
  verifyOrganizerSpotlight,
  type SpotlightAdItem,
  type SpotlightSponsorshipTier,
} from "@/lib/api/spotlight-ads";
import { getTournaments } from "@/lib/api/tournaments";
import { Input, SearchableSelect } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatCurrency, formatWithCommas } from "@/lib/utils";
import { toast } from "sonner";

type ExtendedAd = SpotlightAdItem & {
  sponsorshipTier?: string | null;
  amountPaid?: number | null;
  paymentStatus?: string | null;
  paymentReference?: string | null;
};

export default function OrganizerSpotlightAdsPage() {
  const [ads, setAds] = useState<ExtendedAd[]>([]);
  const [tiers, setTiers] = useState<SpotlightSponsorshipTier[]>([]);
  const [upcomingTournaments, setUpcomingTournaments] = useState<
    Array<{ id: string; name: string; status: string; startDate?: string }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [statusTab, setStatusTab] = useState<"ALL" | "ACTIVE" | "PAUSED" | "ENDED">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Sponsor Modal + Paystack Checkout State
  const [showSponsorModal, setShowSponsorModal] = useState(false);
  const [selectedTournamentId, setSelectedTournamentId] = useState("");
  const [selectedTier, setSelectedTier] = useState<"BRONZE" | "SILVER" | "GOLD">("GOLD");
  const [customHeadline, setCustomHeadline] = useState("");
  const [customSubtitle, setCustomSubtitle] = useState("");
  const [initializing, setInitializing] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [checkoutData, setCheckoutData] = useState<{
    paymentReference: string;
    paystackAuthorizationUrl: string | null;
    mode: "PAYSTACK" | "SANDBOX";
    amount: number;
    tierName: string;
    durationDays: number;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [myAds, tierList, toursRes] = await Promise.all([
        listMySpotlightAds(),
        getSpotlightTiers(),
        getTournaments({ take: 100 }).catch(() => ({ items: [] })),
      ]);
      setAds(Array.isArray(myAds) ? (myAds as ExtendedAd[]) : []);
      setTiers(
        tierList.length > 0
          ? tierList
          : [
              {
                key: "BRONZE",
                name: "Bronze Boost",
                durationDays: 7,
                price: 15000,
                priority: 40,
                badge: "7 DAYS",
                description: "Standard Spotlight placement for 7 days.",
              },
              {
                key: "SILVER",
                name: "Silver Boost",
                durationDays: 14,
                price: 25000,
                priority: 60,
                badge: "14 DAYS · POPULAR",
                description: "Higher carousel priority above Bronze for 14 days.",
              },
              {
                key: "GOLD",
                name: "Gold Priority Boost",
                durationDays: 30,
                price: 45000,
                priority: 80,
                badge: "30 DAYS · TOP SLOT",
                description: "Top organizer Spotlight slot (#1) for 30 days.",
              },
            ],
      );
      const rawTours = Array.isArray(toursRes) ? toursRes : (toursRes as any)?.items || [];
      const eligible = rawTours.filter(
        (t: any) => !["ONGOING", "COMPLETED", "CANCELLED"].includes(String(t.status || "").toUpperCase()),
      );
      setUpcomingTournaments(eligible);
    } catch (e: any) {
      toast.error(e?.message || "Failed to load Spotlight campaigns");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const stats = useMemo(() => {
    const active = ads.filter((a) => a.status === "ACTIVE").length;
    const impressions = ads.reduce((s, a) => s + Number(a.impressions || 0), 0);
    const clicks = ads.reduce((s, a) => s + Number(a.clicks || 0), 0);
    const totalSpend = ads
      .filter((a) => a.paymentStatus === "PAID")
      .reduce((s, a) => s + Number(a.amountPaid || 0), 0);
    return { total: ads.length, active, impressions, clicks, totalSpend };
  }, [ads]);

  const filteredAds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ads.filter((ad) => {
      if (statusTab !== "ALL" && ad.status !== statusTab) return false;
      if (!q) return true;
      return (
        String(ad.headline || "").toLowerCase().includes(q) ||
        String(ad.subtitle || "").toLowerCase().includes(q) ||
        String(ad.tournament?.name || "").toLowerCase().includes(q)
      );
    });
  }, [ads, statusTab, searchQuery]);

  const handleInitSponsor = async () => {
    if (!selectedTournamentId) {
      toast.error("Please select an upcoming tournament to sponsor.");
      return;
    }
    setInitializing(true);
    try {
      const res = await initializeOrganizerSpotlight({
        tournamentId: selectedTournamentId,
        tier: selectedTier,
        headline: customHeadline.trim() || undefined,
        subtitle: customSubtitle.trim() || undefined,
      });
      setCheckoutData({
        paymentReference: res.paymentReference,
        paystackAuthorizationUrl: res.paystackAuthorizationUrl,
        mode: res.mode,
        amount: res.amount,
        tierName: res.tier.name,
        durationDays: res.tier.durationDays,
      });
    } catch (e: any) {
      toast.error(e?.message || "Could not initialize Spotlight sponsorship");
    } finally {
      setInitializing(false);
    }
  };

  const handleVerifyPayment = async () => {
    if (!checkoutData || verifying) return;
    setVerifying(true);
    try {
      await verifyOrganizerSpotlight(checkoutData.paymentReference);
      toast.success("Spotlight campaign is now LIVE on the Mobile App!");
      setCheckoutData(null);
      setShowSponsorModal(false);
      setSelectedTournamentId("");
      setCustomHeadline("");
      setCustomSubtitle("");
      await loadData();
    } catch (e: any) {
      toast.error(e?.message || "Payment not yet confirmed on Paystack.");
    } finally {
      setVerifying(false);
    }
  };

  const handleToggleStatus = async (ad: ExtendedAd) => {
    const next = ad.status === "ACTIVE" ? "PAUSED" : "ACTIVE";
    setTogglingId(ad.id);
    try {
      await toggleOrganizerSpotlightStatus(ad.id, next);
      toast.success(next === "ACTIVE" ? "Spotlight resumed" : "Spotlight paused");
      await loadData();
    } catch (e: any) {
      toast.error(e?.message || "Could not update Spotlight status");
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-8 w-full max-w-full px-2 pb-10 font-sans">
      {/* 1. Tournaments-Identical KPI Strip */}
      {loading ? (
        <div className="w-full bg-white rounded-2xl border border-[#E1EFE5] shadow-xs overflow-x-auto animate-pulse">
          <div className="grid grid-cols-2 xl:grid-cols-4 divide-x divide-[#E1EFE5]/70 min-w-[720px]">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="p-5 flex flex-col space-y-3">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-8 w-16" />
                <Skeleton className="h-3 w-24" />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="w-full bg-white rounded-2xl border border-[#E1EFE5] shadow-xs overflow-x-auto font-sans">
          <div className="grid grid-cols-2 xl:grid-cols-4 divide-x divide-[#E1EFE5]/70 min-w-[720px]">
            <div className="p-5 flex flex-col">
              <span className="text-[13px] font-medium text-[#64748B]">Active Spotlights</span>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">
                {formatWithCommas(stats.active)}
              </div>
              <div className="text-[12px] font-normal text-[#94A3B8] mt-1">
                {stats.total} total campaigns
              </div>
            </div>
            <div className="p-5 flex flex-col">
              <span className="text-[13px] font-medium text-[#64748B]">Total Impressions</span>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">
                {formatWithCommas(stats.impressions)}
              </div>
              <div className="text-[12px] font-normal text-[#94A3B8] mt-1">
                Mobile app views
              </div>
            </div>
            <div className="p-5 flex flex-col">
              <span className="text-[13px] font-medium text-[#64748B]">Tournament Clicks</span>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">
                {formatWithCommas(stats.clicks)}
              </div>
              <div className="text-[12px] font-normal text-[#94A3B8] mt-1">
                Direct registration taps
              </div>
            </div>
            <div className="p-5 flex flex-col">
              <span className="text-[13px] font-medium text-[#64748B]">Total Sponsored</span>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">
                {formatCurrency(stats.totalSpend, "NGN")}
              </div>
              <div className="text-[12px] font-normal text-[#94A3B8] mt-1">
                Verified Paystack spend
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. Main Table Card (Matches Tournaments UI) */}
      <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden font-sans">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6">
          <div className="inline-flex items-center bg-[#E8F1EC]/60 border border-[#E1EFE5] p-1 rounded-xl gap-1 overflow-x-auto max-w-full">
            {(
              [
                { id: "ALL", label: "All Campaigns" },
                { id: "ACTIVE", label: "Active" },
                { id: "PAUSED", label: "Paused" },
                { id: "ENDED", label: "Ended" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusTab(tab.id)}
                className={cn(
                  "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap",
                  statusTab === tab.id
                    ? "bg-white text-[#009A60] font-semibold shadow-xs"
                    : "text-[#475569] font-medium hover:text-[#0F172A]",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setCheckoutData(null);
              setShowSponsorModal(true);
            }}
            className="h-10 px-5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium shadow-lg shadow-[#009A60]/25 transition-colors flex items-center gap-2 cursor-pointer active:scale-95"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Sponsor Tournament</span>
          </button>
        </div>

        <div className="border-b border-[#E1EFE5]" />

        {/* Filter Bar (#F8FBF9) */}
        <div className="p-4 sm:p-5 border-b border-[#E1EFE5] bg-[#F8FBF9] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8] stroke-[2.2] pointer-events-none" />
            <Input
              placeholder="Search sponsored tournament or headline..."
              className="pl-10 h-10 rounded-xl text-[15px] font-normal border-[#E1EFE5] bg-white text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/20 transition-all shadow-xs"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto relative min-h-[340px]">
          <table className="w-full text-left border-collapse text-sm whitespace-nowrap">
            <thead>
              <tr className="text-[12px] font-medium text-[#94A3B8] tracking-[0.14em] bg-[#FAFCFB] border-b border-[#E1EFE5]/70">
                <th className="pl-6 pr-4 py-4 font-medium">Campaign &amp; Tournament</th>
                <th className="px-4 py-4 font-medium">Tier &amp; Priority</th>
                <th className="px-4 py-4 font-medium">Schedule</th>
                <th className="px-4 py-4 font-medium">Performance</th>
                <th className="px-4 py-4 font-medium">Status</th>
                <th className="px-4 py-4 font-medium text-right pr-6">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1EFE5]/60">
              {loading ? (
                [1, 2, 3].map((i) => (
                  <tr key={i}>
                    <td className="px-6 py-4" colSpan={6}>
                      <Skeleton className="h-10 w-full rounded-xl" />
                    </td>
                  </tr>
                ))
              ) : filteredAds.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-16 text-center">
                    <div className="mx-auto w-12 h-12 rounded-2xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center mb-3">
                      <Megaphone className="w-6 h-6" />
                    </div>
                    <p className="text-[16px] font-semibold text-[#0F172A]">
                      No Spotlight campaigns yet
                    </p>
                    <p className="text-[14px] text-[#64748B] mt-1 max-w-md mx-auto">
                      Sponsor an upcoming tournament to pin it on the Openclub Golf mobile app Home &amp; Discover Spotlight carousel.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredAds.map((ad) => (
                  <tr key={ad.id} className="hover:bg-[#F8FBF9] transition-colors">
                    <td className="pl-6 pr-4 py-4">
                      <div className="flex items-center gap-3.5 min-w-[230px]">
                        <div className="w-10 h-10 rounded-full bg-[#E8F5ED] text-[#009A60] flex items-center justify-center shrink-0">
                          <Trophy className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[15px] font-semibold text-[#0F172A] truncate">
                            {ad.headline}
                          </p>
                          <p className="text-[12px] text-[#94A3B8] truncate mt-0.5">
                            {ad.tournament?.name || ad.subtitle}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex flex-col items-start gap-1">
                        <span className="text-[14px] font-semibold text-[#0F172A]">
                          {ad.sponsorshipTier ? `${ad.sponsorshipTier} Boost` : "Standard"}
                        </span>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#E8F5ED] text-[#009A60] text-[11px] font-medium">
                          Priority {ad.priority} · {ad.amountPaid ? formatCurrency(ad.amountPaid, "NGN") : "Free"}
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-4 text-[13.5px] text-[#64748B]">
                      {ad.startsAt && ad.endsAt
                        ? `${new Date(ad.startsAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${new Date(ad.endsAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
                        : "Pending payment"}
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex flex-col">
                        <span className="text-[14px] font-semibold text-[#0F172A]">
                          {formatWithCommas(ad.impressions)} views
                        </span>
                        <span className="text-[12px] text-[#94A3B8]">
                          {formatWithCommas(ad.clicks)} clicks ({ad.ctr}% CTR)
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-4">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-medium",
                          ad.status === "ACTIVE"
                            ? "bg-[#E8F5ED] text-[#009A60]"
                            : ad.paymentStatus === "PENDING"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-slate-100 text-[#64748B]",
                        )}
                      >
                        <span
                          className={cn(
                            "w-1.5 h-1.5 rounded-full",
                            ad.status === "ACTIVE"
                              ? "bg-[#009A60]"
                              : ad.paymentStatus === "PENDING"
                                ? "bg-amber-500"
                                : "bg-[#94A3B8]",
                          )}
                        />
                        {ad.paymentStatus === "PENDING" ? "Pending Payment" : ad.status}
                      </span>
                    </td>

                    <td className="pl-4 pr-6 py-4 text-right">
                      {ad.paymentStatus === "PENDING" && ad.paymentReference ? (
                        <button
                          type="button"
                          onClick={() => {
                            setCheckoutData({
                              paymentReference: ad.paymentReference!,
                              paystackAuthorizationUrl: null,
                              mode: "SANDBOX",
                              amount: Number(ad.amountPaid || 0),
                              tierName: `${ad.sponsorshipTier || "Spotlight"} Boost`,
                              durationDays: ad.sponsorshipTier === "GOLD" ? 30 : ad.sponsorshipTier === "SILVER" ? 14 : 7,
                            });
                            setShowSponsorModal(true);
                          }}
                          className="h-9 px-3.5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Complete Payment</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={togglingId === ad.id || ad.status === "ENDED"}
                          onClick={() => void handleToggleStatus(ad)}
                          className="h-9 px-3.5 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#334155] hover:text-[#009A60] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          {ad.status === "ACTIVE" ? (
                            <>
                              <Pause className="w-3.5 h-3.5" />
                              <span>Pause</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5" />
                              <span>Resume</span>
                            </>
                          )}
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sponsor Tournament Modal (Exact UX Pilot Design) */}
      {showSponsorModal && (() => {
        const activeTierObj =
          tiers.find((t) => t.key === selectedTier) ||
          tiers[tiers.length - 1] || {
            key: "GOLD" as const,
            name: "Gold Priority",
            durationDays: 30,
            price: 45000,
            priority: 80,
            badge: "30 DAYS · TOP SLOT",
            description: "#1 pinned organizer slot · 30 days live",
          };
        const tierCopyMap: Record<"BRONZE" | "SILVER" | "GOLD", { title: string; badge: string; perk: string }> = {
          BRONZE: {
            title: "Bronze Boost",
            badge: "7 DAYS",
            perk: "Standard carousel rotation · 7 days live",
          },
          SILVER: {
            title: "Silver Boost",
            badge: "14 DAYS · POPULAR",
            perk: "Priority placement above Bronze · 14 days live",
          },
          GOLD: {
            title: "Gold Priority",
            badge: "30 DAYS · TOP SLOT",
            perk: "#1 pinned organizer slot · 30 days live",
          },
        };
        const activeSummaryTitle = tierCopyMap[selectedTier]?.title || activeTierObj.name;

        return (
          <div
            className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
            onClick={() => !verifying && !initializing && setShowSponsorModal(false)}
          >
            <div
              className="w-full max-w-[620px] bg-white rounded-3xl border border-[#E1EFE5] shadow-2xl overflow-hidden my-auto"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="px-6 py-5 border-b border-[#E1EFE5] flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center shrink-0">
                    <Megaphone className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-[18px] font-semibold text-[#0F172A] leading-tight">
                      {checkoutData ? "Paystack Sponsorship Checkout" : "Sponsor Upcoming Tournament"}
                    </h2>
                    <p className="text-[13px] text-[#64748B] mt-0.5 leading-snug">
                      {checkoutData
                        ? `Reference: ${checkoutData.paymentReference}`
                        : "Feature your tournament on the mobile app Spotlight carousel"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSponsorModal(false)}
                  aria-label="Close modal"
                  className="w-9 h-9 shrink-0 rounded-xl border border-[#E1EFE5] bg-white text-[#64748B] hover:bg-[#F4F7F5] hover:text-[#0F172A] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {checkoutData ? (
                <div className="p-6 space-y-5">
                  <div className="rounded-2xl bg-[#0F172A] text-white p-5 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#009A60]">
                        {checkoutData.tierName} · {checkoutData.durationDays} DAYS
                      </span>
                      <p className="text-[28px] font-semibold mt-1">
                        {formatCurrency(checkoutData.amount, "NGN")}
                      </p>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-white/10 text-[11px] font-mono">
                      {checkoutData.paymentReference.slice(-10)}
                    </span>
                  </div>

                  {checkoutData.paystackAuthorizationUrl ? (
                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={() =>
                          window.open(checkoutData.paystackAuthorizationUrl!, "_blank", "noopener,noreferrer")
                        }
                        className="w-full h-11 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <span>Pay with Paystack · {formatCurrency(checkoutData.amount, "NGN")}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => void handleVerifyPayment()}
                        className="w-full h-11 rounded-xl border border-[#009A60] bg-[#E8F5ED] text-[#008754] text-[14px] font-semibold cursor-pointer disabled:opacity-60"
                      >
                        {verifying ? "Verifying with Paystack..." : "I've Paid · Verify & Launch Spotlight"}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => void handleVerifyPayment()}
                        className="w-full h-11 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        <span>
                          {verifying
                            ? "Activating Spotlight..."
                            : `Confirm ${formatCurrency(checkoutData.amount, "NGN")} & Launch Spotlight`}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <p className="text-[12px] text-center text-[#94A3B8]">
                        Test mode active · Paste PAYSTACK_SECRET_KEY in .env to switch to live Paystack automatically.
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <div className="px-6 py-5 space-y-5 max-h-[72vh] overflow-y-auto">
                    {/* 1. Select Upcoming Tournament */}
                    <div>
                      <label className="block text-[11px] font-medium tracking-[0.14em] text-[#64748B] uppercase mb-2">
                        Select upcoming tournament
                      </label>
                      <SearchableSelect
                        value={selectedTournamentId}
                        onValueChange={setSelectedTournamentId}
                        options={upcomingTournaments.map((t) => ({
                          value: t.id,
                          label: t.startDate
                            ? `${t.name} · ${new Date(t.startDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
                            : t.name,
                        }))}
                        placeholder={
                          upcomingTournaments.length > 0
                            ? "Select an upcoming tournament..."
                            : "No upcoming tournaments available"
                        }
                        triggerClassName="h-11 rounded-xl bg-white border-[#E1EFE5] text-[14px] text-[#0F172A]"
                      />
                      <p className="text-[12px] text-[#94A3B8] mt-2">
                        Only upcoming tournaments are eligible. Ongoing and completed events cannot be sponsored.
                      </p>
                    </div>

                    {/* 2. Choose Sponsorship Package (3 Equal-Height Cards) */}
                    <div>
                      <label className="block text-[11px] font-medium tracking-[0.14em] text-[#64748B] uppercase mb-2">
                        Choose sponsorship package
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                        {tiers.map((tier) => {
                          const active = selectedTier === tier.key;
                          const copy = tierCopyMap[tier.key];
                          const isGold = tier.key === "GOLD";
                          const isSilver = tier.key === "SILVER";
                          return (
                            <button
                              key={tier.key}
                              type="button"
                              onClick={() => setSelectedTier(tier.key)}
                              className={cn(
                                "relative rounded-2xl text-left flex flex-col gap-2.5 transition-all cursor-pointer",
                                active
                                  ? "border-2 border-[#009A60] bg-[#F5FAF6] p-[15px]"
                                  : "border border-[#E1EFE5] bg-white hover:border-[#009A60]/40 p-4",
                              )}
                            >
                              {active && (
                                <span className="absolute top-3 right-3 w-5 h-5 rounded-full bg-[#009A60] text-white flex items-center justify-center">
                                  <Check className="w-3 h-3 stroke-[3]" />
                                </span>
                              )}
                              <span
                                className={cn(
                                  "self-start rounded-full text-[10px] font-medium tracking-wide px-2.5 py-1 whitespace-nowrap",
                                  active ? "mr-6" : "",
                                  isGold
                                    ? "bg-[#009A60] text-white"
                                    : isSilver
                                      ? "bg-[#E8F5ED] text-[#008754]"
                                      : "bg-[#F4F7F5] text-[#64748B]",
                                )}
                              >
                                {copy?.badge || tier.badge}
                              </span>
                              <div className="text-[14px] font-semibold text-[#0F172A]">
                                {copy?.title || tier.name}
                              </div>
                              <div
                                className={cn(
                                  "text-[20px] font-semibold",
                                  active ? "text-[#009A60]" : "text-[#0F172A]",
                                )}
                              >
                                {formatCurrency(tier.price, "NGN")}
                              </div>
                              <p className="text-[12px] text-[#64748B] leading-snug">
                                {copy?.perk || tier.description}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 3. Optional Headline & Subtitle with Live Character Counters */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <div className="flex justify-between mb-2">
                          <label className="text-[11px] font-medium tracking-[0.14em] text-[#64748B] uppercase">
                            Headline (Optional)
                          </label>
                          <span className="text-[11px] text-[#94A3B8] tabular-nums">
                            {customHeadline.length}/24
                          </span>
                        </div>
                        <input
                          maxLength={24}
                          value={customHeadline}
                          onChange={(e) => setCustomHeadline(e.target.value)}
                          placeholder="Defaults to tournament name"
                          className="w-full h-[42px] rounded-xl border border-[#E1EFE5] bg-white px-3.5 text-[14px] text-[#0F172A] placeholder:text-[#94A3B8] outline-none focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/15 transition-all"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between mb-2">
                          <label className="text-[11px] font-medium tracking-[0.14em] text-[#64748B] uppercase">
                            Subtitle (Optional)
                          </label>
                          <span className="text-[11px] text-[#94A3B8] tabular-nums">
                            {customSubtitle.length}/26
                          </span>
                        </div>
                        <input
                          maxLength={26}
                          value={customSubtitle}
                          onChange={(e) => setCustomSubtitle(e.target.value)}
                          placeholder="Defaults to golf club / course"
                          className="w-full h-[42px] rounded-xl border border-[#E1EFE5] bg-white px-3.5 text-[14px] text-[#0F172A] placeholder:text-[#94A3B8] outline-none focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/15 transition-all"
                        />
                      </div>
                    </div>

                    {/* 4. Order Summary Strip */}
                    <div className="rounded-xl bg-[#F5FAF6] border border-[#E1EFE5] px-4 py-3 flex items-center justify-between gap-3">
                      <span className="text-[12.5px] text-[#475569]">
                        {activeSummaryTitle} · {activeTierObj.durationDays} days · Instant activation after Paystack payment
                      </span>
                      <span className="text-[15px] font-semibold text-[#009A60] shrink-0">
                        {formatCurrency(activeTierObj.price, "NGN")}
                      </span>
                    </div>
                  </div>

                  {/* Sticky Footer */}
                  <div className="px-6 py-4 bg-[#FAFCFB] border-t border-[#E1EFE5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span className="text-[12px] text-[#94A3B8] inline-flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Secured by Paystack</span>
                    </span>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setShowSponsorModal(false)}
                        className="h-11 px-5 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#F4F7F5] text-[#334155] text-[14px] font-medium transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={initializing || !selectedTournamentId}
                        onClick={() => void handleInitSponsor()}
                        className="h-11 px-6 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium shadow-md shadow-[#009A60]/20 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <span>
                          {initializing
                            ? "Preparing..."
                            : `Proceed to Payment · ${formatCurrency(activeTierObj.price, "NGN")}`}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
}
