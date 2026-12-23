"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  Check,
  Search,
  X,
  Eye,
  EyeOff,
  Headphones,
  ChevronDown,
  ChevronUp,
  UserX,
  Award,
  Calendar,
} from "lucide-react";
import {
  CameraIcon,
  UserIcon,
  MapPinIcon,
  LockClosedIcon,
  FlagIcon,
  StarIcon,
  InformationCircleIcon,
  ShieldCheckIcon,
  DevicePhoneMobileIcon,
  TrophyIcon,
  UsersIcon,
  BellIcon,
  EnvelopeIcon,
  DocumentTextIcon,
  TrashIcon,
  CheckCircleIcon,
  AcademicCapIcon,
  ClockIcon,
  ExclamationTriangleIcon,
} from "@heroicons/react/24/solid";
import { coachingApi } from "@/lib/api/coaching";
import { uploadMediaFileToStorage } from "@/lib/api/uploads";
import { Country, State } from "country-state-city";
import { getNigerianStates, getNigerianLGAs } from "@/lib/nigerian-states-lgas";
import { formatHandicap } from "@/lib/utils";
import { ConventionalCalendarModal } from "../ConventionalCalendarModal";
import { SmartImage, resolveMediaUrl } from "@/components/ui/smart-image";
import { getTwoInitials } from "../../_lib/helpers";
import { SUPPORTED_CURRENCIES, SUPPORTED_LANGUAGES, normalizeLanguageCode } from "../../_lib/i18n";
import { formatConvertedMoney, fetchLiveFxRates } from "../../_lib/currency";
import type { PlayerPreferences } from "./ProfileHubScreen";

export type ProfileSubPageId =
  | null
  | "edit-profile"
  | "home-club"
  | "playing-prefs"
  | "language-currency"
  | "apply-coaching"
  | "password-security"
  | "privacy"
  | "help"
  | "legal"
  | "delete-account";

interface ProfileSubPagesProps {
  activeSubPage: ProfileSubPageId;
  onClose: () => void;
  onNavigateSubPage: (next: ProfileSubPageId) => void;
  ctx: any;
  prefs: PlayerPreferences;
  onUpdatePrefs: (patch: Partial<PlayerPreferences>, persistToDb?: boolean) => Promise<void> | void;
  onPersistProfile: (payload: Record<string, any>, successMsg: string) => Promise<boolean>;
  savingProfile: boolean;
}

const TEE_OPTIONS = [
  { key: "Black", label: "Championship", sub: "Black tees · longest", dot: "bg-[#111827] ring-2 ring-white" },
  { key: "Blue", label: "Men's", sub: "Blue tees · standard", dot: "bg-[#2563EB] ring-2 ring-white" },
  { key: "White", label: "Club", sub: "White tees · intermediate", dot: "bg-white ring-2 ring-[#CBD5E1]" },
  { key: "Yellow", label: "Senior", sub: "Yellow tees · forward", dot: "bg-[#EAB308] ring-2 ring-white" },
  { key: "Red", label: "Ladies", sub: "Red tees · shortest", dot: "bg-[#DC2626] ring-2 ring-white" },
] as const;

const FAQ_ITEMS = [
  {
    q: "How is my WHS Handicap calculated?",
    a: "Your index is calculated from the best 8 of your last 20 attested rounds, adjusted for course rating and slope.",
  },
  {
    q: "How do Mini-Tournament join codes work?",
    a: "Create a Mini Tournament in Play Golf to generate a 6-character code. Share it with up to 65 friends so they can join your Tour Lobby instantly.",
  },
  {
    q: "How do I book a Verified Club Pro?",
    a: "Open the Booking tab on the bottom navigation bar, choose a golf club, browse verified PGA/Club Pros, and pick an open time slot.",
  },
  {
    q: "How do I change my Home Club?",
    a: "Go to Profile → Home Golf Club, search for your registered club across our directory, and tap Save Home Club. It updates across your entire account immediately.",
  },
];

function computePasswordStrength(pw: string): { bars: number; label: string; color: string } {
  if (!pw) return { bars: 0, label: "", color: "text-[#6E756F]" };
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (score <= 1) return { bars: 1, label: "Weak", color: "text-[#C62828]" };
  if (score === 2) return { bars: 2, label: "Fair", color: "text-[#D97706]" };
  if (score === 3) return { bars: 3, label: "Strong", color: "text-[#1B6B46]" };
  return { bars: 4, label: "Very Strong", color: "text-[#0F3D27]" };
}

