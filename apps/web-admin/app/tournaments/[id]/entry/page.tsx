"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Country } from "country-state-city";
import { resolveMediaUrl } from "@/components/ui/smart-image";
import {
  Calendar,
  MapPin,
  Trophy,
  Users,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  Search,
  Smartphone,
  Bell,
  Zap,
  Award,
  ArrowRight,
  Clock,
  ShieldCheck,
  Loader2,
  Lock,
} from "lucide-react";
import {
  TrophyIcon as SolidTrophy,
  FlagIcon as SolidFlag,
  StarIcon as SolidStar,
  ShieldCheckIcon as SolidShieldCheck,
  SparklesIcon as SolidSparkles,
  UserPlusIcon as SolidUserPlus,
  UsersIcon as SolidUsers,
} from "@heroicons/react/24/solid";
import { LuxuryClubCrest } from "@/app/mobile-preview/_components/LuxuryClubCrest";
import { SearchableSelect } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  cn,
  formatCurrency,
  getGolfCategory,
  GOLF_DIVISIONS,
  isProOnlyTournament,
  normalizeTournamentDivisions,
} from "@/lib/utils";
import { toast } from "sonner";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const CONTROL_INPUT_CLASS =
  "mt-1.5 w-full h-12 px-4 rounded-xl border border-[#E1EFE5] bg-[#F5F7F6] text-[15px] font-normal text-[#0F172A] placeholder:text-[#94A3B8] transition-all focus:outline-none focus:bg-white focus:border-[#009A60] focus:ring-4 focus:ring-[#009A60]/10 disabled:opacity-50 disabled:cursor-not-allowed";

const CONTROL_LABEL_CLASS =
  "block text-[14px] font-medium text-[#0F172A]";

interface PublicTournament {
  id: string;
  name: string;
  description?: string | null;
  bannerUrl?: string | null;
  venue?: string | null;
  location?: string | null;
  startDate: string;
  endDate?: string | null;
  registrationOpenAt?: string | null;
  registrationCloseAt?: string | null;
  status: string;
  _count?: { registrations?: number };
  format?: string;
  scoringType?: string;
  holes?: number;
  requiresPayment?: boolean;
  entryFee?: number;
  currency?: string;
  maxPlayers?: number | null;
  enableWaitlist?: boolean;
  hasHandicapRestriction?: boolean;
  minHandicap?: number | null;
  maxHandicap?: number | null;
  genderRestriction?: string | null;
  divisions?: string[] | null;
  strictProOnly?: boolean;
  sponsors?: Array<{
    name?: string;
    tier?: string;
    tagline?: string;
    logoUrl?: string;
    logo?: string;
    website?: string;
  }> | null;
  club?: { id: string; name: string; logo?: string | null } | null;
  course?: {
    id: string;
    name: string;
    location?: string | null;
    coverImage?: string | null;
  } | null;
}

interface FieldErrors {
  firstName?: string;
  surname?: string;
  email?: string;
  phone?: string;
  division?: string;
  handicap?: string;
}

function renderDivisionIcon(div: string) {
  switch (div) {
    case "Regular Professional":
    case "Senior Professional":
    case "Professional":
      return <SolidTrophy className="w-3.5 h-3.5 shrink-0" />;
    case "Amateur":
      return <SolidFlag className="w-3.5 h-3.5 shrink-0" />;
    case "Seniors":
      return <SolidStar className="w-3.5 h-3.5 shrink-0" />;
    case "Juniors":
      return <SolidSparkles className="w-3.5 h-3.5 shrink-0" />;
    case "Guest":
      return <SolidUserPlus className="w-3.5 h-3.5 shrink-0" />;
    default:
      return <SolidUsers className="w-3.5 h-3.5 shrink-0" />;
  }
}

