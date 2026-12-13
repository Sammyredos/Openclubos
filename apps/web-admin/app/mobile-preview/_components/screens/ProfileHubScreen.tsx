"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  QrCode,
  Share2,
  Camera,
  Pencil,
  Eye,
  UserPen,
  Flag,
  TrendingUp,
  SlidersHorizontal,
  Users,
  CalendarDays,
  GraduationCap,
  Bell,
  Shield,
  Lock,
  HelpCircle,
  FileText,
  Trash2,
  LogOut,
  ChevronRight,
  X,
  Check,
  Search,
} from "lucide-react";
import { formatHandicap, formatPlayerName } from "@/lib/utils";
import { SmartImage } from "@/components/ui/smart-image";
import {
  getTwoInitials,
  getAppOrigin,
  getUserInviteCode,
  nativeShare,
} from "../../_lib/helpers";

export const PLAYER_PREFS_STORAGE_KEY = "openclub_player_prefs_v1";

export interface PlayerPreferences {
  preferredTees: "Red" | "Yellow" | "White" | "Blue";
  favouriteFormat: "Stroke Play" | "Stableford";
  notificationsEnabled: boolean;
  shareLiveScorecard: boolean;
  allowFriendRequests: boolean;
}

export const DEFAULT_PLAYER_PREFS: PlayerPreferences = {
  preferredTees: "Yellow",
  favouriteFormat: "Stableford",
  notificationsEnabled: true,
  shareLiveScorecard: true,
  allowFriendRequests: true,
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
    setQrModalTab,
    setShowQrCodeModal,
    openPlayerProfile,
    renderBottomNav,
    handleLogout,
    getInMemoryMobileToken,
    syncPlayerProfile,
    allAvailableHostClubs = [],
  } = ctx;

  const [prefs, setPrefs] = useState<PlayerPreferences>(DEFAULT_PLAYER_PREFS);
  const [activeSheet, setActiveSheet] = useState<
    null | "edit-profile" | "home-club" | "playing-prefs" | "privacy" | "help" | "legal" | "delete-account"
  >(null);

  // Edit Profile form state
  const [editFirstName, setEditFirstName] = useState("");
  const [editLastName, setEditLastName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editDob, setEditDob] = useState("");
  const [editGender, setEditGender] = useState("");
  const [editCity, setEditCity] = useState("");
  const [editState, setEditState] = useState("");
  const [editClub, setEditClub] = useState("");
  const [editPhoto, setEditPhoto] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [clubSearch, setClubSearch] = useState("");
  const photoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setPrefs(loadPlayerPreferences());
  }, [targetScreen]);

  // Hydrate edit fields whenever opening Edit Profile or Home Club sheet
  const openEditProfileSheet = () => {
    const fullName = String(authenticatedPlayer?.name || currentDisplayName || "").trim();
    const parts = fullName.split(/\s+/).filter(Boolean);
    setEditFirstName(authenticatedPlayer?.firstName || parts[0] || "");
    setEditLastName(authenticatedPlayer?.lastName || parts.slice(1).join(" ") || "");
    setEditPhone((authenticatedPlayer as any)?.phone || "");
    setEditDob(authenticatedPlayer?.dob ? String(authenticatedPlayer.dob).slice(0, 10) : "");
    setEditGender(authenticatedPlayer?.gender || "");
    setEditCity(authenticatedPlayer?.city || "");
    setEditState(authenticatedPlayer?.state || "");
    setEditClub(authenticatedPlayer?.club || "");
    setEditPhoto(authenticatedPlayer?.avatar || authenticatedPlayer?.profilePhoto || null);
    setActiveSheet("edit-profile");
  };

  const openHomeClubSheet = () => {
    setEditClub(authenticatedPlayer?.club || "");
    setClubSearch("");
    setActiveSheet("home-club");
  };

  const filteredClubs = useMemo(() => {
    const q = clubSearch.trim().toLowerCase();
    const list: string[] = Array.isArray(allAvailableHostClubs) ? allAvailableHostClubs : [];
    if (!q) return list.slice(0, 40);
    return list.filter((c) => c.toLowerCase().includes(q)).slice(0, 40);
  }, [allAvailableHostClubs, clubSearch]);

  if (targetScreen !== "profile-hub") return null;

  const displayName =
    currentDisplayName ||
    formatPlayerName(authenticatedPlayer?.name || "Golfer", authenticatedPlayer);
  const homeClub =
    authenticatedPlayer?.club &&
    !authenticatedPlayer.club.toLowerCase().includes("openclub")
      ? authenticatedPlayer.club
      : "Independent Golfer";
  const email = authenticatedPlayer?.email || "";
  const avatarUrl = authenticatedPlayer?.avatar || authenticatedPlayer?.profilePhoto || null;
  const hcpText =
    authenticatedPlayer?.handicap !== undefined && authenticatedPlayer?.handicap !== null
      ? formatHandicap(authenticatedPlayer.handicap, "0.0")
      : currentHandicap || "0.0";
  const isVerifiedPro = Boolean(authenticatedPlayer?.isVerifiedPro);
  const pendingFriendCount = Array.isArray(incomingFriendRequests)
    ? incomingFriendRequests.length
    : 0;

  const updatePrefs = (patch: Partial<PlayerPreferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePlayerPreferences(next);
      return next;
    });
  };

  const handleShareProfile = async () => {
    const code = getUserInviteCode(authenticatedPlayer);
    const shareUrl = `${getAppOrigin()}/invite/${code}`;
    const res = await nativeShare({
      title: `${displayName} · OpenClubOS Profile`,
      text: `Connect with ${displayName} (${homeClub} · HCP ${hcpText}) on OpenClubOS!`,
      url: shareUrl,
      dialogTitle: "Share Your Golf Profile",
    });
    if (res === "shared") showToast?.("Profile shared!", "success", "SHARED");
    else if (res === "copied") showToast?.("Profile link copied to clipboard", "success", "COPIED");
  };

  const handlePhotoSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showToast?.("Please choose an image under 5MB.", "error", "IMAGE TOO LARGE");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setEditPhoto(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const persistProfilePatch = async (payload: Record<string, any>, successMsg: string) => {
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
      showToast?.(successMsg, "success", "PROFILE UPDATED");
      setActiveSheet(null);
    } catch (err: any) {
      showToast?.(err?.message || "Failed to save changes", "error", "UPDATE FAILED");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveEditProfile = async () => {
    if (!editFirstName.trim()) {
      showToast?.("First name is required.", "error", "REQUIRED");
      return;
    }
    await persistProfilePatch(
      {
        firstName: editFirstName.trim(),
        lastName: editLastName.trim(),
        phone: editPhone.trim(),
        dob: editDob.trim() || undefined,
        gender: editGender || undefined,
        city: editCity.trim(),
        state: editState.trim(),
        clubName: editClub.trim(),
        profilePhoto: editPhoto,
      },
      "Your profile has been updated across OpenClubOS.",
    );
  };

  const handleDeleteAccount = async () => {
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
      if (!res.ok) {
        throw new Error("Could not delete account right now.");
      }
      setActiveSheet(null);
      showToast?.("Your account has been deleted.", "info", "ACCOUNT DELETED");
      if (typeof handleLogout === "function") {
        void handleLogout();
      } else {
        switchScreen("login");
      }
    } catch (err: any) {
      showToast?.(err?.message || "Account deletion failed", "error", "ERROR");
    } finally {
      setDeletingAccount(false);
    }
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
    <div className="h-full bg-[#F4F1EA] text-[#12412A] flex flex-col overflow-hidden relative">
      {/* 1. Sticky Top Header Bar */}
      <header className="px-5 pt-5 pb-4 flex items-center justify-between gap-3 bg-[#F4F1EA] shrink-0 z-10">
        <div className="min-w-0">
          <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#1F6B4F] block leading-tight">
            ACCOUNT &amp; SETTINGS
          </span>
          <h1 className="font-serif text-[25px] font-bold text-[#12412A] leading-tight mt-0.5">
            Profile
          </h1>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setQrModalTab?.("display");
              setShowQrCodeModal?.(true);
            }}
            className="w-10 h-10 rounded-full bg-white border border-[#E8E4DC] flex items-center justify-center text-[#12412A] active:scale-95 transition-transform cursor-pointer shadow-2xs"
            title="My golf QR code"
            aria-label="My golf QR code"
          >
            <QrCode className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            onClick={handleShareProfile}
            className="w-10 h-10 rounded-full bg-white border border-[#E8E4DC] flex items-center justify-center text-[#12412A] active:scale-95 transition-transform cursor-pointer shadow-2xs"
            title="Share profile"
            aria-label="Share profile"
          >
            <Share2 className="w-[18px] h-[18px]" />
          </button>
        </div>
      </header>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-5 pb-10 space-y-6 scrollbar-hide">
        {/* 2. Dark Forest Hero Identity Card */}
        <section className="rounded-[24px] bg-gradient-to-b from-[#164830] to-[#12412A] text-white p-5 shadow-[0_12px_28px_rgba(18,65,42,0.18)]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <button
                type="button"
                onClick={openEditProfileSheet}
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
                  <Camera className="w-3 h-3" />
                </span>
              </button>

              <div className="min-w-0">
                <h2 className="font-serif text-[21px] font-bold text-white leading-[1.15] line-clamp-2">
                  {displayName}
                </h2>
                <p className="text-[12.5px] text-white/80 truncate mt-1">{homeClub}</p>
                {email && (
                  <p className="text-[11.5px] text-white/55 truncate mt-0.5">{email}</p>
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
              onClick={openEditProfileSheet}
              className="h-11 rounded-full bg-[#C4F255] hover:brightness-95 text-[#12412A] text-[13px] font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit Profile</span>
            </button>
            <button
              type="button"
              onClick={() => openPlayerProfile?.(authenticatedPlayer)}
              className="h-11 rounded-full bg-white/12 hover:bg-white/18 border border-white/15 text-white text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Public Profile</span>
            </button>
          </div>
        </section>

        {/* 3. Section 1: GOLF IDENTITY */}
        <section className="space-y-2.5">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#12412A] px-1">
            GOLF IDENTITY
          </h3>
          <div className="rounded-[22px] bg-white border border-[#E8E4DC] overflow-hidden divide-y divide-[#F0EDE6] shadow-[0_2px_10px_rgba(18,65,42,0.03)]">
            {renderSettingRow({
              icon: <UserPen className="w-[18px] h-[18px]" />,
              title: "Personal & Golf Details",
              subtitle: "Name, photo, DOB, phone, gender & location",
              onClick: openEditProfileSheet,
            })}
            {renderSettingRow({
              icon: <Flag className="w-[18px] h-[18px]" />,
              title: "Home Golf Club",
              subtitle: homeClub,
              onClick: openHomeClubSheet,
            })}
            {renderSettingRow({
              icon: <TrendingUp className="w-[18px] h-[18px]" />,
              title: "Handicap & Rounds",
              subtitle: "Verified WHS index, scoring history & trend",
              onClick: () => switchScreen("handicap-tracker"),
            })}
            {renderSettingRow({
              icon: <SlidersHorizontal className="w-[18px] h-[18px]" />,
              title: "Playing Preferences",
              subtitle: `${prefs.preferredTees} tees · ${prefs.favouriteFormat} default`,
              onClick: () => setActiveSheet("playing-prefs"),
            })}
          </div>
        </section>

        {/* 4. Section 2: SOCIAL & ACTIVITY */}
        <section className="space-y-2.5">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#12412A] px-1">
            SOCIAL &amp; ACTIVITY
          </h3>
          <div className="rounded-[22px] bg-white border border-[#E8E4DC] overflow-hidden divide-y divide-[#F0EDE6] shadow-[0_2px_10px_rgba(18,65,42,0.03)]">
            {renderSettingRow({
              icon: <Users className="w-[18px] h-[18px]" />,
              title: "My Friends & Requests",
              subtitle: "Golf companions & pending invites",
              badgeCount: pendingFriendCount,
              onClick: () => switchScreen("my-friends"),
            })}
            {renderSettingRow({
              icon: <CalendarDays className="w-[18px] h-[18px]" />,
              title: "My Rounds & Bookings",
              subtitle: "Tournaments, mini-tours & pro lessons",
              onClick: () => switchScreen("my-rounds"),
            })}
            {renderSettingRow({
              icon: <GraduationCap className="w-[18px] h-[18px]" />,
              title: "Pro Coaching Mode",
              subtitle: isVerifiedPro
                ? "Manage coaching services, availability & payouts"
                : "Apply as a Verified Club Pro",
              onClick: () => switchScreen("pro-coaching"),
            })}
          </div>
        </section>

        {/* 5. Section 3: PREFERENCES & SECURITY */}
        <section className="space-y-2.5">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#12412A] px-1">
            PREFERENCES &amp; SECURITY
          </h3>
          <div className="rounded-[22px] bg-white border border-[#E8E4DC] overflow-hidden divide-y divide-[#F0EDE6] shadow-[0_2px_10px_rgba(18,65,42,0.03)]">
            {renderSettingRow({
              icon: <Bell className="w-[18px] h-[18px]" />,
              title: "Notifications",
              subtitle: "Tournament alerts, friend requests & lobby updates",
              onClick: () => {
                const next = !prefs.notificationsEnabled;
                updatePrefs({ notificationsEnabled: next });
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
            })}
            {renderSettingRow({
              icon: <Shield className="w-[18px] h-[18px]" />,
              title: "Password & Security",
              subtitle: "Change password & active sessions",
              onClick: () => switchScreen("forgot-password"),
            })}
            {renderSettingRow({
              icon: <Lock className="w-[18px] h-[18px]" />,
              title: "Privacy & Visibility",
              subtitle: "Who can see your live scorecard & add you",
              onClick: () => setActiveSheet("privacy"),
            })}
          </div>
        </section>

        {/* 6. Section 4: SUPPORT & LEGAL */}
        <section className="space-y-2.5">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#12412A] px-1">
            SUPPORT &amp; LEGAL
          </h3>
          <div className="rounded-[22px] bg-white border border-[#E8E4DC] overflow-hidden divide-y divide-[#F0EDE6] shadow-[0_2px_10px_rgba(18,65,42,0.03)]">
            {renderSettingRow({
              icon: <HelpCircle className="w-[18px] h-[18px]" />,
              title: "Help & Support",
              subtitle: "FAQs, clubhouse support & report an issue",
              onClick: () => setActiveSheet("help"),
            })}
            {renderSettingRow({
              icon: <FileText className="w-[18px] h-[18px]" />,
              title: "Terms & Privacy Policy",
              subtitle: "Legal agreements",
              onClick: () => setActiveSheet("legal"),
            })}
            {renderSettingRow({
              icon: <Trash2 className="w-[18px] h-[18px]" />,
              title: "Delete Account",
              subtitle: "Permanently remove account & data",
              danger: true,
              onClick: () => setActiveSheet("delete-account"),
            })}
          </div>
        </section>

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
            className="w-full h-[52px] rounded-full bg-[#F8E2E2] hover:bg-[#F5D0D0] text-[#C82828] text-[14.5px] font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
          <p className="text-center text-[12px] text-[#8A8E88] pb-2">
            OpenClubOS Mobile · v1.0.0
          </p>
        </div>
      </div>

      {/* Fixed Bottom Navigation Bar */}
      {typeof renderBottomNav === "function" && renderBottomNav("profile-hub")}

      {/* ── MODAL SHEET: EDIT PROFILE ── */}
      {activeSheet === "edit-profile" && (
        <div
          className="absolute inset-0 z-50 bg-[#0f3d2e]/50 backdrop-blur-[2px] flex flex-col justify-end"
          onClick={() => !savingProfile && setActiveSheet(null)}
        >
          <div
            className="w-full max-h-[88%] rounded-t-[28px] bg-[#f5f1e6] border-t border-[#0f3d2e]/12 flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 pt-3 pb-3 bg-[#fffdf7] border-b border-[#0f3d2e]/10 flex items-center justify-between shrink-0">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f] block">
                  EDIT PROFILE
                </span>
                <h3 className="font-serif text-[19px] font-bold text-[#0f3d2e]">
                  Personal &amp; Golf Details
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-8 h-8 rounded-full bg-[#f5f1e6] flex items-center justify-center text-[#0f3d2e] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 scrollbar-hide">
              {/* Avatar Upload */}
              <div className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="relative cursor-pointer active:scale-95 transition-transform"
                >
                  <div className="w-20 h-20 rounded-full ring-2 ring-[#c9f26b] overflow-hidden bg-[#0f3d2e] flex items-center justify-center">
                    {editPhoto ? (
                      <SmartImage src={editPhoto} alt="Avatar" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-[22px] font-bold text-[#c9f26b]">
                        {getTwoInitials(`${editFirstName} ${editLastName}`)}
                      </span>
                    )}
                  </div>
                  <span className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-[#c9f26b] border-2 border-[#f5f1e6] flex items-center justify-center text-[#0f3d2e]">
                    <Camera className="w-3.5 h-3.5" />
                  </span>
                </button>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handlePhotoSelected}
                />
                <span className="text-[11.5px] text-[#1f6b4f] font-semibold mt-1.5">
                  Tap photo to change
                </span>
              </div>

              <div className="rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10.5px] font-bold uppercase tracking-wider text-[#0f3d2e]/60 block mb-1">
                      First Name
                    </label>
                    <input
                      value={editFirstName}
                      onChange={(e) => setEditFirstName(e.target.value)}
                      className="w-full h-10 rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/12 px-3 text-[13.5px] text-[#0f3d2e] focus:outline-none focus:border-[#0f3d2e]"
                    />
                  </div>
                  <div>
                    <label className="text-[10.5px] font-bold uppercase tracking-wider text-[#0f3d2e]/60 block mb-1">
                      Last Name
                    </label>
                    <input
                      value={editLastName}
                      onChange={(e) => setEditLastName(e.target.value)}
                      className="w-full h-10 rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/12 px-3 text-[13.5px] text-[#0f3d2e] focus:outline-none focus:border-[#0f3d2e]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10.5px] font-bold uppercase tracking-wider text-[#0f3d2e]/60 block mb-1">
                    Phone Number
                  </label>
                  <input
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    placeholder="+234..."
                    className="w-full h-10 rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/12 px-3 text-[13.5px] text-[#0f3d2e] focus:outline-none focus:border-[#0f3d2e]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10.5px] font-bold uppercase tracking-wider text-[#0f3d2e]/60 block mb-1">
                      Date of Birth
                    </label>
                    <input
                      type="date"
                      value={editDob}
                      onChange={(e) => setEditDob(e.target.value)}
                      className="w-full h-10 rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/12 px-3 text-[13px] text-[#0f3d2e] focus:outline-none focus:border-[#0f3d2e]"
                    />
                  </div>
                  <div>
                    <label className="text-[10.5px] font-bold uppercase tracking-wider text-[#0f3d2e]/60 block mb-1">
                      Gender
                    </label>
                    <select
                      value={editGender}
                      onChange={(e) => setEditGender(e.target.value)}
                      className="w-full h-10 rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/12 px-3 text-[13px] text-[#0f3d2e] focus:outline-none focus:border-[#0f3d2e]"
                    >
                      <option value="">Select</option>
                      <option value="MALE">Male</option>
                      <option value="FEMALE">Female</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10.5px] font-bold uppercase tracking-wider text-[#0f3d2e]/60 block mb-1">
                      City
                    </label>
                    <input
                      value={editCity}
                      onChange={(e) => setEditCity(e.target.value)}
                      placeholder="e.g. Lagos"
                      className="w-full h-10 rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/12 px-3 text-[13.5px] text-[#0f3d2e] focus:outline-none focus:border-[#0f3d2e]"
                    />
                  </div>
                  <div>
                    <label className="text-[10.5px] font-bold uppercase tracking-wider text-[#0f3d2e]/60 block mb-1">
                      State
                    </label>
                    <input
                      value={editState}
                      onChange={(e) => setEditState(e.target.value)}
                      placeholder="e.g. Lagos"
                      className="w-full h-10 rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/12 px-3 text-[13.5px] text-[#0f3d2e] focus:outline-none focus:border-[#0f3d2e]"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 bg-[#fffdf7] border-t border-[#0f3d2e]/10 shrink-0">
              <button
                type="button"
                disabled={savingProfile}
                onClick={handleSaveEditProfile}
                className="w-full h-11 rounded-full bg-[#0f3d2e] text-[#fffdf7] text-[13.5px] font-semibold cursor-pointer disabled:opacity-60"
              >
                {savingProfile ? "Saving Changes..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL SHEET: HOME GOLF CLUB PICKER ── */}
      {activeSheet === "home-club" && (
        <div
          className="absolute inset-0 z-50 bg-[#0f3d2e]/50 backdrop-blur-[2px] flex flex-col justify-end"
          onClick={() => !savingProfile && setActiveSheet(null)}
        >
          <div
            className="w-full max-h-[82%] rounded-t-[28px] bg-[#fffdf7] border-t border-[#0f3d2e]/12 flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 pt-4 pb-3 border-b border-[#0f3d2e]/10 flex items-center justify-between">
              <h3 className="font-serif text-[18px] font-bold text-[#0f3d2e]">Select Home Golf Club</h3>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-8 h-8 rounded-full bg-[#f5f1e6] flex items-center justify-center text-[#0f3d2e] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-5 pt-3 pb-2">
              <div className="flex items-center gap-2 h-10 px-3 rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/12">
                <Search className="w-4 h-4 text-[#0f3d2e]/45" />
                <input
                  value={clubSearch}
                  onChange={(e) => setClubSearch(e.target.value)}
                  placeholder="Search golf clubs..."
                  className="flex-1 bg-transparent text-[13.5px] text-[#0f3d2e] focus:outline-none"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-2 space-y-1.5 scrollbar-hide">
              {filteredClubs.map((clubName) => {
                const selected = editClub.toLowerCase() === clubName.toLowerCase();
                return (
                  <button
                    key={clubName}
                    type="button"
                    onClick={() => setEditClub(clubName)}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between cursor-pointer ${
                      selected
                        ? "bg-[#e8f5ed] border-[#0f3d2e] text-[#0f3d2e] font-semibold"
                        : "bg-[#f5f1e6]/60 border-transparent text-[#0f3d2e]"
                    }`}
                  >
                    <span className="text-[13.5px] truncate">{clubName}</span>
                    {selected && <Check className="w-4 h-4 text-[#0f3d2e] shrink-0" />}
                  </button>
                );
              })}
            </div>
            <div className="p-4 border-t border-[#0f3d2e]/10">
              <button
                type="button"
                disabled={savingProfile || !editClub.trim()}
                onClick={() =>
                  void persistProfilePatch(
                    { clubName: editClub.trim() },
                    `Home club updated to ${editClub.trim()}`,
                  )
                }
                className="w-full h-11 rounded-full bg-[#0f3d2e] text-[#fffdf7] text-[13.5px] font-semibold cursor-pointer disabled:opacity-60"
              >
                {savingProfile ? "Saving..." : "Save Home Club"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL SHEET: PLAYING PREFERENCES ── */}
      {activeSheet === "playing-prefs" && (
        <div
          className="absolute inset-0 z-50 bg-[#0f3d2e]/50 backdrop-blur-[2px] flex flex-col justify-end"
          onClick={() => setActiveSheet(null)}
        >
          <div
            className="w-full rounded-t-[28px] bg-[#fffdf7] border-t border-[#0f3d2e]/12 p-5 pb-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-[18px] font-bold text-[#0f3d2e]">Playing Preferences</h3>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-8 h-8 rounded-full bg-[#f5f1e6] flex items-center justify-center text-[#0f3d2e] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f] block mb-2">
                PREFERRED TEES
              </span>
              <div className="grid grid-cols-4 gap-2">
                {(["Red", "Yellow", "White", "Blue"] as const).map((tee) => (
                  <button
                    key={tee}
                    type="button"
                    onClick={() => updatePrefs({ preferredTees: tee })}
                    className={`h-10 rounded-xl text-[13px] font-semibold border cursor-pointer transition-all ${
                      prefs.preferredTees === tee
                        ? "bg-[#0f3d2e] text-[#c9f26b] border-[#0f3d2e]"
                        : "bg-[#f5f1e6] text-[#0f3d2e] border-[#0f3d2e]/10"
                    }`}
                  >
                    {tee}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f] block mb-2">
                DEFAULT FORMAT
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                {(["Stroke Play", "Stableford"] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => updatePrefs({ favouriteFormat: fmt })}
                    className={`h-10 rounded-xl text-[13px] font-semibold border cursor-pointer transition-all ${
                      prefs.favouriteFormat === fmt
                        ? "bg-[#0f3d2e] text-[#c9f26b] border-[#0f3d2e]"
                        : "bg-[#f5f1e6] text-[#0f3d2e] border-[#0f3d2e]/10"
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                showToast?.("Playing preferences saved", "success", "SAVED");
                setActiveSheet(null);
              }}
              className="w-full h-11 rounded-full bg-[#0f3d2e] text-[#fffdf7] text-[13.5px] font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* ── MODAL SHEET: PRIVACY & VISIBILITY ── */}
      {activeSheet === "privacy" && (
        <div
          className="absolute inset-0 z-50 bg-[#0f3d2e]/50 backdrop-blur-[2px] flex flex-col justify-end"
          onClick={() => setActiveSheet(null)}
        >
          <div
            className="w-full rounded-t-[28px] bg-[#fffdf7] border-t border-[#0f3d2e]/12 p-5 pb-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-[18px] font-bold text-[#0f3d2e]">Privacy &amp; Visibility</h3>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-8 h-8 rounded-full bg-[#f5f1e6] flex items-center justify-center text-[#0f3d2e] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              {[
                {
                  key: "shareLiveScorecard" as const,
                  title: "Share Live Scorecard with Friends",
                  desc: "Let accepted golf friends follow your hole-by-hole round live.",
                },
                {
                  key: "allowFriendRequests" as const,
                  title: "Allow Friend Requests",
                  desc: "Let other club members discover and send you friend requests.",
                },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => updatePrefs({ [item.key]: !prefs[item.key] })}
                  className="w-full p-3.5 rounded-2xl bg-[#f5f1e6] flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div>
                    <p className="text-[13.5px] font-semibold text-[#0f3d2e]">{item.title}</p>
                    <p className="text-[11.5px] text-[#0f3d2e]/60 mt-0.5">{item.desc}</p>
                  </div>
                  <div
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                      prefs[item.key] ? "bg-[#0f3d2e] justify-end" : "bg-[#d6d3cb] justify-start"
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full ${
                        prefs[item.key] ? "bg-[#c9f26b]" : "bg-white"
                      }`}
                    />
                  </div>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setActiveSheet(null)}
              className="w-full h-11 rounded-full bg-[#0f3d2e] text-[#fffdf7] text-[13.5px] font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* ── MODAL SHEET: HELP / LEGAL ── */}
      {(activeSheet === "help" || activeSheet === "legal") && (
        <div
          className="absolute inset-0 z-50 bg-[#0f3d2e]/50 backdrop-blur-[2px] flex flex-col justify-end"
          onClick={() => setActiveSheet(null)}
        >
          <div
            className="w-full rounded-t-[28px] bg-[#fffdf7] border-t border-[#0f3d2e]/12 p-5 pb-6 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-[18px] font-bold text-[#0f3d2e]">
                {activeSheet === "help" ? "Help & Clubhouse Support" : "Terms & Privacy Policy"}
              </h3>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-8 h-8 rounded-full bg-[#f5f1e6] flex items-center justify-center text-[#0f3d2e] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[13px] text-[#0f3d2e]/70 leading-relaxed">
              {activeSheet === "help"
                ? "Need help with tournament registration, WHS handicap attestation, or Pro bookings? Reach OpenClubOS support at support@openclubos.com or contact your home club secretary."
                : "OpenClubOS protects your personal data and only shares your public golf profile (name, home club, WHS handicap, and tournament scores) with club organizers and accepted friends. You can export or delete your account at any time."}
            </p>
            <button
              type="button"
              onClick={() => setActiveSheet(null)}
              className="w-full h-11 rounded-full bg-[#0f3d2e] text-[#fffdf7] text-[13.5px] font-semibold cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* ── MODAL SHEET: DELETE ACCOUNT CONFIRMATION ── */}
      {activeSheet === "delete-account" && (
        <div
          className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end"
          onClick={() => !deletingAccount && setActiveSheet(null)}
        >
          <div
            className="w-full rounded-t-[28px] bg-[#fffdf7] border-t border-[#0f3d2e]/12 p-5 pb-6 space-y-4 shadow-2xl text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-16 h-16 mx-auto rounded-[24px] bg-[#f8e2e2] flex items-center justify-center text-[#b91c1c]">
              <Trash2 className="w-7 h-7" />
            </div>
            <div>
              <h3 className="font-serif text-[20px] font-bold text-[#0f3d2e]">Delete Your Account?</h3>
              <p className="text-[13px] text-[#0f3d2e]/65 mt-1 leading-relaxed">
                This permanently deactivates your OpenClubOS login and removes your personal details. This action cannot be undone.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setActiveSheet(null)}
                className="h-11 rounded-full bg-[#f5f1e6] text-[#0f3d2e] text-[13px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingAccount}
                onClick={handleDeleteAccount}
                className="h-11 rounded-full bg-[#b91c1c] text-white text-[13px] font-bold cursor-pointer disabled:opacity-60"
              >
                {deletingAccount ? "Deleting..." : "Delete Account"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