export function ProfileSubPages({
  activeSubPage,
  onClose,
  onNavigateSubPage,
  ctx,
  prefs,
  onUpdatePrefs,
  onPersistProfile,
  savingProfile,
}: ProfileSubPagesProps) {
  const {
    authenticatedPlayer,
    showToast,
    handleLogout,
    switchScreen,
    getInMemoryMobileToken,
    allAvailableHostClubs = [],
    coursesList = [],
  } = ctx;

  // Screen 1: Edit Profile state
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [dob, setDob] = useState("");
  const [showEditDobCal, setShowEditDobCal] = useState(false);
  const [gender, setGender] = useState<"MALE" | "FEMALE">("MALE");
  const [country, setCountry] = useState("NG");
  const [stateVal, setStateVal] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [handicapInput, setHandicapInput] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);

  // Screen 2: Home Golf Club state
  const [selectedClub, setSelectedClub] = useState("");
  const [clubSearch, setClubSearch] = useState("");

  // Screen 3: Playing Preferences local draft
  const [draftTees, setDraftTees] = useState<string>(prefs.preferredTees);
  const [draftFormat, setDraftFormat] = useState<"Stroke Play" | "Stableford">(prefs.favouriteFormat);
  const [draftHoles, setDraftHoles] = useState<"FULL_18" | "FRONT_9" | "BACK_9">(prefs.defaultHolesMode || "FULL_18");
  const [draftUnit, setDraftUnit] = useState<"YARDS" | "METRES">(prefs.distanceUnit || "YARDS");
  const [draftCurrency, setDraftCurrency] = useState<string>(prefs.preferredCurrency || "NGN");
  const [draftLanguage, setDraftLanguage] = useState<string>(normalizeLanguageCode(prefs.preferredLanguage));

  // Screen 4: Password & Security state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [updatingPw, setUpdatingPw] = useState(false);
  const [loggingOutAll, setLoggingOutAll] = useState(false);
  const [activeSessions, setActiveSessions] = useState<
    Array<{
      id: string;
      deviceName: string;
      platform?: string;
      location?: string | null;
      lastActiveAt?: string;
      isCurrent?: boolean;
    }>
  >([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [revokingSessionId, setRevokingSessionId] = useState<string | null>(null);

  // Screen 5: Blocked Golfers state
  const [blockedUsers, setBlockedUsers] = useState<Array<{ id: string; name: string; hcp?: number; avatar?: string }>>([]);

  // Screen 6: Help FAQ state
  const [openFaqIdx, setOpenFaqIdx] = useState<number>(0);

  // Screen 7: Delete Account state
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);

  // Screen 8: Apply for Coaching Mode state
  const [coachingAppStatus, setCoachingAppStatus] = useState<any>(null);
  const [loadingCoachingApp, setLoadingCoachingApp] = useState<boolean>(
    () => activeSubPage === "apply-coaching",
  );
  const [submittingCoachingApp, setSubmittingCoachingApp] = useState(false);
  const [appClubName, setAppClubName] = useState("");
  const [showClubDropdown, setShowClubDropdown] = useState(false);
  const [appClubSearch, setAppClubSearch] = useState("");
  const [appTourId, setAppTourId] = useState("");
  const [appSpecialties, setAppSpecialties] = useState<string[]>(["Swing Mechanics", "Short Game"]);
  const [appCertifications, setAppCertifications] = useState("");
  const [appBio, setAppBio] = useState("");
  const [idDocUrl, setIdDocUrl] = useState<string>("");
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [idDocName, setIdDocName] = useState<string>("");
  const [certDocUrl, setCertDocUrl] = useState<string>("");
  const [certDocName, setCertDocName] = useState<string>("");
  const idDocInputRef = useRef<HTMLInputElement>(null);
  const certDocInputRef = useRef<HTMLInputElement>(null);

  // Hydrate sub-page form states when opened
  useEffect(() => {
    if (!activeSubPage) return;
    if (activeSubPage === "edit-profile") {
      const fullName = String(authenticatedPlayer?.name || "").trim();
      const parts = fullName.split(/\s+/).filter(Boolean);
      const rawCountry = String((authenticatedPlayer as any)?.country || "NG").toUpperCase();
      const resolvedCountry = rawCountry.length === 2 ? rawCountry : "NG";
      const dial = (Country.getCountryByCode(resolvedCountry)?.phonecode || "234").replace(/^\+/, "");
      const rawPhone = String(authenticatedPlayer?.phone || "").trim();
      let displayPhone = rawPhone;
      if (rawPhone) {
        const stripped = rawPhone.replace(/[\s()-]/g, "");
        if (stripped.startsWith(`+${dial}`)) {
          displayPhone = stripped.slice(dial.length + 1);
        } else if (stripped.startsWith(dial) && stripped.length > 10) {
          displayPhone = stripped.slice(dial.length);
        }
      }
      setFirstName(authenticatedPlayer?.firstName || parts[0] || "");
      setLastName(authenticatedPlayer?.lastName || parts.slice(1).join(" ") || "");
      setPhone(displayPhone);
      setDob(authenticatedPlayer?.dob ? String(authenticatedPlayer.dob).slice(0, 10) : "");
      setGender(String(authenticatedPlayer?.gender || "").toUpperCase() === "FEMALE" ? "FEMALE" : "MALE");
      setCountry(resolvedCountry);
      setStateVal(authenticatedPlayer?.state || "");
      setCity(authenticatedPlayer?.city || "");
      setAddress((authenticatedPlayer as any)?.address || "");
      setHandicapInput(
        authenticatedPlayer?.handicap !== undefined && authenticatedPlayer?.handicap !== null
          ? Number(authenticatedPlayer.handicap).toFixed(1)
          : "0.0",
      );
      const rawPhoto = authenticatedPlayer?.profilePhoto || authenticatedPlayer?.avatar || null;
      const isUrlPhoto =
        typeof rawPhoto === "string" &&
        (rawPhoto.startsWith("/") || rawPhoto.startsWith("http") || rawPhoto.startsWith("data:"));
      setPhoto(isUrlPhoto ? rawPhoto : null);

      // Authoritative refresh from /auth/me so phone, dob, gender & photo are always prefilled
      const controller = new AbortController();
      const token =
        (typeof getInMemoryMobileToken === "function" ? getInMemoryMobileToken() : null) ||
        (typeof window !== "undefined" ? localStorage.getItem("token") : null);
      if (token) {
        const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
        fetch(`${apiBase}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
          credentials: "include",
          cache: "no-store",
          signal: controller.signal,
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((me) => {
            if (!me || controller.signal.aborted) return;
            const meCountryRaw = String(me.country || resolvedCountry || "NG").toUpperCase();
            const meCountry = meCountryRaw.length === 2 ? meCountryRaw : resolvedCountry;
            const meDial = (Country.getCountryByCode(meCountry)?.phonecode || dial || "234").replace(/^\+/, "");
            const mePhoneRaw = String(me.phone || "").trim();
            if (mePhoneRaw) {
              const s = mePhoneRaw.replace(/[\s()-]/g, "");
              let loc = s;
              if (s.startsWith(`+${meDial}`)) loc = s.slice(meDial.length + 1);
              else if (s.startsWith(meDial) && s.length > 10) loc = s.slice(meDial.length);
              setPhone(loc);
            }
            if (me.dob) setDob(String(me.dob).slice(0, 10));
            if (me.gender) {
              setGender(String(me.gender).toUpperCase() === "FEMALE" ? "FEMALE" : "MALE");
            }
            if (me.firstName) setFirstName(me.firstName);
            if (me.lastName) setLastName(me.lastName);
            if (me.profilePhoto && typeof me.profilePhoto === "string") {
              setPhoto(me.profilePhoto);
            }
          })
          .catch(() => null);
      }
      return () => controller.abort();
    } else if (activeSubPage === "home-club") {
      const cur = authenticatedPlayer?.club || "";
      setSelectedClub(/^independent/i.test(cur) ? "" : cur);
      setClubSearch("");
    } else if (activeSubPage === "playing-prefs") {
      setDraftTees(prefs.preferredTees || "Yellow");
      setDraftFormat(prefs.favouriteFormat || "Stroke Play");
      setDraftHoles(prefs.defaultHolesMode || "FULL_18");
    } else if (activeSubPage === "language-currency") {
      setDraftUnit(prefs.distanceUnit || "YARDS");
      setDraftCurrency(prefs.preferredCurrency || "NGN");
      setDraftLanguage(normalizeLanguageCode(prefs.preferredLanguage));
      void fetchLiveFxRates();
    } else if (activeSubPage === "password-security") {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } else if (activeSubPage === "delete-account") {
      setDeleteConfirmText("");
    } else if (activeSubPage === "apply-coaching") {
      setAppClubName(
        authenticatedPlayer?.club && !/^independent/i.test(authenticatedPlayer.club)
          ? authenticatedPlayer.club
          : "",
      );
      setAppTourId((authenticatedPlayer as any)?.proTourId || "");
    }
  }, [activeSubPage, authenticatedPlayer, prefs]);

  // Load existing Pro Coaching application status when opening Apply for Coaching Mode
  useEffect(() => {
    if (activeSubPage !== "apply-coaching") return;
    let active = true;
    const loadApp = async () => {
      setLoadingCoachingApp(true);
      try {
        const token =
          (typeof getInMemoryMobileToken === "function" ? getInMemoryMobileToken() : null) ||
          (typeof window !== "undefined" ? localStorage.getItem("token") : null);
        const res = await coachingApi.getMyProApplication(token);
        if (active) setCoachingAppStatus(res);
      } catch {
        // fallback handled cleanly
      } finally {
        if (active) setLoadingCoachingApp(false);
      }
    };
    void loadApp();
    return () => {
      active = false;
    };
  }, [activeSubPage, getInMemoryMobileToken]);

  // Fetch real active device sessions when opening Password & Security screen
  useEffect(() => {
    if (activeSubPage !== "password-security") return;
    let active = true;
    const loadSessions = async () => {
      setLoadingSessions(true);
      try {
        const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
        const token =
          (typeof getInMemoryMobileToken === "function" ? getInMemoryMobileToken() : null) ||
          (typeof window !== "undefined" ? localStorage.getItem("token") : null);
        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch(`${backendBase}/auth/sessions`, {
          credentials: "include",
          headers,
          cache: "no-store",
        }).catch(() => null);
        if (res && res.ok && active) {
          const data = await res.json().catch(() => []);
          if (Array.isArray(data)) setActiveSessions(data);
        }
      } catch {
        // fallback handled gracefully in UI
      } finally {
        if (active) setLoadingSessions(false);
      }
    };
    void loadSessions();
    return () => {
      active = false;
    };
  }, [activeSubPage, getInMemoryMobileToken]);

  // Fetch blocked users when opening Privacy screen
  useEffect(() => {
    if (activeSubPage !== "privacy") return;
    let active = true;
    const loadBlocked = async () => {
      try {
        const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
        const token =
          (typeof getInMemoryMobileToken === "function" ? getInMemoryMobileToken() : null) ||
          (typeof window !== "undefined" ? localStorage.getItem("token") : null);
        if (!token) return;
        const res = await fetch(`${backendBase}/friends/blocked`, {
          credentials: "include",
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        }).catch(() => null);
        if (res && res.ok && active) {
          const data = await res.json().catch(() => []);
          const arr = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : [];
          setBlockedUsers(
            arr.map((u: any) => ({
              id: u.id || u.blockedId || u.userId,
              name: u.name || `${u.firstName || ""} ${u.lastName || ""}`.trim() || "Golfer",
              hcp: u.handicap ?? u.hcp,
              avatar: u.profilePhoto || u.avatar,
            })),
          );
        }
      } catch {
        // ignore if blocked list endpoint returns empty
      }
    };
    void loadBlocked();
    return () => {
      active = false;
    };
  }, [activeSubPage, getInMemoryMobileToken]);

  const countryOptions = useMemo(() => {
    const all = Country.getAllCountries();
    const ng = all.find((c) => c.isoCode === "NG");
    const rest = all.filter((c) => c.isoCode !== "NG");
    return ng ? [ng, ...rest] : all;
  }, []);

  const phoneDialCode = useMemo(() => {
    const c = Country.getCountryByCode(country || "NG");
    return (c?.phonecode || "234").replace(/^\+/, "");
  }, [country]);

  const stateOptions = useMemo(() => {
    if (country === "NG") return getNigerianStates();
    return State.getStatesOfCountry(country).map((s) => ({ value: s.name, label: s.name }));
  }, [country]);

  const cityOptions = useMemo(() => {
    if (country === "NG" && stateVal) return getNigerianLGAs(stateVal);
    return [];
  }, [country, stateVal]);

  const clubDirectory = useMemo(() => {
    const byName = new Map<string, { name: string; location: string; holes: number; logo?: string | null }>();
    if (Array.isArray(coursesList)) {
      for (const c of coursesList) {
        const name = String(c?.name || "").trim();
        if (!name) continue;
        const loc = [c.city, c.state || c.country].filter(Boolean).join(", ");
        byName.set(name.toLowerCase(), {
          name,
          location: loc || "Golf Course",
          holes: Number(c.holesCount || c.holes?.length || 18),
          logo: c.logoUrl || c.clubLogo || null,
        });
      }
    }
    if (Array.isArray(allAvailableHostClubs)) {
      for (const raw of allAvailableHostClubs) {
        const name = String(raw || "").trim();
        if (!name || byName.has(name.toLowerCase())) continue;
        byName.set(name.toLowerCase(), { name, location: "Golf Club", holes: 18, logo: null });
      }
    }
    const list = Array.from(byName.values()).sort((a, b) => a.name.localeCompare(b.name));
    const q = clubSearch.trim().toLowerCase();
    if (!q) return list.slice(0, 60);
    return list.filter(
      (c) => c.name.toLowerCase().includes(q) || c.location.toLowerCase().includes(q),
    );
  }, [coursesList, allAvailableHostClubs, clubSearch]);

  if (!activeSubPage) return null;

  const renderHeader = (eyebrow: string, title: string) => (
    <header className="px-5 pt-5 pb-4 flex items-center gap-3.5 bg-[#F4F2EC] shrink-0 z-10">
      <button
        type="button"
        onClick={onClose}
        className="w-11 h-11 shrink-0 aspect-square rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/15 shadow-2xs flex items-center justify-center text-[#0f3d2e] active:scale-95 transition-all cursor-pointer"
        aria-label="Back"
      >
        <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
      </button>
      <div className="min-w-0">
        <span className="font-sans text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#2A6B4F] block leading-tight">
          {eyebrow}
        </span>
        <h1 className="font-serif text-[24px] font-bold text-[#0F3D27] leading-tight mt-0.5 truncate">
          {title}
        </h1>
      </div>
    </header>
  );

  // ── SCREEN 1: EDIT PROFILE ──
  if (activeSubPage === "edit-profile") {
    const hcpDisplay = formatHandicap(authenticatedPlayer?.handicap ?? 0, "0.0");
    const isPro = Boolean(authenticatedPlayer?.isPro || authenticatedPlayer?.isVerifiedPro);
    const handlePhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) {
        showToast?.("Please select an image under 10MB.", "error", "IMAGE TOO LARGE");
        return;
      }
      if (uploadingPhoto) return;
      setUploadingPhoto(true);
      try {
        try {
          const memToken = typeof ctx?.getInMemoryMobileToken === "function" ? ctx.getInMemoryMobileToken() : null;
          const res = await uploadMediaFileToStorage(file, "avatars", memToken);
          if (res.url) {
            setPhoto(res.url);
            if (res.storedExternally) {
              showToast?.("Photo uploaded to cloud storage!", "success", "UPLOADED");
            }
            return;
          }
        } catch {
          // Fallback to local preview data URL below
        }
        await new Promise<void>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === "string") setPhoto(reader.result);
            resolve();
          };
          reader.onerror = () => resolve();
          reader.readAsDataURL(file);
        });
      } finally {
        setUploadingPhoto(false);
      }
    };

    return (
      <div className="absolute inset-0 z-40 bg-[#F4F2EC] text-[#103725] flex flex-col overflow-hidden">
        {renderHeader("GOLF IDENTITY", "Edit Profile")}

        <div className="flex-1 overflow-y-auto px-5 pb-8 space-y-5 scrollbar-hide">
          {/* Centered Avatar Block */}
          <div className="flex flex-col items-center pt-1">
            <button
              type="button"
              onClick={() => {
                if (!uploadingPhoto) photoInputRef.current?.click();
              }}
              className="relative cursor-pointer active:scale-95 transition-transform"
            >
              <div className="w-[96px] h-[96px] rounded-full ring-[3px] ring-[#C3F452] overflow-hidden bg-[#0F3D27] flex items-center justify-center shadow-sm relative">
                {photo ? (
                  <SmartImage src={photo} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-[28px] font-bold text-[#C3F452]">
                    {getTwoInitials(`${firstName} ${lastName}`)}
                  </span>
                )}
                {uploadingPhoto && (
                  <div className="absolute inset-0 bg-[#0F3D27]/65 flex items-center justify-center">
                    <div className="w-8 h-8 rounded-full border-[3px] border-[#C3F452] border-t-transparent animate-spin" />
                  </div>
                )}
              </div>
              <span className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-[#C3F452] border-2 border-white flex items-center justify-center text-[#0F3D27] shadow-xs">
                <CameraIcon className="w-4 h-4" />
              </span>
            </button>
            <input ref={photoInputRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoFile} />
            <p className="text-[12px] text-[#6E756F] mt-2.5">
              {uploadingPhoto ? "Uploading photo..." : "Tap to change photo (JPG, PNG, WebP)"}
            </p>
          </div>

          {/* Card 1: IDENTITY */}
          <section className="rounded-[24px] bg-white border border-[#EAE6DF] p-5 space-y-4 shadow-[0_2px_10px_rgba(15,61,39,0.03)]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-[14px] bg-[#C3F452] flex items-center justify-center text-[#0F3D27] shrink-0">
                <UserIcon className="w-4.5 h-4.5" />
              </div>
              <span className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#1B6B46]">
                IDENTITY
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E756F] block mb-1.5">
                  FIRST NAME
                </label>
                <input
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full h-11 rounded-[16px] bg-[#F2EFE9] border border-[#E6E2D8] px-3.5 text-[14.5px] text-[#103725] focus:outline-none focus:border-[#0F3D27]"
                />
              </div>
              <div>
                <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E756F] block mb-1.5">
                  LAST NAME
                </label>
                <input
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full h-11 rounded-[16px] bg-[#F2EFE9] border border-[#E6E2D8] px-3.5 text-[14.5px] text-[#103725] focus:outline-none focus:border-[#0F3D27]"
                />
              </div>
            </div>

            <div>
              <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E756F] block mb-1.5">
                EMAIL ADDRESS
              </label>
              <div className="h-11 rounded-[16px] bg-[#F2EFE9] border border-[#E6E2D8] px-3.5 flex items-center justify-between gap-2">
                <span className="text-[14px] text-[#6E756F] truncate lowercase">
                  {authenticatedPlayer?.email || "—"}
                </span>
                {(authenticatedPlayer as any)?.emailVerified !== false && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#C3F452] text-[#0F3D27] text-[10px] font-bold uppercase tracking-wider shrink-0">
                    ✓ VERIFIED
                  </span>
                )}
              </div>
            </div>

            <div>
              <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E756F] block mb-1.5">
                PHONE NUMBER *
              </label>
              <div className="flex gap-2">
                <div className="h-11 px-3 rounded-[16px] bg-[#F2EFE9] border border-[#E6E2D8] flex items-center justify-center text-[13px] font-semibold text-[#103725] shrink-0">
                  {country || "NG"} +{phoneDialCode}
                </div>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="803 555 0142"
                  className="flex-1 min-w-0 h-11 rounded-[16px] bg-[#F2EFE9] border border-[#E6E2D8] px-3.5 text-[14.5px] text-[#103725] focus:outline-none focus:border-[#0F3D27]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E756F] block mb-1.5">
                    DATE OF BIRTH
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowEditDobCal(true)}
                    className="w-full h-11 rounded-[16px] bg-[#F2EFE9] border border-[#E6E2D8] px-3 text-[13px] text-[#103725] flex items-center justify-between gap-1.5 cursor-pointer hover:border-[#0F3D27] transition-colors"
                  >
                    <span className={`truncate ${dob ? "text-[#103725] font-medium" : "text-[#6E756F]"}`}>
                      {dob || "Select date"}
                    </span>
                    <Calendar className="w-4 h-4 text-[#1B6B46] shrink-0" />
                  </button>
                  <ConventionalCalendarModal
                    open={showEditDobCal}
                    valueIso={dob}
                    title="Select Date of Birth"
                    subtitle="Choose year, month, and day"
                    onSelect={(iso) => setDob(iso)}
                    onClose={() => setShowEditDobCal(false)}
                  />
                </div>
                <div>
                  <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E756F] block mb-1.5">
                    GENDER
                  </label>
                  <div className="h-11 rounded-[16px] bg-[#F2EFE9] border border-[#E6E2D8] p-1 grid grid-cols-2 gap-1">
                    {(["MALE", "FEMALE"] as const).map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGender(g)}
                        className={`rounded-[12px] text-[12.5px] font-semibold transition-all cursor-pointer ${gender === g ? "bg-[#0F3D27] text-white shadow-2xs" : "text-[#6E756F]"
                          }`}
                      >
                        {g === "MALE" ? "Male" : "Female"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Editable Handicap Index (Reduce-Only) inside Edit Profile Identity Form */}
            {(() => {
              const currentHcpNum = Number(authenticatedPlayer?.handicap ?? 0);
              const parsedHcp = Number(handicapInput);
              const hcpTooHigh =
                handicapInput.trim() !== "" &&
                Number.isFinite(parsedHcp) &&
                parsedHcp > currentHcpNum + 0.0001;
              const hcpInvalid =
                handicapInput.trim() !== "" &&
                (!Number.isFinite(parsedHcp) || parsedHcp < 0 || parsedHcp > 54);
              return (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="edit-profile-handicap-input"
                      className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E756F]"
                    >
                      HANDICAP INDEX
                    </label>
                    <span className="text-[10.5px] font-semibold text-[#1B6B46]">
                      Current: {hcpDisplay} (Reduce only)
                    </span>
                  </div>
                  <input
                    id="edit-profile-handicap-input"
                    type="number"
                    step="0.1"
                    min="0"
                    max={currentHcpNum}
                    value={handicapInput}
                    onChange={(e) => setHandicapInput(e.target.value)}
                    placeholder={hcpDisplay}
                    className={`w-full h-11 rounded-[16px] bg-[#F2EFE9] border px-3.5 text-[14.5px] font-semibold text-[#103725] tabular-nums focus:outline-none ${hcpTooHigh || hcpInvalid
                      ? "border-[#C62828] focus:border-[#C62828]"
                      : "border-[#E6E2D8] focus:border-[#0F3D27]"
                      }`}
                  />
                  {hcpTooHigh ? (
                    <p className="text-[11.5px] font-semibold text-[#C62828] mt-1.5 leading-snug">
                      You can only reduce your handicap (max {hcpDisplay}). Increases require attested rounds or a club admin.
                    </p>
                  ) : hcpInvalid ? (
                    <p className="text-[11.5px] font-semibold text-[#C62828] mt-1.5 leading-snug">
                      Enter a valid handicap between 0.0 and {hcpDisplay}.
                    </p>
                  ) : (
                    <p className="text-[11.5px] text-[#6E756F] mt-1.5 leading-snug">
                      You may lower your handicap anytime. Changes sync across your profile, leaderboards &amp; club admin.
                    </p>
                  )}
                </div>
              );
            })()}
          </section>

          {/* Card 2: LOCATION */}
          <section className="rounded-[24px] bg-white border border-[#EAE6DF] p-5 space-y-4 shadow-[0_2px_10px_rgba(15,61,39,0.03)]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-[14px] bg-[#C3F452] flex items-center justify-center text-[#0F3D27] shrink-0">
                <MapPinIcon className="w-4.5 h-4.5" />
              </div>
              <span className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#1B6B46]">
                LOCATION
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E756F] block mb-1.5">
                  COUNTRY
                </label>
                <select
                  value={country}
                  onChange={(e) => {
                    setCountry(e.target.value);
                    setStateVal("");
                    setCity("");
                  }}
                  className="w-full h-11 rounded-[16px] bg-[#F2EFE9] border border-[#E6E2D8] px-3 text-[14px] text-[#103725] focus:outline-none focus:border-[#0F3D27]"
                >
                  {countryOptions.map((c) => (
                    <option key={c.isoCode} value={c.isoCode}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E756F] block mb-1.5">
                  STATE
                </label>
                <select
                  value={stateVal}
                  onChange={(e) => {
                    setStateVal(e.target.value);
                    setCity("");
                  }}
                  className="w-full h-11 rounded-[16px] bg-[#F2EFE9] border border-[#E6E2D8] px-3 text-[14px] text-[#103725] focus:outline-none focus:border-[#0F3D27]"
                >
                  <option value="">Select state</option>
                  {stateOptions.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E756F] block mb-1.5">
                CITY / LGA
              </label>
              {cityOptions.length > 0 ? (
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full h-11 rounded-[16px] bg-[#F2EFE9] border border-[#E6E2D8] px-3.5 text-[14px] text-[#103725] focus:outline-none focus:border-[#0F3D27]"
                >
                  <option value="">Select LGA / City</option>
                  {cityOptions.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Enter city / LGA"
                  className="w-full h-11 rounded-[16px] bg-[#F2EFE9] border border-[#E6E2D8] px-3.5 text-[14px] text-[#103725] focus:outline-none focus:border-[#0F3D27]"
                />
              )}
            </div>

            <div>
              <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E756F] block mb-1.5">
                RESIDENTIAL ADDRESS <span className="normal-case font-normal">(optional)</span>
              </label>
              <textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="12 Bourdillon Road, Ikoyi"
                className="w-full rounded-[16px] bg-[#F2EFE9] border border-[#E6E2D8] px-3.5 py-2.5 text-[14px] text-[#103725] focus:outline-none focus:border-[#0F3D27] resize-none"
              />
            </div>
          </section>

          {/* Card 3: OFFICIAL GOLF STATUS (Read-Only Confirmation Only) */}
          {(() => {
            const currentHcpNum = Number(authenticatedPlayer?.handicap ?? 0);
            const parsedHcp = Number(handicapInput);
            const confirmedHcpDisplay =
              handicapInput.trim() !== "" &&
                Number.isFinite(parsedHcp) &&
                parsedHcp >= 0 &&
                parsedHcp <= currentHcpNum + 0.0001
                ? formatHandicap(parsedHcp, "0.0")
                : hcpDisplay;
            const isVerifiedPlayer = Boolean(authenticatedPlayer?.isVerifiedPro);
            return (
              <section className="rounded-[24px] bg-[#E7F2D7] border border-[#D3E6B8] p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-sans text-[11px] font-bold uppercase tracking-[0.12em] text-[#1B6B46]">
                    OFFICIAL GOLF STATUS
                  </span>
                  <LockClosedIcon className="w-4 h-4 text-[#1B6B46]" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-[16px] bg-white p-3.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6E756F] block">
                      CLASSIFICATION
                    </span>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      {isVerifiedPlayer && (
                        <CheckCircleIcon className="w-4 h-4 text-[#1B6B46] shrink-0" />
                      )}
                      <span className="text-[15px] font-bold text-[#0F3D27]">
                        {isPro ? "Verified Pro" : "Amateur"}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-[16px] bg-white p-3.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6E756F] block">
                      WHS INDEX
                    </span>
                    <span className="font-serif text-[22px] font-bold text-[#0F3D27] leading-none block mt-1.5 tabular-nums">
                      {confirmedHcpDisplay}
                    </span>
                  </div>
                </div>
                <p className="text-[12px] text-[#2A6B4F] leading-snug">
                  Confirmation summary. Handicap increases are locked and only update from attested WHS rounds or a club admin.
                </p>
              </section>
            );
          })()}
        </div>

        {/* Sticky Footer */}
        <footer className="px-5 py-3.5 bg-[#F4F2EC]/95 backdrop-blur-md border-t border-[#E5E1D8] shrink-0">
          {(() => {
            const currentHcpNum = Number(authenticatedPlayer?.handicap ?? 0);
            const parsedHcp = Number(handicapInput);
            const hcpBad =
              handicapInput.trim() !== "" &&
              (!Number.isFinite(parsedHcp) ||
                parsedHcp < 0 ||
                parsedHcp > 54 ||
                parsedHcp > currentHcpNum + 0.0001);
            const canSaveEditProfile =
              !savingProfile &&
              !uploadingPhoto &&
              Boolean(firstName.trim()) && Boolean(lastName.trim()) &&
              Boolean(phone.trim()) &&
              !hcpBad;
            return (
              <button
                type="button"
                disabled={!canSaveEditProfile}
                onClick={async () => {
                  if (!firstName.trim() || !lastName.trim()) {
                    showToast?.("First and last name are required.", "error", "REQUIRED");
                    return;
                  }
                  if (!phone.trim()) {
                    showToast?.("Phone number is required.", "error", "REQUIRED");
                    return;
                  }
                  if (handicapInput.trim() !== "") {
                    if (!Number.isFinite(parsedHcp) || parsedHcp < 0 || parsedHcp > 54) {
                      showToast?.("Please enter a valid handicap index.", "error", "INVALID HANDICAP");
                      return;
                    }
                    if (parsedHcp > currentHcpNum + 0.0001) {
                      showToast?.(
                        "You can only reduce your handicap. Increasing requires attested rounds or a club admin.",
                        "error",
                        "REDUCE ONLY",
                      );
                      return;
                    }
                  }
                  const rawLocalPhone = phone.trim().replace(/[\s()-]/g, "");
                  const normalizedPhone = rawLocalPhone
                    ? rawLocalPhone.startsWith("+")
                      ? rawLocalPhone
                      : `+${phoneDialCode}${rawLocalPhone.replace(/^0+/, "")}`
                    : "";
                  const prevDob = authenticatedPlayer?.dob ? String(authenticatedPlayer.dob).slice(0, 10) : "";
                  const prevGender = String(authenticatedPlayer?.gender || "").toUpperCase() === "FEMALE" ? "FEMALE" : "MALE";
                  const identityChanged = (dob.trim() && dob.trim() !== prevDob) || gender !== prevGender;
                  const ok = await onPersistProfile(
                    {
                      firstName: firstName.trim(),
                      lastName: lastName.trim(),
                      phone: normalizedPhone,
                      dob: dob.trim() || undefined,
                      gender,
                      country,
                      state: stateVal,
                      city: city.trim(),
                      address: address.trim(),
                      profilePhoto: photo,
                      ...(handicapInput.trim() !== "" && Number.isFinite(parsedHcp)
                        ? { handicap: Math.round(parsedHcp * 10) / 10 }
                        : {}),
                    },
                    identityChanged
                      ? "Profile saved. Check your email to confirm your Date of Birth / Gender update."
                      : "Profile saved and synced across Openclub Golf.",
                  );
                  if (ok) onClose();
                }}
                className="w-full h-[52px] rounded-full bg-[#0F3D27] hover:bg-[#164830] text-white text-[15px] font-bold cursor-pointer active:scale-[0.98] transition-all disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {savingProfile ? "Saving Changes..." : uploadingPhoto ? (
                  <span className="inline-flex items-center justify-center gap-2">
                    <span className="w-4 h-4 rounded-full border-2 border-white/80 border-t-transparent animate-spin" />
                    Uploading photo...
                  </span>
                ) : "Save Changes"}
              </button>
            );
          })()}
        </footer>
      </div>
    );
  }

  // ── SCREEN 2: HOME GOLF CLUB ──
  if (activeSubPage === "home-club") {
    const currentClubLabel = authenticatedPlayer?.club || "Select Home Club";
    return (
      <div className="absolute inset-0 z-40 bg-[#F4F2EC] text-[#103725] flex flex-col overflow-hidden">
        {renderHeader("GOLF IDENTITY", "Home Golf Club")}

        <div className="px-5 pb-3 space-y-3.5 bg-[#F4F2EC] shrink-0">
          {/* Current Club Hero Card */}
          <div className="rounded-[24px] bg-[#0F3D27] text-white p-4 flex items-center gap-3.5 shadow-[0_10px_24px_rgba(15,61,39,0.16)]">
            <div className="w-12 h-12 rounded-full bg-white text-[#0F3D27] font-serif font-bold text-[16px] flex items-center justify-center shrink-0">
              {getTwoInitials(currentClubLabel)}
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#C3F452] block">
                CURRENT HOME CLUB
              </span>
              <p className="font-serif text-[18px] font-bold text-white truncate leading-tight mt-0.5">
                {currentClubLabel}
              </p>
              <p className="text-[12px] text-white/70 truncate mt-0.5">
                {authenticatedPlayer?.city || "Nigeria"} · 18 Holes
              </p>
            </div>
          </div>

          {/* Sticky Search Pill */}
          <div className="h-12 rounded-full bg-white border border-[#EAE6DF] px-4 flex items-center gap-2.5 shadow-2xs">
            <Search className="w-4.5 h-4.5 text-[#0F3D27] shrink-0" />
            <input
              value={clubSearch}
              onChange={(e) => setClubSearch(e.target.value)}
              placeholder="Search clubs by name or city..."
              className="flex-1 bg-transparent text-[14px] text-[#103725] placeholder:text-[#6E756F] focus:outline-none min-w-0"
            />
            {clubSearch && (
              <button
                type="button"
                onClick={() => setClubSearch("")}
                className="w-6 h-6 rounded-full bg-[#F2EFE9] flex items-center justify-center text-[#0F3D27] cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 pb-6 space-y-2.5 scrollbar-hide">
          <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#1B6B46] block px-1 pt-1">
            ALL GOLF CLUBS
          </span>

          {clubDirectory.map((club) => {
            const isSelected = selectedClub.toLowerCase() === club.name.toLowerCase();
            return (
              <button
                key={club.name}
                type="button"
                onClick={() => setSelectedClub(club.name)}
                className={`w-full rounded-[20px] bg-white p-3.5 flex items-center gap-3 text-left cursor-pointer transition-all ${isSelected
                  ? "border-[1.5px] border-[#0F3D27] shadow-xs"
                  : "border border-[#EAE6DF]"
                  }`}
              >
                <div className="w-11 h-11 rounded-full bg-[#0F3D27] text-white font-bold text-[13px] overflow-hidden flex items-center justify-center shrink-0">
                  {club.logo ? (
                    <SmartImage
                      src={club.logo}
                      alt={club.name}
                      className="w-full h-full object-cover"
                      fallback={<span>{getTwoInitials(club.name)}</span>}
                    />
                  ) : (
                    <span>{getTwoInitials(club.name)}</span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[14.5px] font-bold text-[#103725] truncate">{club.name}</p>
                  <p className="text-[12px] text-[#6E756F] truncate mt-0.5">
                    {club.location} · {club.holes} Holes
                  </p>
                </div>
                {isSelected && (
                  <span className="w-7 h-7 rounded-full bg-[#C3F452] flex items-center justify-center text-[#0F3D27] shrink-0">
                    <Check className="w-4 h-4 stroke-[2.5]" />
                  </span>
                )}
              </button>
            );
          })}

        </div>

        <footer className="px-5 py-3.5 bg-[#F4F2EC]/95 backdrop-blur-md border-t border-[#E5E1D8] shrink-0">
          <p className="text-[12px] text-[#6E756F] text-center mb-2.5 leading-snug">
            For your security, we&apos;ll email you a link to confirm a new home club before it takes effect.
          </p>
          <button
            type="button"
            disabled={savingProfile || !selectedClub.trim()}
            onClick={async () => {
              if (!selectedClub.trim()) {
                showToast?.("Please select a registered golf club.", "error", "CLUB REQUIRED");
                return;
              }
              const ok = await onPersistProfile(
                { clubName: selectedClub.trim() },
                `Home club updated to ${selectedClub.trim()}`,
              );
              if (ok) onClose();
            }}
            className="w-full h-[52px] rounded-full bg-[#0F3D27] hover:bg-[#164830] text-white text-[15px] font-bold cursor-pointer active:scale-[0.98] transition-all disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {savingProfile ? "Saving..." : "Save Home Club"}
          </button>
        </footer>
      </div>
    );
  }

  // ── SCREEN 3: PLAYING PREFERENCES ──
  if (activeSubPage === "playing-prefs") {
    return (
      <div className="absolute inset-0 z-40 bg-[#F4F2EC] text-[#103725] flex flex-col overflow-hidden">
        {renderHeader("GOLF IDENTITY", "Playing Preferences")}

        <div className="flex-1 overflow-y-auto px-5 pb-8 space-y-5 scrollbar-hide">
          {/* Card 1: PREFERRED TEE BOX */}
          <section className="space-y-2.5">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#1B6B46] px-1 block">
              PREFERRED TEE BOX
            </span>
            <div className="rounded-[24px] bg-white border border-[#EAE6DF] overflow-hidden divide-y divide-[#F0EDE6] shadow-[0_2px_10px_rgba(15,61,39,0.03)]">
              {TEE_OPTIONS.map((tee) => {
                const selected = draftTees.toLowerCase() === tee.key.toLowerCase();
                return (
                  <button
                    key={tee.key}
                    type="button"
                    onClick={() => setDraftTees(tee.key)}
                    className="w-full px-4 py-3.5 flex items-center gap-3.5 text-left cursor-pointer hover:bg-[#F4F2EC]/50 transition-colors"
                  >
                    <div className="w-10 h-10 rounded-[14px] bg-[#F2EFE9] flex items-center justify-center shrink-0">
                      <span className={`w-4.5 h-4.5 rounded-full ${tee.dot}`} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14.5px] font-bold text-[#103725]">{tee.label}</p>
                      <p className="text-[12px] text-[#6E756F] mt-0.5">{tee.sub}</p>
                    </div>
                    {selected ? (
                      <span className="w-6.5 h-6.5 rounded-full bg-[#C3F452] flex items-center justify-center text-[#0F3D27] shrink-0">
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      </span>
                    ) : (
                      <span className="w-6.5 h-6.5 rounded-full border-[1.5px] border-[#D6D2C9] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Card 2: DEFAULT SCORING FORMAT */}
          <section className="space-y-2.5">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#1B6B46] px-1 block">
              DEFAULT SCORING FORMAT
            </span>
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  { key: "Stroke Play", sub: "Total strokes", icon: FlagIcon },
                  { key: "Stableford", sub: "Points per hole", icon: StarIcon },
                ] as const
              ).map((fmt) => {
                const active = draftFormat === fmt.key;
                const IconComp = fmt.icon;
                return (
                  <button
                    key={fmt.key}
                    type="button"
                    onClick={() => setDraftFormat(fmt.key)}
                    className={`rounded-[18px] bg-white p-4 text-left cursor-pointer transition-all ${active
                      ? "border-[1.5px] border-[#0F3D27] shadow-xs"
                      : "border border-[#EAE6DF]"
                      }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-[14px] flex items-center justify-center mb-3 ${active ? "bg-[#C3F452] text-[#0F3D27]" : "bg-[#F2EFE9] text-[#0F3D27]"
                        }`}
                    >
                      <IconComp className="w-4.5 h-4.5" />
                    </div>
                    <p className="text-[14.5px] font-bold text-[#103725]">{fmt.key}</p>
                    <p className="text-[12px] text-[#6E756F] mt-0.5">{fmt.sub}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Card 3: DEFAULT ROUND */}
          <section className="rounded-[24px] bg-white border border-[#EAE6DF] p-5 space-y-4 shadow-[0_2px_10px_rgba(15,61,39,0.03)]">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#1B6B46] block">
              DEFAULT ROUND
            </span>

            <div>
              <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E756F] block mb-2">
                DEFAULT HOLES
              </label>
              <div className="p-1 rounded-full bg-[#F2EFE9] grid grid-cols-3 gap-1">
                {(
                  [
                    { id: "FULL_18", label: "18 Holes" },
                    { id: "FRONT_9", label: "Front 9" },
                    { id: "BACK_9", label: "Back 9" },
                  ] as const
                ).map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => setDraftHoles(h.id)}
                    className={`py-2 rounded-full text-[12.5px] font-semibold cursor-pointer transition-all ${draftHoles === h.id ? "bg-[#0F3D27] text-white shadow-2xs" : "text-[#6E756F]"
                      }`}
                  >
                    {h.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-start gap-2 pt-1 text-[12px] text-[#6E756F]">
              <InformationCircleIcon className="w-4 h-4 text-[#1B6B46] shrink-0 mt-0.5" />
              <span>Synced to your account so your tees, format, and default holes stay intact across devices.</span>
            </div>
          </section>
        </div>

        <footer className="px-5 py-3.5 bg-[#F4F2EC]/95 backdrop-blur-md border-t border-[#E5E1D8] shrink-0">
          <button
            type="button"
            disabled={savingProfile}
            onClick={async () => {
              await onUpdatePrefs(
                {
                  preferredTees: draftTees as any,
                  favouriteFormat: draftFormat,
                  defaultHolesMode: draftHoles,
                },
                true,
              );
              showToast?.("Playing preferences saved and synced.", "success", "SAVED");
              onClose();
            }}
            className="w-full h-[52px] rounded-full bg-[#0F3D27] hover:bg-[#164830] text-white text-[15px] font-bold cursor-pointer active:scale-[0.98] transition-all disabled:opacity-60"
          >
            {savingProfile ? "Saving..." : "Save Preferences"}
          </button>
        </footer>
      </div>
    );
  }

  // ── SCREEN 3B: LANGUAGE, CURRENCY & UNITS ──
  if (activeSubPage === "language-currency") {
    const sampleConv = formatConvertedMoney(50000, "NGN", draftCurrency, {
      showBillingNote: false,
    });

    return (
      <div className="absolute inset-0 z-40 bg-[#f5f1e6] text-[#103725] flex flex-col overflow-hidden">
        {renderHeader("GOLF IDENTITY", "Language & Currency")}

        <div className="flex-1 overflow-y-auto px-5 pb-8 space-y-5 scrollbar-hide">
          {/* Card 1: APP LANGUAGE */}
          <section className="rounded-[24px] bg-white border border-[#EAE6DF] p-5 space-y-3.5 shadow-[0_2px_10px_rgba(15,61,39,0.03)]">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#1B6B46] block">
              APP LANGUAGE
            </span>
            <p className="text-[12.5px] text-[#6E756F] leading-relaxed">
              Choose the language you prefer across Openclub Golf. Saved to your account so it restores on any device.
            </p>
            <select
              value={draftLanguage}
              onChange={(e) => setDraftLanguage(e.target.value)}
              className="w-full h-12 rounded-[14px] bg-white border border-[#0f3d2e]/15 focus:border-[#0F3D2E] focus:ring-2 focus:ring-[#c9f26b]/45 px-3.5 text-[14px] font-medium text-[#0F3D2E] focus:outline-hidden"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nativeName} ({l.name})
                </option>
              ))}
            </select>
          </section>

          {/* Card 2: CURRENCY & AUTO-CONVERTER */}
          <section className="rounded-[24px] bg-white border border-[#EAE6DF] p-5 space-y-3.5 shadow-[0_2px_10px_rgba(15,61,39,0.03)]">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#1B6B46] block">
              PREFERRED CURRENCY
            </span>
            <p className="text-[12.5px] text-[#6E756F] leading-relaxed">
              Tournament entry fees and pro coaching prices automatically display in your selected currency using live exchange rates.
            </p>
            <select
              value={draftCurrency}
              onChange={(e) => setDraftCurrency(e.target.value)}
              className="w-full h-12 rounded-[14px] bg-white border border-[#0f3d2e]/15 focus:border-[#0F3D2E] focus:ring-2 focus:ring-[#c9f26b]/45 px-3.5 text-[14px] font-medium text-[#0F3D2E] focus:outline-hidden"
            >
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.symbol} · {c.code} — {c.name}
                </option>
              ))}
            </select>

            {sampleConv.converted && (
              <div className="rounded-[14px] bg-[#c9f26b]/25 border border-[#0f3d2e]/12 px-3.5 py-2.5 flex items-center justify-between gap-2 text-[12px]">
                <span className="text-[#0F3D2E] font-medium">Live conversion preview</span>
                <span className="font-bold text-[#0F3D2E] tabular-nums">
                  ₦50,000 → {sampleConv.display}
                </span>
              </div>
            )}
          </section>

          {/* Card 3: DISTANCE UNITS */}
          <section className="rounded-[24px] bg-white border border-[#EAE6DF] p-5 space-y-3.5 shadow-[0_2px_10px_rgba(15,61,39,0.03)]">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#1B6B46] block">
              DISTANCE UNITS
            </span>
            <div className="p-1 rounded-full bg-[#F2EFE9] grid grid-cols-2 gap-1">
              {(
                [
                  { id: "YARDS", label: "Yards" },
                  { id: "METRES", label: "Metres" },
                ] as const
              ).map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setDraftUnit(u.id)}
                  className={`py-2.5 rounded-full text-[13px] font-semibold cursor-pointer transition-all ${
                    draftUnit === u.id ? "bg-[#0F3D27] text-white shadow-2xs" : "text-[#6E756F]"
                  }`}
                >
                  {u.label}
                </button>
              ))}
            </div>

            <div className="flex items-start gap-2 pt-1 text-[12px] text-[#6E756F]">
              <InformationCircleIcon className="w-4 h-4 text-[#1B6B46] shrink-0 mt-0.5" />
              <span>Checkout always shows the exact organizer billing currency alongside your converted estimate.</span>
            </div>
          </section>
        </div>

        <footer className="px-5 py-3.5 bg-[#f5f1e6]/95 backdrop-blur-md border-t border-[#0f3d2e]/10 shrink-0">
          <button
            type="button"
            disabled={savingProfile}
            onClick={async () => {
              await onUpdatePrefs(
                {
                  distanceUnit: draftUnit,
                  preferredCurrency: draftCurrency,
                  preferredLanguage: draftLanguage,
                },
                true,
              );
              showToast?.("Language, currency & units saved.", "success", "SAVED");
              onClose();
            }}
            className="w-full h-[52px] rounded-full bg-[#0F3D27] hover:bg-[#164830] text-white text-[15px] font-bold cursor-pointer active:scale-[0.98] transition-all disabled:opacity-60"
          >
            {savingProfile ? "Saving..." : "Save Language & Currency"}
          </button>
        </footer>
      </div>
    );
  }

  // ── SCREEN 4: PASSWORD & SECURITY ──
  if (activeSubPage === "password-security") {
    const strength = computePasswordStrength(newPassword);
    const pwChecks = {
      length: newPassword.length >= 8,
      upper: /[A-Z]/.test(newPassword),
      lower: /[a-z]/.test(newPassword),
      number: /\d/.test(newPassword),
      symbol: /[^A-Za-z0-9]/.test(newPassword),
    };
    const allPwRulesPass =
      pwChecks.length && pwChecks.upper && pwChecks.lower && pwChecks.number && pwChecks.symbol;
    const passwordsMatch = Boolean(newPassword && confirmPassword && newPassword === confirmPassword);
    const passwordsMismatch = Boolean(confirmPassword && newPassword !== confirmPassword);
    const canSubmitPassword = Boolean(
      currentPassword && allPwRulesPass && passwordsMatch && !updatingPw,
    );

    const handleChangePassword = async () => {
      if (!currentPassword || !newPassword) {
        showToast?.("Please fill in your current and new password.", "error", "REQUIRED");
        return;
      }
      if (!allPwRulesPass) {
        showToast?.(
          "Password must be 8+ chars with uppercase, lowercase, a number, and a special character.",
          "error",
          "WEAK PASSWORD",
        );
        return;
      }
      if (newPassword !== confirmPassword) {
        showToast?.("Passwords do not match.", "error", "MISMATCH");
        return;
      }
      setUpdatingPw(true);
      try {
        const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
        const token =
          (typeof getInMemoryMobileToken === "function" ? getInMemoryMobileToken() : null) ||
          (typeof window !== "undefined" ? localStorage.getItem("token") : null);
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch(`${backendBase}/auth/change-password`, {
          method: "POST",
          credentials: "include",
          headers,
          body: JSON.stringify({ currentPassword, newPassword }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(data?.message || "Could not update password");
        if (data?.accessToken && typeof window !== "undefined") {
          try {
            localStorage.setItem("token", data.accessToken);
            ctx?.setInMemoryMobileToken?.(data.accessToken);
          } catch {
            // ignore storage errors
          }
        }
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setActiveSessions((prev) => prev.filter((s) => s.isCurrent));
        showToast?.(
          "Password updated. Other devices have been signed out.",
          "success",
          "SECURITY UPDATED",
        );
      } catch (err: any) {
        showToast?.(err?.message || "Password update failed", "error", "ERROR");
      } finally {
        setUpdatingPw(false);
      }
    };

    const handleRevokeSession = async (sessionId: string) => {
      setRevokingSessionId(sessionId);
      try {
        const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
        const token =
          (typeof getInMemoryMobileToken === "function" ? getInMemoryMobileToken() : null) ||
          (typeof window !== "undefined" ? localStorage.getItem("token") : null);
        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch(`${backendBase}/auth/sessions/${encodeURIComponent(sessionId)}`, {
          method: "DELETE",
          credentials: "include",
          headers,
        });
        if (!res.ok) throw new Error("Failed to revoke session");
        setActiveSessions((prev) => prev.filter((s) => s.id !== sessionId));
        showToast?.("Device signed out immediately.", "success", "SESSION REVOKED");
      } catch {
        showToast?.("Could not revoke that device right now.", "error", "ERROR");
      } finally {
        setRevokingSessionId(null);
      }
    };

    const handleLogoutAll = async () => {
      setLoggingOutAll(true);
      try {
        const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
        const token =
          (typeof getInMemoryMobileToken === "function" ? getInMemoryMobileToken() : null) ||
          (typeof window !== "undefined" ? localStorage.getItem("token") : null);
        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch(`${backendBase}/auth/logout-all`, {
          method: "POST",
          credentials: "include",
          headers,
        });
        if (!res.ok) throw new Error("Failed");
        setActiveSessions((prev) => prev.filter((s) => s.isCurrent));
        showToast?.("Signed out of all other devices.", "success", "SESSIONS CLEARED");
      } catch {
        showToast?.("Could not clear sessions right now.", "error", "ERROR");
      } finally {
        setLoggingOutAll(false);
      }
    };

    return (
      <div className="absolute inset-0 z-40 bg-[#F4F2EC] text-[#103725] flex flex-col overflow-hidden">
        {renderHeader("PREFERENCES & SECURITY", "Password & Security")}

        <div className="flex-1 overflow-y-auto px-5 pb-8 space-y-5 scrollbar-hide">
          {/* Card 1: Email Verified Status */}
          <div className="rounded-[24px] bg-white border border-[#EAE6DF] p-4 flex items-center gap-3.5 shadow-[0_2px_10px_rgba(15,61,39,0.03)]">
            <div className="w-11 h-11 rounded-[14px] bg-[#C3F452] flex items-center justify-center text-[#0F3D27] shrink-0">
              <ShieldCheckIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[14.5px] font-bold text-[#103725]">Email Verified</p>
              <p className="text-[12px] text-[#6E756F] truncate mt-0.5 lowercase">
                {authenticatedPlayer?.email || "—"}
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#C3F452] text-[#0F3D27] text-[10.5px] font-bold uppercase tracking-wider shrink-0">
              ACTIVE
            </span>
          </div>

          {/* Card 2: CHANGE PASSWORD */}
          <section className="rounded-[24px] bg-white border border-[#EAE6DF] p-5 space-y-4 shadow-[0_2px_10px_rgba(15,61,39,0.03)]">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#1B6B46] block">
              CHANGE PASSWORD
            </span>

            <div>
              <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E756F] block mb-1.5">
                CURRENT PASSWORD
              </label>
              <div className="relative">
                <input
                  type={showCurrentPw ? "text" : "password"}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  className="w-full h-11 rounded-[16px] bg-[#F2EFE9] border border-[#E6E2D8] px-3.5 pr-10 text-[14px] text-[#103725] focus:outline-none focus:border-[#0F3D27]"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6E756F] cursor-pointer"
                  aria-label={showCurrentPw ? "Hide current password" : "Show current password"}
                >
                  {showCurrentPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E756F] block mb-1.5">
                NEW PASSWORD
              </label>
              <div className="relative">
                <input
                  type={showNewPw ? "text" : "password"}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 8 characters"
                  className="w-full h-11 rounded-[16px] bg-[#F2EFE9] border border-[#E6E2D8] px-3.5 pr-10 text-[14px] text-[#103725] focus:outline-none focus:border-[#0F3D27]"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6E756F] cursor-pointer"
                  aria-label={showNewPw ? "Hide new password" : "Show new password"}
                >
                  {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {newPassword && (
                <div className="space-y-2 mt-2">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 grid grid-cols-4 gap-1.5">
                      {[1, 2, 3, 4].map((b) => (
                        <div
                          key={b}
                          className={`h-1.5 rounded-full ${b <= strength.bars ? "bg-[#1B6B46]" : "bg-[#E6E2D8]"
                            }`}
                        />
                      ))}
                    </div>
                    <span className={`text-[11px] font-semibold ${strength.color}`}>
                      {strength.label}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-2 gap-y-1 pt-0.5">
                    {[
                      { ok: pwChecks.length, label: "8+ characters" },
                      { ok: pwChecks.upper, label: "Uppercase (A-Z)" },
                      { ok: pwChecks.lower, label: "Lowercase (a-z)" },
                      { ok: pwChecks.number, label: "Number (0-9)" },
                      { ok: pwChecks.symbol, label: "Special (!@#$)" },
                    ].map((rule) => (
                      <div
                        key={rule.label}
                        className={`flex items-center gap-1.5 text-[11px] font-medium ${rule.ok ? "text-[#1B6B46]" : "text-[#6E756F]"
                          }`}
                      >
                        <CheckCircleIcon
                          className={`w-3.5 h-3.5 shrink-0 ${rule.ok ? "text-[#1B6B46]" : "text-[#D1CDC4]"
                            }`}
                        />
                        <span>{rule.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E756F] block mb-1.5">
                CONFIRM NEW PASSWORD
              </label>
              <div className="relative">
                <input
                  type={showConfirmPw ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full h-11 rounded-[16px] bg-[#F2EFE9] border border-[#E6E2D8] px-3.5 pr-10 text-[14px] text-[#103725] focus:outline-none focus:border-[#0F3D27]"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6E756F] cursor-pointer"
                  aria-label={showConfirmPw ? "Hide confirm password" : "Show confirm password"}
                >
                  {showConfirmPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {passwordsMatch && (
                <div className="flex items-center gap-1.5 mt-2 text-[12px] font-semibold text-[#1B6B46]">
                  <CheckCircleIcon className="w-3.5 h-3.5" />
                  <span>Passwords match</span>
                </div>
              )}
              {passwordsMismatch && (
                <p className="mt-2 text-[12px] font-semibold text-[#C62828]">
                  Passwords do not match.
                </p>
              )}
            </div>

            <button
              type="button"
              disabled={!canSubmitPassword}
              onClick={handleChangePassword}
              className="w-full h-12 rounded-full bg-[#0F3D27] hover:bg-[#164830] text-white text-[14.5px] font-bold cursor-pointer active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {updatingPw ? "Updating..." : "Update Password"}
            </button>
          </section>

          {/* Card 3: ACTIVE SESSIONS */}
          <section className="rounded-[24px] bg-white border border-[#EAE6DF] p-5 space-y-4 shadow-[0_2px_10px_rgba(15,61,39,0.03)]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#1B6B46]">
                ACTIVE SESSIONS
              </span>
              <span className="text-[11px] font-semibold text-[#6E756F]">
                {activeSessions.length || 1} active
              </span>
            </div>

            {loadingSessions ? (
              <div className="space-y-2.5 animate-pulse">
                <div className="h-12 rounded-[14px] bg-[#F2EFE9]" />
              </div>
            ) : activeSessions.length > 0 ? (
              <div className="divide-y divide-[#F0EDE6]">
                {activeSessions.map((sess) => (
                  <div key={sess.id} className="py-3 first:pt-0 last:pb-0 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-[14px] bg-[#C3F452] flex items-center justify-center text-[#0F3D27] shrink-0">
                      <DevicePhoneMobileIcon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-bold text-[#103725] truncate">
                        {sess.deviceName || "Openclub Golf Mobile"}
                      </p>
                      <div className="flex items-center gap-1.5 mt-0.5 text-[12px] text-[#6E756F]">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${sess.isCurrent ? "bg-[#009A60]" : "bg-[#94A3B8]"
                            }`}
                        />
                        <span className="truncate">
                          {sess.isCurrent ? "Active now" : "Signed in"}
                          {sess.location ? ` · ${sess.location}` : ""}
                        </span>
                      </div>
                    </div>
                    {sess.isCurrent ? (
                      <span className="text-[11px] font-semibold text-[#1B6B46] bg-[#E7F2D7] px-2.5 py-1 rounded-full shrink-0">
                        This device
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={revokingSessionId === sess.id}
                        onClick={() => void handleRevokeSession(sess.id)}
                        className="px-3 py-1 rounded-full border border-[#C62828]/40 text-[#C62828] text-[11.5px] font-semibold cursor-pointer hover:bg-[#FBE7E7]/50 shrink-0 disabled:opacity-50"
                      >
                        {revokingSessionId === sess.id ? "..." : "Revoke"}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-[14px] bg-[#C3F452] flex items-center justify-center text-[#0F3D27] shrink-0">
                  <DevicePhoneMobileIcon className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-bold text-[#103725]">Openclub Golf Mobile</p>
                  <div className="flex items-center gap-1.5 mt-0.5 text-[12px] text-[#6E756F]">
                    <span className="w-2 h-2 rounded-full bg-[#009A60]" />
                    <span>Active now · {authenticatedPlayer?.city || "Lagos"}</span>
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-[#1B6B46] bg-[#E7F2D7] px-2.5 py-1 rounded-full shrink-0">
                  This device
                </span>
              </div>
            )}

            <div className="pt-2 border-t border-[#F0EDE6]">
              <button
                type="button"
                disabled={loggingOutAll}
                onClick={handleLogoutAll}
                className="w-full h-11 rounded-full border border-[#0F3D27] text-[#0F3D27] text-[13.5px] font-semibold cursor-pointer hover:bg-[#0F3D27]/5 transition-colors disabled:opacity-60"
              >
                {loggingOutAll ? "Signing out..." : "Sign Out of All Other Devices"}
              </button>
            </div>
          </section>
        </div>
      </div>
    );
  }

  // ── SCREEN 5: PRIVACY & VISIBILITY ──
  if (activeSubPage === "privacy") {
    const renderSwitch = (checked: boolean) => (
      <div
        role="switch"
        aria-checked={checked}
        className={`w-12 h-7 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${checked ? "bg-[#0F3D27] justify-end" : "bg-[#D6D2C9] justify-start"
          }`}
      >
        <span className={`w-6 h-6 rounded-full shadow-xs ${checked ? "bg-[#C3F452]" : "bg-white"}`} />
      </div>
    );

    return (
      <div className="absolute inset-0 z-40 bg-[#F4F2EC] text-[#103725] flex flex-col overflow-hidden">
        {renderHeader("PREFERENCES & SECURITY", "Privacy & Visibility")}

        <div className="flex-1 overflow-y-auto px-5 pb-8 space-y-5 scrollbar-hide">
          {/* Card 1: PROFILE & SCORECARD PRIVACY */}
          <section className="rounded-[24px] bg-white border border-[#EAE6DF] p-5 space-y-4 shadow-[0_2px_10px_rgba(15,61,39,0.03)]">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#1B6B46] block">
              PROFILE &amp; SCORECARD PRIVACY
            </span>

            <div>
              <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E756F] block mb-2">
                WHO CAN VIEW LIVE SCORECARD
              </label>
              <div className="p-1 rounded-full bg-[#F2EFE9] grid grid-cols-3 gap-1">
                {(
                  [
                    { id: "FRIENDS", label: "Friends" },
                    { id: "CLUB", label: "Club" },
                    { id: "PRIVATE", label: "Private" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      void onUpdatePrefs(
                        {
                          liveScorecardVisibility: opt.id,
                          shareLiveScorecard: opt.id !== "PRIVATE",
                        },
                        true,
                      )
                    }
                    className={`py-2 rounded-full text-[12.5px] font-semibold cursor-pointer transition-all ${(prefs.liveScorecardVisibility || "FRIENDS") === opt.id
                      ? "bg-[#0F3D27] text-white shadow-2xs"
                      : "text-[#6E756F]"
                      }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-[#F0EDE6]">
              <button
                type="button"
                onClick={() =>
                  void onUpdatePrefs({ allowFriendRequests: !prefs.allowFriendRequests }, true)
                }
                className="w-full py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer"
              >
                <div>
                  <p className="text-[14px] font-bold text-[#103725]">Allow Friend Requests</p>
                  <p className="text-[12px] text-[#6E756F] mt-0.5">Golfers can send you requests</p>
                </div>
                {renderSwitch(prefs.allowFriendRequests)}
              </button>

              <button
                type="button"
                onClick={() =>
                  void onUpdatePrefs(
                    { showHandicapOnProfile: !(prefs.showHandicapOnProfile ?? true) },
                    true,
                  )
                }
                className="w-full pt-3.5 flex items-center justify-between gap-3 text-left cursor-pointer"
              >
                <div>
                  <p className="text-[14px] font-bold text-[#103725]">
                    Show Handicap on Public Profile
                  </p>
                  <p className="text-[12px] text-[#6E756F] mt-0.5">Display your WHS index</p>
                </div>
                {renderSwitch(prefs.showHandicapOnProfile ?? true)}
              </button>
            </div>
          </section>

          {/* Card 2: NOTIFICATION CHANNELS */}
          <section className="rounded-[24px] bg-white border border-[#EAE6DF] p-5 space-y-2 shadow-[0_2px_10px_rgba(15,61,39,0.03)]">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#1B6B46] block mb-2">
              NOTIFICATION CHANNELS
            </span>
            <div className="divide-y divide-[#F0EDE6]">
              {[
                {
                  key: "notifyTournaments" as const,
                  icon: TrophyIcon,
                  title: "Tournament & Tee-Time Alerts",
                  sub: "Starts, pairings, results",
                  val: prefs.notifyTournaments ?? true,
                },
                {
                  key: "notifySocial" as const,
                  icon: UsersIcon,
                  title: "Friend Requests & Messages",
                  sub: "Social activity",
                  val: prefs.notifySocial ?? true,
                },
                {
                  key: "notifyMiniTours" as const,
                  icon: BellIcon,
                  title: "Mini-Tournament Lobby Updates",
                  sub: "Join codes & lobby changes",
                  val: prefs.notifyMiniTours ?? true,
                },
              ].map((item) => {
                const IconComp = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => void onUpdatePrefs({ [item.key]: !item.val }, true)}
                    className="w-full py-3.5 first:pt-1 last:pb-1 flex items-center gap-3 text-left cursor-pointer"
                  >
                    <div className="w-10 h-10 rounded-[14px] bg-[#C3F452] flex items-center justify-center text-[#0F3D27] shrink-0">
                      <IconComp className="w-4.5 h-4.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-bold text-[#103725] truncate">{item.title}</p>
                      <p className="text-[12px] text-[#6E756F] truncate mt-0.5">{item.sub}</p>
                    </div>
                    {renderSwitch(item.val)}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Card 3: BLOCKED GOLFERS */}
          <section className="rounded-[24px] bg-white border border-[#EAE6DF] p-5 space-y-3 shadow-[0_2px_10px_rgba(15,61,39,0.03)]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#1B6B46]">
                BLOCKED GOLFERS
              </span>
              <span className="w-6 h-6 rounded-full bg-[#F2EFE9] text-[#103725] text-[11px] font-bold flex items-center justify-center">
                {blockedUsers.length}
              </span>
            </div>

            {blockedUsers.length > 0 ? (
              <div className="divide-y divide-[#F0EDE6]">
                {blockedUsers.map((u) => (
                  <div key={u.id} className="py-3 first:pt-1 last:pb-1 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#0F3D27] text-white text-[12px] font-bold flex items-center justify-center overflow-hidden shrink-0">
                      {u.avatar ? (
                        <SmartImage src={u.avatar} alt={u.name} className="w-full h-full object-cover" />
                      ) : (
                        <span>{getTwoInitials(u.name)}</span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-bold text-[#103725] truncate">{u.name}</p>
                      <p className="text-[12px] text-[#6E756F]">
                        HCP {formatHandicap(u.hcp ?? 0, "0.0")}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
                          const token =
                            (typeof getInMemoryMobileToken === "function" ? getInMemoryMobileToken() : null) ||
                            (typeof window !== "undefined" ? localStorage.getItem("token") : null);
                          const headers: Record<string, string> = {};
                          if (token) headers.Authorization = `Bearer ${token}`;
                          const res = await fetch(`${backendBase}/friends/block/${encodeURIComponent(u.id)}`, {
                            method: "DELETE",
                            credentials: "include",
                            headers,
                          });
                          if (!res.ok) throw new Error("Failed to unblock");
                          setBlockedUsers((prev) => prev.filter((x) => x.id !== u.id));
                          showToast?.(`Unblocked ${u.name}`, "success", "UNBLOCKED");
                        } catch {
                          showToast?.("Could not unblock golfer right now.", "error", "ERROR");
                        }
                      }}
                      className="px-3.5 py-1.5 rounded-full bg-[#F2EFE9] text-[#103725] text-[12px] font-semibold cursor-pointer"
                    >
                      Unblock
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[13px] text-[#6E756F] py-1">You haven&apos;t blocked any golfers.</p>
            )}
          </section>
        </div>
      </div>
    );
  }

  // ── SCREEN 6: HELP & SUPPORT (plus Legal view) ──
  if (activeSubPage === "help" || activeSubPage === "legal") {
    return (
      <div className="absolute inset-0 z-40 bg-[#F4F2EC] text-[#103725] flex flex-col overflow-hidden">
        {renderHeader(
          "SUPPORT & LEGAL",
          activeSubPage === "help" ? "Help & Support" : "Terms & Privacy Policy",
        )}

        <div className="flex-1 overflow-y-auto px-5 pb-8 space-y-5 scrollbar-hide">
          {activeSubPage === "help" ? (
            <>
              {/* Hero Support Card */}
              <section className="rounded-[24px] bg-[#0F3D27] text-white p-5 space-y-4 shadow-[0_12px_28px_rgba(15,61,39,0.18)]">
                <div className="w-11 h-11 rounded-[14px] bg-[#C3F452] flex items-center justify-center text-[#0F3D27]">
                  <Headphones className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#C3F452] block">
                    CLUBHOUSE SUPPORT
                  </span>
                  <h2 className="font-serif text-[23px] font-bold text-white leading-tight mt-1">
                    We&apos;re here to help you play.
                  </h2>
                  <p className="text-[12.5px] text-white/70 mt-1">
                    Replies within one working day.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <a
                    href="mailto:support@openclubos.com?subject=Openclub Golf%20Mobile%20Support"
                    className="h-11 rounded-full bg-[#C3F452] text-[#0F3D27] text-[13px] font-bold flex items-center justify-center gap-1.5 no-underline"
                  >
                    <EnvelopeIcon className="w-4 h-4" />
                    <span>Email Support</span>
                  </a>
                  <a
                    href="mailto:support@openclubos.com?subject=Issue%20Report%20-%20Openclub Golf"
                    className="h-11 rounded-full bg-white/10 border border-white/20 text-white text-[13px] font-semibold flex items-center justify-center gap-1.5 no-underline"
                  >
                    <FlagIcon className="w-4 h-4" />
                    <span>Report an Issue</span>
                  </a>
                </div>
              </section>

              {/* FAQ Accordion Card */}
              <section className="rounded-[24px] bg-white border border-[#EAE6DF] p-5 shadow-[0_2px_10px_rgba(15,61,39,0.03)]">
                <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#1B6B46] block mb-2">
                  FREQUENTLY ASKED
                </span>
                <div className="divide-y divide-[#F0EDE6]">
                  {FAQ_ITEMS.map((item, idx) => {
                    const expanded = openFaqIdx === idx;
                    return (
                      <div key={item.q} className="py-3.5 first:pt-1 last:pb-1">
                        <button
                          type="button"
                          onClick={() => setOpenFaqIdx(expanded ? -1 : idx)}
                          className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
                        >
                          <span className="text-[14px] font-bold text-[#103725] leading-snug">
                            {item.q}
                          </span>
                          {expanded ? (
                            <ChevronUp className="w-4 h-4 text-[#1B6B46] shrink-0" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-[#6E756F] shrink-0" />
                          )}
                        </button>
                        {expanded && (
                          <p className="text-[13px] text-[#6E756F] leading-relaxed mt-2">
                            {item.a}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Legal & Danger Links */}
              <section className="rounded-[24px] bg-white border border-[#EAE6DF] overflow-hidden divide-y divide-[#F0EDE6] shadow-[0_2px_10px_rgba(15,61,39,0.03)]">
                <button
                  type="button"
                  onClick={() => onNavigateSubPage("legal")}
                  className="w-full px-4 py-4 flex items-center gap-3.5 text-left cursor-pointer hover:bg-[#F4F2EC]/50"
                >
                  <div className="w-10 h-10 rounded-[14px] bg-[#C3F452] flex items-center justify-center text-[#0F3D27] shrink-0">
                    <DocumentTextIcon className="w-4.5 h-4.5" />
                  </div>
                  <span className="flex-1 text-[14.5px] font-bold text-[#103725]">
                    Terms &amp; Privacy Policy
                  </span>
                  <ChevronLeft className="w-4 h-4 rotate-180 text-[#6E756F]" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateSubPage("delete-account")}
                  className="w-full px-4 py-4 flex items-center gap-3.5 text-left cursor-pointer hover:bg-[#FBE7E7]/40"
                >
                  <div className="w-10 h-10 rounded-[14px] bg-[#FBE7E7] flex items-center justify-center text-[#C62828] shrink-0">
                    <TrashIcon className="w-4.5 h-4.5" />
                  </div>
                  <span className="flex-1 text-[14.5px] font-bold text-[#C62828]">
                    Delete Account
                  </span>
                  <ChevronLeft className="w-4 h-4 rotate-180 text-[#C62828]" />
                </button>
              </section>
            </>
          ) : (
            <section className="rounded-[24px] bg-white border border-[#EAE6DF] p-5 space-y-4 text-[13.5px] text-[#6E756F] leading-relaxed">
              <h2 className="font-serif text-[20px] font-bold text-[#0F3D27]">
                Openclub Golf Terms &amp; Privacy
              </h2>
              <p>
                Openclub Golf stores your golf profile, tournament entries, WHS handicap history, and Pro coaching bookings securely in PostgreSQL. Your private contact details (email, phone, residential address) are never shared with other players.
              </p>
              <p>
                Your public golf identity (name, club affiliation, WHS handicap index, and attested tournament scores) is visible to club organizers and accepted golf friends according to your Privacy &amp; Visibility settings.
              </p>
              <p>
                You may update your details or permanently delete your account at any time directly from Profile → Delete Account.
              </p>
            </section>
          )}
        </div>
      </div>
    );
  }

  // ── SCREEN 8: APPLY FOR COACHING MODE (PROS ONLY → DROPS TO SUPER ADMIN ONLY) ──
  if (activeSubPage === "apply-coaching") {
    const SPECIALTY_CHIPS = [
      "Swing Mechanics",
      "Short Game",
      "Putting",
      "Course Management",
      "Junior Coaching",
      "Mental Game",
    ];
    const isProAccount = Boolean(
      authenticatedPlayer?.isPro ||
      authenticatedPlayer?.isVerifiedPro ||
      String((authenticatedPlayer as any)?.classification || "").toUpperCase() === "PROFESSIONAL",
    );
    const existingApp = coachingAppStatus?.application;
    const isAlreadyVerified = Boolean(
      coachingAppStatus?.isVerifiedPro || authenticatedPlayer?.isVerifiedPro,
    );
    const isPendingReview = existingApp?.status === "PENDING";

    // Full club list with logos for Affiliated Golf Club dropdown
    const allClubsWithLogos = (() => {
      const byName = new Map<string, { name: string; location: string; logo?: string | null }>();
      if (Array.isArray(coursesList)) {
        for (const c of coursesList) {
          const name = String(c?.name || "").trim();
          if (!name) continue;
          const loc = [c.city, c.state || c.country].filter(Boolean).join(", ");
          byName.set(name.toLowerCase(), {
            name,
            location: loc || "Golf Club",
            logo: c.logoUrl || c.clubLogo || c.logo || null,
          });
        }
      }
      if (Array.isArray(allAvailableHostClubs)) {
        for (const raw of allAvailableHostClubs) {
          const name = String(raw || "").trim();
          if (!name || byName.has(name.toLowerCase())) continue;
          byName.set(name.toLowerCase(), { name, location: "Golf Club", logo: null });
        }
      }
      const list = Array.from(byName.values()).sort((a, b) => a.name.localeCompare(b.name));
      const q = appClubSearch.trim().toLowerCase();
      if (!q) return list;
      return list.filter(
        (c) => c.name.toLowerCase().includes(q) || c.location.toLowerCase().includes(q),
      );
    })();
    const selectedClubObj = allClubsWithLogos.find(
      (c) => c.name.toLowerCase() === appClubName.trim().toLowerCase(),
    );

    const rawProfilePic = authenticatedPlayer?.profilePhoto || authenticatedPlayer?.avatar || "";
    const hasProfilePhoto =
      typeof rawProfilePic === "string" &&
      (rawProfilePic.startsWith("/") || rawProfilePic.startsWith("http") || rawProfilePic.startsWith("data:"));

    const canSubmitCoachingApp =
      !submittingCoachingApp &&
      !uploadingDoc &&
      hasProfilePhoto &&
      Boolean(appClubName.trim()) &&
      Boolean(idDocUrl) &&
      Boolean(certDocUrl) &&
      appBio.trim().length >= 15;

    const compressDocImage = async (file: File): Promise<string> => {
      const rawDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Read error"));
        reader.readAsDataURL(file);
      });
      if (!file.type.startsWith("image/")) return rawDataUrl;
      return await new Promise<string>((resolve) => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 1600;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const scale = Math.min(maxDim / width, maxDim / height);
            width = Math.round(width * scale);
            height = Math.round(height * scale);
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx2d = canvas.getContext("2d");
          if (!ctx2d) {
            resolve(rawDataUrl);
            return;
          }
          ctx2d.drawImage(img, 0, 0, width, height);
          const webp = canvas.toDataURL("image/webp", 0.82);
          resolve(webp.startsWith("data:image/") ? webp : canvas.toDataURL("image/jpeg", 0.84));
        };
        img.onerror = () => resolve(rawDataUrl);
        img.src = rawDataUrl;
      });
    };

    const handleDocFile = async (
      e: React.ChangeEvent<HTMLInputElement>,
      kind: "id" | "cert",
    ) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;
      const isImage = file.type.startsWith("image/");
      if (!isImage && file.size > 20 * 1024 * 1024) {
        showToast?.("PDF document must be under 20MB.", "error", "PDF TOO LARGE");
        return;
      }
      if (isImage && file.size > 10 * 1024 * 1024) {
        showToast?.("Image must be under 10MB.", "error", "FILE TOO LARGE");
        return;
      }
      setUploadingDoc(true);
      try {
        const memToken = typeof ctx?.getInMemoryMobileToken === "function" ? ctx.getInMemoryMobileToken() : null;
        const uploaded = await uploadMediaFileToStorage(file, "documents", memToken);
        if (uploaded.storedExternally && uploaded.url) {
          if (kind === "id") {
            setIdDocUrl(uploaded.url);
            setIdDocName(file.name);
          } else {
            setCertDocUrl(uploaded.url);
            setCertDocName(file.name);
          }
          return;
        }
        if (!isImage && file.size > 2 * 1024 * 1024) {
          showToast?.(
            "PDF must be under 2MB until External Object Storage is configured.",
            "error",
            "PDF TOO LARGE",
          );
          return;
        }
        const optimized = await compressDocImage(file);
        if (kind === "id") {
          setIdDocUrl(optimized);
          setIdDocName(file.name);
        } else {
          setCertDocUrl(optimized);
          setCertDocName(file.name);
        }
      } catch (err: any) {
        showToast?.(err?.message || "Failed to process document. Please try again.", "error", "UPLOAD ERROR");
      } finally {
        setUploadingDoc(false);
      }
    };

    const handleSubmitApplication = async () => {
      if (!hasProfilePhoto) {
        showToast?.(
          "Please upload a profile picture in Edit Profile before applying.",
          "error",
          "PHOTO REQUIRED",
        );
        return;
      }
      if (!appClubName.trim()) {
        showToast?.("Please select your Affiliated Golf Club.", "error", "CLUB REQUIRED");
        return;
      }
      if (!idDocUrl) {
        showToast?.("Please upload a valid Means of Identification.", "error", "ID REQUIRED");
        return;
      }
      if (!certDocUrl) {
        showToast?.("Please upload your Golf Professional Certificate.", "error", "CERTIFICATE REQUIRED");
        return;
      }
      if (appBio.trim().length < 15) {
        showToast?.("Please write a short coaching bio (at least 15 characters).", "error", "BIO REQUIRED");
        return;
      }
      setSubmittingCoachingApp(true);
      try {
        const token =
          (typeof getInMemoryMobileToken === "function" ? getInMemoryMobileToken() : null) ||
          (typeof window !== "undefined" ? localStorage.getItem("token") : null);
        const created = await coachingApi.submitProApplication(
          {
            clubName: appClubName.trim(),
            proTourId: appTourId.trim() || undefined,
            specialties: appSpecialties,
            certifications: appCertifications.trim() || undefined,
            bio: appBio.trim(),
            idDocumentUrl: idDocUrl,
            idDocumentName: idDocName || "Means_of_Identification",
            proCertificateUrl: certDocUrl,
            proCertificateName: certDocName || "Golf_Professional_Certificate",
          },
          token,
        );
        setCoachingAppStatus({
          isVerifiedPro: false,
          application: created,
        });
        showToast?.(
          "Application & documents submitted for Openclub Golf verification.",
          "success",
          "APPLICATION SENT",
        );
      } catch (err: any) {
        showToast?.(err?.message || "Could not submit application.", "error", "ERROR");
      } finally {
        setSubmittingCoachingApp(false);
      }
    };

    return (
      <div className="absolute inset-0 z-40 bg-[#F4F2EC] text-[#103725] flex flex-col overflow-hidden">
        {renderHeader("SOCIAL & ACTIVITY", "Apply for Coaching Mode")}

        <div className="flex-1 overflow-y-auto px-5 pb-8 space-y-5 scrollbar-hide">
          {loadingCoachingApp ? (
            <div className="space-y-4 animate-pulse pt-1" aria-label="Loading coaching application">
              {/* Hero Card Skeleton */}
              <div className="rounded-[24px] bg-[#0F3D27]/90 p-5 space-y-3 shadow-[0_10px_24px_rgba(15,61,39,0.12)]">
                <div className="w-11 h-11 rounded-[14px] bg-[#C3F452]/35" />
                <div className="h-3 w-28 rounded-full bg-[#C3F452]/35" />
                <div className="h-6 w-52 rounded-lg bg-white/20" />
                <div className="space-y-1.5 pt-1">
                  <div className="h-3 w-full rounded-full bg-white/15" />
                  <div className="h-3 w-4/5 rounded-full bg-white/15" />
                </div>
              </div>

              {/* Form Fields Card Skeleton */}
              <div className="rounded-[24px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-5 space-y-4">
                <div className="h-3 w-36 rounded-full bg-[#0f3d2e]/12" />
                {[0, 1, 2].map((fieldIdx) => (
                  <div key={fieldIdx} className="space-y-2">
                    <div className="h-2.5 w-24 rounded-full bg-[#0f3d2e]/10" />
                    <div className="h-11 w-full rounded-xl bg-[#0f3d2e]/8" />
                  </div>
                ))}
                {/* Document Upload Tiles Skeleton */}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="h-24 rounded-2xl bg-[#0f3d2e]/8 border border-dashed border-[#0f3d2e]/12" />
                  <div className="h-24 rounded-2xl bg-[#0f3d2e]/8 border border-dashed border-[#0f3d2e]/12" />
                </div>
                <div className="h-12 w-full rounded-full bg-[#0f3d2e]/15 mt-2" />
              </div>
            </div>
          ) : isAlreadyVerified ? (
            <section className="rounded-[24px] bg-[#0F3D27] text-white p-6 space-y-4 shadow-[0_12px_28px_rgba(15,61,39,0.18)]">
              <div className="w-12 h-12 rounded-[16px] bg-[#C3F452] text-[#0F3D27] flex items-center justify-center">
                <AcademicCapIcon className="w-6 h-6" />
              </div>
              <div>
                <span className="font-sans text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#C3F452] block">
                  VERIFIED CLUB PRO
                </span>
                <h2 className="font-serif text-[22px] font-bold text-white leading-tight mt-1">
                  Coaching Mode Is Active
                </h2>
                <p className="text-[13px] text-white/75 mt-1.5 leading-relaxed">
                  Your Pro Coaching account has been verified and approved. Open Coaching Studio to manage lessons, availability, and payouts.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  switchScreen("pro-coaching");
                }}
                className="w-full h-12 rounded-full bg-[#C3F452] text-[#0F3D27] text-[14.5px] font-bold cursor-pointer active:scale-[0.98] transition-all"
              >
                Open Coaching Studio →
              </button>
            </section>
          ) : isPendingReview ? (
            <section className="rounded-[24px] bg-white border border-[#EAE6DF] p-6 space-y-4 shadow-[0_2px_10px_rgba(15,61,39,0.03)]">
              <div className="w-12 h-12 rounded-[16px] bg-[#C3F452] text-[#0F3D27] flex items-center justify-center">
                <ClockIcon className="w-6 h-6" />
              </div>
              <div>
                <span className="font-sans text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#1B6B46] block">
                  UNDER VERIFICATION
                </span>
                <h2 className="font-serif text-[22px] font-bold text-[#0F3D27] leading-tight mt-1">
                  Application Under Review
                </h2>
                <p className="text-[13px] text-[#6E756F] mt-1.5 leading-relaxed">
                  Your Pro Coaching application and verification documents are under review by the Openclub Golf verification team. You&apos;ll receive a notification once verified.
                </p>
              </div>
              <div className="rounded-[16px] bg-[#F4F2EC] p-4 space-y-2 text-[13px]">
                <div className="flex justify-between gap-2">
                  <span className="text-[#6E756F]">Affiliated Club</span>
                  <span className="font-semibold text-[#0F3D27] text-right">{existingApp.clubName || "—"}</span>
                </div>
                {existingApp.proTourId && (
                  <div className="flex justify-between gap-2">
                    <span className="text-[#6E756F]">PGA / Tour ID</span>
                    <span className="font-semibold text-[#0F3D27]">{existingApp.proTourId}</span>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <span className="text-[#6E756F]">Documents</span>
                  <span className="font-semibold text-[#1B6B46]">ID &amp; Pro Certificate Uploaded</span>
                </div>
              </div>
            </section>
          ) : (
            <>
              <section className="rounded-[24px] bg-[#0F3D27] text-white p-5 space-y-2.5 shadow-[0_10px_24px_rgba(15,61,39,0.16)]">
                <div className="w-11 h-11 rounded-[14px] bg-[#C3F452] text-[#0F3D27] flex items-center justify-center">
                  <AcademicCapIcon className="w-5.5 h-5.5" />
                </div>
                <h2 className="font-serif text-[21px] font-bold text-white leading-tight">
                  Become a Verified Club Pro
                </h2>
                <p className="text-[12.5px] text-white/75 leading-relaxed">
                  Submit your club affiliation and official credentials for Openclub Golf verification.
                </p>
                {!isProAccount && (
                  <p className="text-[12px] text-[#C3F452] font-medium leading-relaxed pt-0.5">
                    Once approved, your player division will automatically upgrade to Professional (PRO.).
                  </p>
                )}
              </section>

              {!hasProfilePhoto && (
                <div className="rounded-[20px] bg-amber-50 border border-amber-200 p-4 space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <ExclamationTriangleIcon className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-bold text-amber-900">
                        Profile Picture Required
                      </p>
                      <p className="text-[12px] text-amber-800/90 mt-0.5 leading-relaxed">
                        Players need to recognize their Pro before booking. Upload a clear profile photo to unlock your coaching application.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigateSubPage("edit-profile")}
                    className="w-full h-10 rounded-full bg-[#0F3D27] text-[#C3F452] text-[13px] font-bold cursor-pointer active:scale-[0.98] transition-all"
                  >
                    Upload Profile Photo →
                  </button>
                </div>
              )}

              {existingApp?.status === "REJECTED" && (
                <div className="rounded-[18px] bg-[#FBE7E7] border border-[#C62828]/30 p-4 text-[12.5px] text-[#C62828]">
                  <p className="font-bold">Previous application was not approved</p>
                  {existingApp.reviewNotes && <p className="mt-1">{existingApp.reviewNotes}</p>}
                  <p className="mt-1">You can update your credentials below and reapply.</p>
                </div>
              )}

              <section className="rounded-[24px] bg-white border border-[#EAE6DF] p-5 space-y-4 shadow-[0_2px_10px_rgba(15,61,39,0.03)]">
                <span className="font-sans text-[11px] font-bold uppercase tracking-[0.12em] text-[#1B6B46] block">
                  COACHING CREDENTIALS
                </span>

                {/* Affiliated Golf Club Dropdown with Club Logos */}
                <div className="relative">
                  <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E756F] block mb-1.5">
                    AFFILIATED GOLF CLUB *
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowClubDropdown((v) => !v)}
                    className="w-full min-h-[48px] rounded-[16px] bg-[#F2EFE9] border border-[#E6E2D8] px-3 py-2 flex items-center justify-between gap-2.5 text-left cursor-pointer focus:outline-none focus:border-[#0F3D27]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <div className="w-8 h-8 rounded-full bg-white border border-[#0F3D27]/12 overflow-hidden flex items-center justify-center shrink-0 p-1">
                        {selectedClubObj?.logo ? (
                          <SmartImage
                            src={selectedClubObj.logo}
                            alt={selectedClubObj.name}
                            className="w-full h-full object-contain"
                            fallback={
                              <span className="text-[11px] font-bold text-[#0F3D27]">
                                {getTwoInitials(selectedClubObj.name)}
                              </span>
                            }
                          />
                        ) : (
                          <FlagIcon className="w-3.5 h-3.5 text-[#1B6B46]" />
                        )}
                      </div>
                      <span
                        className={`text-[14px] truncate ${appClubName ? "font-semibold text-[#103725]" : "text-[#6E756F]"
                          }`}
                      >
                        {appClubName || "Select your affiliated golf club"}
                      </span>
                    </div>
                    {showClubDropdown ? (
                      <ChevronUp className="w-4 h-4 text-[#6E756F] shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#6E756F] shrink-0" />
                    )}
                  </button>

                  {showClubDropdown && (
                    <div className="mt-2 rounded-[18px] bg-white border border-[#E6E2D8] shadow-lg overflow-hidden">
                      <div className="p-2.5 border-b border-[#F0EDE6]">
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-[#6E756F] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={appClubSearch}
                            onChange={(e) => setAppClubSearch(e.target.value)}
                            placeholder="Search golf clubs..."
                            className="w-full h-9 pl-8 pr-3 rounded-full bg-[#F4F2EC] text-[13px] text-[#103725] focus:outline-none"
                          />
                        </div>
                      </div>
                      <div className="max-h-56 overflow-y-auto divide-y divide-[#F0EDE6]">
                        {allClubsWithLogos.length === 0 ? (
                          <p className="p-3.5 text-[12.5px] text-[#6E756F] text-center">
                            No matching clubs found.
                          </p>
                        ) : (
                          allClubsWithLogos.map((club) => {
                            const selected = club.name.toLowerCase() === appClubName.trim().toLowerCase();
                            return (
                              <button
                                key={club.name}
                                type="button"
                                onClick={() => {
                                  setAppClubName(club.name);
                                  setShowClubDropdown(false);
                                  setAppClubSearch("");
                                }}
                                className={`w-full px-3.5 py-2.5 flex items-center gap-3 text-left cursor-pointer transition-colors ${selected ? "bg-[#E7F2D7]/60" : "hover:bg-[#F4F2EC]/60"
                                  }`}
                              >
                                <div className="w-9 h-9 rounded-full bg-white border border-[#0F3D27]/12 overflow-hidden flex items-center justify-center shrink-0 p-1">
                                  {club.logo ? (
                                    <SmartImage
                                      src={club.logo}
                                      alt={club.name}
                                      className="w-full h-full object-contain"
                                      fallback={
                                        <span className="text-[11px] font-bold text-[#0F3D27]">
                                          {getTwoInitials(club.name)}
                                        </span>
                                      }
                                    />
                                  ) : (
                                    <span className="text-[11px] font-bold text-[#0F3D27]">
                                      {getTwoInitials(club.name)}
                                    </span>
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="text-[13.5px] font-semibold text-[#103725] truncate">
                                    {club.name}
                                  </p>
                                  <p className="text-[11.5px] text-[#6E756F] truncate">
                                    {club.location}
                                  </p>
                                </div>
                                {selected && <Check className="w-4 h-4 text-[#1B6B46] shrink-0" />}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E756F] block mb-1.5">
                    PGA / TOUR ID
                  </label>
                  <input
                    value={appTourId}
                    onChange={(e) => setAppTourId(e.target.value)}
                    placeholder="Optional PGA or Tour ID"
                    className="w-full h-11 rounded-[16px] bg-[#F2EFE9] border border-[#E6E2D8] px-3.5 text-[14px] text-[#103725] focus:outline-none focus:border-[#0F3D27]"
                  />
                </div>

                <div>
                  <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E756F] block mb-1.5">
                    CERTIFICATIONS
                  </label>
                  <input
                    value={appCertifications}
                    onChange={(e) => setAppCertifications(e.target.value)}
                    placeholder="e.g. PGA Class A, TPI Level 1"
                    className="w-full h-11 rounded-[16px] bg-[#F2EFE9] border border-[#E6E2D8] px-3.5 text-[14px] text-[#103725] focus:outline-none focus:border-[#0F3D27]"
                  />
                </div>

                <div>
                  <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E756F] block mb-2">
                    COACHING SPECIALTIES
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {SPECIALTY_CHIPS.map((chip) => {
                      const active = appSpecialties.includes(chip);
                      return (
                        <button
                          key={chip}
                          type="button"
                          onClick={() =>
                            setAppSpecialties((prev) =>
                              prev.includes(chip)
                                ? prev.filter((x) => x !== chip)
                                : [...prev, chip],
                            )
                          }
                          className={`px-3 py-1.5 rounded-full text-[12px] font-semibold transition-all cursor-pointer ${active
                            ? "bg-[#0F3D27] text-white"
                            : "bg-[#F2EFE9] text-[#6E756F] border border-[#E6E2D8]"
                            }`}
                        >
                          {chip}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E756F] block mb-1.5">
                    COACHING BIO &amp; BACKGROUND *
                  </label>
                  <textarea
                    rows={3}
                    value={appBio}
                    onChange={(e) => setAppBio(e.target.value)}
                    placeholder="Tell players about your coaching philosophy, tournament experience, and teaching focus..."
                    className="w-full rounded-[16px] bg-[#F2EFE9] border border-[#E6E2D8] px-3.5 py-2.5 text-[14px] text-[#103725] focus:outline-none focus:border-[#0F3D27] resize-none"
                  />
                </div>
              </section>

              {/* Verification Documents Card */}
              <section className="rounded-[24px] bg-white border border-[#EAE6DF] p-5 space-y-4 shadow-[0_2px_10px_rgba(15,61,39,0.03)]">
                <span className="font-sans text-[11px] font-bold uppercase tracking-[0.12em] text-[#1B6B46] block">
                  VERIFICATION DOCUMENTS
                </span>

                {/* 1. Means of Identification */}
                <div>
                  <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E756F] block mb-1.5">
                    MEANS OF IDENTIFICATION *
                  </label>
                  <input
                    ref={idDocInputRef}
                    type="file"
                    accept="image/*,application/pdf"
                    className="hidden"
                    onChange={(e) => handleDocFile(e, "id")}
                  />
                  {idDocUrl ? (
                    <div className="rounded-[16px] bg-[#F4F2EC] border border-[#1B6B46]/30 p-3 flex items-center gap-3">
                      <div className="w-12 h-12 rounded-[12px] bg-white border border-[#E6E2D8] overflow-hidden flex items-center justify-center shrink-0">
                        {idDocUrl.startsWith("data:image/") ? (
                          <img src={resolveMediaUrl(idDocUrl)} alt="ID preview" className="w-full h-full object-cover" />
                        ) : (
                          <DocumentTextIcon className="w-6 h-6 text-[#0F3D27]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-bold text-[#0F3D27] truncate">{idDocName || "ID Uploaded"}</p>
                        <p className="text-[11px] text-[#1B6B46] font-medium">Ready for verification</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => idDocInputRef.current?.click()}
                        className="px-2.5 py-1 rounded-full bg-white border border-[#E6E2D8] text-[11.5px] font-semibold text-[#0F3D27] cursor-pointer shrink-0"
                      >
                        Replace
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => idDocInputRef.current?.click()}
                      className="w-full rounded-[16px] border-[1.5px] border-dashed border-[#0F3D27]/25 bg-[#F4F2EC]/70 hover:bg-[#F4F2EC] px-4 py-4 flex items-center gap-3 text-left cursor-pointer transition-colors"
                    >
                      <div className="w-10 h-10 rounded-[12px] bg-[#C3F452] text-[#0F3D27] flex items-center justify-center shrink-0">
                        <DocumentTextIcon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13.5px] font-bold text-[#0F3D27]">Upload Means of Identification</p>
                        <p className="text-[11.5px] text-[#6E756F] mt-0.5">Passport, National ID or Driver&apos;s License (JPG, PNG, PDF · Max 5MB)</p>
                      </div>
                    </button>
                  )}
                </div>

                {/* 2. Golf Professional Certificate */}
                <div>
                  <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E756F] block mb-1.5">
                    GOLF PROFESSIONAL CERTIFICATE *
                  </label>
                  <input
                    ref={certDocInputRef}
                    type="file"
                    accept="image/*,application/pdf"
                    className="hidden"
                    onChange={(e) => handleDocFile(e, "cert")}
                  />
                  {certDocUrl ? (
                    <div className="rounded-[16px] bg-[#F4F2EC] border border-[#1B6B46]/30 p-3 flex items-center gap-3">
                      <div className="w-12 h-12 rounded-[12px] bg-white border border-[#E6E2D8] overflow-hidden flex items-center justify-center shrink-0">
                        {certDocUrl.startsWith("data:image/") ? (
                          <img src={resolveMediaUrl(certDocUrl)} alt="Certificate preview" className="w-full h-full object-cover" />
                        ) : (
                          <DocumentTextIcon className="w-6 h-6 text-[#0F3D27]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-bold text-[#0F3D27] truncate">{certDocName || "Certificate Uploaded"}</p>
                        <p className="text-[11px] text-[#1B6B46] font-medium">Ready for verification</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => certDocInputRef.current?.click()}
                        className="px-2.5 py-1 rounded-full bg-white border border-[#E6E2D8] text-[11.5px] font-semibold text-[#0F3D27] cursor-pointer shrink-0"
                      >
                        Replace
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => certDocInputRef.current?.click()}
                      className="w-full rounded-[16px] border-[1.5px] border-dashed border-[#0F3D27]/25 bg-[#F4F2EC]/70 hover:bg-[#F4F2EC] px-4 py-4 flex items-center gap-3 text-left cursor-pointer transition-colors"
                    >
                      <div className="w-10 h-10 rounded-[12px] bg-[#C3F452] text-[#0F3D27] flex items-center justify-center shrink-0">
                        <AcademicCapIcon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13.5px] font-bold text-[#0F3D27]">Upload Golf Professional Certificate</p>
                        <p className="text-[11.5px] text-[#6E756F] mt-0.5">PGA / Tour Pro Certificate (JPG, PNG, PDF · Max 5MB)</p>
                      </div>
                    </button>
                  )}
                </div>
              </section>
            </>
          )}
        </div>

        {isProAccount && !loadingCoachingApp && !isAlreadyVerified && !isPendingReview && (
          <footer className="px-5 py-3.5 bg-[#F4F2EC]/95 backdrop-blur-md border-t border-[#E5E1D8] shrink-0">
            <button
              type="button"
              disabled={!canSubmitCoachingApp}
              onClick={handleSubmitApplication}
              className="w-full h-[52px] rounded-full bg-[#0F3D27] hover:bg-[#164830] text-white text-[15px] font-bold cursor-pointer active:scale-[0.98] transition-all disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {submittingCoachingApp ? "Submitting Application..." : uploadingDoc ? (
                <span className="inline-flex items-center justify-center gap-2">
                  <span className="w-4 h-4 rounded-full border-2 border-white/80 border-t-transparent animate-spin" />
                  Uploading document...
                </span>
              ) : "Submit Application"}
            </button>
          </footer>
        )}
      </div>
    );
  }

  // ── SCREEN 7: DELETE ACCOUNT ──
  if (activeSubPage === "delete-account") {
    const canDelete = deleteConfirmText.trim().toUpperCase() === "DELETE";
    const handleConfirmDelete = async () => {
      if (!canDelete || deletingAccount) return;
      setDeletingAccount(true);
      try {
        const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
        const token =
          (typeof getInMemoryMobileToken === "function" ? getInMemoryMobileToken() : null) ||
          (typeof window !== "undefined" ? localStorage.getItem("token") : null);
        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch(`${backendBase}/members/me`, {
          method: "DELETE",
          credentials: "include",
          headers,
        });
        if (!res.ok) throw new Error("Could not delete account right now.");
        showToast?.("Your account has been permanently deleted.", "info", "ACCOUNT DELETED");
        onClose();
        if (typeof handleLogout === "function") void handleLogout();
        else switchScreen("login");
      } catch (err: any) {
        showToast?.(err?.message || "Account deletion failed", "error", "ERROR");
      } finally {
        setDeletingAccount(false);
      }
    };

    return (
      <div className="absolute inset-0 z-40 bg-[#F4F2EC] text-[#103725] flex flex-col overflow-hidden">
        {renderHeader("SUPPORT & LEGAL", "Delete Account")}

        <div className="flex-1 overflow-y-auto px-5 pb-8 space-y-5 scrollbar-hide">
          {/* Centered Hero Warning */}
          <div className="flex flex-col items-center text-center pt-2">
            <div className="w-[72px] h-[72px] rounded-[22px] bg-[#FBE7E7] flex items-center justify-center text-[#C62828] mb-3.5">
              <TrashIcon className="w-8 h-8" />
            </div>
            <h2 className="font-serif text-[24px] font-bold text-[#0F3D27] leading-tight">
              Delete Your Account?
            </h2>
            <p className="text-[13px] text-[#6E756F] mt-1.5">
              This action is permanent and cannot be undone.
            </p>
          </div>

          {/* Card 1: WHAT HAPPENS */}
          <section className="rounded-[24px] bg-white border border-[#EAE6DF] p-5 space-y-2 shadow-[0_2px_10px_rgba(15,61,39,0.03)]">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#C62828] block mb-2">
              WHAT HAPPENS
            </span>
            <div className="divide-y divide-[#F0EDE6] text-[13.5px] text-[#103725]">
              <div className="py-3 first:pt-1 flex items-start gap-3">
                <LockClosedIcon className="w-4 h-4 text-[#C62828] shrink-0 mt-0.5" />
                <span>
                  Your login is <strong className="font-bold">disabled immediately</strong>.
                </span>
              </div>
              <div className="py-3 flex items-start gap-3">
                <UserX className="w-4 h-4 text-[#C62828] shrink-0 mt-0.5" />
                <span>
                  Personal details and push tokens are <strong className="font-bold">removed</strong>.
                </span>
              </div>
              <div className="py-3 last:pb-1 flex items-start gap-3">
                <Award className="w-4 h-4 text-[#C62828] shrink-0 mt-0.5" />
                <span>
                  Historical attested tournament leaderboards are{" "}
                  <strong className="font-bold">anonymized</strong>.
                </span>
              </div>
            </div>
          </section>

          {/* Card 2: TYPE DELETE TO CONFIRM */}
          <section className="rounded-[24px] bg-white border border-[#EAE6DF] p-5 space-y-2.5 shadow-[0_2px_10px_rgba(15,61,39,0.03)]">
            <label className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#6E756F] block">
              TYPE DELETE TO CONFIRM
            </label>
            <input
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="DELETE"
              className="w-full h-12 rounded-[16px] bg-[#F2EFE9] border border-[#E6E2D8] px-4 text-[15px] font-bold uppercase tracking-[0.16em] text-[#103725] placeholder:text-[#6E756F]/50 focus:outline-none focus:border-[#C62828]"
            />
          </section>
        </div>

        <footer className="px-5 py-3.5 bg-[#F4F2EC]/95 backdrop-blur-md border-t border-[#E5E1D8] grid grid-cols-2 gap-3 shrink-0">
          <button
            type="button"
            disabled={deletingAccount}
            onClick={onClose}
            className="h-12 rounded-full bg-[#EDEAE2] text-[#103725] text-[14px] font-bold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canDelete || deletingAccount}
            onClick={handleConfirmDelete}
            className={`h-12 rounded-full text-white text-[14px] font-bold transition-all ${canDelete
              ? "bg-[#C62828] hover:bg-[#B71C1C] cursor-pointer"
              : "bg-[#E5A5A5] cursor-not-allowed"
              }`}
          >
            {deletingAccount ? "Deleting..." : "Delete Permanently"}
          </button>
        </footer>
      </div>
    );
  }

  return null;
}
