"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileDown,
  FileText,
  Flag,
  Image as ImageIcon,
  Loader2,
  LogOut,
  Plus,
  Star,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  coachingApi,
  type CoachingBookingItem,
  type CoachingPackItem,
  type CoachingSlot,
} from "@/lib/api/coaching";
import {
  getAuthToken,
  loginRequest,
} from "@/lib/api/auth";
import { SmartImage } from "@/components/ui/smart-image";
import { getCurrencySymbol } from "@/lib/utils";
import {
  buildReceiptPdfBlob,
  buildReceiptPngBlob,
  type ReceiptExportData,
} from "@/app/mobile-preview/_components/receiptExport";

type TabId = "upcoming" | "completed" | "cancelled" | "packs";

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

function formatWhen(raw: string): string {
  const d = new Date(raw);
  if (isNaN(d.getTime())) return raw;
  const wk = d.toLocaleDateString("en-US", { weekday: "short" });
  const day = d.getDate();
  const mon = d.toLocaleDateString("en-US", { month: "short" });
  const time = d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  return `${wk} ${day} ${mon}, ${time}`;
}

function buildNext21Days(): Array<{ iso: string; dayNum: number; shortLabel: string; dowMon0: number }> {
  const out: Array<{ iso: string; dayNum: number; shortLabel: string; dowMon0: number }> = [];
  const base = new Date();
  for (let i = 0; i < 21; i++) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    out.push({
      iso: `${yyyy}-${mm}-${dd}`,
      dayNum: d.getDate(),
      shortLabel: `${d.toLocaleDateString("en-US", { weekday: "short" })} ${d.getDate()} ${d.toLocaleDateString("en-US", { month: "short" })}`,
      dowMon0: (d.getDay() + 6) % 7,
    });
  }
  return out;
}

function getStoredPlayerSession(): { token: string; name: string; email: string } | null {
  if (typeof window === "undefined") return null;
  const token = getAuthToken();
  if (!token) return null;
  try {
    const rawUser = localStorage.getItem("oc_user");
    if (rawUser) {
      const parsed = JSON.parse(rawUser);
      const role = String(parsed?.role || "").toUpperCase();
      // Strictly isolate admin/organizer cookies from player lesson booking view
      if (role && role !== "PLAYER" && role !== "MARKER") return null;
      return {
        token,
        name:
          parsed?.name ||
          `${parsed?.firstName || ""} ${parsed?.lastName || ""}`.trim() ||
          parsed?.email ||
          "Golfer",
        email: parsed?.email || "",
      };
    }
  } catch {
    // ignore
  }
  return { token, name: "Golfer", email: "" };
}

