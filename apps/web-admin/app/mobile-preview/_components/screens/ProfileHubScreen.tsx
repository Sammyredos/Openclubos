"use client";

import React, { useState, useEffect } from "react";
import { QrCode, Share2, ChevronRight, Search, X } from "lucide-react";
import {
  CameraIcon,
  PencilIcon,
  EyeIcon,
  UserIcon,
  FlagIcon,
  ArrowTrendingUpIcon,
  AdjustmentsHorizontalIcon,
  GlobeAltIcon,
  UsersIcon,
  CalendarDaysIcon,
  BookmarkIcon,
  AcademicCapIcon,
  BellIcon,
  ShieldCheckIcon,
  LockClosedIcon,
  QuestionMarkCircleIcon,
  DocumentTextIcon,
  TrashIcon,
  ArrowRightOnRectangleIcon,
} from "@heroicons/react/24/solid";
import { formatHandicap, formatPlayerName } from "@/lib/utils";
import { SmartImage } from "@/components/ui/smart-image";
import {
  getTwoInitials,
  getAppOrigin,
  getUserInviteCode,
  nativeShare,
} from "../../_lib/helpers";
import { ProfileSubPages, type ProfileSubPageId } from "./ProfileSubPages";
import {
  SUPPORTED_CURRENCIES,
  SUPPORTED_LANGUAGES,
  normalizeLanguageCode,
  setActiveLanguage,
  useMobileI18n,
} from "../../_lib/i18n";
import { setActivePreferredCurrency } from "../../_lib/currency";

export const PLAYER_PREFS_STORAGE_KEY = "openclub_player_prefs_v1";

export interface PlayerPreferences {
  preferredTees: "Black" | "Blue" | "White" | "Yellow" | "Red";
  favouriteFormat: "Stroke Play" | "Stableford";
  defaultHolesMode?: "FULL_18" | "FRONT_9" | "BACK_9";
  distanceUnit?: "YARDS" | "METRES";
  preferredCurrency?: string;
  preferredLanguage?: string;
  liveScorecardVisibility?: "FRIENDS" | "CLUB" | "PRIVATE";
  notificationsEnabled: boolean;
  shareLiveScorecard: boolean;
  allowFriendRequests: boolean;
  showHandicapOnProfile?: boolean;
  notifyTournaments?: boolean;
  notifySocial?: boolean;
  notifyMiniTours?: boolean;
}

export const DEFAULT_PLAYER_PREFS: PlayerPreferences = {
  preferredTees: "Yellow",
  favouriteFormat: "Stroke Play",
  defaultHolesMode: "FULL_18",
  distanceUnit: "YARDS",
  preferredCurrency: "NGN",
  preferredLanguage: "en",
  liveScorecardVisibility: "FRIENDS",
  notificationsEnabled: true,
  shareLiveScorecard: true,
  allowFriendRequests: true,
  showHandicapOnProfile: true,
  notifyTournaments: true,
  notifySocial: true,
  notifyMiniTours: true,
};

export function loadPlayerPreferences(): PlayerPreferences {
  if (typeof window === "undefined") return DEFAULT_PLAYER_PREFS;
  try {
    const raw = localStorage.getItem(PLAYER_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PLAYER_PREFS;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_PLAYER_PREFS, ...parsed };
  } catch {
    return DEFAULT_PLAYER_PREFS;
  }
}

