"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Lock,
  Mail,
  ShieldCheck,
  ChevronDown,
  Search,
  Trophy,
  Wallet,
  Users,
  ClipboardCheck,
  KeyRound,
  Loader2,
} from "lucide-react";
import { FlagIcon as SolidFlag } from "@heroicons/react/24/solid";
import { toast } from "sonner";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Country } from "country-state-city";
import { LuxuryClubCrest } from "@/app/mobile-preview/_components/LuxuryClubCrest";
import { Skeleton } from "@/components/ui/skeleton";
import { broadcastAdminEvent, cn } from "@/lib/utils";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api";

const CONTROL_INPUT_CLASS =
  "mt-1.5 w-full h-12 px-4 rounded-xl border border-[#E1EFE5] bg-[#F5F7F6] text-[15px] font-normal text-[#0F172A] placeholder:text-[#94A3B8] transition-all focus:outline-none focus:bg-white focus:border-[#009A60] focus:ring-4 focus:ring-[#009A60]/10 disabled:opacity-50 disabled:cursor-not-allowed";

const CONTROL_LABEL_CLASS = "block text-[14px] font-medium text-[#0F172A]";

interface InviteDetails {
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
  role: string;
  managerScope?: string | null;
  clubName?: string | null;
  clubLogo?: string | null;
}

function getRoleLabel(role?: string, managerScope?: string | null) {
  if (!role) return "Team Member";
  if (role === "CLUB_ADMIN") {
    if (managerScope === "FULL") return "Admin Manager";
    if (managerScope === "TOURNAMENTS") return "Tournament Manager";
    if (managerScope === "FINANCE") return "Finance Manager";
    return "Organizer Admin";
  }
  if (role === "MARKER") return "Marker";
  if (role === "SUPER_ADMIN") return "Super Admin";
  if (role === "PLAYER") return "Player";
  return role.replace(/_/g, " ");
}

function getRoleHighlights(role?: string, managerScope?: string | null) {
  if (role === "CLUB_ADMIN" && managerScope === "TOURNAMENTS") {
    return [
      {
        icon: Trophy,
        title: "Tournaments & Flights",
        desc: "Create events, manage tee times, apply cuts, and lock round days.",
      },
      {
        icon: ClipboardCheck,
        title: "Scoring & Leaderboards",
        desc: "Verify scorecards, apply committee rulings, and run live TV displays.",
      },
      {
        icon: Users,
        title: "Player Rosters",
        desc: "Approve registrations, manage waitlists, and handle manual entries.",
      },
    ];
  }
  if (role === "CLUB_ADMIN" && managerScope === "FINANCE") {
    return [
      {
        icon: Wallet,
        title: "Payments & Transactions",
        desc: "Track entry fee collections, bank payouts, and payment overrides.",
      },
      {
        icon: ClipboardCheck,
        title: "Payouts & Analytics",
        desc: "Monitor club earnings, withdrawal requests, and financial reports.",
      },
      {
        icon: ShieldCheck,
        title: "Audit-Ready Records",
        desc: "Export tournament financial summaries and reconcile balances.",
      },
    ];
  }
  if (role === "MARKER") {
    return [
      {
        icon: ClipboardCheck,
        title: "Live Course Scoring",
        desc: "Record hole-by-hole scores for assigned flights on tournament days.",
      },
      {
        icon: Trophy,
        title: "Real-Time Leaderboards",
        desc: "Every confirmed hole updates the tournament leaderboard instantly.",
      },
      {
        icon: ShieldCheck,
        title: "Verified Scorecards",
        desc: "Submit official attested scores directly to the tournament committee.",
      },
    ];
  }
  return [
    {
      icon: Trophy,
      title: "Full Tournament Control",
      desc: "Run multi-day events, flights, cut-offs, scoring, and live leaderboards.",
    },
    {
      icon: Wallet,
      title: "Revenue & Club Analytics",
      desc: "Track entry fees, club earnings, payouts, and player turnout.",
    },
    {
      icon: Users,
      title: "Team & Player Management",
      desc: "Coordinate club staff, rosters, waitlists, and committee actions.",
    },
  ];
}