export default function ExternalTournamentEntryPage() {
  const params = useParams();
  const tournamentId = String(params?.id || "");

  const [tournament, setTournament] = useState<PublicTournament | null>(null);
  const [courses, setCourses] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Form state
  const [firstName, setFirstName] = useState("");
  const [surname, setSurname] = useState("");
  const [email, setEmail] = useState("");
  const [phoneCountryIso, setPhoneCountryIso] = useState("NG");
  const [phoneCountryOpen, setPhoneCountryOpen] = useState(false);
  const [phoneCountrySearch, setPhoneCountrySearch] = useState("");
  const phoneCountryRef = useRef<HTMLDivElement | null>(null);
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState<"MALE" | "FEMALE">("MALE");
  const [selectedDivision, setSelectedDivision] = useState("");
  const [handicapInput, setHandicapInput] = useState("");
  const [homeClub, setHomeClub] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const [confirmed, setConfirmed] = useState<{
    playerName: string;
    division: string;
    waitlisted: boolean;
    isFree: boolean;
    entryFee: number;
    currency: string;
  } | null>(null);

  useEffect(() => {
    if (!tournamentId) return;
    let active = true;
    setLoading(true);
    Promise.all([
      fetch(`${API_BASE}/tournaments/${tournamentId}`).then(async (r) => {
        if (!r.ok) throw new Error("Tournament not found");
        return r.json();
      }),
      fetch(`${API_BASE}/courses`)
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []),
    ])
      .then(([tData, cData]) => {
        if (!active) return;
        setTournament(tData);
        const courseArr = Array.isArray(cData) ? cData : cData?.items || [];
        setCourses(courseArr);
        if (tData?.genderRestriction === "FEMALE_ONLY") setGender("FEMALE");
        else if (tData?.genderRestriction === "MALE_ONLY") setGender("MALE");
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err?.message || "Unable to load tournament details.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tournamentId]);

  const availableDivisions = useMemo(() => {
    const normalized = normalizeTournamentDivisions(tournament?.divisions || undefined);
    const knownOrder = GOLF_DIVISIONS as readonly string[];
    const list = normalized.length > 0 ? [...normalized] : ["Amateur", "Regular Professional"];
    list.sort((a, b) => {
      const ia = knownOrder.indexOf(a);
      const ib = knownOrder.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });
    return list;
  }, [tournament?.divisions]);

  useEffect(() => {
    if (
      availableDivisions.length > 0 &&
      (!selectedDivision || !availableDivisions.includes(selectedDivision))
    ) {
      setSelectedDivision(availableDivisions[0]);
    }
  }, [availableDivisions, selectedDivision]);

  const phoneCountries = useMemo(() => {
    return Country.getAllCountries()
      .map((c) => ({
        iso: c.isoCode,
        name: c.name,
        dial: c.phonecode.startsWith("+") ? c.phonecode : `+${c.phonecode}`,
      }))
      .sort((a, b) => {
        if (a.iso === "NG") return -1;
        if (b.iso === "NG") return 1;
        return a.name.localeCompare(b.name);
      });
  }, []);

  const selectedPhoneCountry = useMemo(
    () =>
      phoneCountries.find((c) => c.iso === phoneCountryIso) || {
        iso: "NG",
        name: "Nigeria",
        dial: "+234",
      },
    [phoneCountries, phoneCountryIso],
  );

  const filteredPhoneCountries = useMemo(() => {
    const q = phoneCountrySearch.trim().toLowerCase();
    if (!q) return phoneCountries;
    return phoneCountries.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.iso.toLowerCase().includes(q) ||
        c.dial.includes(q),
    );
  }, [phoneCountries, phoneCountrySearch]);

  useEffect(() => {
    if (!phoneCountryOpen) return;
    const onDown = (ev: MouseEvent) => {
      if (phoneCountryRef.current && !phoneCountryRef.current.contains(ev.target as Node)) {
        setPhoneCountryOpen(false);
        setPhoneCountrySearch("");
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [phoneCountryOpen]);

  const isProDivision =
    selectedDivision === "Regular Professional" ||
    selectedDivision === "Senior Professional" ||
    selectedDivision === "Professional";
  const parsedHandicap = useMemo(() => {
    if (handicapInput.trim() === "") return null;
    const n = Number(handicapInput);
    return Number.isFinite(n) && n >= 0 && n <= 54 ? n : null;
  }, [handicapInput]);

  const clearError = (field: keyof FieldErrors) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const resetForm = () => {
    setFirstName("");
    setSurname("");
    setEmail("");
    setPhone("");
    setHandicapInput("");
    setHomeClub("");
    setErrors({});
    setConfirmed(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tournament) return;

    const fn = firstName.trim();
    const ln = surname.trim();
    const em = email.trim().toLowerCase();
    const rawPh = phone.trim();
    const ph = rawPh
      ? rawPh.startsWith("+")
        ? rawPh
        : `${selectedPhoneCountry.dial} ${rawPh.replace(/^0+/, "")}`
      : "";

    const errs: FieldErrors = {};
    if (!fn) errs.firstName = "First name is required.";
    if (!ln) errs.surname = "Surname is required.";
    if (!em && !ph) {
      errs.email = "Enter an email address or phone number.";
      errs.phone = "Enter an email address or phone number.";
    } else if (em && !EMAIL_REGEX.test(em)) {
      errs.email = "Please enter a valid email address.";
    }
    if (!selectedDivision) errs.division = "Select a division.";

    if (!isProDivision) {
      if (handicapInput.trim() === "") {
        errs.handicap = "Handicap is required.";
      } else if (parsedHandicap === null) {
        errs.handicap = "Handicap must be between 0 and 54.";
      } else if (tournament.hasHandicapRestriction) {
        if (
          tournament.minHandicap !== null &&
          tournament.minHandicap !== undefined &&
          parsedHandicap < Number(tournament.minHandicap)
        ) {
          errs.handicap = `Minimum handicap for this tournament is ${tournament.minHandicap}.`;
        } else if (
          tournament.maxHandicap !== null &&
          tournament.maxHandicap !== undefined &&
          parsedHandicap > Number(tournament.maxHandicap)
        ) {
          errs.handicap = `Maximum handicap for this tournament is ${tournament.maxHandicap}.`;
        }
      }
    }

    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/registrations/public-entry`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tournamentId: tournament.id,
          firstName: fn,
          lastName: ln,
          ...(em ? { email: em } : {}),
          ...(ph ? { phone: ph } : {}),
          gender,
          handicap: isProDivision ? 0 : parsedHandicap,
          classification: isProDivision ? "PROFESSIONAL" : "AMATEUR",
          playerType: selectedDivision,
          ...(homeClub && homeClub !== "__NONE__" ? { homeClub: homeClub.trim() } : {}),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.message || "Unable to complete registration.");
      }
      setConfirmed({
        playerName: `${fn} ${ln}`,
        division: selectedDivision,
        waitlisted: Boolean(data?.waitlisted),
        isFree: Boolean(data?.isFree),
        entryFee: Number(data?.entryFee || tournament.entryFee || 0),
        currency: data?.currency || tournament.currency || "NGN",
      });
      toast.success("Registration submitted successfully");
    } catch (err: any) {
      toast.error(err?.message || "Failed to register");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F7F5] py-8 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto space-y-6">
          <Skeleton className="h-[340px] w-full rounded-3xl" />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Skeleton className="lg:col-span-2 h-[580px] rounded-3xl" />
            <Skeleton className="h-[460px] rounded-3xl" />
          </div>
        </div>
      </div>
    );
  }

  if (loadError || !tournament) {
    return (
      <div className="min-h-screen bg-[#F4F7F5] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-3xl border border-[#E1EFE5] p-8 text-center">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h1 className="text-[18px] font-semibold text-[#0F172A]">
            Tournament Unavailable
          </h1>
          <p className="text-[14px] text-[#64748B] mt-2">
            {loadError || "This tournament registration link is no longer active."}
          </p>
        </div>
      </div>
    );
  }

  const now = new Date();
  const isConcluded =
    tournament.status === "COMPLETED" || tournament.status === "CANCELLED";
  const isBeforeOpen = Boolean(
    tournament.registrationOpenAt && now < new Date(tournament.registrationOpenAt),
  );
  const isAfterClose = Boolean(
    tournament.registrationCloseAt && now > new Date(tournament.registrationCloseAt),
  );
  const currentRegCount = tournament._count?.registrations ?? 0;
  const isFullNoWaitlist = Boolean(
    tournament.maxPlayers &&
      tournament.maxPlayers > 0 &&
      currentRegCount >= tournament.maxPlayers &&
      !tournament.enableWaitlist,
  );
  const isClosed = isConcluded || isBeforeOpen || isAfterClose || isFullNoWaitlist;

  const closedBadgeLabel = isConcluded
    ? tournament.status
    : isBeforeOpen
      ? "OPENING SOON"
      : isAfterClose
        ? "REGISTRATION CLOSED"
        : isFullNoWaitlist
          ? "TOURNAMENT FULL"
          : "REGISTRATION OPEN";

  const closedTitle = isConcluded
    ? "Registration Closed"
    : isBeforeOpen
      ? "Registration Not Open Yet"
      : isAfterClose
        ? "Registration Deadline Passed"
        : "Tournament Capacity Reached";

  const closedMessage = isConcluded
    ? `This tournament has ${tournament.status.toLowerCase()} and is no longer accepting new entries.`
    : isBeforeOpen && tournament.registrationOpenAt
      ? `Registration opens on ${new Date(tournament.registrationOpenAt).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}.`
      : isAfterClose
        ? "The registration window for this tournament has closed."
        : "This tournament has reached maximum player capacity and is not accepting waitlist entries.";
  const isFree =
    !tournament.requiresPayment ||
    !tournament.entryFee ||
    Number(tournament.entryFee) === 0;
  const clubLogo = tournament.course?.coverImage || tournament.club?.logo || null;
  const sponsors = Array.isArray(tournament.sponsors)
    ? tournament.sponsors.filter((s) => s && (s.name || s.logoUrl || s.logo))
    : [];

  const formatDateRange = () => {
    const s = new Date(tournament.startDate);
    const e = tournament.endDate ? new Date(tournament.endDate) : null;
    const opts: Intl.DateTimeFormatOptions = {
      month: "short",
      day: "numeric",
      year: "numeric",
    };
    if (!e || s.toDateString() === e.toDateString()) {
      return s.toLocaleDateString("en-US", opts);
    }
    return `${s.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${e.toLocaleDateString("en-US", opts)}`;
  };

  const courseOptions = [
    { value: "__NONE__", label: "No home club / Unattached" },
    ...courses.map((c) => ({ value: c.name, label: c.name })),
  ];

  return (
    <div className="min-h-screen bg-[#F4F7F5] font-sans text-[#0F172A] antialiased">
      {/* Sticky Header */}
      <header className="bg-white/90 backdrop-blur-xl border-b border-[#E1EFE5] sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#009A60] text-white grid place-items-center shrink-0">
              <SolidFlag className="w-4 h-4" />
            </div>
            <div className="leading-tight">
              <div className="text-[16px] font-semibold text-[#0F172A] tracking-tight">
                Openclub 
              </div>
              <p className="text-[10px] tracking-[0.16em] font-semibold uppercase text-[#94A3B8]">
                TOURNAMENT ENTRY
              </p>
            </div>
          </div>

          <a
            href="#app"
            className="inline-flex items-center gap-2 text-[14px] font-medium text-[#009A60] bg-[#E8F5ED] hover:bg-[#D4EFE0] px-4 py-2 rounded-xl transition-colors no-underline"
          >
            <Smartphone className="w-4 h-4" />
            <span>Get the App</span>
          </a>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 lg:py-8 space-y-6">
        {/* Full-Bleed Immersive Hero Banner (Normal flex-col flow so badge never overlaps title on mobile) */}
        <section className="relative rounded-3xl overflow-hidden bg-[#0F172A] min-h-[300px] sm:min-h-[360px] flex flex-col justify-between p-5 sm:p-8 gap-6">
          {tournament.bannerUrl ? (
            <img
              src={resolveMediaUrl(tournament.bannerUrl)}
              alt={tournament.name}
              onError={(e) => {
                if (e.currentTarget.dataset.fallbackApplied !== "1") {
                  e.currentTarget.dataset.fallbackApplied = "1";
                  e.currentTarget.src = "/images/tournaments/ikoyi_sunrise_fairway.jpg";
                }
              }}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(0,154,96,0.45),_transparent_55%),linear-gradient(135deg,#0B1A2B_0%,#0F2922_55%,#0F172A_100%)]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A] via-[#0F172A]/65 to-[#0F172A]/20" />

          {/* Top Status Badge (in-flow so it never overlaps on mobile) */}
          <div className="relative z-10">
            <span
              className={cn(
                "inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] px-3.5 py-1.5 rounded-full text-white",
                isClosed
                  ? isBeforeOpen
                    ? "bg-amber-600"
                    : "bg-rose-600"
                  : "bg-[#009A60]",
              )}
            >
              {!isClosed && (
                <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
              )}
              {closedBadgeLabel}
            </span>
          </div>

          {/* Bottom Content Row */}
          <div className="relative z-10 w-full flex flex-col md:flex-row md:items-end justify-between gap-5">
            <div className="flex items-start sm:items-center gap-4 sm:gap-5 min-w-0">
              <div className="w-14 h-14 sm:w-20 sm:h-20 shrink-0 rounded-2xl bg-white grid place-items-center overflow-hidden shadow-lg border border-white/20">
                {clubLogo ? (
                  <img
                    src={resolveMediaUrl(clubLogo)}
                    alt={tournament.course?.name || tournament.club?.name || "Club"}
                    className="w-full h-full object-contain bg-white p-1.5"
                  />
                ) : (
                  <LuxuryClubCrest className="w-10 h-10 sm:w-12 sm:h-12" />
                )}
              </div>

              <div className="min-w-0">
                <h1 className="text-[22px] sm:text-[34px] font-semibold text-white tracking-tight leading-tight">
                  {tournament.name}
                </h1>
                <div className="mt-2.5 flex flex-wrap gap-x-4 sm:gap-x-5 gap-y-1.5 text-[13px] sm:text-[14px] text-white/85">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-[#10B981] shrink-0" />
                    {tournament.course?.name || tournament.venue || tournament.club?.name || "Golf Club"}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-[#10B981] shrink-0" />
                    {formatDateRange()}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Trophy className="w-4 h-4 text-[#10B981] shrink-0" />
                    {(tournament.format || "STROKE_PLAY").replace(/_/g, " ")}
                  </span>
                  {tournament.hasHandicapRestriction && (
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#10B981] shrink-0" />
                      {tournament.minHandicap ?? 0} – {tournament.maxHandicap ?? 54} HCP
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Glass Entry Fee Card */}
            <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl px-5 py-3.5 sm:px-6 sm:py-4 text-white md:text-right shrink-0">
              <p className="text-[11px] tracking-[0.14em] font-semibold uppercase text-white/70">
                ENTRY FEE
              </p>
              <p className="text-[26px] sm:text-[28px] leading-tight font-semibold mt-0.5">
                {isFree ? "FREE" : formatCurrency(Number(tournament.entryFee || 0))}
              </p>
            </div>
          </div>
        </section>

        {/* 2-Column Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* LEFT (2/3): Registration Form Card */}
          <div className="lg:col-span-2 bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden">
            <div className="p-6 sm:p-8 border-b border-[#E1EFE5]">
              <h2 className="text-[20px] font-semibold text-[#0F172A]">
                Player Registration
              </h2>
              <p className="text-[14px] text-[#64748B] mt-1">
                Register directly for this tournament — no app account required.
              </p>
            </div>

            {isClosed ? (
              <div className="p-10 text-center">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 text-[#64748B] flex items-center justify-center mx-auto mb-3">
                  <Clock className="w-6 h-6" />
                </div>
                <h3 className="text-[16px] font-semibold text-[#0F172A]">
                  {closedTitle}
                </h3>
                <p className="text-[14px] text-[#64748B] mt-1">
                  {closedMessage}
                </p>
              </div>
            ) : confirmed ? (
              <div className="p-8 sm:p-10 text-center space-y-5">
                <div className="w-16 h-16 rounded-3xl bg-[#E8F5ED] flex items-center justify-center mx-auto">
                  <div className="w-12 h-12 rounded-2xl bg-[#009A60] text-white flex items-center justify-center">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                </div>
                <div>
                  <h3 className="text-[20px] font-semibold text-[#0F172A]">
                    {confirmed.waitlisted ? "Added to Waitlist" : "You're Registered!"}
                  </h3>
                  <p className="text-[14px] text-[#64748B] mt-1.5 max-w-md mx-auto leading-relaxed">
                    <strong className="font-semibold text-[#0F172A]">{confirmed.playerName}</strong> has been{" "}
                    {confirmed.waitlisted
                      ? `placed on the waitlist for ${tournament.name}. The tournament committee will notify you if a spot opens.`
                      : confirmed.isFree
                        ? `confirmed in the ${confirmed.division} division for ${tournament.name}.`
                        : `registered in the ${confirmed.division} division (Pending Payment of ${formatCurrency(confirmed.entryFee)}). Please settle your entry fee with the tournament organizer to lock your tee time.`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={resetForm}
                    className="h-11 px-5 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#F5FAF6] text-[#334155] text-[14px] font-medium transition-colors cursor-pointer"
                  >
                    Register Another Player
                  </button>
                  <Link
                    href="/app-redirect"
                    className="h-11 px-5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium inline-flex items-center gap-2 transition-colors no-underline"
                  >
                    <Smartphone className="w-4 h-4" />
                    <span>Download Openclub Golf App</span>
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-8">
                {/* SECTION 1: PERSONAL DETAILS */}
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#009A60] mb-4">
                    PERSONAL DETAILS
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="entry-first-name" className={CONTROL_LABEL_CLASS}>
                        First Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="entry-first-name"
                        name="firstName"
                        type="text"
                        autoComplete="given-name"
                        value={firstName}
                        onChange={(e) => {
                          setFirstName(e.target.value);
                          clearError("firstName");
                        }}
                        placeholder="e.g. Chidi"
                        className={CONTROL_INPUT_CLASS}
                      />
                      {errors.firstName && (
                        <p className="text-[12px] text-rose-500 mt-1">{errors.firstName}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="entry-surname" className={CONTROL_LABEL_CLASS}>
                        Surname <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="entry-surname"
                        name="surname"
                        type="text"
                        autoComplete="family-name"
                        value={surname}
                        onChange={(e) => {
                          setSurname(e.target.value);
                          clearError("surname");
                        }}
                        placeholder="e.g. Okafor"
                        className={CONTROL_INPUT_CLASS}
                      />
                      {errors.surname && (
                        <p className="text-[12px] text-rose-500 mt-1">{errors.surname}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="entry-email" className={CONTROL_LABEL_CLASS}>Email Address</label>
                      <input
                        id="entry-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          clearError("email");
                          clearError("phone");
                        }}
                        placeholder="player@example.com"
                        className={CONTROL_INPUT_CLASS}
                      />
                      {errors.email && (
                        <p className="text-[12px] text-rose-500 mt-1">{errors.email}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="entry-phone" className={CONTROL_LABEL_CLASS}>Phone Number</label>
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="relative" ref={phoneCountryRef}>
                          <button
                            type="button"
                            onClick={() => setPhoneCountryOpen((o) => !o)}
                            className="h-12 px-3 rounded-xl border border-[#E1EFE5] bg-[#F5F7F6] text-[14px] text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                          >
                            <span>{selectedPhoneCountry.dial}</span>
                            <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8]" />
                          </button>
                          {phoneCountryOpen && (
                            <div className="absolute left-0 top-13 z-40 w-64 bg-white rounded-2xl border border-[#E1EFE5] shadow-xl p-2">
                              <div className="relative mb-2">
                                <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-2.5 top-1/2 -translate-y-1/2" />
                                <input
                                  type="text"
                                  value={phoneCountrySearch}
                                  onChange={(e) => setPhoneCountrySearch(e.target.value)}
                                  placeholder="Search country..."
                                  className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-[#F5F7F6] text-[13px] focus:outline-none"
                                />
                              </div>
                              <div className="max-h-48 overflow-y-auto divide-y divide-[#E1EFE5]/40">
                                {filteredPhoneCountries.slice(0, 40).map((c) => (
                                  <button
                                    key={c.iso}
                                    type="button"
                                    onClick={() => {
                                      setPhoneCountryIso(c.iso);
                                      setPhoneCountryOpen(false);
                                      setPhoneCountrySearch("");
                                    }}
                                    className="w-full px-2.5 py-1.5 text-left text-[13px] hover:bg-[#F5FAF6] flex items-center justify-between cursor-pointer"
                                  >
                                    <span className="truncate text-[#0F172A]">{c.name}</span>
                                    <span className="text-[#64748B] ml-2 shrink-0">{c.dial}</span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                        <input
                          id="entry-phone"
                          name="phone"
                          type="tel"
                          autoComplete="tel-national"
                          value={phone}
                          onChange={(e) => {
                            setPhone(e.target.value);
                            clearError("phone");
                            clearError("email");
                          }}
                          placeholder="801 234 5678"
                          className="min-w-0 flex-1 h-12 px-4 rounded-xl border border-[#E1EFE5] bg-[#F5F7F6] text-[15px] font-normal text-[#0F172A] placeholder:text-[#94A3B8] transition-all focus:outline-none focus:bg-white focus:border-[#009A60] focus:ring-4 focus:ring-[#009A60]/10"
                        />
                      </div>
                      {errors.phone && (
                        <p className="text-[12px] text-rose-500 mt-1">{errors.phone}</p>
                      )}
                    </div>
                  </div>

                  {/* Gender — Preserved Openclub Golf Segmented Tab UI */}
                  <div className="mt-5">
                    <p className={CONTROL_LABEL_CLASS}>
                      Gender <span className="text-rose-500">*</span>
                      {(tournament.genderRestriction === "MALE_ONLY" ||
                        tournament.genderRestriction === "FEMALE_ONLY") && (
                        <span className="ml-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#009A60] bg-[#E8F5ED] px-2 py-0.5 rounded-full">
                          <Lock className="w-3 h-3" />
                          {tournament.genderRestriction === "MALE_ONLY" ? "Male Only" : "Female Only"}
                        </span>
                      )}
                    </p>
                    <div className="mt-1.5 inline-flex p-1 bg-[#E8F1EC]/60 rounded-xl gap-1 border border-[#E1EFE5]">
                      {(["MALE", "FEMALE"] as const).map((g) => {
                        const disabled =
                          (tournament.genderRestriction === "MALE_ONLY" && g === "FEMALE") ||
                          (tournament.genderRestriction === "FEMALE_ONLY" && g === "MALE");
                        const active = gender === g;
                        return (
                          <button
                            key={g}
                            type="button"
                            disabled={disabled}
                            onClick={() => setGender(g)}
                            className={cn(
                              "px-4 py-2 rounded-lg text-[14px] transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed",
                              active
                                ? "bg-white text-[#009A60] font-semibold shadow-xs"
                                : "text-[#475569] font-medium hover:text-[#0F172A]",
                            )}
                          >
                            <span>{g === "MALE" ? "Male" : "Female"}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* SECTION 2: GOLF PROFILE */}
                <div className="pt-6 border-t border-[#E1EFE5]/70">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#009A60] mb-4">
                    GOLF PROFILE
                  </p>

                  {/* Division — Preserved Openclub Golf Segmented Tab UI */}
                  <div>
                    <p className={CONTROL_LABEL_CLASS}>
                      Division <span className="text-rose-500">*</span>
                    </p>
                    <div className="mt-1.5 inline-flex flex-wrap p-1 bg-[#E8F1EC]/60 rounded-xl gap-1 border border-[#E1EFE5] max-w-full">
                      {availableDivisions.map((div) => {
                        const active = selectedDivision === div;
                        return (
                          <button
                            key={div}
                            type="button"
                            onClick={() => {
                              setSelectedDivision(div);
                              clearError("division");
                              if (
                                div === "Regular Professional" ||
                                div === "Senior Professional" ||
                                div === "Professional"
                              ) {
                                setHandicapInput("0");
                                clearError("handicap");
                              }
                            }}
                            className={cn(
                              "px-4 py-2 rounded-lg text-[14px] transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap",
                              active
                                ? "bg-white text-[#009A60] font-semibold shadow-xs"
                                : "text-[#475569] font-medium hover:text-[#0F172A]",
                            )}
                          >
                            {renderDivisionIcon(div)}
                            <span>{div}</span>
                          </button>
                        );
                      })}
                    </div>
                    {errors.division && (
                      <p className="text-[12px] text-rose-500 mt-1">{errors.division}</p>
                    )}
                    {isProOnlyTournament(tournament.divisions) && (
                      <div className="mt-3 rounded-xl border border-[#009A60]/20 bg-[#F5FAF6] px-3.5 py-2.5 flex items-start gap-2.5 text-[12.5px] text-[#0F172A]">
                        <ShieldCheck className="w-4 h-4 text-[#009A60] shrink-0 mt-0.5" />
                        <span>
                          {tournament.strictProOnly ? (
                            <>
                              <strong className="font-semibold">Strict Pro-Only Event:</strong>{" "}
                              Only Verified Professional accounts registered on Openclub Golf are eligible. Amateur and Category 1 entries are not permitted.
                            </>
                          ) : (
                            <>
                              <strong className="font-semibold">Pro-Am Tour Eligibility:</strong>{" "}
                              Open to Verified Professionals and Category 1 Amateurs (HCP ≤ 5.0).
                            </>
                          )}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Handicap Index & Home Golf Club */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5">
                    <div>
                      <div className="flex items-center justify-between">
                        <label htmlFor="entry-handicap" className={CONTROL_LABEL_CLASS}>
                          Handicap Index {!isProDivision && <span className="text-rose-500">*</span>}
                        </label>
                        {isProDivision ? (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#0F172A] text-white">
                            Professional (0.0)
                          </span>
                        ) : parsedHandicap !== null ? (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#E8F5ED] text-[#009A60]">
                            {getGolfCategory(parsedHandicap)}
                          </span>
                        ) : null}
                      </div>
                      <input
                        id="entry-handicap"
                        name="handicap"
                        type="number"
                        step="0.1"
                        min={
                          tournament.hasHandicapRestriction && tournament.minHandicap != null
                            ? tournament.minHandicap
                            : 0
                        }
                        max={
                          tournament.hasHandicapRestriction && tournament.maxHandicap != null
                            ? tournament.maxHandicap
                            : 54
                        }
                        value={isProDivision ? "0" : handicapInput}
                        disabled={isProDivision}
                        onChange={(e) => {
                          setHandicapInput(e.target.value);
                          clearError("handicap");
                        }}
                        placeholder="0-54"
                        className={CONTROL_INPUT_CLASS}
                      />
                      {errors.handicap && (
                        <p className="text-[12px] text-rose-500 mt-1">{errors.handicap}</p>
                      )}
                    </div>

                    <div>
                      <p className={CONTROL_LABEL_CLASS}>Home Golf Club</p>
                      <div className="mt-1.5">
                        <SearchableSelect
                          value={homeClub || "__NONE__"}
                          onValueChange={(v) => setHomeClub(v)}
                          options={courseOptions}
                          placeholder="No home club / Unattached"
                          triggerClassName="w-full h-12 px-4 rounded-xl border border-[#E1EFE5] bg-[#F5F7F6] text-[15px] font-normal text-[#0F172A]"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Form Footer / Submit Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-6 border-t border-[#E1EFE5]">
                  <p className="text-[12px] text-[#64748B] flex items-start gap-2 max-w-sm leading-relaxed">
                    <Lock className="w-3.5 h-3.5 text-[#94A3B8] mt-0.5 shrink-0" />
                    <span>
                      Your details are used strictly for this tournament&apos;s flights, scoring, and leaderboard.
                    </span>
                  </p>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="h-12 px-7 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 shadow-lg shadow-[#009A60]/25 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Submitting...</span>
                      </>
                    ) : (
                      <>
                        <span>Complete Registration</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* RIGHT (1/3): Sticky Sidebar — Mobile App Promo + Sponsors */}
          <aside className="space-y-6 lg:sticky lg:top-24">
            {/* Mobile App Promo Card */}
            <div
              id="app"
              className="relative overflow-hidden rounded-3xl bg-[#0F172A] text-white p-6"
            >
              <div className="absolute -top-16 -right-16 w-56 h-56 rounded-full bg-[#009A60]/30 blur-3xl pointer-events-none" />
              <div className="relative">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.14em] uppercase text-[#4ADE80] border border-[#009A60]/40 rounded-full px-3 py-1">
                  <Smartphone className="w-3 h-3" />
                  <span>OPENCLUB GOLF MOBILE APP</span>
                </span>

                <h3 className="text-[20px] font-semibold text-white mt-4 leading-snug">
                  Skip re-registration next time
                </h3>
                <p className="text-[14px] text-white/65 mt-2 leading-relaxed">
                  Enter tournaments in one tap and stay ahead of every tee sheet.
                </p>

                <div className="mt-5 space-y-4">
                  <div className="flex gap-3">
                    <div className="w-9 h-9 shrink-0 rounded-xl bg-white/10 grid place-items-center text-[#4ADE80]">
                      <Zap className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-[14px] font-semibold text-white">One-tap registration</p>
                      <p className="text-[12px] text-white/60 mt-0.5">
                        Save your handicap and club profile once.
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <div className="w-9 h-9 shrink-0 rounded-xl bg-white/10 grid place-items-center text-[#4ADE80]">
                      <Bell className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-[14px] font-semibold text-white">Be the first to know</p>
                      <p className="text-[12px] text-white/60 mt-0.5">
                        Alerts for upcoming tournaments, flights, and tee times.
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <div className="w-9 h-9 shrink-0 rounded-xl bg-white/10 grid place-items-center text-[#4ADE80]">
                      <Award className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-[14px] font-semibold text-white">
                        Live scoring &amp; WHS handicap
                      </p>
                      <p className="text-[12px] text-white/60 mt-0.5">
                        Score hole-by-hole and follow the live leaderboard.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 mt-6">
                  <Link
                    href="/app-redirect?platform=ios"
                    className="bg-[#009A60] hover:bg-[#008754] text-white rounded-xl h-11 flex items-center justify-center gap-2 text-[14px] font-medium transition-colors no-underline"
                  >
                    <span>App Store</span>
                  </Link>
                  <Link
                    href="/app-redirect?platform=android"
                    className="bg-white/10 hover:bg-white/15 border border-white/15 text-white rounded-xl h-11 flex items-center justify-center gap-2 text-[14px] font-medium transition-colors no-underline"
                  >
                    <span>Google Play</span>
                  </Link>
                </div>
              </div>
            </div>

            {/* Official Partners / Tournament Sponsors Card */}
            {sponsors.length > 0 && (
              <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs p-6">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-semibold tracking-[0.14em] uppercase text-[#94A3B8]">
                      OFFICIAL PARTNERS
                    </p>
                    <h3 className="text-[16px] font-semibold text-[#0F172A] mt-0.5">
                      Tournament Sponsors
                    </h3>
                  </div>
                  <span className="text-[12px] font-semibold text-[#009A60] bg-[#E8F5ED] px-3 py-1 rounded-full shrink-0">
                    {sponsors.length} {sponsors.length === 1 ? "Sponsor" : "Sponsors"}
                  </span>
                </div>

                <div className="mt-4 space-y-3">
                  {sponsors.map((sp, idx) => {
                    const logoSrc = sp.logoUrl || sp.logo;
                    const isGold = String(sp.tier || "").toUpperCase() === "GOLD";
                    return (
                      <div
                        key={`${sp.name || "sponsor"}-${idx}`}
                        className="flex items-center gap-3 p-3.5 rounded-2xl border border-[#E1EFE5]/80 bg-[#FAFCFB]"
                      >
                        <div
                          className={cn(
                            "w-10 h-10 rounded-xl grid place-items-center shrink-0 overflow-hidden",
                            logoSrc
                              ? "bg-white border border-[#E1EFE5]"
                              : isGold
                                ? "bg-amber-50 text-amber-600"
                                : "bg-[#E8F5ED] text-[#009A60]",
                          )}
                        >
                          {logoSrc ? (
                            <img
                              src={resolveMediaUrl(logoSrc)}
                              alt={sp.name || "Sponsor"}
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-contain p-1"
                            />
                          ) : (
                            <Users className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[14px] font-semibold text-[#0F172A] truncate">
                            {sp.name || "Tournament Partner"}
                          </p>
                          {sp.tagline && (
                            <p className="text-[12px] text-[#64748B] truncate">
                              {sp.tagline}
                            </p>
                          )}
                        </div>
                        {sp.tier && (
                          <span
                            className={cn(
                              "ml-auto text-[10px] font-semibold tracking-wider uppercase px-2.5 py-1 rounded-md shrink-0",
                              isGold
                                ? "bg-amber-50 text-amber-700"
                                : "bg-[#E8F5ED] text-[#009A60]",
                            )}
                          >
                            {sp.tier}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </aside>
        </div>
      </main>

      <footer className="py-8 text-center text-[12px] text-[#94A3B8]">
        Powered by Openclub Golf
      </footer>
    </div>
  );
}