export function savePlayerPreferences(prefs: PlayerPreferences) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(PLAYER_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

export function ProfileHubScreen({ ctx }: { ctx: any }) {
  const {
    targetScreen,
    switchScreen,
    showToast,
    authenticatedPlayer,
    currentDisplayName,
    currentHandicap,
    currentInitials,
    incomingFriendRequests = [],
    bookmarkedTournaments = {},
    setTournamentFilter,
    setQrModalTab,
    setShowQrCodeModal,
    openPlayerProfile,
    renderBottomNav,
    handleLogout,
    getInMemoryMobileToken,
    syncPlayerProfile,
  } = ctx;

  const { t } = useMobileI18n();
  const [prefs, setPrefs] = useState<PlayerPreferences>(DEFAULT_PLAYER_PREFS);
  const [activeSubPage, setActiveSubPage] = useState<ProfileSubPageId>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSearch, setProfileSearch] = useState("");

  // Clear search query automatically whenever navigating away from or returning to Profile Hub
  useEffect(() => {
    setProfileSearch("");
  }, [targetScreen]);

  const openSubPageClean = (next: ProfileSubPageId) => {
    setProfileSearch("");
    setActiveSubPage(next);
  };

  const navigateScreenClean = (screen: string) => {
    setProfileSearch("");
    switchScreen(screen);
  };

  // Hydrate preferences from DB fields on authenticatedPlayer (with localStorage fallback)
  useEffect(() => {
    const local = loadPlayerPreferences();
    const ap: any = authenticatedPlayer;
    if (ap) {
      const dbFormat =
        String(ap.favouriteFormat || "").toUpperCase().includes("STROKE")
          ? "Stroke Play"
          : ap.favouriteFormat
            ? "Stableford"
            : local.favouriteFormat;
      const merged: PlayerPreferences = {
        ...local,
        preferredTees: (ap.preferredTees as any) || local.preferredTees,
        favouriteFormat: dbFormat,
        defaultHolesMode: (ap.defaultHolesMode as any) || local.defaultHolesMode,
        distanceUnit: (ap.distanceUnit as any) || local.distanceUnit,
        preferredCurrency: ap.preferredCurrency || local.preferredCurrency || "NGN",
        preferredLanguage: ap.preferredLanguage || local.preferredLanguage || "en",
        liveScorecardVisibility:
          (ap.liveScorecardVisibility as any) || local.liveScorecardVisibility,
        allowFriendRequests:
          typeof ap.allowFriendRequests === "boolean"
            ? ap.allowFriendRequests
            : local.allowFriendRequests,
        showHandicapOnProfile:
          typeof ap.showHandicapOnProfile === "boolean"
            ? ap.showHandicapOnProfile
            : local.showHandicapOnProfile,
        notifyTournaments:
          typeof ap.notifyTournaments === "boolean"
            ? ap.notifyTournaments
            : local.notifyTournaments,
        notifySocial:
          typeof ap.notifySocial === "boolean" ? ap.notifySocial : local.notifySocial,
        notifyMiniTours:
          typeof ap.notifyMiniTours === "boolean" ? ap.notifyMiniTours : local.notifyMiniTours,
        notificationsEnabled:
          typeof ap.notifyTournaments === "boolean"
            ? Boolean(ap.notifyTournaments || ap.notifySocial || ap.notifyMiniTours)
            : local.notificationsEnabled,
      };
      setPrefs(merged);
      savePlayerPreferences(merged);
      if (merged.preferredLanguage) {
        setActiveLanguage(merged.preferredLanguage);
      }
      if (merged.preferredCurrency) {
        setActivePreferredCurrency(merged.preferredCurrency);
      }
    } else {
      setPrefs(local);
      if (local.preferredLanguage) {
        setActiveLanguage(local.preferredLanguage);
      }
      if (local.preferredCurrency) {
        setActivePreferredCurrency(local.preferredCurrency);
      }
    }
  }, [targetScreen, authenticatedPlayer]);

  // Reset any open profile sub-page when navigating away from Profile Hub
  useEffect(() => {
    if (targetScreen !== "profile-hub" && activeSubPage !== null) {
      setActiveSubPage(null);
    }
  }, [targetScreen, activeSubPage]);

  if (targetScreen !== "profile-hub") return null;

  const displayName =
    currentDisplayName ||
    formatPlayerName(authenticatedPlayer?.name || "Golfer", authenticatedPlayer);
  const homeClub =
    authenticatedPlayer?.club &&
    !authenticatedPlayer.club.toLowerCase().includes("openclub")
      ? authenticatedPlayer.club
      : "Select Home Club";
  const email = authenticatedPlayer?.email || "";
  const avatarUrl = authenticatedPlayer?.avatar || authenticatedPlayer?.profilePhoto || null;
  const hcpText =
    authenticatedPlayer?.handicap !== undefined && authenticatedPlayer?.handicap !== null
      ? formatHandicap(authenticatedPlayer.handicap, "0.0")
      : currentHandicap || "0.0";
  const isVerifiedPro = Boolean(authenticatedPlayer?.isVerifiedPro);
  const isProAccount = Boolean(
    authenticatedPlayer?.isPro ||
      authenticatedPlayer?.isVerifiedPro ||
      String((authenticatedPlayer as any)?.classification || "").toUpperCase() === "PROFESSIONAL",
  );
  const pendingFriendCount = Array.isArray(incomingFriendRequests)
    ? incomingFriendRequests.length
    : 0;
  const savedTournamentsCount = Object.values(bookmarkedTournaments || {}).filter(Boolean).length;

  const qSearch = profileSearch.trim().toLowerCase();
  const matchesQuery = (...terms: string[]) => {
    if (!qSearch) return true;
    return terms.join(" ").toLowerCase().includes(qSearch);
  };

  const persistProfilePatch = async (
    payload: Record<string, any>,
    successMsg?: string,
  ): Promise<boolean> => {
    setSavingProfile(true);
    try {
      const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
      const token =
        (typeof getInMemoryMobileToken === "function" ? getInMemoryMobileToken() : null) ||
        (typeof window !== "undefined" ? localStorage.getItem("token") : null);
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(`${backendBase}/members/me`, {
        method: "PATCH",
        credentials: "include",
        headers,
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.message || "Could not update profile");
      }
      const updated = await res.json();
      syncPlayerProfile?.(updated);
      if (updated?.identityChangePending) {
        const labels: string[] = Array.isArray(updated.pendingChangeLabels)
          ? updated.pendingChangeLabels
          : [];
        const what = labels.length > 0 ? labels.join(" / ") : "profile";
        showToast?.(
          `Check your email to confirm your ${what} change. It will apply once you approve it.`,
          "info",
          "CONFIRM BY EMAIL",
        );
      } else if (successMsg) {
        showToast?.(successMsg, "success", "PROFILE UPDATED");
      }
      return true;
    } catch (err: any) {
      showToast?.(err?.message || "Failed to save changes", "error", "UPDATE FAILED");
      return false;
    } finally {
      setSavingProfile(false);
    }
  };

  const updatePrefs = async (patch: Partial<PlayerPreferences>, persistToDb = false) => {
    const prevSnapshot = prefs;
    if (patch.preferredLanguage !== undefined) {
      setActiveLanguage(patch.preferredLanguage);
    }
    if (patch.preferredCurrency !== undefined) {
      setActivePreferredCurrency(patch.preferredCurrency);
    }
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePlayerPreferences(next);
      return next;
    });
    if (persistToDb) {
      const dbPayload: Record<string, any> = {};
      if (patch.preferredTees !== undefined) dbPayload.preferredTees = patch.preferredTees;
      if (patch.favouriteFormat !== undefined) {
        dbPayload.favouriteFormat =
          patch.favouriteFormat === "Stroke Play" ? "STROKE_PLAY" : "STABLEFORD";
      }
      if (patch.defaultHolesMode !== undefined) dbPayload.defaultHolesMode = patch.defaultHolesMode;
      if (patch.distanceUnit !== undefined) dbPayload.distanceUnit = patch.distanceUnit;
      if (patch.preferredCurrency !== undefined) dbPayload.preferredCurrency = patch.preferredCurrency;
      if (patch.preferredLanguage !== undefined) dbPayload.preferredLanguage = patch.preferredLanguage;
      if (patch.liveScorecardVisibility !== undefined) {
        dbPayload.liveScorecardVisibility = patch.liveScorecardVisibility;
      }
      if (patch.allowFriendRequests !== undefined) {
        dbPayload.allowFriendRequests = patch.allowFriendRequests;
      }
      if (patch.showHandicapOnProfile !== undefined) {
        dbPayload.showHandicapOnProfile = patch.showHandicapOnProfile;
      }
      if (patch.notifyTournaments !== undefined) {
        dbPayload.notifyTournaments = patch.notifyTournaments;
      }
      if (patch.notifySocial !== undefined) dbPayload.notifySocial = patch.notifySocial;
      if (patch.notifyMiniTours !== undefined) dbPayload.notifyMiniTours = patch.notifyMiniTours;
      if (Object.keys(dbPayload).length > 0) {
        const ok = await persistProfilePatch(dbPayload);
        if (!ok) {
          setPrefs(prevSnapshot);
          savePlayerPreferences(prevSnapshot);
        }
      }
    }
  };

  const handleShareProfile = async () => {
    const code = getUserInviteCode(authenticatedPlayer);
    const shareUrl = `${getAppOrigin()}/invite/${code}`;
    if (typeof ctx?.openRichShare === "function") {
      ctx.openRichShare({
        eyebrow: "OPENCLUB GOLF GOLFER PROFILE",
        title: displayName,
        subtitle: homeClub,
        heroLabel: "HANDICAP INDEX",
        heroValue: String(hcpText),
        details: [
          { label: "Home Club", value: homeClub },
          { label: "Invite Code", value: code },
        ],
        shareText: `Connect with ${displayName} (${homeClub} · HCP ${hcpText}) on Openclub Golf!`,
        shareUrl,
        fileNameBase: `OpenclubGolf-Profile-${code}`,
      });
      return;
    }
    const res = await nativeShare({
      title: `${displayName} · Openclub Golf Profile`,
      text: `Connect with ${displayName} (${homeClub} · HCP ${hcpText}) on Openclub Golf!`,
      url: shareUrl,
      dialogTitle: "Share Your Golf Profile",
    });
    if (res === "shared") showToast?.("Profile shared!", "success", "SHARED");
    else if (res === "copied") showToast?.("Profile link copied to clipboard", "success", "COPIED");
  };

  const renderSettingRow = (opts: {
    icon: React.ReactNode;
    title: string;
    subtitle: string;
    onClick?: () => void;
    badgeCount?: number;
    danger?: boolean;
    rightSlot?: React.ReactNode;
  }) => (
    <button
      type="button"
      onClick={opts.onClick}
      className="w-full px-4 py-4 flex items-center gap-3.5 text-left hover:bg-[#F5F2EB]/60 active:bg-[#F5F2EB] transition-colors cursor-pointer"
    >
      <div className="w-[42px] h-[42px] rounded-[14px] bg-[#C4F255] flex items-center justify-center text-[#12412A] shrink-0">
        {opts.icon}
      </div>
      <div className="min-w-0 flex-1">
        <p
          className={`text-[14.5px] font-semibold leading-tight truncate ${
            opts.danger ? "text-[#C82828]" : "text-[#12412A]"
          }`}
        >
          {opts.title}
        </p>
        <p className="text-[12.5px] text-[#6E746F] truncate mt-1 leading-snug">
          {opts.subtitle}
        </p>
      </div>
      {opts.rightSlot ? (
        opts.rightSlot
      ) : (
        <div className="flex items-center gap-2 shrink-0">
          {typeof opts.badgeCount === "number" && opts.badgeCount > 0 && (
            <span className="min-w-[24px] h-[24px] px-1.5 rounded-full bg-[#C4F255] text-[#12412A] text-[11.5px] font-bold flex items-center justify-center tabular-nums">
              {opts.badgeCount}
            </span>
          )}
          <ChevronRight className="w-4 h-4 text-[#12412A]/45" />
        </div>
      )}
    </button>
  );

  return (
    <div className="h-full bg-[#f5f1e6] text-[#0f3d2e] flex flex-col overflow-hidden relative font-sans">
      {/* 1. Unified Pinned Top-Tab Header + Search Bar */}
      <div className="w-full shrink-0 z-20 bg-[#f5f1e6]/95 backdrop-blur-md">
        <div className="w-full px-5 pt-5 pb-3 space-y-3.5">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <span className="block text-[11px] font-semibold uppercase tracking-[0.2em] text-[#1f6b4f] mb-1">
                ACCOUNT &amp; SETTINGS
              </span>
              <h1
                className="font-serif text-[30px] font-bold text-[#0f3d2e] leading-none tracking-tight text-left"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                Profile
              </h1>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setQrModalTab?.("display");
                  setShowQrCodeModal?.(true);
                }}
                className="w-10 h-10 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e] active:scale-95 transition-transform cursor-pointer shadow-2xs"
                title="My golf QR code"
                aria-label="My golf QR code"
              >
                <QrCode className="w-[18px] h-[18px]" />
              </button>
              <button
                type="button"
                onClick={handleShareProfile}
                className="w-10 h-10 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e] active:scale-95 transition-transform cursor-pointer shadow-2xs"
                title="Share profile"
                aria-label="Share profile"
              >
                <Share2 className="w-[18px] h-[18px]" />
              </button>
            </div>
          </div>

          {/* Unified Search Input Bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-[#0f3d2e]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="profile-hub-search"
              name="profile-hub-search"
              type="search"
              inputMode="search"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              data-lpignore="true"
              data-form-type="other"
              value={profileSearch}
              onChange={(e) => setProfileSearch(e.target.value)}
              placeholder="Search profile, handicap, security, club..."
              className="w-full h-11 pl-10 pr-9 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/12 text-[13.5px] font-medium text-[#0f3d2e] placeholder:text-[#0f3d2e]/45 focus:outline-none focus:border-[#1f6b4f] shadow-2xs transition-all [&::-webkit-search-cancel-button]:hidden"
            />
            {profileSearch && (
              <button
                type="button"
                onClick={() => setProfileSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[#EAE6DF] text-[#0f3d2e] flex items-center justify-center cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-5 pt-2 pb-10 space-y-6 scrollbar-hide">
        {/* 2. Dark Forest Hero Identity Card (hidden only while actively filtering) */}
        {!qSearch && (
        <section className="rounded-[24px] bg-gradient-to-b from-[#164830] to-[#12412A] text-white p-5 shadow-[0_12px_28px_rgba(18,65,42,0.18)]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <button
                type="button"
                onClick={() => setActiveSubPage("edit-profile")}
                className="relative shrink-0 cursor-pointer active:scale-95 transition-transform"
                title="Change profile photo"
              >
                <div className="w-[60px] h-[60px] rounded-full ring-2 ring-[#C4F255] overflow-hidden bg-[#1F6B4F] flex items-center justify-center">
                  {avatarUrl ? (
                    <SmartImage
                      src={avatarUrl}
                      alt={displayName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-[18px] font-bold text-[#C4F255]">
                      {currentInitials || getTwoInitials(displayName)}
                    </span>
                  )}
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-[#C4F255] border-2 border-[#12412A] flex items-center justify-center text-[#12412A]">
                  <CameraIcon className="w-3 h-3" />
                </span>
              </button>

              <div className="min-w-0">
                <h2 className="font-serif text-[21px] font-bold text-white leading-[1.15] line-clamp-2">
                  {displayName}
                </h2>
                <p className="text-[12.5px] text-white/80 truncate mt-1">{homeClub}</p>
                {email && (
                  <p className="text-[11.5px] text-white/55 truncate mt-0.5 lowercase">{email}</p>
                )}
              </div>
            </div>

            <span className="px-3 py-1.5 rounded-full bg-[#C4F255] text-[#12412A] text-[11.5px] font-bold whitespace-nowrap shrink-0 tabular-nums">
              HCP {hcpText}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 mt-5">
            <button
              type="button"
              onClick={() => setActiveSubPage("edit-profile")}
              className="h-11 px-3.5 min-w-0 overflow-hidden rounded-full bg-[#C4F255] hover:brightness-95 text-[#12412A] text-[13px] font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all"
            >
              <PencilIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Edit Profile</span>
            </button>
            <button
              type="button"
              onClick={() => openPlayerProfile?.(authenticatedPlayer)}
              className="h-11 px-3.5 min-w-0 overflow-hidden rounded-full bg-white/12 hover:bg-white/18 border border-white/15 text-white text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all"
            >
              <EyeIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Public Profile</span>
            </button>
          </div>
        </section>
        )}

        {/* 3. Section 1: GOLF IDENTITY */}
        {(() => {
          const rows = [
            matchesQuery("Personal & Golf Details", "edit profile", "name", "photo", "dob", "phone", "gender", "location", "handicap", "golf identity") &&
              renderSettingRow({
                icon: <UserIcon className="w-[18px] h-[18px]" />,
                title: "Personal & Golf Details",
                subtitle: "Name, photo, DOB, phone, gender, handicap & location",
                onClick: () => openSubPageClean("edit-profile"),
              }),
            matchesQuery("Home Golf Club", homeClub, "course", "club", "golf identity") &&
              renderSettingRow({
                icon: <FlagIcon className="w-[18px] h-[18px]" />,
                title: t("profile.homeClub", "Home Golf Club"),
                subtitle: homeClub,
                onClick: () => openSubPageClean("home-club"),
              }),
            matchesQuery("Handicap & Rounds", "whs", "index", "scoring", "history", "trend", "golf identity") &&
              renderSettingRow({
                icon: <ArrowTrendingUpIcon className="w-[18px] h-[18px]" />,
                title: t("profile.handicapRounds", "Handicap & Rounds"),
                subtitle: "Verified WHS index, scoring history & trend",
                onClick: () => navigateScreenClean("handicap-tracker"),
              }),
            matchesQuery("Playing Preferences", "tees", "format", "stableford", "stroke play", "holes", "golf identity") &&
              renderSettingRow({
                icon: <AdjustmentsHorizontalIcon className="w-[18px] h-[18px]" />,
                title: t("profile.playingPrefs", "Playing Preferences"),
                subtitle: `${prefs.preferredTees} tees · ${prefs.favouriteFormat} · ${
                  prefs.defaultHolesMode === "FRONT_9"
                    ? "Front 9"
                    : prefs.defaultHolesMode === "BACK_9"
                      ? "Back 9"
                      : "18 Holes"
                }`,
                onClick: () => openSubPageClean("playing-prefs"),
              }),
            matchesQuery(
              "Language & Currency",
              "language",
              "currency",
              "units",
              "yards",
              "metres",
              "naira",
              "usd",
              "dollars",
              "gbp",
              "eur",
              "region",
              "golf identity",
            ) &&
              renderSettingRow({
                icon: <GlobeAltIcon className="w-[18px] h-[18px]" />,
                title: t("profile.languageCurrency", "Language & Currency"),
                subtitle: (() => {
                  const langObj =
                    SUPPORTED_LANGUAGES.find(
                      (l) => l.code === normalizeLanguageCode(prefs.preferredLanguage),
                    ) || SUPPORTED_LANGUAGES[0];
                  const curCode = (prefs.preferredCurrency || "NGN").toUpperCase();
                  const curObj = SUPPORTED_CURRENCIES.find((c) => c.code === curCode);
                  const unitLabel = prefs.distanceUnit === "METRES" ? "Metres" : "Yards";
                  return `${langObj.nativeName} · ${curObj ? `${curObj.symbol} ${curObj.code}` : curCode} · ${unitLabel}`;
                })(),
                onClick: () => openSubPageClean("language-currency"),
              }),
          ].filter(Boolean);
          if (rows.length === 0) return null;
          return (
            <section className="space-y-2.5">
              <p className="font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-[#12412A] px-1">
                {t("profile.golfIdentity", "GOLF IDENTITY")}
              </p>
              <div className="rounded-[22px] bg-white border border-[#E8E4DC] overflow-hidden divide-y divide-[#F0EDE6] shadow-[0_2px_10px_rgba(18,65,42,0.03)]">
                {rows}
              </div>
            </section>
          );
        })()}

        {/* 4. Section 2: SOCIAL & ACTIVITY */}
        {(() => {
          const rows = [
            matchesQuery("My Friends & Requests", "companions", "invites", "chat", "social", "activity") &&
              renderSettingRow({
                icon: <UsersIcon className="w-[18px] h-[18px]" />,
                title: "My Friends & Requests",
                subtitle: "Golf companions & pending invites",
                badgeCount: pendingFriendCount,
                onClick: () => navigateScreenClean("my-friends"),
              }),
            matchesQuery("My Rounds & Bookings", "tournaments", "group games", "mini-tours", "lessons", "schedule", "social", "activity") &&
              renderSettingRow({
                icon: <CalendarDaysIcon className="w-[18px] h-[18px]" />,
                title: "My Rounds & Bookings",
                subtitle: "Tournaments, group games & pro lessons",
                onClick: () => navigateScreenClean("my-rounds"),
              }),
            matchesQuery("Saved Tournaments", "bookmarks", "saved events", "social", "activity") &&
              renderSettingRow({
                icon: <BookmarkIcon className="w-[18px] h-[18px]" />,
                title: "Saved Tournaments",
                subtitle:
                  savedTournamentsCount > 0
                    ? `${savedTournamentsCount} bookmarked event${savedTournamentsCount === 1 ? "" : "s"}`
                    : "View your bookmarked tournaments",
                badgeCount: savedTournamentsCount,
                onClick: () => navigateScreenClean("saved-tournaments"),
              }),
            matchesQuery("Apply for Coaching Mode", "pro coaching", "verified club pro", "lessons", "coach", "social", "activity") &&
              renderSettingRow({
                icon: <AcademicCapIcon className="w-[18px] h-[18px]" />,
                title: isVerifiedPro ? "Pro Coaching Studio" : "Apply for Coaching Mode",
                subtitle: isVerifiedPro
                  ? "Manage coaching services, availability & payouts"
                  : "Apply to become a Verified Club Pro",
                onClick: () =>
                  isVerifiedPro
                    ? navigateScreenClean("pro-coaching")
                    : openSubPageClean("apply-coaching"),
              }),
          ].filter(Boolean);
          if (rows.length === 0) return null;
          return (
            <section className="space-y-2.5">
              <p className="font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-[#12412A] px-1">
                {t("profile.socialActivity", "SOCIAL & ACTIVITY")}
              </p>
              <div className="rounded-[22px] bg-white border border-[#E8E4DC] overflow-hidden divide-y divide-[#F0EDE6] shadow-[0_2px_10px_rgba(18,65,42,0.03)]">
                {rows}
              </div>
            </section>
          );
        })()}

        {/* 5. Section 3: PREFERENCES & SECURITY */}
        {(() => {
          const rows = [
            matchesQuery("Notifications", "alerts", "push", "friend requests", "lobby", "preferences", "security") &&
              renderSettingRow({
                icon: <BellIcon className="w-[18px] h-[18px]" />,
                title: "Notifications",
                subtitle: "Tournament alerts, friend requests & lobby updates",
                onClick: () => {
                  const next = !prefs.notificationsEnabled;
                  void updatePrefs(
                    {
                      notificationsEnabled: next,
                      notifyTournaments: next,
                      notifySocial: next,
                      notifyMiniTours: next,
                    },
                    true,
                  );
                  showToast?.(
                    next ? "Notifications enabled" : "Notifications paused",
                    "info",
                    "NOTIFICATIONS",
                  );
                },
                rightSlot: (
                  <div
                    role="switch"
                    aria-checked={prefs.notificationsEnabled}
                    className={`w-12 h-6.5 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                      prefs.notificationsEnabled ? "bg-[#12412A] justify-end" : "bg-[#D6D3CB] justify-start"
                    }`}
                  >
                    <span
                      className={`w-5.5 h-5.5 rounded-full transition-all shadow-xs ${
                        prefs.notificationsEnabled ? "bg-[#C4F255]" : "bg-white"
                      }`}
                    />
                  </div>
                ),
              }),
            matchesQuery("Password & Security", "change password", "active sessions", "devices", "logout", "preferences", "security") &&
              renderSettingRow({
                icon: <ShieldCheckIcon className="w-[18px] h-[18px]" />,
                title: "Password & Security",
                subtitle: "Change password & active sessions",
                onClick: () => openSubPageClean("password-security"),
              }),
            matchesQuery("Privacy & Visibility", "live scorecard", "blocked", "unblock", "handicap visibility", "preferences", "security") &&
              renderSettingRow({
                icon: <LockClosedIcon className="w-[18px] h-[18px]" />,
                title: "Privacy & Visibility",
                subtitle: "Who can see your live scorecard & add you",
                onClick: () => openSubPageClean("privacy"),
              }),
          ].filter(Boolean);
          if (rows.length === 0) return null;
          return (
            <section className="space-y-2.5">
              <p className="font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-[#12412A] px-1">
                PREFERENCES &amp; SECURITY
              </p>
              <div className="rounded-[22px] bg-white border border-[#E8E4DC] overflow-hidden divide-y divide-[#F0EDE6] shadow-[0_2px_10px_rgba(18,65,42,0.03)]">
                {rows}
              </div>
            </section>
          );
        })()}

        {/* 6. Section 4: SUPPORT & LEGAL */}
        {(() => {
          const rows = [
            matchesQuery("Help & Support", "faq", "clubhouse", "contact", "email", "report", "support", "legal") &&
              renderSettingRow({
                icon: <QuestionMarkCircleIcon className="w-[18px] h-[18px]" />,
                title: "Help & Support",
                subtitle: "FAQs, clubhouse support & report an issue",
                onClick: () => openSubPageClean("help"),
              }),
            matchesQuery("Terms & Privacy Policy", "legal", "agreements", "support") &&
              renderSettingRow({
                icon: <DocumentTextIcon className="w-[18px] h-[18px]" />,
                title: "Terms & Privacy Policy",
                subtitle: "Legal agreements",
                onClick: () => openSubPageClean("legal"),
              }),
            matchesQuery("Delete Account", "remove account", "danger", "support", "legal") &&
              renderSettingRow({
                icon: <TrashIcon className="w-[18px] h-[18px]" />,
                title: "Delete Account",
                subtitle: "Permanently remove account & data",
                danger: true,
                onClick: () => openSubPageClean("delete-account"),
              }),
          ].filter(Boolean);
          if (rows.length === 0) return null;
          return (
            <section className="space-y-2.5">
              <p className="font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-[#12412A] px-1">
                SUPPORT &amp; LEGAL
              </p>
              <div className="rounded-[22px] bg-white border border-[#E8E4DC] overflow-hidden divide-y divide-[#F0EDE6] shadow-[0_2px_10px_rgba(18,65,42,0.03)]">
                {rows}
              </div>
            </section>
          );
        })()}

        {/* 7. Sign Out Button & Version Footer */}
        <div className="pt-1 space-y-4">
          <button
            type="button"
            onClick={() => {
              if (typeof handleLogout === "function") {
                void handleLogout();
              } else {
                switchScreen("login");
              }
            }}
            className="w-full h-[52px] rounded-full bg-[#F8E2E2] hover:bg-[#F5D0D0] border-[1.5px] border-[#C82828]/75 text-[#C82828] text-[14.5px] font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all"
          >
            <ArrowRightOnRectangleIcon className="w-4.5 h-4.5" />
            <span>Sign Out</span>
          </button>
          <p className="text-center text-[12px] text-[#8A8E88] pb-2">
            Openclub Golf Mobile · v1.0.0
          </p>
        </div>
      </div>

      {/* Fixed Bottom Navigation Bar */}
      {typeof renderBottomNav === "function" && renderBottomNav("profile-hub")}

      {/* All 7 Full-Screen Database-Wired UX Pilot Sub-Pages */}
      <ProfileSubPages
        activeSubPage={activeSubPage}
        onClose={() => setActiveSubPage(null)}
        onNavigateSubPage={(next) => setActiveSubPage(next)}
        ctx={ctx}
        prefs={prefs}
        onUpdatePrefs={updatePrefs}
        onPersistProfile={persistProfilePatch}
        savingProfile={savingProfile}
      />
    </div>
  );
}