const schema = z
  .object({
    firstName: z.string().min(1, { message: "First name is required." }),
    middleName: z.string().optional(),
    lastName: z.string().min(1, { message: "Surname is required." }),
    email: z.string().optional(),
    phone: z.string().optional(),
    gender: z.enum(["MALE", "FEMALE"]).optional(),
    handicap: z.union([z.number(), z.nan()]).optional(),
    password: z
      .string()
      .min(8, { message: "Password must be at least 8 characters long." }),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

type FormValues = z.infer<typeof schema>;
type PageState = "idle" | "loading" | "success" | "error";

export default function AcceptInvitePage() {
  return (
    <React.Suspense fallback={null}>
      <AcceptInvitePageInner />
    </React.Suspense>
  );
}

function AcceptInvitePageInner() {
  const [pageState, setPageState] = React.useState<PageState>("idle");
  const [loadingInvite, setLoadingInvite] = React.useState(true);
  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);
  const [inviteDetails, setInviteDetails] = React.useState<InviteDetails | null>(null);

  const [phoneCountryIso, setPhoneCountryIso] = React.useState("NG");
  const [phoneCountryOpen, setPhoneCountryOpen] = React.useState(false);
  const [phoneCountrySearch, setPhoneCountrySearch] = React.useState("");
  const phoneCountryRef = React.useRef<HTMLDivElement | null>(null);

  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token");

  const phoneCountries = React.useMemo(() => {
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

  const selectedPhoneCountry = React.useMemo(
    () =>
      phoneCountries.find((c) => c.iso === phoneCountryIso) || {
        iso: "NG",
        name: "Nigeria",
        dial: "+234",
      },
    [phoneCountries, phoneCountryIso],
  );

  const filteredPhoneCountries = React.useMemo(() => {
    const q = phoneCountrySearch.trim().toLowerCase();
    if (!q) return phoneCountries;
    return phoneCountries.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.iso.toLowerCase().includes(q) ||
        c.dial.includes(q),
    );
  }, [phoneCountries, phoneCountrySearch]);

  React.useEffect(() => {
    if (!phoneCountryOpen) return;
    const onDown = (ev: MouseEvent) => {
      if (
        phoneCountryRef.current &&
        !phoneCountryRef.current.contains(ev.target as Node)
      ) {
        setPhoneCountryOpen(false);
        setPhoneCountrySearch("");
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [phoneCountryOpen]);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: "onBlur",
    defaultValues: {
      firstName: "",
      middleName: "",
      lastName: "",
      email: "",
      phone: "",
      gender: "MALE",
      handicap: 0,
      password: "",
      confirmPassword: "",
    },
  });

  const isPlayer = inviteDetails?.role === "PLAYER";
  const selectedGender = form.watch("gender") || "MALE";

  React.useEffect(() => {
    if (!token) {
      setPageState("error");
      setLoadingInvite(false);
      toast.error("Invalid or missing invitation token.");
      return;
    }

    async function fetchInvite() {
      try {
        setLoadingInvite(true);
        const res = await fetch(`${API_BASE}/auth/invite/${token}`);
        if (!res.ok) {
          throw new Error("Invalid or expired invitation token.");
        }
        const data = (await res.json()) as InviteDetails;
        setInviteDetails(data);

        const lastParts = (data.lastName || "").split(/\s+/).filter(Boolean);
        const firstParts = (data.firstName || "").split(/\s+/).filter(Boolean);

        let first = firstParts[0] || "";
        let middle = "";
        let last = "";

        if (lastParts.length > 1) {
          middle = lastParts.slice(0, lastParts.length - 1).join(" ");
          last = lastParts[lastParts.length - 1] || "";
        } else if (firstParts.length > 1) {
          first = firstParts[0] || "";
          middle = firstParts.slice(1).join(" ");
          last = lastParts[0] || "";
        } else {
          first = firstParts[0] || "";
          last = lastParts[0] || "";
        }

        let initialPhone = data.phone || "";
        if (initialPhone.startsWith("+")) {
          const digits = initialPhone.replace(/^\+/, "");
          const matchCountry = Country.getAllCountries().find((c) =>
            digits.startsWith(c.phonecode.replace(/^\+/, "")),
          );
          if (matchCountry) {
            setPhoneCountryIso(matchCountry.isoCode);
            initialPhone = digits.substring(
              matchCountry.phonecode.replace(/^\+/, "").length,
            );
          }
        }

        form.reset({
          firstName: first,
          middleName: middle,
          lastName: last,
          email: data.email || "",
          phone: initialPhone,
          gender: "MALE",
          handicap: 0,
          password: "",
          confirmPassword: "",
        });
      } catch {
        setPageState("error");
        toast.error("This invitation link is invalid or has expired.");
      } finally {
        setLoadingInvite(false);
      }
    }

    fetchInvite();
  }, [token, form]);

  async function onSubmit(data: FormValues) {
    if (!token) return;
    setPageState("loading");
    try {
      const dialDigits = selectedPhoneCountry.dial.replace(/^\+/, "");
      let rawPhone = (data.phone || "").trim().replace(/[\s\-\(\)]/g, "");
      let fullPhone = rawPhone;
      if (rawPhone) {
        if (rawPhone.startsWith(`+${dialDigits}`)) {
          fullPhone = rawPhone;
        } else if (rawPhone.startsWith(dialDigits)) {
          fullPhone = `+${rawPhone}`;
        } else {
          if (rawPhone.startsWith("0")) {
            rawPhone = rawPhone.substring(1);
          }
          fullPhone = `+${dialDigits}${rawPhone}`;
        }
      }

      const res = await fetch(`${API_BASE}/auth/accept-invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          password: data.password,
          firstName: data.firstName,
          lastName: data.lastName,
          middleName: data.middleName || undefined,
          phone: fullPhone || undefined,
          gender: data.gender,
          handicap:
            typeof data.handicap === "number" && !isNaN(data.handicap)
              ? data.handicap
              : undefined,
        }),
      });

      if (!res.ok) {
        const error = await res.json().catch(() => null);
        throw new Error(error?.message || "Failed to accept invitation.");
      }

      const result = await res.json();

      if (result.accessToken) {
        localStorage.setItem("accessToken", result.accessToken);
      }
      if (result.refreshToken) {
        localStorage.setItem("refreshToken", result.refreshToken);
      }
      if (result.user) {
        localStorage.setItem("user", JSON.stringify(result.user));
      }

      setPageState("success");
      toast.success("Account activated! Redirecting...");

      try {
        broadcastAdminEvent("users-changed");
        broadcastAdminEvent("members-changed");
        broadcastAdminEvent("registrations-changed");
        broadcastAdminEvent("tournaments-changed");
        broadcastAdminEvent("clubs-changed");
      } catch {}

      const redirectUrl =
        searchParams.get("from") ||
        (result.user?.role === "PLAYER"
          ? "/tournaments"
          : result.user?.role === "SUPER_ADMIN"
            ? "/super-admin/dashboard"
            : "/organizer-admin/dashboard");
      setTimeout(() => {
        router.push(redirectUrl);
      }, 1500);
    } catch (err: unknown) {
      setPageState("idle");
      toast.error(
        err instanceof Error ? err.message : "Failed to set password.",
      );
    }
  }

  const defaultRedirect =
    inviteDetails?.role === "PLAYER"
      ? "/tournaments"
      : inviteDetails?.role === "SUPER_ADMIN"
        ? "/super-admin/dashboard"
        : "/organizer-admin/dashboard";

  const roleLabel = getRoleLabel(inviteDetails?.role, inviteDetails?.managerScope);
  const roleHighlights = getRoleHighlights(
    inviteDetails?.role,
    inviteDetails?.managerScope,
  );

  if (loadingInvite) {
    return (
      <div className="min-h-screen bg-[#F4F7F5] py-8 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto space-y-6">
          <Skeleton className="h-[260px] w-full rounded-3xl" />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Skeleton className="lg:col-span-2 h-[520px] rounded-3xl" />
            <Skeleton className="h-[400px] rounded-3xl" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F7F5] font-sans text-[#0F172A] antialiased">
      {/* Sticky Header (matching /tournaments/[id]/entry) */}
      <header className="bg-white/90 backdrop-blur-xl border-b border-[#E1EFE5] sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#009A60] text-white grid place-items-center shrink-0">
              <SolidFlag className="w-4 h-4" />
            </div>
            <div className="leading-tight">
              <div className="text-[16px] font-semibold text-[#0F172A] tracking-tight">
                OpenClub<span className="text-[#009A60]">OS</span>
              </div>
              <p className="text-[10px] tracking-[0.16em] font-semibold uppercase text-[#94A3B8]">
                TEAM INVITATION
              </p>
            </div>
          </div>

          <Link
            href="/login"
            className="inline-flex items-center gap-2 text-[14px] font-medium text-[#009A60] bg-[#E8F5ED] hover:bg-[#D4EFE0] px-4 py-2 rounded-xl transition-colors no-underline"
          >
            <span>Sign In</span>
          </Link>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 lg:py-8 space-y-6">
        {pageState === "error" ? (
          <div className="max-w-lg mx-auto bg-white rounded-3xl border border-rose-200 p-8 sm:p-10 text-center space-y-5 my-10">
            <div className="w-16 h-16 rounded-3xl bg-rose-50 flex items-center justify-center mx-auto">
              <div className="w-12 h-12 rounded-2xl bg-rose-600 text-white flex items-center justify-center">
                <AlertCircle className="w-6 h-6" />
              </div>
            </div>
            <div>
              <h1 className="text-[20px] font-semibold text-[#0F172A]">
                Invalid or Expired Invitation
              </h1>
              <p className="text-[14px] text-[#64748B] mt-2 leading-relaxed">
                This invitation link is no longer valid or has already been used. Please contact your club organizer to send a fresh invite.
              </p>
            </div>
            <Link
              href="/login"
              className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium transition-colors no-underline"
            >
              <span>Go to Login</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : pageState === "success" ? (
          <div className="max-w-lg mx-auto bg-white rounded-3xl border border-[#E1EFE5] p-8 sm:p-10 text-center space-y-5 my-10">
            <div className="w-16 h-16 rounded-3xl bg-[#E8F5ED] flex items-center justify-center mx-auto">
              <div className="w-12 h-12 rounded-2xl bg-[#009A60] text-white flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
            </div>
            <div>
              <h1 className="text-[20px] font-semibold text-[#0F172A]">
                Account Activated!
              </h1>
              <p className="text-[14px] text-[#64748B] mt-2 leading-relaxed">
                Your <strong className="font-semibold text-[#0F172A]">{roleLabel}</strong> profile is active and your password has been securely saved. Redirecting you to your workspace...
              </p>
            </div>
            <Link
              href={searchParams.get("from") || defaultRedirect}
              className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium transition-colors no-underline"
            >
              <span>{isPlayer ? "Proceed to Tournaments" : "Go to Dashboard"}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <>
            {/* Immersive Dark Hero Banner (Normal flex-col flow, zero mobile overlap) */}
            <section className="relative rounded-3xl overflow-hidden bg-[#0F172A] min-h-[240px] sm:min-h-[270px] flex flex-col justify-between p-5 sm:p-8 gap-6">
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(0,154,96,0.45),_transparent_55%),linear-gradient(135deg,#0B1A2B_0%,#0F2922_55%,#0F172A_100%)]" />

              {/* Top Status Badge */}
              <div className="relative z-10">
                <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] px-3.5 py-1.5 rounded-full bg-[#009A60] text-white">
                  <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                  INVITATION ACTIVE
                </span>
              </div>

              {/* Bottom Content Row */}
              <div className="relative z-10 w-full flex flex-col md:flex-row md:items-end justify-between gap-5">
                <div className="flex items-start sm:items-center gap-4 sm:gap-5 min-w-0">
                  <div className="w-14 h-14 sm:w-20 sm:h-20 shrink-0 rounded-2xl bg-white grid place-items-center overflow-hidden shadow-lg border border-white/20">
                    {inviteDetails?.clubLogo ? (
                      <img
                        src={inviteDetails.clubLogo}
                        alt={inviteDetails.clubName || "Club"}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <LuxuryClubCrest className="w-10 h-10 sm:w-12 sm:h-12" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <h1 className="text-[22px] sm:text-[32px] font-semibold text-white tracking-tight leading-tight">
                      {inviteDetails?.clubName
                        ? `Join ${inviteDetails.clubName}`
                        : "Accept Your Team Invitation"}
                    </h1>
                    <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] sm:text-[14px] text-white/85">
                      <span className="inline-flex items-center gap-1.5">
                        <Mail className="w-4 h-4 text-[#10B981] shrink-0" />
                        {inviteDetails?.email}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-[#10B981] shrink-0" />
                        Verified Team Access
                      </span>
                    </div>
                  </div>
                </div>

                {/* Glass Assigned Role Card */}
                <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl px-5 py-3.5 sm:px-6 sm:py-4 text-white md:text-right shrink-0">
                  <p className="text-[11px] tracking-[0.14em] font-semibold uppercase text-white/70">
                    ASSIGNED ROLE
                  </p>
                  <p className="text-[20px] sm:text-[22px] leading-tight font-semibold mt-0.5">
                    {roleLabel}
                  </p>
                </div>
              </div>
            </section>

            {/* 2-Column Content Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
              {/* LEFT (2/3): Activation Form Card */}
              <div className="lg:col-span-2 bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden">
                <div className="p-6 sm:p-8 border-b border-[#E1EFE5]">
                  <h2 className="text-[20px] font-semibold text-[#0F172A]">
                    Complete Your Profile
                  </h2>
                  <p className="text-[14px] text-[#64748B] mt-1">
                    Confirm your details and create a password to activate your {roleLabel.toLowerCase()} account.
                  </p>
                </div>

                <form
                  onSubmit={form.handleSubmit(onSubmit)}
                  className="p-6 sm:p-8 space-y-8"
                >
                  {/* SECTION 1: PERSONAL DETAILS */}
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#009A60] mb-4">
                      PERSONAL DETAILS
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className={CONTROL_LABEL_CLASS}>
                          First Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          {...form.register("firstName")}
                          placeholder="e.g. Samuel"
                          className={CONTROL_INPUT_CLASS}
                        />
                        {form.formState.errors.firstName && (
                          <p className="text-[12px] text-rose-500 mt-1">
                            {form.formState.errors.firstName.message}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className={CONTROL_LABEL_CLASS}>
                          Surname <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          {...form.register("lastName")}
                          placeholder="e.g. Obadina"
                          className={CONTROL_INPUT_CLASS}
                        />
                        {form.formState.errors.lastName && (
                          <p className="text-[12px] text-rose-500 mt-1">
                            {form.formState.errors.lastName.message}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className={CONTROL_LABEL_CLASS}>Invited Email</label>
                        <input
                          type="email"
                          value={inviteDetails?.email || ""}
                          disabled
                          className={CONTROL_INPUT_CLASS}
                        />
                      </div>

                      <div>
                        <label className={CONTROL_LABEL_CLASS}>Phone Number</label>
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
                            type="tel"
                            {...form.register("phone")}
                            placeholder="801 234 5678"
                            className="min-w-0 flex-1 h-12 px-4 rounded-xl border border-[#E1EFE5] bg-[#F5F7F6] text-[15px] font-normal text-[#0F172A] placeholder:text-[#94A3B8] transition-all focus:outline-none focus:bg-white focus:border-[#009A60] focus:ring-4 focus:ring-[#009A60]/10"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Gender — Consistent Segmented Tab UI */}
                    <div className="mt-5">
                      <label className={CONTROL_LABEL_CLASS}>Gender</label>
                      <div className="mt-1.5 inline-flex p-1 bg-[#E8F1EC]/60 rounded-xl gap-1 border border-[#E1EFE5]">
                        {(["MALE", "FEMALE"] as const).map((g) => {
                          const active = selectedGender === g;
                          return (
                            <button
                              key={g}
                              type="button"
                              onClick={() => form.setValue("gender", g)}
                              className={cn(
                                "px-4 py-2 rounded-lg text-[14px] transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap",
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

                  {/* SECTION 2: ACCOUNT SECURITY */}
                  <div className="pt-6 border-t border-[#E1EFE5]/70">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#009A60] mb-4">
                      ACCOUNT SECURITY
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className={CONTROL_LABEL_CLASS}>
                          Create Password <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative mt-1.5">
                          <input
                            type={showPassword ? "text" : "password"}
                            {...form.register("password")}
                            placeholder="Minimum 8 characters"
                            className="w-full h-12 pl-4 pr-11 rounded-xl border border-[#E1EFE5] bg-[#F5F7F6] text-[15px] font-normal text-[#0F172A] placeholder:text-[#94A3B8] transition-all focus:outline-none focus:bg-white focus:border-[#009A60] focus:ring-4 focus:ring-[#009A60]/10"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((s) => !s)}
                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#475569] cursor-pointer"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                        {form.formState.errors.password && (
                          <p className="text-[12px] text-rose-500 mt-1">
                            {form.formState.errors.password.message}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className={CONTROL_LABEL_CLASS}>
                          Confirm Password <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative mt-1.5">
                          <input
                            type={showConfirmPassword ? "text" : "password"}
                            {...form.register("confirmPassword")}
                            placeholder="Re-enter password"
                            className="w-full h-12 pl-4 pr-11 rounded-xl border border-[#E1EFE5] bg-[#F5F7F6] text-[15px] font-normal text-[#0F172A] placeholder:text-[#94A3B8] transition-all focus:outline-none focus:bg-white focus:border-[#009A60] focus:ring-4 focus:ring-[#009A60]/10"
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword((s) => !s)}
                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#475569] cursor-pointer"
                          >
                            {showConfirmPassword ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                        {form.formState.errors.confirmPassword && (
                          <p className="text-[12px] text-rose-500 mt-1">
                            {form.formState.errors.confirmPassword.message}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Form Footer / Submit Row */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-6 border-t border-[#E1EFE5]">
                    <p className="text-[12px] text-[#64748B] flex items-start gap-2 max-w-sm leading-relaxed">
                      <Lock className="w-3.5 h-3.5 text-[#94A3B8] mt-0.5 shrink-0" />
                      <span>
                        Your password is encrypted and your access is scoped strictly to your assigned club role.
                      </span>
                    </p>
                    <button
                      type="submit"
                      disabled={pageState === "loading"}
                      className="h-12 px-7 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 shadow-lg shadow-[#009A60]/25 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      {pageState === "loading" ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Activating...</span>
                        </>
                      ) : (
                        <>
                          <span>Activate Account</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>

              {/* RIGHT (1/3): Sticky Role Permissions & Security Sidebar */}
              <aside className="space-y-6 lg:sticky lg:top-24">
                <div className="relative overflow-hidden rounded-3xl bg-[#0F172A] text-white p-6">
                  <div className="absolute -top-16 -right-16 w-56 h-56 rounded-full bg-[#009A60]/30 blur-3xl pointer-events-none" />
                  <div className="relative">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.14em] uppercase text-[#4ADE80] border border-[#009A60]/40 rounded-full px-3 py-1">
                      <ShieldCheck className="w-3 h-3" />
                      <span>ROLE PERMISSIONS</span>
                    </span>

                    <h3 className="text-[20px] font-semibold text-white mt-4 leading-snug">
                      {roleLabel} Access
                    </h3>
                    <p className="text-[14px] text-white/65 mt-2 leading-relaxed">
                      Once activated, you&apos;ll sign directly into the OpenClubOS admin console with these tools:
                    </p>

                    <div className="mt-5 space-y-4">
                      {roleHighlights.map((item) => {
                        const Icon = item.icon;
                        return (
                          <div key={item.title} className="flex gap-3">
                            <div className="w-9 h-9 shrink-0 rounded-xl bg-white/10 grid place-items-center text-[#4ADE80]">
                              <Icon className="w-4 h-4" />
                            </div>
                            <div>
                              <p className="text-[14px] font-semibold text-white">
                                {item.title}
                              </p>
                              <p className="text-[12px] text-white/60 mt-0.5">
                                {item.desc}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs p-6 space-y-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#E8F5ED] text-[#009A60] grid place-items-center shrink-0">
                      <KeyRound className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold tracking-[0.14em] uppercase text-[#94A3B8]">
                        SECURITY NOTE
                      </p>
                      <h3 className="text-[15px] font-semibold text-[#0F172A]">
                        Single-Use Invite Link
                      </h3>
                    </div>
                  </div>
                  <p className="text-[13px] text-[#64748B] leading-relaxed">
                    This invitation link is tied to <strong className="font-medium text-[#0F172A]">{inviteDetails?.email}</strong> and expires once activated. You can update your profile anytime from Settings.
                  </p>
                </div>
              </aside>
            </div>
          </>
        )}
      </main>

      <footer className="py-8 text-center text-[12px] text-[#94A3B8]">
        Powered by OpenClubOS
      </footer>
    </div>
  );
}