export default function WebMyLessonsPage() {
  const [session, setSession] = useState<{ token: string; name: string; email: string } | null>(null);
  const [checkedAuth, setCheckedAuth] = useState(false);

  const [tab, setTab] = useState<TabId>("upcoming");
  const [bookings, setBookings] = useState<CoachingBookingItem[]>([]);
  const [packs, setPacks] = useState<CoachingPackItem[]>([]);
  const [loading, setLoading] = useState(false);

  // Sign-In Form (Golfer accounts only)
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Interactive Modals
  const [rescheduleTarget, setRescheduleTarget] = useState<CoachingBookingItem | null>(null);
  const [reschedDate, setReschedDate] = useState(() => buildNext21Days()[0].iso);
  const [reschedUnavail, setReschedUnavail] = useState<Set<string>>(new Set());
  const [reschedSlots, setReschedSlots] = useState<CoachingSlot[]>([]);
  const [reschedLoadingSlots, setReschedLoadingSlots] = useState(false);
  const [reschedSelectedSlot, setReschedSelectedSlot] = useState<CoachingSlot | null>(null);
  const [reschedBusy, setReschedBusy] = useState(false);

  const [cancelTarget, setCancelTarget] = useState<CoachingBookingItem | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelBusy, setCancelBusy] = useState(false);

  const [notesTarget, setNotesTarget] = useState<CoachingBookingItem | null>(null);

  const [rateTarget, setRateTarget] = useState<CoachingBookingItem | null>(null);
  const [rateStars, setRateStars] = useState(5);
  const [rateComment, setRateComment] = useState("");
  const [rateBusy, setRateBusy] = useState(false);

  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [exportingKey, setExportingKey] = useState<string | null>(null);

  const reschedDays = useMemo(() => buildNext21Days(), []);

  useEffect(() => {
    setSession(getStoredPlayerSession());
    setCheckedAuth(true);
  }, []);

  const loadData = useCallback(async (tok: string) => {
    setLoading(true);
    try {
      const [bList, pList] = await Promise.all([
        coachingApi.getMyBookings(tok).catch(() => []),
        coachingApi.getMyPacks(tok).catch(() => []),
      ]);
      setBookings(Array.isArray(bList) ? bList : []);
      setPacks(Array.isArray(pList) ? pList : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session?.token) {
      void loadData(session.token);
    }
  }, [session?.token, loadData]);

  // Load slots when Reschedule modal is open
  useEffect(() => {
    if (!rescheduleTarget || !reschedDate) return;
    let active = true;
    setReschedLoadingSlots(true);
    setReschedSelectedSlot(null);
    coachingApi
      .getAvailableSlots(rescheduleTarget.proId, rescheduleTarget.serviceId, reschedDate)
      .then((res) => {
        if (!active) return;
        const open = Array.isArray(res?.slots) ? res.slots.filter((s) => s.available) : [];
        setReschedSlots(open);
      })
      .catch(() => {
        if (active) setReschedSlots([]);
      })
      .finally(() => {
        if (active) setReschedLoadingSlots(false);
      });
    return () => {
      active = false;
    };
  }, [rescheduleTarget, reschedDate]);

  const openRescheduleModal = (b: CoachingBookingItem) => {
    setRescheduleTarget(b);
    setReschedDate(reschedDays[0].iso);
    setReschedSelectedSlot(null);
    coachingApi
      .getUnavailableDates(b.proId, 30)
      .then((res) => {
        const s = new Set<string>(res?.unavailableDates || []);
        setReschedUnavail(s);
        const firstOpen = reschedDays.find((d) => !s.has(d.iso));
        if (firstOpen) setReschedDate(firstOpen.iso);
      })
      .catch(() => setReschedUnavail(new Set()));
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginBusy(true);
    try {
      const res = await loginRequest({
        email: loginEmail.trim(),
        password: loginPassword,
        clientPlatform: "mobile",
      });
      const tok = res.accessToken || getAuthToken();
      if (!tok) throw new Error("Sign in succeeded, but no session token was returned.");
      if (typeof window !== "undefined") {
        localStorage.setItem("token", tok);
        if (res.user) localStorage.setItem("oc_user", JSON.stringify(res.user));
      }
      setSession({
        token: tok,
        name:
          res.user?.name ||
          `${(res.user as any)?.firstName || ""} ${(res.user as any)?.lastName || ""}`.trim() ||
          loginEmail.trim(),
        email: res.user?.email || loginEmail.trim(),
      });
      toast.success("Signed in!");
    } catch (err: any) {
      setLoginError(err?.message || "Invalid email or password.");
    } finally {
      setLoginBusy(false);
    }
  };

  const handleRespondReschedule = async (bookingId: string, accept: boolean) => {
    if (!session?.token) return;
    setRespondingId(bookingId);
    try {
      await coachingApi.respondToReschedule(bookingId, accept, session.token);
      toast.success(accept ? "New lesson time confirmed!" : "Original lesson time kept.");
      await loadData(session.token);
    } catch (err: any) {
      toast.error(err?.message || "Could not respond to reschedule.");
    } finally {
      setRespondingId(null);
    }
  };

  const handleSubmitReschedule = async () => {
    if (!rescheduleTarget || !reschedSelectedSlot || !session?.token) return;
    setReschedBusy(true);
    try {
      await coachingApi.rescheduleBooking(
        rescheduleTarget.id,
        reschedSelectedSlot.startIso,
        session.token,
      );
      toast.success("Lesson rescheduled!");
      setRescheduleTarget(null);
      await loadData(session.token);
    } catch (err: any) {
      toast.error(err?.message || "Could not reschedule lesson.");
    } finally {
      setReschedBusy(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget || !session?.token) return;
    setCancelBusy(true);
    try {
      await coachingApi.cancelBooking(
        cancelTarget.id,
        cancelReason.trim() || undefined,
        session.token,
      );
      toast.success("Lesson cancelled.");
      setCancelTarget(null);
      setCancelReason("");
      await loadData(session.token);
    } catch (err: any) {
      toast.error(err?.message || "Could not cancel lesson.");
    } finally {
      setCancelBusy(false);
    }
  };

  const handleSubmitReview = async () => {
    if (!rateTarget || !session?.token) return;
    setRateBusy(true);
    try {
      await coachingApi.submitReview(
        rateTarget.id,
        { rating: rateStars, comment: rateComment.trim() || undefined },
        session.token,
      );
      toast.success("Thank you for your verified review!");
      setRateTarget(null);
      setRateStars(5);
      setRateComment("");
      await loadData(session.token);
    } catch (err: any) {
      toast.error(err?.message || "Could not submit review.");
    } finally {
      setRateBusy(false);
    }
  };

  const handleDownloadReceipt = async (b: CoachingBookingItem, format: "pdf" | "png") => {
    const key = `${b.id}-${format}`;
    setExportingKey(key);
    try {
      const proName =
        `${b.pro?.firstName || ""} ${b.pro?.lastName || ""}`.trim() || "Verified Club Pro";
      const data: ReceiptExportData = {
        reference: b.bookingCode,
        tournamentName: `${b.service?.title || "Golf Coaching Lesson"} · Pro ${proName}`,
        dateDisplay: formatWhen(b.scheduledStart),
        venueDisplay: b.club?.name || "Golf Club",
        playerName: session?.name || "Golfer",
        playerEmail: session?.email || "",
        division: b.service?.category || "Pro Coaching",
        handicap: formatDuration(b.durationMinutes),
        amountDisplay: b.packId ? "1 Pack Credit" : formatFee(b.grossAmount, b.currency),
        entryTypeDisplay: b.packId
          ? "Lesson Pack Redemption"
          : (b as any).paymentMode === "ONSITE"
            ? "Pay Onsite (Club)"
            : "Paid Online (Paystack)",
        timestamp: new Date((b as any).createdAt || b.scheduledStart).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        }),
        statusLabel: "REGISTERED",
        isFree: Boolean(b.packId || b.grossAmount <= 0),
      };
      const blob =
        format === "pdf"
          ? await buildReceiptPdfBlob(data)
          : await buildReceiptPngBlob(data);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${b.bookingCode}-receipt.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`Receipt ${format.toUpperCase()} downloaded!`);
    } catch {
      toast.error("Could not generate receipt.");
    } finally {
      setExportingKey(null);
    }
  };

  // Partition bookings into tabs
  const upcomingBookings = useMemo(
    () =>
      bookings.filter((b) => {
        const st = String(b.status || "").toUpperCase();
        return st === "CONFIRMED" || st === "PENDING_PAYMENT";
      }),
    [bookings],
  );
  const completedBookings = useMemo(
    () => bookings.filter((b) => String(b.status || "").toUpperCase() === "COMPLETED"),
    [bookings],
  );
  const cancelledBookings = useMemo(
    () =>
      bookings.filter((b) => {
        const st = String(b.status || "").toUpperCase();
        return st === "CANCELLED" || st === "NO_SHOW" || st === "DISPUTED";
      }),
    [bookings],
  );

  const initials = (session?.name || "G")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const lastCoachId = bookings[0]?.proId || packs[0]?.proId || "";

  const renderBookingCard = (b: CoachingBookingItem) => {
    const rawStatus = String(b.status || "").toUpperCase();
    const hasProposal = Boolean((b as any).proposedStart && (b as any).rescheduleProposedBy === "PRO");
    const proName =
      `${b.pro?.firstName || ""} ${b.pro?.lastName || ""}`.trim() || "Verified Club Pro";
    const proInitials = proName
      .split(" ")
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
    const clubName = b.club?.name || "Golf Club";
    const isOnsite = (b as any).paymentMode === "ONSITE";
    const packInfo = (b as any).pack;
    const review = (b as any).review;
    const coachNotes = (b as any).coachNotes;
    const showReceiptRow =
      !hasProposal && (rawStatus === "CONFIRMED" || rawStatus === "COMPLETED");

    let statusLabel = "Confirmed";
    let statusClass = "bg-[#DCFCE7] text-[#047857]";
    if (hasProposal) {
      statusLabel = "Reschedule Proposed";
      statusClass = "bg-[#EDE9FE] text-[#6D28D9]";
    } else if (rawStatus === "PENDING_PAYMENT") {
      statusLabel = "Pending Payment";
      statusClass = "bg-[#FEF3C7] text-[#B45309]";
    } else if (rawStatus === "COMPLETED") {
      statusLabel = "Completed";
      statusClass = "bg-[#E0F2FE] text-[#0369A1]";
    } else if (rawStatus === "CANCELLED") {
      statusLabel = "Cancelled";
      statusClass = "bg-[#FEE2E2] text-[#B91C1C]";
    } else if (rawStatus === "NO_SHOW") {
      statusLabel = "No-Show";
      statusClass = "bg-[#E5E7EB] text-[#475569]";
    }

    return (
      <article
        key={b.id}
        className={`rounded-2xl bg-white p-6 flex flex-col justify-between gap-4 shadow-2xs ${
          hasProposal
            ? "border border-[#C4B5FD] ring-1 ring-[#EDE9FE]"
            : "border border-[#E5E7EB]"
        }`}
      >
        <div className="space-y-4">
          {/* Code + Status Pill */}
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5">
              <span className="font-mono text-[12px] font-semibold uppercase text-[#334155]">
                {b.bookingCode}
              </span>
              <button
                type="button"
                aria-label="Copy booking code"
                onClick={() => {
                  void navigator.clipboard.writeText(b.bookingCode);
                  toast.success("Booking code copied!");
                }}
                className="text-[#94A3B8] hover:text-[#0F172A] cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>
            <span className={`px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold ${statusClass}`}>
              {statusLabel}
            </span>
          </div>

          {/* Lesson Title & Meta */}
          <div>
            <h2 className="text-[18px] font-bold text-[#0F172A] leading-snug">
              {b.service?.title || "Coaching Lesson"}
            </h2>
            <p className="text-[13px] text-[#64748B] mt-0.5">
              {b.service?.category || "Golf Coaching"} · {formatDuration(b.durationMinutes)}
            </p>
          </div>

          {/* Coach Row */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#0f3d2e] text-[#c9f26b] text-xs font-bold overflow-hidden shrink-0 flex items-center justify-center">
              {b.pro?.profilePhoto ? (
                <SmartImage
                  src={b.pro.profilePhoto}
                  alt={proName}
                  className="w-full h-full object-cover"
                />
              ) : (
                proInitials
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-[#0F172A] truncate">{proName}</p>
              <p className="text-[12.5px] text-[#64748B] truncate">{clubName}</p>
            </div>
          </div>

          {/* Inner Schedule & Price Summary Strip */}
          <div className="rounded-xl bg-[#F6F8F7] border border-[#E8ECEA] px-4 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="block text-[11.5px] text-[#64748B]">
                {hasProposal ? "Original time" : "Scheduled"}
              </span>
              <span className="block text-[13.5px] font-bold text-[#0F172A] mt-0.5">
                {formatWhen(b.scheduledStart)}
              </span>
            </div>
            <div className="text-right shrink-0">
              <span className="block text-[11.5px] text-[#64748B]">
                {packInfo
                  ? `Pack Session ${packInfo.usedSessions}/${packInfo.totalSessions}`
                  : isOnsite
                    ? "Pay Onsite"
                    : "Paid Online"}
              </span>
              <span className="block text-[14px] font-bold text-[#0F172A] mt-0.5 tabular-nums">
                {packInfo ? "1 session" : formatFee(b.grossAmount, b.currency)}
              </span>
            </div>
          </div>

          {/* Coach-Proposed Reschedule Callout */}
          {hasProposal && (b as any).proposedStart && (
            <div className="rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] px-4 py-3">
              <span className="block text-[11.5px] font-semibold text-[#7C3AED]">
                Coach proposed a new time
              </span>
              <span className="block text-[14px] font-bold text-[#0F172A] mt-0.5">
                {formatWhen((b as any).proposedStart)}
              </span>
            </div>
          )}
        </div>

        <div className="space-y-3 pt-1">
          {/* Contextual Action Buttons */}
          {hasProposal ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={respondingId === b.id}
                onClick={() => void handleRespondReschedule(b.id, true)}
                className="flex-1 min-w-[130px] h-10 px-3 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[13px] font-semibold cursor-pointer disabled:opacity-50"
              >
                Accept New Time
              </button>
              <button
                type="button"
                disabled={respondingId === b.id}
                onClick={() => void handleRespondReschedule(b.id, false)}
                className="flex-1 min-w-[130px] h-10 px-3 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-[13px] font-semibold cursor-pointer disabled:opacity-50"
              >
                Decline (Keep Original)
              </button>
              <button
                type="button"
                onClick={() => {
                  setCancelTarget(b);
                  setCancelReason("");
                }}
                className="h-10 px-3 rounded-xl border border-[#E2E8F0] bg-white hover:bg-rose-50 hover:text-rose-600 text-[#0F172A] text-[13px] font-semibold cursor-pointer"
              >
                Cancel lesson
              </button>
            </div>
          ) : rawStatus === "CONFIRMED" ? (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => openRescheduleModal(b)}
                className="h-10 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[13.5px] font-semibold cursor-pointer"
              >
                Reschedule
              </button>
              <button
                type="button"
                onClick={() => {
                  setCancelTarget(b);
                  setCancelReason("");
                }}
                className="h-10 rounded-xl border border-[#E2E8F0] bg-white hover:bg-rose-50 hover:text-rose-600 text-[#0F172A] text-[13.5px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : rawStatus === "PENDING_PAYMENT" ? (
            <div className="grid grid-cols-2 gap-2.5">
              <Link
                href={`/coach/${b.proId}`}
                className="h-10 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[13.5px] font-semibold inline-flex items-center justify-center no-underline"
              >
                Complete payment
              </Link>
              <button
                type="button"
                onClick={() => {
                  setCancelTarget(b);
                  setCancelReason("");
                }}
                className="h-10 rounded-xl border border-[#E2E8F0] bg-white hover:bg-rose-50 hover:text-rose-600 text-[#0F172A] text-[13.5px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : rawStatus === "COMPLETED" ? (
            <div className="grid grid-cols-2 gap-2.5 items-center">
              <button
                type="button"
                onClick={() => setNotesTarget(b)}
                className="h-10 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[13px] font-semibold cursor-pointer px-2 truncate"
              >
                {coachNotes ? "Coach Notes & Drills" : "Lesson Details"}
              </button>
              {review?.rating ? (
                <div
                  className="h-10 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center gap-0.5"
                  title={`Rated ${review.rating}/5 stars`}
                >
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`w-4 h-4 ${
                        i < Number(review.rating)
                          ? "fill-[#F59E0B] text-[#F59E0B]"
                          : "text-[#CBD5E1]"
                      }`}
                    />
                  ))}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setRateTarget(b);
                    setRateStars(5);
                    setRateComment("");
                  }}
                  className="h-10 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-[13px] font-semibold cursor-pointer"
                >
                  Rate &amp; Review
                </button>
              )}
            </div>
          ) : (
            <Link
              href={`/coach/${b.proId}`}
              className="w-full h-10 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-[13.5px] font-semibold inline-flex items-center justify-center no-underline"
            >
              Book again
            </Link>
          )}

          {/* Receipt Footer Links */}
          {showReceiptRow && (
            <div className="pt-3 border-t border-[#E8ECEA] flex items-center justify-between gap-2 text-[12.5px]">
              <span className="text-[#64748B] font-medium">Receipt</span>
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  disabled={exportingKey === `${b.id}-pdf`}
                  onClick={() => void handleDownloadReceipt(b, "pdf")}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#009A60] hover:text-[#008754] cursor-pointer disabled:opacity-50"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </button>
                <button
                  type="button"
                  disabled={exportingKey === `${b.id}-png`}
                  onClick={() => void handleDownloadReceipt(b, "png")}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#009A60] hover:text-[#008754] cursor-pointer disabled:opacity-50"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Save PNG</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-screen bg-[#F7F9F8] text-[#0F172A] flex flex-col">
      {/* Top Navbar (UX Pilot) */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#E5EAE8]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5 no-underline">
            <span className="w-8 h-8 rounded-[10px] bg-[#009A60] flex items-center justify-center text-white shadow-xs">
              <Flag className="w-4 h-4" />
            </span>
            <span className="text-[16px] font-bold tracking-tight">
              <span className="text-[#0F172A]">OpenClub</span>{" "}
              <span className="text-[#009A60]">Golf</span>
            </span>
          </Link>

          <div className="flex items-center gap-2.5">
            <Link
              href={lastCoachId ? `/coach/${lastCoachId}` : "/mobile-preview"}
              className="h-9 px-3.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-[13px] font-semibold inline-flex items-center gap-1.5 no-underline transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Book a lesson</span>
            </Link>
            {session && (
              <div className="flex items-center gap-2">
                <div
                  title={session.email || session.name}
                  className="w-9 h-9 rounded-full bg-[#DCFCE7] text-[#047857] text-[12.5px] font-bold flex items-center justify-center shrink-0"
                >
                  {initials}
                </div>
                <button
                  type="button"
                  title="Sign out"
                  aria-label="Sign out"
                  onClick={() => {
                    if (typeof window !== "undefined") {
                      localStorage.removeItem("token");
                      localStorage.removeItem("oc_user");
                    }
                    setSession(null);
                    setBookings([]);
                    setPacks([]);
                    toast.success("Signed out");
                  }}
                  className="w-9 h-9 rounded-lg border border-[#E2E8F0] bg-white hover:bg-rose-50 hover:text-rose-600 text-[#64748B] flex items-center justify-center cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8">
        {!checkedAuth ? null : !session ? (
          /* Signed-Out State (UX Pilot) */
          <div className="max-w-md mx-auto my-10 rounded-2xl bg-white border border-[#E5E7EB] p-6 sm:p-8 shadow-2xs">
            <h1 className="text-[22px] font-bold text-[#0F172A]">Sign in to see your lessons</h1>
            <p className="text-[13.5px] text-[#64748B] mt-1.5">
              Golfer accounts only. Admin and organizer accounts can&apos;t book lessons.
            </p>

            <form onSubmit={handleSignIn} className="mt-6 space-y-4">
              <div>
                <label className="block text-[12.5px] font-semibold text-[#334155] mb-1">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-11 px-3.5 rounded-lg border border-[#E2E8F0] text-sm focus:outline-none focus:border-[#009A60]"
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-semibold text-[#334155] mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-11 px-3.5 rounded-lg border border-[#E2E8F0] text-sm focus:outline-none focus:border-[#009A60]"
                />
              </div>
              {loginError && (
                <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                  {loginError}
                </p>
              )}
              <button
                type="submit"
                disabled={loginBusy}
                className="w-full h-11 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {loginBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Sign In</span>
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Page Header */}
            <div>
              <h1 className="text-[28px] font-bold text-[#0F172A] tracking-tight">My Lessons</h1>
              <p className="text-[14px] text-[#64748B] mt-1">
                Manage bookings, receipts, coach notes and lesson packs.
              </p>
            </div>

            {/* 4-Tab Segmented Control */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1.5 rounded-2xl bg-white border border-[#E5E7EB]">
              {(
                [
                  { id: "upcoming" as const, label: "Upcoming", count: upcomingBookings.length },
                  { id: "completed" as const, label: "Completed", count: completedBookings.length },
                  { id: "cancelled" as const, label: "Cancelled / Past", count: cancelledBookings.length },
                  { id: "packs" as const, label: "My Lesson Packs", count: packs.length },
                ]
              ).map((t) => {
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`h-10 px-3 rounded-xl text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      active
                        ? "bg-[#009A60] text-white shadow-xs"
                        : "text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC]"
                    }`}
                  >
                    <span className="truncate">{t.label}</span>
                    <span
                      className={`text-[12px] font-bold ${
                        active ? "text-white/85" : "text-[#94A3B8]"
                      }`}
                    >
                      {t.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 animate-pulse">
                {[0, 1].map((i) => (
                  <div key={i} className="h-64 rounded-2xl bg-white border border-[#E5E7EB]" />
                ))}
              </div>
            ) : tab === "packs" ? (
              packs.length === 0 ? (
                <div className="rounded-2xl bg-white border border-dashed border-[#CBD5E1] py-14 px-6 text-center space-y-3">
                  <div className="w-11 h-11 mx-auto rounded-xl bg-[#F1F5F9] text-[#94A3B8] flex items-center justify-center">
                    <Flag className="w-5 h-5" />
                  </div>
                  <h2 className="text-[16px] font-semibold text-[#0F172A]">No lesson packs yet</h2>
                  <Link
                    href={lastCoachId ? `/coach/${lastCoachId}` : "/mobile-preview"}
                    className="inline-flex items-center justify-center h-10 px-5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-sm font-semibold no-underline"
                  >
                    Go to coach booking page
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {packs.map((pack) => {
                    const remaining = Math.max(0, pack.totalSessions - pack.usedSessions);
                    const pct = Math.min(
                      100,
                      Math.round((pack.usedSessions / Math.max(1, pack.totalSessions)) * 100),
                    );
                    const isUsedUp = remaining <= 0 || pack.isExpired;
                    const proName =
                      `${pack.pro?.firstName || ""} ${pack.pro?.lastName || ""}`.trim() ||
                      "Verified Club Pro";
                    return (
                      <article
                        key={pack.id}
                        className="rounded-2xl bg-white border border-[#E5E7EB] p-6 space-y-4 shadow-2xs"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h2 className="text-[18px] font-bold text-[#0F172A] truncate">
                              {pack.service?.title || "Lesson Pack"}
                            </h2>
                            <p className="text-[13px] text-[#64748B] mt-0.5 truncate">
                              {proName} · {pack.club?.name || "Golf Club"}
                            </p>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold shrink-0 ${
                              isUsedUp
                                ? "bg-[#E5E7EB] text-[#475569]"
                                : "bg-[#DCFCE7] text-[#047857]"
                            }`}
                          >
                            {isUsedUp ? "Used up" : "Active"}
                          </span>
                        </div>

                        <div className="space-y-2">
                          <div className="h-2.5 w-full rounded-full bg-[#E5E7EB] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#009A60] transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[12.5px]">
                            <span className="font-bold text-[#0F172A]">
                              {pack.usedSessions} of {pack.totalSessions} used · {remaining} left
                            </span>
                            <span className="text-[#64748B]">
                              {isUsedUp
                                ? "Completed"
                                : pack.expiresAt
                                  ? `Expires ${new Date(pack.expiresAt).toLocaleDateString("en-US", {
                                      weekday: "short",
                                      day: "numeric",
                                      month: "short",
                                    })}`
                                  : "No expiry"}
                            </span>
                          </div>
                        </div>

                        {!isUsedUp && (
                          <Link
                            href={`/coach/${pack.proId}?serviceId=${encodeURIComponent(pack.serviceId)}&packId=${encodeURIComponent(pack.id)}`}
                            className="w-full h-11 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-semibold inline-flex items-center justify-center no-underline transition-colors"
                          >
                            Book Next Session
                          </Link>
                        )}
                      </article>
                    );
                  })}
                </div>
              )
            ) : (() => {
              const activeList =
                tab === "upcoming"
                  ? upcomingBookings
                  : tab === "completed"
                    ? completedBookings
                    : cancelledBookings;
              const emptyHeading =
                tab === "upcoming"
                  ? "No upcoming lessons"
                  : tab === "completed"
                    ? "No completed lessons yet"
                    : "Nothing cancelled or missed";

              if (activeList.length === 0) {
                return (
                  <div className="rounded-2xl bg-white border border-dashed border-[#CBD5E1] py-14 px-6 text-center space-y-3">
                    <div className="w-11 h-11 mx-auto rounded-xl bg-[#F1F5F9] text-[#94A3B8] flex items-center justify-center">
                      <Flag className="w-5 h-5" />
                    </div>
                    <h2 className="text-[16px] font-semibold text-[#0F172A]">{emptyHeading}</h2>
                    <Link
                      href={lastCoachId ? `/coach/${lastCoachId}` : "/mobile-preview"}
                      className="inline-flex items-center justify-center h-10 px-5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-sm font-semibold no-underline"
                    >
                      Go to coach booking page
                    </Link>
                  </div>
                );
              }
              return (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {activeList.map((b) => renderBookingCard(b))}
                </div>
              );
            })()}
          </div>
        )}
      </main>

      {/* MODAL 1: Reschedule Lesson */}
      {rescheduleTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => !reschedBusy && setRescheduleTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-[#E5E7EB] p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold text-[#0F172A]">Reschedule Lesson</h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {rescheduleTarget.service?.title} · {rescheduleTarget.bookingCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="w-8 h-8 rounded-lg border border-[#E2E8F0] flex items-center justify-center text-[#64748B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <span className="block text-xs font-semibold text-[#334155] mb-2">Pick a new date</span>
              <div className="grid grid-cols-7 gap-1.5">
                {reschedDays.map((d) => {
                  const unavail = reschedUnavail.has(d.iso);
                  const active = reschedDate === d.iso;
                  return (
                    <button
                      key={d.iso}
                      type="button"
                      disabled={unavail}
                      onClick={() => setReschedDate(d.iso)}
                      className={`h-9 rounded-lg text-xs font-semibold ${
                        unavail
                          ? "text-[#CBD5E1] line-through cursor-not-allowed"
                          : active
                            ? "bg-[#009A60] text-white cursor-pointer"
                            : "border border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#009A60] cursor-pointer"
                      }`}
                    >
                      {d.dayNum}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-[#334155] mb-2">Available times</span>
              {reschedLoadingSlots ? (
                <div className="py-4 text-center text-xs text-[#64748B] flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#009A60]" />
                  <span>Loading slots...</span>
                </div>
              ) : reschedSlots.length === 0 ? (
                <p className="text-xs text-[#64748B] py-3 text-center bg-[#F8FAFC] rounded-xl">
                  No open slots on this date.
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2 max-h-44 overflow-y-auto">
                  {reschedSlots.map((slot) => {
                    const active = reschedSelectedSlot?.startIso === slot.startIso;
                    return (
                      <button
                        key={slot.startIso}
                        type="button"
                        onClick={() => setReschedSelectedSlot(slot)}
                        className={`h-9 rounded-lg border text-xs font-semibold cursor-pointer ${
                          active
                            ? "border-[#009A60] bg-[#009A60] text-white"
                            : "border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#009A60]"
                        }`}
                      >
                        {slot.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="h-10 rounded-xl border border-[#E2E8F0] text-sm font-semibold text-[#0F172A] cursor-pointer"
              >
                Keep original
              </button>
              <button
                type="button"
                disabled={reschedBusy || !reschedSelectedSlot}
                onClick={() => void handleSubmitReschedule()}
                className="h-10 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                {reschedBusy ? "Saving..." : "Confirm new time"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Cancel Lesson */}
      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => !cancelBusy && setCancelTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-[#E5E7EB] p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold text-[#0F172A]">Cancel Lesson?</h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {cancelTarget.service?.title} · {formatWhen(cancelTarget.scheduledStart)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="w-8 h-8 rounded-lg border border-[#E2E8F0] flex items-center justify-center text-[#64748B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900 leading-relaxed">
              {cancelTarget.packId
                ? "Cancelling this pack session automatically returns 1 lesson credit to your pack."
                : "Paid online lessons are eligible for refund per club cancellation policy."}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Reason for cancellation (optional)
              </label>
              <textarea
                rows={2}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g. Travel conflict..."
                className="w-full rounded-xl border border-[#E2E8F0] p-3 text-sm focus:outline-none focus:border-[#009A60]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="h-10 rounded-xl border border-[#E2E8F0] text-sm font-semibold text-[#0F172A] cursor-pointer"
              >
                Keep Lesson
              </button>
              <button
                type="button"
                disabled={cancelBusy}
                onClick={() => void handleConfirmCancel()}
                className="h-10 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                {cancelBusy ? "Cancelling..." : "Confirm Cancellation"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Coach Notes & Drills */}
      {notesTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setNotesTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-[#E5E7EB] p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold text-[#0F172A]">Coach Notes &amp; Drills</h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {notesTarget.service?.title} · {formatWhen(notesTarget.scheduledStart)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNotesTarget(null)}
                className="w-8 h-8 rounded-lg border border-[#E2E8F0] flex items-center justify-center text-[#64748B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-[#F6F8F7] border border-[#E5EAE8] p-4 text-sm text-[#334155] leading-relaxed whitespace-pre-wrap">
              {(notesTarget as any).coachNotes
                ? (notesTarget as any).coachNotes
                : "Your coach hasn't added practice notes for this session yet."}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setNotesTarget(null)}
                className="h-10 rounded-xl border border-[#E2E8F0] text-sm font-semibold text-[#0F172A] cursor-pointer"
              >
                Close
              </button>
              <Link
                href={`/coach/${notesTarget.proId}`}
                className="h-10 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-sm font-semibold inline-flex items-center justify-center no-underline"
              >
                Book Follow-Up
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: Rate & Review Coach */}
      {rateTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => !rateBusy && setRateTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-[#E5E7EB] p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold text-[#0F172A]">Rate Your Lesson</h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {rateTarget.service?.title} with{" "}
                  {`${rateTarget.pro?.firstName || ""} ${rateTarget.pro?.lastName || ""}`.trim()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRateTarget(null)}
                className="w-8 h-8 rounded-lg border border-[#E2E8F0] flex items-center justify-center text-[#64748B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-center gap-2 py-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRateStars(star)}
                  className="p-1 cursor-pointer transition-transform hover:scale-110"
                >
                  <Star
                    className={`w-8 h-8 ${
                      star <= rateStars
                        ? "fill-[#F59E0B] text-[#F59E0B]"
                        : "text-[#CBD5E1]"
                    }`}
                  />
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Written review (optional)
              </label>
              <textarea
                rows={3}
                value={rateComment}
                onChange={(e) => setRateComment(e.target.value)}
                placeholder="Share how the lesson helped your game..."
                className="w-full rounded-xl border border-[#E2E8F0] p-3 text-sm focus:outline-none focus:border-[#009A60]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setRateTarget(null)}
                className="h-10 rounded-xl border border-[#E2E8F0] text-sm font-semibold text-[#0F172A] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={rateBusy}
                onClick={() => void handleSubmitReview()}
                className="h-10 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                {rateBusy ? "Submitting..." : "Submit Review"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
