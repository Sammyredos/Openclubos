"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  CreditCard,
  FileDown,
  Flag,
  Image as ImageIcon,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  Search,
  Share2,
  ShieldCheck,
  Smartphone,
  Star,
  Ticket,
  User,
  UserX,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  coachingApi,
  type CoachingBookingItem,
  type CoachingClubItem,
  type CoachingPackItem,
  type CoachingServiceItem,
  type CoachingSlot,
} from "@/lib/api/coaching";
import {
  buildReceiptPdfBlob,
  buildReceiptPngBlob,
  type ReceiptExportData,
} from "@/app/mobile-preview/_components/receiptExport";
import { loginRequest, registerPlayerRequest } from "@/lib/api/auth";
import {
  clearCoachPlayerSession,
  getCoachPlayerSession,
  setCoachPlayerSession,
  type CoachPlayerSession,
} from "@/lib/auth/coach-player-session";
import { SmartImage } from "@/components/ui/smart-image";
import { getCurrencySymbol } from "@/lib/utils";

function formatFee(amount: number, currency?: string | null): string {
  const sym = getCurrencySymbol(currency || "NGN");
  return `${sym}${Math.round(Number(amount || 0)).toLocaleString("en-US")}`;
}

function formatDuration(mins: number): string {
  if (!mins || mins <= 0) return "60 min";
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h} hr` : `${h} hr ${m} min`;
}

interface CalendarDayCell {
  iso: string;
  dayNum: number;
  shortLabel: string; // e.g. "Wed 30 Dec"
  rangePart: string; // e.g. "30 Dec"
  dayOfWeekMon0: number; // 0 = Mon ... 6 = Sun
}

function buildRolling21Days(): {
  days: CalendarDayCell[];
  leadingBlanks: number;
  rangeLabel: string;
} {
  const days: CalendarDayCell[] = [];
  const base = new Date();
  for (let i = 0; i < 21; i++) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const monthShort = d.toLocaleDateString("en-US", { month: "short" });
    const weekday = d.toLocaleDateString("en-US", { weekday: "short" });
    const dowMon0 = (d.getDay() + 6) % 7;
    days.push({
      iso: `${yyyy}-${mm}-${dd}`,
      dayNum: d.getDate(),
      shortLabel: `${weekday} ${d.getDate()} ${monthShort}`,
      rangePart: `${d.getDate()} ${monthShort}`,
      dayOfWeekMon0: dowMon0,
    });
  }
  return {
    days,
    leadingBlanks: days[0]?.dayOfWeekMon0 ?? 0,
    rangeLabel: `${days[0]?.rangePart || ""} – ${days[days.length - 1]?.rangePart || ""}`,
  };
}

export default function PublicCoachBookingPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const proId = String(params?.id || "");
  const [playerSession, setPlayerSession] = useState<CoachPlayerSession | null>(null);

  const [profile, setProfile] = useState<any | null>(null);
  const [clubsList, setClubsList] = useState<Array<{ id: string; name: string; location?: string }>>([]);
  const [clubDropdownOpen, setClubDropdownOpen] = useState(false);
  const [clubSearchQuery, setClubSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const calendar = useMemo(() => buildRolling21Days(), []);
  const [selectedServiceId, setSelectedServiceId] = useState<string>("");
  const [selectedDate, setSelectedDate] = useState<string>(() => calendar.days[0]?.iso || "");
  const [unavailableDates, setUnavailableDates] = useState<Set<string>>(new Set());
  const [slots, setSlots] = useState<CoachingSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<CoachingSlot | null>(null);
  const [notes, setNotes] = useState("");
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [profileSectionTab, setProfileSectionTab] = useState<"services" | "reviews">("services");

  // Multi-lesson pack redemption + clash modal + receipt export
  const [myPacks, setMyPacks] = useState<CoachingPackItem[]>([]);
  const [usePackCredit, setUsePackCredit] = useState(false);
  const [scheduleClash, setScheduleClash] = useState<any | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [exportingReceipt, setExportingReceipt] = useState<"pdf" | "png" | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<CoachingBookingItem | null>(null);
  const [pendingPayment, setPendingPayment] = useState<{
    booking: CoachingBookingItem;
    paymentReference: string;
    paystackAuthorizationUrl: string | null;
  } | null>(null);
  const [verifyingPayment, setVerifyingPayment] = useState(false);
  const signedInEmail = playerSession?.user?.email || null;

  // Auth / Registration Modal ("Almost there")
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authTab, setAuthTab] = useState<"login" | "register">("register");
  const [authFirstName, setAuthFirstName] = useState("");
  const [authLastName, setAuthLastName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPhone, setAuthPhone] = useState("");
  const [authGender, setAuthGender] = useState<"" | "MALE" | "FEMALE">("");
  const [authGolfClub, setAuthGolfClub] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    setPlayerSession(getCoachPlayerSession());
  }, []);

  // Load player's active packs for this coach when signed in
  useEffect(() => {
    const tok = playerSession?.token;
    if (!tok) {
      setMyPacks([]);
      return;
    }
    coachingApi
      .getMyPacks(tok)
      .then((list) => setMyPacks(Array.isArray(list) ? list : []))
      .catch(() => setMyPacks([]));
  }, [playerSession?.token]);

  // Load public coach profile, unavailable dates & clubs list
  useEffect(() => {
    if (!proId) return;
    let active = true;
    setLoading(true);
    setErrorMsg(null);
    const apiBase = process.env.NEXT_PUBLIC_API_URL || "/api";
    Promise.all([
      coachingApi.getProProfile(proId),
      coachingApi.getUnavailableDates(proId, 30).catch(() => ({ unavailableDates: [] })),
      coachingApi.listClubs().catch(() => []),
      fetch(`${apiBase}/courses/public?take=500`)
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []),
    ])
      .then(([prof, unavail, coachingClubs, publicCourses]) => {
        if (!active) return;
        setProfile(prof);
        // Merge & deduplicate ALL golf clubs across the platform
        const clubMap = new Map<string, { id: string; name: string; location?: string }>();
        const addClub = (id: string, name?: string | null, loc?: string | null) => {
          const clean = String(name || "").trim();
          if (!clean) return;
          const key = clean.toLowerCase();
          if (!clubMap.has(key)) {
            clubMap.set(key, { id: id || key, name: clean, location: loc || undefined });
          }
        };
        const courseArr = Array.isArray(publicCourses)
          ? publicCourses
          : Array.isArray(publicCourses?.data)
            ? publicCourses.data
            : [];
        for (const c of courseArr) {
          const clubNameVal = c?.club?.name || c?.clubName || c?.name;
          const locVal =
            [c?.club?.city || c?.city, c?.club?.state || c?.state].filter(Boolean).join(", ") ||
            c?.location ||
            "";
          addClub(c?.club?.id || c?.id, clubNameVal, locVal);
        }
        if (Array.isArray(coachingClubs)) {
          for (const cc of coachingClubs) {
            addClub(cc.id, cc.name, cc.location);
          }
        }
        if (prof?.club?.name) {
          addClub(
            prof.club.id || "pro-club",
            prof.club.name,
            [prof.club.city, prof.club.state].filter(Boolean).join(", "),
          );
        }
        setClubsList(
          Array.from(clubMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
        );
        const unavailSet = new Set<string>(unavail?.unavailableDates || []);
        setUnavailableDates(unavailSet);
        const activeSvcs: CoachingServiceItem[] = Array.isArray(prof?.services)
          ? prof.services.filter((s: CoachingServiceItem) => s.isActive !== false)
          : [];
        const queryServiceId = searchParams?.get("serviceId");
        const queryPackId = searchParams?.get("packId");
        if (queryServiceId && activeSvcs.some((s) => s.id === queryServiceId)) {
          setSelectedServiceId(queryServiceId);
          if (queryPackId) setUsePackCredit(true);
        } else if (activeSvcs.length > 0) {
          setSelectedServiceId(activeSvcs[0].id);
        }
        const firstOpen = calendar.days.find((d) => !unavailSet.has(d.iso));
        if (firstOpen) setSelectedDate(firstOpen.iso);
        const defaultClub = prof?.club?.name || prof?.pro?.club?.name || "";
        if (defaultClub) setAuthGolfClub(defaultClub);
      })
      .catch((err: any) => {
        if (!active) return;
        setErrorMsg(err?.message || "This coach is unavailable or the link is no longer active.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [proId, calendar.days]);

  // Handle Paystack callback return (?bookingId=...&reference=...)
  useEffect(() => {
    const ref = searchParams?.get("reference") || searchParams?.get("trxref");
    const bId = searchParams?.get("bookingId");
    if (!ref || !bId) return;
    const token = getCoachPlayerSession()?.token;
    if (!token) return;
    setVerifyingPayment(true);
    coachingApi
      .verifyBookingPayment(bId, ref, token)
      .then((verified) => {
        setConfirmedBooking(verified);
        setPendingPayment(null);
        toast.success("Lesson booked and payment verified!");
      })
      .catch((err: any) => {
        toast.error(err?.message || "Could not verify payment.");
      })
      .finally(() => setVerifyingPayment(false));
  }, [searchParams]);

  const activeServices: CoachingServiceItem[] = useMemo(() => {
    if (!Array.isArray(profile?.services)) return [];
    return profile.services.filter((s: CoachingServiceItem) => s.isActive !== false);
  }, [profile]);

  const selectedService = useMemo(
    () => activeServices.find((s) => s.id === selectedServiceId) || activeServices[0] || null,
    [activeServices, selectedServiceId],
  );

  const matchingActivePack = useMemo(() => {
    if (!selectedService) return null;
    return (
      myPacks.find(
        (p) =>
          p.serviceId === selectedService.id &&
          p.proId === proId &&
          !p.isExpired &&
          p.totalSessions - p.usedSessions > 0,
      ) || null
    );
  }, [myPacks, selectedService, proId]);

  useEffect(() => {
    if (!matchingActivePack) {
      setUsePackCredit(false);
    } else if (searchParams?.get("packId") === matchingActivePack.id) {
      setUsePackCredit(true);
    }
  }, [matchingActivePack, searchParams]);

  const selectedDateCell = useMemo(
    () => calendar.days.find((d) => d.iso === selectedDate) || calendar.days[0],
    [calendar.days, selectedDate],
  );

  // Load live available slots whenever service or date changes
  useEffect(() => {
    if (!proId || !selectedService?.id || !selectedDate) {
      setSlots([]);
      setSelectedSlot(null);
      return;
    }
    let active = true;
    setLoadingSlots(true);
    setSelectedSlot(null);
    coachingApi
      .getAvailableSlots(proId, selectedService.id, selectedDate)
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res?.slots) ? res.slots : [];
        setSlots(list);
      })
      .catch(() => {
        if (active) setSlots([]);
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });
    return () => {
      active = false;
    };
  }, [proId, selectedService?.id, selectedDate]);

  const executeBooking = useCallback(
    async (explicitToken?: string | null) => {
      if (!selectedService) {
        toast.error("Please choose a coaching lesson first.");
        return;
      }
      if (!selectedSlot) {
        toast.error("Please select an available time slot.");
        return;
      }
      const token = explicitToken ?? playerSession?.token ?? getCoachPlayerSession()?.token ?? null;
      if (!token) {
        setShowAuthModal(true);
        return;
      }
      setSubmitting(true);
      try {
        const redeemPackId =
          usePackCredit && matchingActivePack ? matchingActivePack.id : undefined;
        const callbackUrl =
          typeof window !== "undefined"
            ? `${window.location.origin}${window.location.pathname}`
            : undefined;
        const res = await coachingApi.createBooking(
          {
            serviceId: selectedService.id,
            scheduledStart: selectedSlot.startIso,
            notes: notes.trim() || undefined,
            packId: redeemPackId,
            callbackUrl,
          },
          token,
        );

        // Pay Onsite, Pack Redemption, or ₦0 lessons confirm immediately without payment method step
        if (
          selectedService.paymentMode === "ONSITE" ||
          Number(selectedService.price || 0) <= 0 ||
          res.booking?.status === "CONFIRMED" ||
          res.redeemedFromPack ||
          Boolean(redeemPackId)
        ) {
          setConfirmedBooking(res.booking);
          toast.success(
            res.redeemedFromPack
              ? "Pack credit redeemed — your lesson is confirmed!"
              : "Your golf lesson is confirmed!",
          );
        } else {
          setPendingPayment({
            booking: res.booking,
            paymentReference: res.paymentReference,
            paystackAuthorizationUrl: res.paystackAuthorizationUrl,
          });
          if (typeof window !== "undefined") {
            window.scrollTo({ top: 0, behavior: "smooth" });
          }
        }
      } catch (err: any) {
        if (err?.conflict) {
          setScheduleClash(err.conflict);
        } else {
          toast.error(err?.message || "That slot was just taken or could not be booked.");
        }
      } finally {
        setSubmitting(false);
      }
    },
    [selectedService, selectedSlot, notes, playerSession?.token, usePackCredit, matchingActivePack],
  );

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      let token: string | null = null;
      let loggedInUser: any = null;
      if (authTab === "login") {
        const res = await loginRequest({
          email: authEmail.trim(),
          password: authPassword,
          clientPlatform: "mobile",
        });
        token = res.accessToken || null;
        loggedInUser = res.user;
      } else {
        if (!authFirstName.trim() || !authLastName.trim()) {
          setAuthError("Please enter both your first name and last name.");
          setAuthBusy(false);
          return;
        }
        if (!authEmail.trim() || !authEmail.includes("@")) {
          setAuthError("Please enter a valid email address.");
          setAuthBusy(false);
          return;
        }
        if (!authPhone.trim()) {
          setAuthError("Please enter your phone number.");
          setAuthBusy(false);
          return;
        }
        if (!authGender) {
          setAuthError("Please select your gender.");
          setAuthBusy(false);
          return;
        }
        if (authPassword.length < 6) {
          setAuthError("Password must be at least 6 characters.");
          setAuthBusy(false);
          return;
        }
        const res = await registerPlayerRequest({
          firstName: authFirstName.trim(),
          lastName: authLastName.trim(),
          name: `${authFirstName.trim()} ${authLastName.trim()}`,
          email: authEmail.trim(),
          phone: authPhone.trim(),
          gender: authGender,
          homeClub: authGolfClub.trim() && authGolfClub.trim().toLowerCase() !== "none"
            ? authGolfClub.trim()
            : undefined,
          password: authPassword,
        });
        token = res.accessToken || null;
        loggedInUser = res.user || {
          name: `${authFirstName.trim()} ${authLastName.trim()}`,
          email: authEmail.trim(),
          role: "PLAYER",
        };
      }
      if (!token) {
        setAuthError("Sign in succeeded, but no session token was returned.");
        setAuthBusy(false);
        return;
      }
      const saved = setCoachPlayerSession(token, loggedInUser, authEmail.trim());
      setPlayerSession(saved);
      setShowAuthModal(false);
      if (selectedSlot && selectedService) {
        toast.success("Signed in! Continuing to checkout...");
        await executeBooking(token);
      } else {
        toast.success(`Signed in as ${saved.user.name}`);
      }
    } catch (err: any) {
      setAuthError(err?.message || "Authentication failed. Please check your details.");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleVerifyPayment = async () => {
    if (!pendingPayment) return;
    const token = playerSession?.token ?? getCoachPlayerSession()?.token ?? null;
    if (!token) {
      setShowAuthModal(true);
      toast.error("Please sign in to complete payment.");
      return;
    }
    setVerifyingPayment(true);
    try {
      const verified = await coachingApi.verifyBookingPayment(
        pendingPayment.booking.id,
        pendingPayment.paymentReference,
        token,
      );
      setConfirmedBooking(verified);
      setPendingPayment(null);
      toast.success("Payment confirmed! Your lesson is booked.");
    } catch (err: any) {
      toast.error(err?.message || "Payment verification failed.");
    } finally {
      setVerifyingPayment(false);
    }
  };

  const handleDownloadConfirmedReceipt = async (format: "pdf" | "png") => {
    if (!confirmedBooking) return;
    setExportingReceipt(format);
    try {
      const dt = new Date(confirmedBooking.scheduledStart);
      const data: ReceiptExportData = {
        reference: confirmedBooking.bookingCode,
        tournamentName: `${selectedService?.title || "Golf Coaching Lesson"} · Pro ${coachName}`,
        dateDisplay: dt.toLocaleString("en-US", {
          weekday: "short",
          day: "numeric",
          month: "short",
          hour: "numeric",
          minute: "2-digit",
        }),
        venueDisplay: clubName,
        playerName: signedInEmail || "Golfer",
        playerEmail: signedInEmail || "",
        division: selectedService?.category || "Pro Coaching",
        handicap: formatDuration(confirmedBooking.durationMinutes),
        amountDisplay: confirmedBooking.packId
          ? "1 Pack Credit"
          : formatFee(confirmedBooking.grossAmount, confirmedBooking.currency),
        entryTypeDisplay: confirmedBooking.packId
          ? "Lesson Pack Redemption"
          : isOnsiteService
            ? "Pay Onsite (Club)"
            : "Paid Online (Paystack)",
        timestamp: new Date().toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        }),
        statusLabel: "REGISTERED",
        isFree: Boolean(confirmedBooking.packId || confirmedBooking.grossAmount <= 0),
      };
      const blob =
        format === "pdf"
          ? await buildReceiptPdfBlob(data)
          : await buildReceiptPngBlob(data);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${confirmedBooking.bookingCode}-receipt.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`Receipt ${format.toUpperCase()} downloaded!`);
    } catch {
      toast.error("Could not generate receipt.");
    } finally {
      setExportingReceipt(null);
    }
  };

  const handleShareProfile = () => {
    setShowShareModal(true);
  };

  const pro = profile?.pro || profile || null;
  const coachName =
    pro?.name ||
    `${pro?.firstName || ""} ${pro?.lastName || ""}`.trim() ||
    "Verified Club Pro";
  const coachInitials = coachName
    .split(" ")
    .map((p: string) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const clubName = profile?.club?.name || pro?.club?.name || pro?.clubName || "Golf Club";
  const clubLocation = [profile?.club?.city, profile?.club?.state].filter(Boolean).join(", ");
  const reviews: any[] = Array.isArray(profile?.reviews) ? profile.reviews : [];
  const visibleReviews = showAllReviews ? reviews : reviews.slice(0, 4);
  const avgRating =
    typeof profile?.ratingStats?.averageRating === "number"
      ? profile.ratingStats.averageRating
      : reviews.length > 0
        ? reviews.reduce((s, r) => s + Number(r.rating || 0), 0) / reviews.length
        : null;
  const reviewCount = profile?.ratingStats?.totalReviews ?? reviews.length;
  const openSlots = useMemo(() => slots.filter((s) => s.available), [slots]);
  const isGroupService = (selectedService?.maxPlayers || 1) > 1;
  const isOnsiteService = selectedService?.paymentMode === "ONSITE";

  return (
    <div className="min-h-screen bg-[#F8FAF9] text-[#0F172A] flex flex-col">
      {/* Top Sticky Navigation Bar (UX Pilot) */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#E5E7EB]">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5 no-underline">
            <span className="w-8 h-8 rounded-[10px] bg-[#009A60] flex items-center justify-center text-white shadow-xs shrink-0">
              <Flag className="w-4 h-4" />
            </span>
            <span className="text-[16px] font-bold tracking-tight">
              <span className="text-[#0F172A]">OpenClub</span>{" "}
              <span className="text-[#009A60]">Golf</span>
            </span>
          </Link>

          <div className="flex items-center gap-2.5">
            {playerSession ? (
              <>
                <Link
                  href="/coach/my-lessons"
                  className="h-9 px-3.5 rounded-[10px] border border-[#E2E8F0] bg-white hover:bg-[#F4FBF7] hover:border-[#009A60]/40 text-[#0F172A] text-[13px] font-semibold inline-flex items-center gap-1.5 no-underline transition-colors"
                >
                  <Calendar className="w-3.5 h-3.5 text-[#009A60]" />
                  <span>My Lessons</span>
                </Link>
                <button
                  type="button"
                  title={`Sign out (${playerSession.user.email})`}
                  onClick={() => {
                    clearCoachPlayerSession();
                    setPlayerSession(null);
                    setMyPacks([]);
                    setUsePackCredit(false);
                    toast.success("Signed out");
                  }}
                  className="h-9 px-2.5 rounded-[10px] border border-[#E2E8F0] bg-white hover:bg-rose-50 hover:text-rose-600 text-[#64748B] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Sign out</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAuthTab("login");
                  setAuthError(null);
                  setShowAuthModal(true);
                }}
                className="h-9 px-3.5 rounded-[10px] border border-[#E2E8F0] bg-white hover:bg-[#F4FBF7] hover:border-[#009A60]/40 text-[#0F172A] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <User className="w-3.5 h-3.5 text-[#009A60]" />
                <span>Sign In</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleShareProfile()}
              className="h-9 px-3.5 rounded-[10px] border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Share2 className="w-3.5 h-3.5 text-[#475569]" />
              <span className="hidden sm:inline">Share profile</span>
            </button>
            <Link
              href={`/mobile-preview?screen=pro-coaching&proId=${encodeURIComponent(proId)}`}
              className="h-9 px-3.5 rounded-[10px] bg-[#0F172A] hover:bg-[#1E293B] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 no-underline transition-colors"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Open in App</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1160px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 animate-pulse">
            <div className="lg:col-span-8 space-y-6">
              <div className="h-80 rounded-[20px] bg-white border border-[#E5E7EB]" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="h-44 rounded-[14px] bg-white border border-[#E5E7EB]" />
                <div className="h-44 rounded-[14px] bg-white border border-[#E5E7EB]" />
              </div>
            </div>
            <div className="lg:col-span-4 h-[520px] rounded-[20px] bg-white border border-[#E5E7EB]" />
          </div>
        ) : errorMsg || !profile ? (
          /* Coach Not Found Empty State (UX Pilot) */
          <div className="max-w-md mx-auto my-16 rounded-[20px] bg-white border border-[#E5E7EB] p-8 text-center space-y-4 shadow-2xs">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F1F5F9] text-[#64748B] flex items-center justify-center">
              <UserX className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-[#0F172A]">Coach not found</h1>
              <p className="text-sm text-[#64748B] mt-1">
                {errorMsg || "This coach is unavailable or the link is no longer active."}
              </p>
            </div>
            <Link
              href="/mobile-preview"
              className="inline-flex items-center justify-center h-11 px-5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-sm font-semibold no-underline transition-colors"
            >
              Back to OpenClub Golf
            </Link>
          </div>
        ) : confirmedBooking ? (
          /* Booking Confirmed State */
          <div className="max-w-lg mx-auto my-6 rounded-[20px] bg-white border border-[#E5E7EB] p-6 sm:p-8 text-center space-y-5 shadow-xs">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#EBF9F1] flex items-center justify-center">
              <div className="w-11 h-11 rounded-xl bg-[#009A60] text-white flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
            </div>
            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-[#EBF9F1] text-[#008A4B] text-[11px] font-semibold uppercase tracking-wider">
                Lesson Confirmed
              </span>
              <h1 className="text-xl font-semibold text-[#0F172A] mt-2">
                You&apos;re booked with {coachName}
              </h1>
              <p className="text-sm text-[#64748B] mt-1">
                A confirmation email with your booking pass has been sent to your inbox.
              </p>
            </div>

            <div className="rounded-xl bg-[#F4F8F6] border border-[#E2E8F0] p-4 text-left space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#64748B]">Booking code</span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(confirmedBooking.bookingCode);
                    toast.success("Booking code copied!");
                  }}
                  className="font-mono font-semibold text-[#009A60] inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>{confirmedBooking.bookingCode}</span>
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#64748B]">Service</span>
                <span className="font-semibold text-[#0F172A]">
                  {selectedService?.title || "Coaching Session"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#64748B]">Date &amp; time</span>
                <span className="font-semibold text-[#0F172A]">
                  {new Date(confirmedBooking.scheduledStart).toLocaleString("en-US", {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#64748B]">Club</span>
                <span className="font-semibold text-[#0F172A]">{clubName}</span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
                <span className="text-[#64748B]">Fee</span>
                <span className="text-base font-bold text-[#009A60]">
                  {formatFee(confirmedBooking.grossAmount, confirmedBooking.currency)}
                </span>
              </div>
            </div>

            {/* Receipt Download Actions */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={exportingReceipt === "pdf"}
                onClick={() => void handleDownloadConfirmedReceipt("pdf")}
                className="h-10 rounded-xl border border-[#E2E8F0] bg-[#F4F8F6] hover:bg-[#EBF9F1] text-[#009A60] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Download PDF</span>
              </button>
              <button
                type="button"
                disabled={exportingReceipt === "png"}
                onClick={() => void handleDownloadConfirmedReceipt("png")}
                className="h-10 rounded-xl border border-[#E2E8F0] bg-[#F4F8F6] hover:bg-[#EBF9F1] text-[#009A60] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Save PNG</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <Link
                href="/coach/my-lessons"
                className="flex-1 h-11 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 no-underline"
              >
                <span>View in My Lessons</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <button
                type="button"
                onClick={() => {
                  setConfirmedBooking(null);
                  setSelectedSlot(null);
                }}
                className="flex-1 h-11 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-sm font-semibold cursor-pointer"
              >
                Book another lesson
              </button>
            </div>
          </div>
        ) : pendingPayment ? (
          /* Dedicated Payment Checkout Screen */
          <div className="max-w-lg mx-auto my-4 rounded-[20px] bg-white border border-[#E5E7EB] overflow-hidden shadow-xs">
            <div className="px-6 py-4 bg-[#0F172A] text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[#009A60] flex items-center justify-center shrink-0">
                  <CreditCard className="w-4 h-4 text-white" />
                </span>
                <div>
                  <h1 className="text-[16px] font-bold leading-tight">Complete Payment</h1>
                  <p className="text-[11.5px] text-white/70">
                    Booking Ref: <span className="font-mono font-semibold text-white">{pendingPayment.booking.bookingCode}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingPayment(null)}
                className="h-8 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Lesson Summary */}
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-2.5 text-[13.5px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#64748B]">Coach</span>
                  <span className="font-semibold text-[#0F172A]">{coachName}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#64748B]">Lesson</span>
                  <span className="font-semibold text-[#0F172A] text-right">
                    {selectedService?.title || "Golf Coaching Lesson"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#64748B]">Date &amp; time</span>
                  <span className="font-semibold text-[#0F172A]">
                    {new Date(pendingPayment.booking.scheduledStart).toLocaleString("en-US", {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#64748B]">Venue</span>
                  <span className="font-semibold text-[#0F172A]">{clubName}</span>
                </div>
              </div>

              {/* Itemized Fee Breakdown */}
              {(() => {
                const lessonFee = Number(pendingPayment.booking.grossAmount || 0);
                const totalPaid = Number(
                  (pendingPayment.booking as any).totalPaidAmount ?? lessonFee,
                );
                const bookingFee = Math.max(0, totalPaid - lessonFee);
                const curr = pendingPayment.booking.currency || "NGN";
                return (
                  <div className="rounded-xl bg-[#F4FBF7] border border-[#009A60]/25 p-4 space-y-2 text-[13.5px]">
                    <div className="flex items-center justify-between">
                      <span className="text-[#475569]">Lesson fee</span>
                      <span className="font-semibold text-[#0F172A] tabular-nums">
                        {formatFee(lessonFee, curr)}
                      </span>
                    </div>
                    {bookingFee > 0 && (
                      <div className="flex items-center justify-between">
                        <span className="text-[#475569]">Platform booking fee</span>
                        <span className="font-semibold text-[#0F172A] tabular-nums">
                          {formatFee(bookingFee, curr)}
                        </span>
                      </div>
                    )}
                    <div className="pt-2.5 border-t border-[#009A60]/20 flex items-center justify-between">
                      <span className="font-bold text-[#0F172A]">Total to pay</span>
                      <span className="text-[20px] font-bold text-[#009A60] tabular-nums">
                        {formatFee(totalPaid, curr)}
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* Payment Method Info & CTA */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-[12px] text-[#64748B] px-1">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <ShieldCheck className="w-4 h-4 text-[#009A60]" />
                    <span>
                      {pendingPayment.paystackAuthorizationUrl
                        ? "Card · Bank Transfer · USSD via Paystack"
                        : "Sandbox Test Checkout (Instant Verification)"}
                    </span>
                  </span>
                </div>

                {pendingPayment.paystackAuthorizationUrl ? (
                  <a
                    href={pendingPayment.paystackAuthorizationUrl}
                    className="w-full h-12 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 no-underline shadow-sm transition-colors"
                  >
                    <Lock className="w-4 h-4" />
                    <span>
                      Pay{" "}
                      {formatFee(
                        Number(
                          (pendingPayment.booking as any).totalPaidAmount ??
                            pendingPayment.booking.grossAmount,
                        ),
                        pendingPayment.booking.currency,
                      )}{" "}
                      with Paystack
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled={verifyingPayment}
                    onClick={() => void handleVerifyPayment()}
                    className="w-full h-12 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-60 transition-colors"
                  >
                    {verifyingPayment ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Verifying payment...</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-4 h-4" />
                        <span>
                          Complete Payment ·{" "}
                          {formatFee(
                            Number(
                              (pendingPayment.booking as any).totalPaidAmount ??
                                pendingPayment.booking.grossAmount,
                            ),
                            pendingPayment.booking.currency,
                          )}
                        </span>
                      </>
                    )}
                  </button>
                )}

                <p className="text-center text-[11.5px] text-[#94A3B8]">
                  Your slot is held while you complete checkout. Receipt will be emailed immediately.
                </p>
              </div>
            </div>
          </div>
        ) : (
          /* Main Asymmetric 2-Column Layout (UX Pilot) */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
            {/* LEFT COLUMN (~64%): Coach Hero + 1. Choose a lesson + Verified golfer reviews */}
            <div className="lg:col-span-8 space-y-7">
              {/* Coach Hero Card */}
              <section className="rounded-[20px] bg-white border border-[#E5E7EB] overflow-hidden shadow-2xs">
                {/* Sunset Golf Fairway Cover Banner */}
                <div className="h-[152px] w-full relative bg-[#0f3d2e] overflow-hidden">
                  <img
                    src="/images/onboarding/slide-1-tournaments.webp"
                    alt={`${clubName} golf course fairway`}
                    className="w-full h-full object-cover object-center"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
                </div>

                <div className="px-5 sm:px-6 pb-6">
                  {/* Overlapping Avatar + Name cleanly on white background */}
                  <div className="flex flex-col sm:flex-row sm:items-start gap-4 relative z-10">
                    <div className="-mt-12 w-24 h-24 rounded-2xl border-4 border-white bg-[#0f3d2e] shadow-sm overflow-hidden shrink-0 flex items-center justify-center text-2xl font-bold text-[#c9f26b]">
                      {pro?.profilePhoto ? (
                        <SmartImage
                          src={pro.profilePhoto}
                          alt={coachName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        coachInitials
                      )}
                    </div>
                    <div className="pt-1 sm:pt-3 min-w-0 flex-1">
                      <h1 className="text-[24px] sm:text-[26px] font-bold text-[#0F172A] leading-tight truncate">
                        {coachName}
                      </h1>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EBF9F1] text-[#008A4B] text-[12px] font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#009A60]" />
                          Verified Club Pro
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Club Logo + Location Row */}
                  <div className="mt-4 flex items-center gap-2.5 text-[13.5px] text-[#475569]">
                    {profile?.club?.logo ? (
                      <div className="w-7 h-7 rounded-lg border border-[#E2E8F0] bg-white overflow-hidden shrink-0 flex items-center justify-center p-0.5 shadow-2xs">
                        <SmartImage
                          src={profile.club.logo}
                          alt={clubName}
                          className="w-full h-full object-contain"
                        />
                      </div>
                    ) : (
                      <MapPin className="w-4 h-4 text-[#009A60] shrink-0" />
                    )}
                    <span className="font-medium text-[#0F172A]">{clubName}</span>
                    {clubLocation ? (
                      <span className="text-[#64748B]">· {clubLocation}</span>
                    ) : null}
                  </div>

                  {/* 2 Compact Stat Tiles */}
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    {pro?.proExperienceYears ? (
                      <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]/70 px-4 py-2.5">
                        <span className="block text-[15px] font-bold text-[#0F172A] leading-tight">
                          {pro.proExperienceYears}+ yrs
                        </span>
                        <span className="block text-[12px] text-[#64748B] mt-0.5">experience</span>
                      </div>
                    ) : null}
                    {avgRating !== null && reviewCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => setProfileSectionTab("reviews")}
                        className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]/70 px-4 py-2.5 text-left hover:border-[#009A60]/40 transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-1 text-[15px] font-bold text-[#0F172A] leading-tight">
                          <Star className="w-4 h-4 fill-[#F59E0B] text-[#F59E0B]" />
                          <span>{avgRating.toFixed(1)}</span>
                        </span>
                        <span className="block text-[12px] text-[#64748B] mt-0.5">
                          {reviewCount} verified {reviewCount === 1 ? "review" : "reviews"}
                        </span>
                      </button>
                    ) : null}
                  </div>

                  {/* Bio Paragraph */}
                  {pro?.proBio && (
                    <p className="mt-4 text-[14px] text-[#475569] leading-[1.6]">{pro.proBio}</p>
                  )}

                  {/* Specialty Pills */}
                  {Array.isArray(pro?.proSpecialties) && pro.proSpecialties.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {pro.proSpecialties.map((spec: string) => (
                        <span
                          key={spec}
                          className="px-3 py-1 rounded-full bg-white border border-[#E2E8F0] text-[12px] font-medium text-[#334155]"
                        >
                          {spec}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </section>

              {/* Segmented Tabs: Services Offered | Student Reviews */}
              <div className="space-y-4">
                <div className="grid grid-cols-2 p-1 rounded-2xl bg-white border border-[#E5E7EB]">
                  <button
                    type="button"
                    onClick={() => setProfileSectionTab("services")}
                    className={`h-10 rounded-xl text-[13.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      profileSectionTab === "services"
                        ? "bg-[#009A60] text-white shadow-xs"
                        : "text-[#475569] hover:text-[#0F172A]"
                    }`}
                  >
                    <span>Services Offered</span>
                    <span
                      className={`text-[12px] font-bold ${
                        profileSectionTab === "services" ? "text-white/85" : "text-[#94A3B8]"
                      }`}
                    >
                      {activeServices.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setProfileSectionTab("reviews")}
                    className={`h-10 rounded-xl text-[13.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      profileSectionTab === "reviews"
                        ? "bg-[#009A60] text-white shadow-xs"
                        : "text-[#475569] hover:text-[#0F172A]"
                    }`}
                  >
                    <span>Student Reviews</span>
                    <span
                      className={`text-[12px] font-bold ${
                        profileSectionTab === "reviews" ? "text-white/85" : "text-[#94A3B8]"
                      }`}
                    >
                      {reviewCount}
                    </span>
                  </button>
                </div>

              {profileSectionTab === "services" ? (
              /* Section 1: Choose a lesson (2×2 Grid) */
              <section className="space-y-3.5">
                <h2 className="text-[18px] font-bold text-[#0F172A]">1. Choose a lesson</h2>

                {activeServices.length === 0 ? (
                  <div className="rounded-[16px] bg-white border border-dashed border-[#CBD5E1] p-10 text-center space-y-2">
                    <div className="w-11 h-11 mx-auto rounded-xl bg-[#F1F5F9] text-[#64748B] flex items-center justify-center">
                      <Flag className="w-5 h-5" />
                    </div>
                    <h3 className="text-[15px] font-semibold text-[#0F172A]">
                      No lessons published yet
                    </h3>
                    <p className="text-[13px] text-[#64748B]">
                      Coach {coachName.split(" ")[0]} hasn&apos;t added any services. Please check
                      back soon.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5" role="radiogroup">
                    {activeServices.map((svc) => {
                      const selected = selectedService?.id === svc.id;
                      const isPack = (svc.sessionCount || 1) > 1;
                      const isGroup = (svc.maxPlayers || 1) > 1;
                      const onsite = svc.paymentMode === "ONSITE";
                      return (
                        <button
                          key={svc.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setSelectedServiceId(svc.id)}
                          className={`text-left rounded-[14px] p-4 flex flex-col justify-between gap-3 transition-all cursor-pointer ${
                            selected
                              ? "border-2 border-[#009A60] bg-[#F4FBF7]"
                              : "border border-[#E5E7EB] bg-white hover:border-[#009A60]/45"
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#009A60]">
                                {svc.category}
                              </span>
                              <span
                                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                                  selected
                                    ? "bg-[#009A60] text-white"
                                    : "border border-[#CBD5E1] bg-white"
                                }`}
                              >
                                {selected && <Check className="w-3 h-3 stroke-[3]" />}
                              </span>
                            </div>

                            <h3 className="text-[15.5px] font-bold text-[#0F172A] leading-snug">
                              {svc.title}
                            </h3>

                            {svc.description && (
                              <p className="text-[13px] text-[#64748B] leading-relaxed line-clamp-2">
                                {svc.description}
                              </p>
                            )}

                            {/* Meta Chips Row */}
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F1F5F9] text-[11px] font-medium text-[#475569]">
                                <Clock className="w-3 h-3 text-[#64748B]" />
                                {isPack
                                  ? `${formatDuration(svc.durationMinutes)} each`
                                  : formatDuration(svc.durationMinutes)}
                              </span>
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F1F5F9] text-[11px] font-medium text-[#475569]">
                                {isGroup ? (
                                  <>
                                    <Users className="w-3 h-3 text-[#64748B]" />
                                    Up to {svc.maxPlayers} players
                                  </>
                                ) : (
                                  <>
                                    <User className="w-3 h-3 text-[#64748B]" />
                                    Private 1-on-1
                                  </>
                                )}
                              </span>
                              {isPack ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#FEF3C7] text-[11px] font-semibold text-[#B45309]">
                                  {svc.sessionCount}-Lesson Pack
                                  {svc.packValidityDays === null
                                    ? " · No expiry"
                                    : svc.packValidityDays
                                      ? ` · Use within ${svc.packValidityDays === 180 ? "6 months" : svc.packValidityDays === 365 ? "1 year" : `${svc.packValidityDays} days`}`
                                      : ""}
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#F1F5F9] text-[11px] font-medium text-[#475569]">
                                  Single lesson
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Bottom Price & Payment Row */}
                          <div className="pt-2.5 border-t border-[#E2E8F0]/70 flex items-baseline justify-between gap-2">
                            <span className="text-[19px] font-bold text-[#0F172A] tabular-nums">
                              {formatFee(svc.price, svc.currency)}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B]">
                              {onsite ? (
                                <>
                                  <Wallet className="w-3 h-3" />
                                  Pay Onsite (Cash / POS)
                                </>
                              ) : (
                                <>
                                  <CreditCard className="w-3 h-3" />
                                  Pay Online (in advance)
                                </>
                              )}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
              ) : (
              /* Verified Golfer Reviews Tab */
              <section id="reviews" className="space-y-3.5 scroll-mt-24">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[18px] font-bold text-[#0F172A]">
                    Verified golfer reviews
                  </h2>
                  {avgRating !== null && reviewCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-[13px] font-medium text-[#64748B]">
                      <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                      <strong className="text-[#0F172A]">{avgRating.toFixed(1)}</strong> ·{" "}
                      {reviewCount} {reviewCount === 1 ? "review" : "reviews"}
                    </span>
                  )}
                </div>

                {reviews.length === 0 ? (
                  <div className="rounded-[16px] bg-white border border-dashed border-[#CBD5E1] p-10 text-center space-y-1.5">
                    <Star className="w-6 h-6 text-[#CBD5E1] mx-auto" />
                    <h3 className="text-[15px] font-semibold text-[#0F172A]">No reviews yet</h3>
                    <p className="text-[13px] text-[#64748B]">
                      Be the first golfer to complete a lesson and leave a verified review.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {visibleReviews.map((rev: any) => (
                        <div
                          key={rev.id}
                          className="rounded-[14px] bg-white border border-[#E5E7EB] p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13.5px] font-bold text-[#0F172A] truncate">
                              {rev.playerName || "Verified Golfer"}
                            </span>
                            <span className="inline-flex items-center gap-0.5 shrink-0">
                              {Array.from({ length: 5 }).map((_, i) => (
                                <Star
                                  key={i}
                                  className={`w-3.5 h-3.5 ${
                                    i < Number(rev.rating || 0)
                                      ? "fill-[#F59E0B] text-[#F59E0B]"
                                      : "text-[#CBD5E1]"
                                  }`}
                                />
                              ))}
                            </span>
                          </div>
                          {rev.comment && (
                            <p className="text-[13px] text-[#475569] leading-relaxed">
                              {rev.comment}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>

                    {reviews.length > 4 && (
                      <button
                        type="button"
                        onClick={() => setShowAllReviews((prev) => !prev)}
                        className="w-full h-10 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[13.5px] font-semibold text-[#0F172A] cursor-pointer transition-colors"
                      >
                        {showAllReviews ? "Show fewer reviews" : "Show more reviews"}
                      </button>
                    )}
                  </>
                )}
              </section>
              )}
              </div>
            </div>

            {/* RIGHT COLUMN (~36%): Sticky Booking Panel */}
            <aside className="lg:col-span-4 lg:sticky lg:top-20 rounded-[20px] bg-white border border-[#E5E7EB] p-5 sm:p-6 space-y-5 shadow-2xs">
              {/* 2. Pick a date (7-column 21-day grid) */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h2 className="text-[16.5px] font-bold text-[#0F172A]">2. Pick a date</h2>
                  <span className="text-[12px] font-medium text-[#64748B]">
                    {calendar.rangeLabel}
                  </span>
                </div>

                <div className="grid grid-cols-7 gap-1.5 text-center mb-1.5">
                  {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                    <span key={d} className="text-[11px] font-medium text-[#94A3B8]">
                      {d}
                    </span>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1.5">
                  {Array.from({ length: calendar.leadingBlanks }).map((_, i) => (
                    <div key={`blank-${i}`} className="h-9" />
                  ))}
                  {calendar.days.map((d) => {
                    const isUnavail = unavailableDates.has(d.iso);
                    const isSelected = selectedDate === d.iso;
                    return (
                      <button
                        key={d.iso}
                        type="button"
                        disabled={isUnavail}
                        onClick={() => setSelectedDate(d.iso)}
                        className={`h-9 rounded-[10px] text-[13px] font-semibold transition-all ${
                          isUnavail
                            ? "text-[#CBD5E1] line-through cursor-not-allowed"
                            : isSelected
                              ? "bg-[#009A60] text-white shadow-xs cursor-pointer"
                              : "bg-white border border-[#E2E8F0] text-[#0F172A] hover:border-[#009A60]/60 cursor-pointer"
                        }`}
                      >
                        {d.dayNum}
                      </button>
                    );
                  })}
                </div>

                <p className="mt-2.5 text-[11px] text-[#64748B] flex items-center gap-1.5">
                  <span className="line-through text-[#CBD5E1] font-semibold">00</span>
                  <span>Coach unavailable</span>
                </p>
              </div>

              {/* 3. Choose a time */}
              <div>
                <h2 className="text-[16.5px] font-bold text-[#0F172A] mb-3">3. Choose a time</h2>
                {loadingSlots ? (
                  <div className="flex items-center justify-center py-6 text-xs text-[#64748B] gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-[#009A60]" />
                    <span>Checking live slots...</span>
                  </div>
                ) : openSlots.length === 0 ? (
                  <div className="rounded-xl bg-[#F8FAFC] border border-dashed border-[#E2E8F0] p-4 text-center text-xs text-[#64748B]">
                    No open slots on this date. Pick another day above.
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-0.5">
                    {openSlots.map((slot) => {
                      const active = selectedSlot?.startIso === slot.startIso;
                      return (
                        <button
                          key={slot.startIso}
                          type="button"
                          onClick={() => setSelectedSlot(slot)}
                          className={`rounded-[10px] border px-2 py-2 text-center transition-all cursor-pointer ${
                            active
                              ? "border-[#009A60] bg-[#009A60] text-white shadow-xs"
                              : "border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#009A60]/55"
                          }`}
                        >
                          <span className="block text-[12.5px] font-bold leading-tight">
                            {slot.label}
                          </span>
                          {isGroupService && typeof slot.spotsLeft === "number" && (
                            <span
                              className={`block text-[10px] font-medium mt-0.5 ${
                                active ? "text-white/90" : "text-[#64748B]"
                              }`}
                            >
                              {slot.spotsLeft} {slot.spotsLeft === 1 ? "spot" : "spots"} left
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Notes for coach (optional) */}
              <div>
                <label className="block text-[13px] mb-1.5">
                  <span className="font-semibold text-[#0F172A]">Notes for coach</span>{" "}
                  <span className="text-[#94A3B8]">(optional)</span>
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Working on my driver slice"
                  className="w-full rounded-[10px] border border-[#E2E8F0] bg-white p-3 text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#009A60] resize-none"
                />
              </div>

              {/* Redeem Active Lesson Pack Credit Toggle */}
              {matchingActivePack && (
                <button
                  type="button"
                  onClick={() => setUsePackCredit((v) => !v)}
                  className={`w-full rounded-xl border p-3.5 text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                    usePackCredit
                      ? "border-[#009A60] bg-[#EBF9F1]"
                      : "border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#009A60]/40"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-[#009A60] text-white flex items-center justify-center shrink-0">
                      <Ticket className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <span className="block text-[12.5px] font-bold text-[#0F172A] truncate">
                        Use 1 Pack Credit
                      </span>
                      <span className="block text-[11px] text-[#008A4B] font-medium">
                        {matchingActivePack.totalSessions - matchingActivePack.usedSessions} of{" "}
                        {matchingActivePack.totalSessions} lessons remaining
                      </span>
                    </div>
                  </div>
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                      usePackCredit
                        ? "bg-[#009A60] text-white"
                        : "border border-[#CBD5E1] bg-white"
                    }`}
                  >
                    {usePackCredit && <Check className="w-3 h-3 stroke-[3]" />}
                  </span>
                </button>
              )}

              {/* Booking Summary Card */}
              <div className="rounded-xl bg-[#F4F8F6] border border-[#E2E8F0] p-4 space-y-2 text-[13px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#64748B]">Service</span>
                  <span className="font-semibold text-[#0F172A] text-right truncate max-w-[180px]">
                    {selectedService?.title || "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#64748B]">Date</span>
                  <span className="font-semibold text-[#0F172A]">
                    {selectedDateCell?.shortLabel || "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#64748B]">Time</span>
                  <span className="font-semibold text-[#0F172A]">
                    {selectedSlot?.label || "Not selected"}
                  </span>
                </div>
                <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between gap-2">
                  <span className="text-[#64748B] font-medium">Fee</span>
                  <span className="text-[16px] font-bold text-[#009A60] tabular-nums">
                    {usePackCredit && matchingActivePack
                      ? "₦0 (1 Pack Credit)"
                      : selectedService
                        ? formatFee(selectedService.price, selectedService.currency)
                        : "—"}
                  </span>
                </div>
              </div>

              {signedInEmail && (
                <div className="flex items-center justify-center gap-1.5 text-[12px] text-[#64748B]">
                  <User className="w-3.5 h-3.5 text-[#009A60]" />
                  <span>
                    Booking as <strong className="text-[#0F172A]">{signedInEmail}</strong>
                  </span>
                </div>
              )}

              {/* Primary Booking CTA */}
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={submitting || !selectedService}
                  onClick={() => void executeBooking()}
                  className={`w-full h-12 rounded-xl text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                    !selectedService
                      ? "bg-[#E2E8F0] text-[#94A3B8] cursor-not-allowed"
                      : "bg-[#009A60] hover:bg-[#008754] text-white shadow-sm cursor-pointer disabled:opacity-60"
                  }`}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Booking lesson...</span>
                    </>
                  ) : !selectedService ? (
                    <span>No lessons to book</span>
                  ) : usePackCredit && matchingActivePack ? (
                    <span>Redeem Credit &amp; Book</span>
                  ) : isOnsiteService ? (
                    <span>
                      Confirm Lesson · {formatFee(selectedService.price, selectedService.currency)}{" "}
                      (Pay Onsite)
                    </span>
                  ) : (
                    <span>
                      Book &amp; Pay · {formatFee(selectedService.price, selectedService.currency)}
                    </span>
                  )}
                </button>
                {selectedService && (
                  <p className="text-center text-[11.5px] text-[#94A3B8]">
                    {usePackCredit && matchingActivePack
                      ? "No payment required · 1 credit deducted from your pack"
                      : isOnsiteService
                        ? "Confirmed immediately · Pay cash or POS at the club"
                        : "Secure checkout by Paystack"}
                  </p>
                )}
              </div>
            </aside>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="max-w-[1160px] w-full mx-auto px-4 sm:px-6 py-6 border-t border-[#E5E7EB]/80 mt-6">
        <p className="text-[12px] text-[#94A3B8]">© OpenClub Golf · Powered by OpenClubOS</p>
      </footer>

      {/* Share Coach Profile Modal (Social Platforms + Copy + Native Share) */}
      {showShareModal && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShowShareModal(false)}
        >
          <div
            className="w-full max-w-[420px] rounded-[20px] bg-white border border-[#E5E7EB] p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[18px] font-bold text-[#0F172A]">Share Coach Profile</h2>
                <p className="text-[12.5px] text-[#64748B] mt-0.5">
                  Share {coachName}&apos;s booking link on social media or copy it below.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                aria-label="Close"
                className="w-8 h-8 rounded-lg border border-[#E2E8F0] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(() => {
              const shareUrl = typeof window !== "undefined" ? window.location.href : "";
              const shareTitle = `Book a golf lesson with ${coachName} · OpenClub Golf`;
              const shareText = `Book a golf coaching lesson online with ${coachName} (${clubName}) on OpenClub Golf:`;
              return (
                <>
                  <div className="flex items-center gap-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-2 pl-3">
                    <span className="text-[12px] font-mono text-[#334155] truncate flex-1">
                      {shareUrl}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(shareUrl).catch(() => null);
                        toast.success("Coach profile link copied!");
                      }}
                      className="h-8 px-3 rounded-lg bg-[#009A60] hover:bg-[#008754] text-white text-[12px] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    {[
                      {
                        label: "WhatsApp",
                        bg: "bg-[#25D366]/15 text-[#128C7E]",
                        href: `https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`,
                        icon: (
                          <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] fill-current" aria-hidden="true">
                            <path d="M12.03 2C6.5 2 2.02 6.48 2.02 12c0 1.77.46 3.5 1.34 5.02L2 22l5.12-1.34A9.96 9.96 0 0 0 12.03 22C17.55 22 22 17.52 22 12S17.55 2 12.03 2zm5.82 14.12c-.25.7-1.45 1.34-2 1.42-.52.08-1.18.11-1.9-.12-.44-.14-1-.33-1.72-.64-3.03-1.31-5.01-4.38-5.16-4.58-.15-.2-1.23-1.64-1.23-3.13s.78-2.22 1.06-2.52c.28-.3.61-.38.81-.38.2 0 .41 0 .59.01.19.01.44-.07.69.53.25.61.86 2.11.94 2.26.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.18-.32.4-.46.53-.15.15-.31.32-.13.62.18.3.79 1.31 1.7 2.12 1.17 1.04 2.16 1.37 2.46 1.52.3.15.48.13.66-.08.18-.2.76-.89.96-1.19.2-.3.41-.25.69-.15.28.1 1.77.84 2.08.99.3.15.51.23.58.35.08.13.08.73-.17 1.43z" />
                          </svg>
                        ),
                      },
                      {
                        label: "X (Twitter)",
                        bg: "bg-[#0F172A]/10 text-[#0F172A]",
                        href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`,
                        icon: (
                          <svg viewBox="0 0 24 24" className="w-[16px] h-[16px] fill-current" aria-hidden="true">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                          </svg>
                        ),
                      },
                      {
                        label: "Facebook",
                        bg: "bg-[#1877F2]/15 text-[#1877F2]",
                        href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`,
                        icon: (
                          <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] fill-current" aria-hidden="true">
                            <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.49-3.91 3.78-3.91 1.09 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.78-1.63 1.57v1.88h2.78l-.44 2.91h-2.34V22c4.78-.76 8.43-4.92 8.43-9.94z" />
                          </svg>
                        ),
                      },
                      {
                        label: "LinkedIn",
                        bg: "bg-[#0A66C2]/15 text-[#0A66C2]",
                        href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`,
                        icon: (
                          <svg viewBox="0 0 24 24" className="w-[17px] h-[17px] fill-current" aria-hidden="true">
                            <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
                          </svg>
                        ),
                      },
                      {
                        label: "Telegram",
                        bg: "bg-[#0088CC]/15 text-[#0088CC]",
                        href: `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`,
                        icon: (
                          <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] fill-current" aria-hidden="true">
                            <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
                          </svg>
                        ),
                      },
                      {
                        label: "Email",
                        bg: "bg-[#EBF9F1] text-[#008A4B]",
                        href: `mailto:?subject=${encodeURIComponent(shareTitle)}&body=${encodeURIComponent(`${shareText}\n\n${shareUrl}`)}`,
                        icon: (
                          <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect width="20" height="16" x="2" y="4" rx="2" />
                            <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                          </svg>
                        ),
                      },
                    ].map((item) => (
                      <a
                        key={item.label}
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setShowShareModal(false)}
                        className="rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F4FBF7] hover:border-[#009A60]/40 py-3 px-2 flex flex-col items-center justify-center gap-1.5 no-underline transition-colors"
                      >
                        <span className={`w-9 h-9 rounded-xl grid place-items-center ${item.bg}`}>
                          {item.icon}
                        </span>
                        <span className="text-[12px] font-semibold text-[#0F172A]">
                          {item.label}
                        </span>
                      </a>
                    ))}
                  </div>

                  {typeof navigator !== "undefined" && typeof navigator.share === "function" && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
                          setShowShareModal(false);
                        } catch {
                          // user cancelled
                        }
                      }}
                      className="w-full h-10 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#0F172A] text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5 text-[#009A60]" />
                      <span>More Apps (Device Share)</span>
                    </button>
                  )}
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Schedule Clash Modal */}
      {scheduleClash && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setScheduleClash(null)}
        >
          <div
            className="w-full max-w-md rounded-[20px] bg-white border border-[#E5E7EB] p-6 shadow-2xl space-y-4 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Calendar className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#0F172A]">Schedule Clash Detected</h3>
              <p className="text-sm text-[#64748B] mt-1">
                {scheduleClash.message ||
                  "You already have a registered tournament or coaching lesson overlapping this date."}
              </p>
            </div>
            {scheduleClash.title && (
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 text-left">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#009A60]">
                  {scheduleClash.conflictType === "TOURNAMENT"
                    ? "Registered Tournament"
                    : "Booked Lesson"}
                </span>
                <p className="text-sm font-bold text-[#0F172A] mt-0.5">{scheduleClash.title}</p>
              </div>
            )}
            <button
              type="button"
              onClick={() => setScheduleClash(null)}
              className="w-full h-11 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-sm font-semibold cursor-pointer"
            >
              Pick another date
            </button>
          </div>
        </div>
      )}

      {/* Auth / Registration Modal ("Almost there" — UX Pilot) */}
      {showAuthModal && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => !authBusy && setShowAuthModal(false)}
        >
          <div
            className="w-full max-w-[430px] rounded-[20px] bg-white border border-[#E5E7EB] p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h2 className="text-[19px] font-bold text-[#0F172A]">Almost there</h2>
                <p className="text-[13px] text-[#64748B] mt-0.5">
                  Your {selectedSlot?.label || "selected"} slot on{" "}
                  {selectedDateCell?.shortLabel || "this date"} stays selected.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAuthModal(false)}
                aria-label="Close"
                className="w-8 h-8 rounded-lg border border-[#E2E8F0] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Segmented Tab Control */}
            <div className="grid grid-cols-2 p-1 rounded-[10px] bg-[#F1F5F9] mb-4">
              <button
                type="button"
                onClick={() => {
                  setAuthTab("login");
                  setAuthError(null);
                }}
                className={`py-2 rounded-lg text-[13px] font-semibold cursor-pointer transition-all ${
                  authTab === "login"
                    ? "bg-white text-[#0F172A] shadow-2xs"
                    : "text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab("register");
                  setAuthError(null);
                }}
                className={`py-2 rounded-lg text-[13px] font-semibold cursor-pointer transition-all ${
                  authTab === "register"
                    ? "bg-white text-[#0F172A] shadow-2xs"
                    : "text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                Create account
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3.5">
              {authTab === "register" && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                        First name
                      </label>
                      <input
                        type="text"
                        required
                        value={authFirstName}
                        onChange={(e) => setAuthFirstName(e.target.value)}
                        placeholder="e.g. Ada"
                        className="w-full h-10 px-3 rounded-[10px] border border-[#E2E8F0] text-[13.5px] focus:outline-none focus:border-[#009A60]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                        Last name
                      </label>
                      <input
                        type="text"
                        required
                        value={authLastName}
                        onChange={(e) => setAuthLastName(e.target.value)}
                        placeholder="e.g. Obi"
                        className="w-full h-10 px-3 rounded-[10px] border border-[#E2E8F0] text-[13.5px] focus:outline-none focus:border-[#009A60]"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-[12px] font-semibold text-[#334155] mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-10 px-3 rounded-[10px] border border-[#E2E8F0] text-[13.5px] focus:outline-none focus:border-[#009A60]"
                />
              </div>

              {authTab === "register" && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                        Phone number
                      </label>
                      <input
                        type="tel"
                        required
                        value={authPhone}
                        onChange={(e) => setAuthPhone(e.target.value)}
                        placeholder="0803 123 4567"
                        className="w-full h-10 px-3 rounded-[10px] border border-[#E2E8F0] text-[13.5px] focus:outline-none focus:border-[#009A60]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                        Gender
                      </label>
                      <select
                        required
                        value={authGender}
                        onChange={(e) => setAuthGender(e.target.value as "" | "MALE" | "FEMALE")}
                        className="w-full h-10 px-3 rounded-[10px] border border-[#E2E8F0] bg-white text-[13.5px] text-[#0F172A] focus:outline-none focus:border-[#009A60]"
                      >
                        <option value="">Select gender</option>
                        <option value="FEMALE">Female</option>
                        <option value="MALE">Male</option>
                      </select>
                    </div>
                  </div>

                  <div className="relative">
                    <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                      Golf club
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setClubDropdownOpen((prev) => !prev);
                        setClubSearchQuery("");
                      }}
                      className="w-full h-10 px-3 rounded-[10px] border border-[#E2E8F0] bg-white text-[13.5px] text-left flex items-center justify-between gap-2 focus:outline-none focus:border-[#009A60] cursor-pointer"
                    >
                      <span
                        className={`truncate ${
                          authGolfClub ? "text-[#0F172A] font-medium" : "text-[#94A3B8]"
                        }`}
                      >
                        {authGolfClub || "Select or search golf club"}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#64748B] shrink-0 transition-transform ${
                          clubDropdownOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    {clubDropdownOpen && (
                      <div className="mt-1.5 rounded-xl border border-[#E2E8F0] bg-white shadow-xl overflow-hidden z-30">
                        <div className="p-2 border-b border-[#E2E8F0] bg-[#F8FAFC]">
                          <div className="relative">
                            <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-2.5 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              autoFocus
                              value={clubSearchQuery}
                              onChange={(e) => setClubSearchQuery(e.target.value)}
                              placeholder="Search golf clubs..."
                              className="w-full h-8 pl-8 pr-2.5 rounded-lg border border-[#E2E8F0] bg-white text-[12.5px] text-[#0F172A] focus:outline-none focus:border-[#009A60]"
                            />
                          </div>
                        </div>
                        <div className="max-h-48 overflow-y-auto divide-y divide-[#F1F5F9]">
                          <button
                            type="button"
                            onClick={() => {
                              setAuthGolfClub("None");
                              setClubDropdownOpen(false);
                            }}
                            className={`w-full px-3 py-2 text-left text-[12.5px] flex items-center justify-between gap-2 hover:bg-[#F4FBF7] cursor-pointer ${
                              authGolfClub.toLowerCase() === "none"
                                ? "bg-[#F4FBF7] font-semibold text-[#009A60]"
                                : "text-[#475569]"
                            }`}
                          >
                            <span>None (Not a member of a club)</span>
                            {authGolfClub.toLowerCase() === "none" && (
                              <Check className="w-3.5 h-3.5 text-[#009A60] shrink-0" />
                            )}
                          </button>
                          {clubsList
                            .filter((c) => {
                              const q = clubSearchQuery.trim().toLowerCase();
                              if (!q) return true;
                              return (
                                c.name.toLowerCase().includes(q) ||
                                (c.location || "").toLowerCase().includes(q)
                              );
                            })
                            .map((c) => {
                              const selected =
                                authGolfClub.trim().toLowerCase() === c.name.toLowerCase();
                              return (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={() => {
                                    setAuthGolfClub(c.name);
                                    setClubDropdownOpen(false);
                                  }}
                                  className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 hover:bg-[#F4FBF7] cursor-pointer ${
                                    selected ? "bg-[#F4FBF7]" : ""
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <span
                                      className={`block text-[13px] truncate ${
                                        selected
                                          ? "font-semibold text-[#009A60]"
                                          : "font-medium text-[#0F172A]"
                                      }`}
                                    >
                                      {c.name}
                                    </span>
                                    {c.location && (
                                      <span className="block text-[11px] text-[#64748B] truncate">
                                        {c.location}
                                      </span>
                                    )}
                                  </div>
                                  {selected && (
                                    <Check className="w-3.5 h-3.5 text-[#009A60] shrink-0" />
                                  )}
                                </button>
                              );
                            })}
                          {clubsList.filter((c) => {
                            const q = clubSearchQuery.trim().toLowerCase();
                            if (!q) return true;
                            return (
                              c.name.toLowerCase().includes(q) ||
                              (c.location || "").toLowerCase().includes(q)
                            );
                          }).length === 0 && (
                            <div className="px-3 py-3 text-center text-[12px] text-[#64748B]">
                              No matching golf club found
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    <p className="text-[11px] text-[#64748B] mt-1">
                      Not a member of a club? Select &quot;None&quot;.
                    </p>
                  </div>
                </>
              )}

              <div>
                <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full h-10 px-3 rounded-[10px] border border-[#E2E8F0] text-[13.5px] focus:outline-none focus:border-[#009A60]"
                />
              </div>

              {authError && (
                <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full h-11 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
              >
                {authBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {authBusy
                    ? "Please wait..."
                    : authTab === "login"
                      ? "Sign in & continue"
                      : "Create account & continue"}
                </span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
