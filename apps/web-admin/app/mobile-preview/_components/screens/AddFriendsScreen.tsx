"use client";

import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { formatHandicap, formatPlayerName, formatRegistrationCode, isAmateurOnlyTournament, normalizeTournamentDivisions } from "@/lib/utils";
import { resolveMediaUrl } from "@/components/ui/smart-image";
import {
  Smartphone,
  CheckCircle2,
  Trophy,
  Flag,
  FileCode2,
  RotateCcw,
  Sparkles,
  Award,
  Calendar,
  CalendarPlus,
  DollarSign,
  UserCheck,
  LogOut,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Delete,
  Compass,
  Plus,
  Minus,
  Check,
  CheckCheck,
  ShieldCheck,
  ShieldAlert,
  ExternalLink,
  Copy,
  QrCode,
  Link2,
  TableProperties,
  ArrowLeft,
  ArrowRight,
  Info,
  Sliders,
  Maximize2,
  Minimize2,
  Building2,
  AlertTriangle,
  AlertCircle,
  ZoomIn,
  Lock,
  Users,
  Eye,
  EyeOff,
  Mail,
  UserPlus,
  MapPin,
  MapPinOff,
  GraduationCap,
  Search,
  Camera,
  Upload,
  Download,
  Mars,
  Venus,
  Loader2,
  Bell,
  Clock,
  Activity,
  CloudSun,
  Target,
  Send,
  KeyRound,
  X,
  Menu,
  Shield,
  Home,
  CalendarCheck,
  Star,
  Flame,
  Share2,
  Bookmark,
  Heart,
  Banknote,
  Phone,
  RefreshCw,
  BookUser,
  Contact,
  Bot,
  Lightbulb,
  SlidersHorizontal,
  UserMinus,
  Ban,
  MoreHorizontal,
  Trash2,
  Database,
  Crown,
  User,
  Play,
  MessageSquare,
  Layers,
  Mic,
  MoreVertical,
  Tag,
} from "lucide-react";
import {
  UserPlusIcon as SolidUserPlus,
  BellIcon as SolidBell,
  ChatBubbleLeftIcon as SolidChatBubble,
  Bars3Icon as SolidBars3,
  QrCodeIcon as SolidQrCode,
  ExclamationTriangleIcon as SolidExclamationTriangle,
  LockClosedIcon as SolidLockClosed,
} from "@heroicons/react/24/solid";
import { formatNumber, formatTitleCase, subscribeAdminEvents, broadcastAdminEvent, getCurrencySymbol, formatTournamentFee, formatWithOrdinal, formatShortDate, formatDateRange } from "@/lib/utils";
import { getGroupings, type GroupingData } from "@/lib/api/tournaments";
import { COURSE_BANNER_URLS, COURSE_BANNER_PERMUTATION, resolveTournamentBanner, formatFeaturedTournamentTitle } from "@/lib/tournament-banners";
import { getNigerianStates, getNigerianLGAs, NIGERIAN_STATES_LGAS } from "@/lib/nigerian-states-lgas";
import { Country, State, City } from "country-state-city";
import { io } from "socket.io-client";
import jsQR from "jsqr";
import QRCode from "qrcode";
import { toast } from "sonner";

// Extracted modules (phase 1 split)
import type {
  RealTournament,
  CourseHole,
  HoleScore,
  LeaderboardPlayer,
  AuthenticatedPlayer,
  ScreenId,
  DeviceModelId,
  DeviceColorId,
  ViewMode,
  DeviceModelSpec,
  ChassisColorSpec,
  GroupPlayer,
  DummyKeyboardConfig,
} from "../../_lib/types";
import { DEVICE_MODELS, CHASSIS_COLORS } from "../../_lib/constants";
import {
  getTwoInitials,
  addMinutesToTimeString,
  parseTeeTimeStatus,
  generateUniqueQrMatrix,
  getAppOrigin,
  getAppHostname,
  getUserInviteCode,
  getUserNameSlug,
  formatCompactFee,
  formatTournamentDuration,
} from "../../_lib/helpers";
import { GroupPlayerAvatarItem } from "../GroupPlayerAvatarItem";
import { LuxuryClubCrest } from "../LuxuryClubCrest";
import { SplashScreen } from "../SplashScreen";
import { ScoringScreen } from "../ScoringScreen";
import { useAutoRevealCount } from "../../_lib/use-auto-reveal";



export function AddFriendsScreen({ ctx }: { ctx: any }) {
  const {
    activeTournament,
    targetScreen,
    phoneIdx,
    setVirtualKeyboard,
    openVirtualKeyboard,
    showToast,
    copied,
    switchScreen,
    goBack,
    setShowQrCodeModal,
    setQrModalTab,
    setShowContactsConnected,
    showContactsModal,
    setShowContactsModal,
    contactsSearchQuery,
    setContactsSearchQuery,
    contactsTabFilter,
    setContactsTabFilter,
    isSyncingContacts,
    setIsSyncingContacts,
    invitedContactPhones,
    setInvitedContactPhones,
    friendsSearchQuery,
    setFriendsSearchQuery,
    friendsDisplayLimit,
    setFriendsDisplayLimit,
    sentFriendRequests,
    acceptedFriendIds,
    dbAcceptedFriends,
    incomingFriendRequests,
    golfCompetitors,
    isLoadingCompetitors,
    isLoadingMoreCompetitors,
    hasMoreCompetitors,
    totalCompetitorsCount,
    loadMoreGolfCompetitors,
    friendsOnCourse,
    setFriendActionUser,
    blockedUserIds,
    mobileNotifications,
    registeredPlayers,
    authenticatedPlayer,
    isAccountUser,
    isPlayerOnline,
    handleAcceptFriendRequest,
    handleDeclineFriendRequest,
    handleCancelSentFriendRequest,
    handleUnblockUser,
    handleSendFriendRequest,
    openPlayerProfile,
    isTablet
  } = ctx;

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const estimatedPoolCapacity = Math.max(
    (golfCompetitors?.length || 0) +
      (registeredPlayers?.length || 0) +
      (dbAcceptedFriends?.length || 0) +
      (incomingFriendRequests?.length || 0) +
      50,
    Number(totalCompetitorsCount || 0),
    15,
  );
  const friendsAutoReveal = useAutoRevealCount(estimatedPoolCapacity, {
    initialCount: 15,
    step: 15,
    resetKey: friendsSearchQuery,
    rootRef: scrollContainerRef,
  });

  // Automatically fetch the next paginated batch from /members as the user scrolls near the end
  useEffect(() => {
    if (targetScreen !== "add-friends") return;
    if (!hasMoreCompetitors || isLoadingMoreCompetitors) return;
    if (typeof loadMoreGolfCompetitors !== "function") return;
    const loadedCount = golfCompetitors?.length || 0;
    if (friendsAutoReveal.visibleCount >= Math.max(loadedCount - 10, 15)) {
      loadMoreGolfCompetitors();
    }
  }, [
    targetScreen,
    friendsAutoReveal.visibleCount,
    golfCompetitors?.length,
    hasMoreCompetitors,
    isLoadingMoreCompetitors,
    loadMoreGolfCompetitors,
  ]);

  return (
    <>
        {targetScreen === "add-friends" && (() => {
          const phoneAddressBookContacts: Array<{
            id: string;
            name: string;
            phone: string;
            isOnOpenclub: boolean;
            club?: string;
            hcp?: string;
            email?: string;
            source?: string;
            avatar?: string;
          }> = [];

          // 1. Build real golfers pool dynamically from real database members, tournament players, contacts, and friend relationships
          const realGolfersPool: Array<{
            id: string;
            name: string;
            email?: string;
            club: string;
            hcp: string;
            initial: string;
            avatar?: string;
            profilePhoto?: string;
            isPro?: boolean;
            classification?: string;
          }> = (() => {
            const seen = new Set<string>();
            const list: Array<{
              id: string;
              name: string;
              email?: string;
              club: string;
              hcp: string;
              initial: string;
              avatar?: string;
              profilePhoto?: string;
              isPro?: boolean;
              classification?: string;
            }> = [];

            const seenIds = new Set<string>();
            const seenNames = new Set<string>();
            const seenEmails = new Set<string>();

            const tryAddGolfer = (item: {
              id: string;
              name: string;
              email?: string;
              club?: string;
              hcp?: string;
              initial?: string;
              avatar?: string;
              profilePhoto?: string;
              isPro?: boolean;
              classification?: string;
            }) => {
              if (!item.name || !item.name.trim()) return;
              const idKey = String(item.id).toLowerCase().trim();
              const nameKey = item.name.toLowerCase().trim().split(/\s+/).sort().join(" ");
              const emailKey = (item.email || "").toLowerCase().trim();
              const incomingIsPro = Boolean(item.isPro || String(item.classification || "").toUpperCase() === "PROFESSIONAL");

              if (seenIds.has(idKey) || (nameKey && seenNames.has(nameKey)) || (emailKey && seenEmails.has(emailKey))) {
                const existing = list.find((e) => {
                  const eId = String(e.id).toLowerCase().trim();
                  const eName = e.name.toLowerCase().trim().split(/\s+/).sort().join(" ");
                  const eEmail = (e.email || "").toLowerCase().trim();
                  return eId === idKey || (nameKey && eName === nameKey) || (emailKey && eEmail === emailKey);
                });
                if (existing) {
                  existing.isPro = Boolean(existing.isPro || incomingIsPro);
                  if (!existing.classification && item.classification) {
                    existing.classification = item.classification;
                  }
                }
                return;
              }

              seenIds.add(idKey);
              if (nameKey) seenNames.add(nameKey);
              if (emailKey) seenEmails.add(emailKey);

              list.push({
                id: item.id,
                name: item.name,
                email: item.email || "",
                club: item.club || "",
                hcp: item.hcp || "14",
                initial: item.initial || getTwoInitials(item.name),
                avatar: item.avatar || item.profilePhoto,
                profilePhoto: item.profilePhoto || item.avatar,
                isPro: incomingIsPro,
                classification: item.classification,
              });
            };

            // Add real database members
            for (const dbf of dbAcceptedFriends) {
              const dbName = dbf.name || [dbf.firstName, dbf.lastName].filter(Boolean).join(" ") || "Golfer";
              tryAddGolfer({
                id: dbf.id,
                name: dbName,
                email: dbf.email || "",
                club: dbf.club || "",
                hcp: String(dbf.handicap !== undefined && dbf.handicap !== null ? dbf.handicap : (dbf.hcp ?? "14")),
                initial: getTwoInitials(dbName),
                avatar: dbf.profilePhoto || dbf.avatar,
                profilePhoto: dbf.profilePhoto || dbf.avatar,
                isPro: Boolean((dbf as any).isPro || String((dbf as any).classification || "").toUpperCase() === "PROFESSIONAL"),
                classification: (dbf as any).classification,
              });
            }

            for (const m of golfCompetitors) {
              tryAddGolfer({
                id: m.id,
                name: m.name,
                email: m.email || "",
                club: m.club || "",
                hcp: String(m.hcp ?? "14"),
                initial: getTwoInitials(m.name),
                avatar: m.avatar || m.profilePhoto,
                profilePhoto: m.profilePhoto || m.avatar,
                isPro: Boolean((m as any).isPro || String((m as any).classification || "").toUpperCase() === "PROFESSIONAL"),
                classification: (m as any).classification,
              });
            }

            // Add real registered tournament competitors from DB
            for (const rp of registeredPlayers) {
              tryAddGolfer({
                id: rp.id,
                name: rp.name,
                email: rp.email || "",
                club: (rp as any).club || activeTournament?.organizerClub || "",
                hcp: String(rp.handicap ?? "12"),
                initial: getTwoInitials(rp.name),
                avatar: rp.avatar || rp.profilePhoto,
                profilePhoto: rp.profilePhoto || rp.avatar,
                isPro: Boolean((rp as any).isPro || String((rp as any).classification || "").toUpperCase() === "PROFESSIONAL"),
                classification: (rp as any).classification,
              });
            }

            // Add incoming friend request senders so they can be searched
            for (const req of incomingFriendRequests) {
              const sId = req.senderId || req.id;
              if (sId) {
                tryAddGolfer({
                  id: sId,
                  name: req.senderName || req.name || "Golfer",
                  email: req.senderEmail || req.email || "",
                  club: req.senderClub || req.club || "",
                  hcp: String(req.senderHcp || req.hcp || "0.0"),
                  initial: getTwoInitials(req.senderName || req.name || "Golfer"),
                  avatar: req.senderAvatar || req.avatar,
                  profilePhoto: req.senderProfilePhoto || req.profilePhoto || req.senderAvatar,
                  isPro: Boolean((req as any).isPro || String((req as any).classification || "").toUpperCase() === "PROFESSIONAL"),
                  classification: (req as any).classification,
                });
              }
            }

            // Add friend request senders from notifications
            for (const n of mobileNotifications) {
              if (n.data?.type === "FRIEND_REQUEST" || n.type === "FRIEND_REQUEST") {
                const sId = n.data?.senderId || n.senderId || n.id;
                if (sId) {
                  const sName = n.data?.senderName || n.senderName || n.title || "Golfer";
                  tryAddGolfer({
                    id: sId,
                    name: sName,
                    email: n.data?.senderEmail || n.senderEmail || n.email || "",
                    club: n.data?.senderClub || n.senderClub || "",
                    hcp: String(n.data?.senderHcp || n.senderHcp || "0.0"),
                    initial: getTwoInitials(sName),
                    avatar: n.data?.senderAvatar || n.avatar,
                    profilePhoto: n.data?.senderProfilePhoto || n.profilePhoto,
                    isPro: Boolean(n.data?.isPro || n.isPro || String(n.data?.classification || n.classification || "").toUpperCase() === "PROFESSIONAL"),
                    classification: n.data?.classification || n.classification,
                  });
                }
              }
            }

            // Add friends on course
            for (const f of friendsOnCourse) {
              if (f.id) {
                tryAddGolfer({
                  id: f.id,
                  name: f.name || "Golfer",
                  email: (f as any).email || "",
                  club: (f as any).club || "",
                  hcp: String((f as any).hcp || "0.0"),
                  initial: getTwoInitials(f.name || "Golfer"),
                  avatar: (f as any).avatar,
                  profilePhoto: (f as any).avatar,
                  isPro: Boolean((f as any).isPro || String((f as any).classification || "").toUpperCase() === "PROFESSIONAL"),
                  classification: (f as any).classification,
                });
              }
            }

            // Pool strictly sourced from database members, tournament competitors, and incoming requests

            const normalizePersonName = (val?: string | null) =>
              String(val || "")
                .replace(/^pro\.?\s+/i, "")
                .replace(/\s+/g, " ")
                .toLowerCase()
                .trim();

            const currentId = String(authenticatedPlayer?.id || "").toLowerCase().trim();
            const currentName = normalizePersonName(authenticatedPlayer?.name);
            const currentEmail = String(authenticatedPlayer?.email || "").toLowerCase().trim();

            return list.filter((p) => {
              const pId = String(p.id || "").toLowerCase().trim();
              const pName = normalizePersonName(p.name);
              const pEmail = String(p.email || "").toLowerCase().trim();

              if (currentId && pId && pId === currentId) return false;
              if (currentName && pName && pName === currentName) return false;
              if (currentEmail && pEmail && pEmail === currentEmail) return false;
              if (isAccountUser(p)) return false;

              // Mutual invisibility: Blocked users are completely hidden from friend suggestions and discovery
              const isBlocked = blockedUserIds.some((bId: any) => {
                const bLower = String(bId).toLowerCase().trim();
                return bLower === pId || bLower === pName || (pEmail && bLower === pEmail);
              });
              if (isBlocked) return false;

              // Check if golfer has sent an incoming friend request waiting for acceptance.
              const isIncomingRequest = incomingFriendRequests.some((req: any) => {
                const rId = req.senderId || req.id || req.userId;
                const rName = req.senderName || req.name;
                const rEmail = req.senderEmail || req.email;
                if (rId && String(rId).toLowerCase().trim() === pId) return true;
                if (rName && String(rName).toLowerCase().trim() === pName) return true;
                if (rEmail && pEmail && String(rEmail).toLowerCase().trim() === pEmail) return true;
                return false;
              });

              const isConnected =
                acceptedFriendIds.some((id: string) => String(id).toLowerCase().trim() === pId) ||
                acceptedFriendIds.some((id: string) => String(id).toLowerCase().trim() === pName) ||
                dbAcceptedFriends.some((f: any) => {
                  const fId = String(f.id).toLowerCase().trim();
                  const fName = (f.name || [f.firstName, f.lastName].filter(Boolean).join(" ")).toLowerCase().trim();
                  const fEmail = (f.email || "").toLowerCase().trim();
                  return fId === pId || fName === pName || (fEmail && pEmail && fEmail === pEmail);
                });

              (p as any)._isIncoming = isIncomingRequest;
              (p as any)._isConnected = isConnected;
              return true;
            });
          })();

          const q = friendsSearchQuery.trim().toLowerCase();
          const allMatchedGolfers: any[] = q
            ? realGolfersPool.filter(
              (p) =>
                p.name.toLowerCase().includes(q) ||
                (p.email && p.email.toLowerCase().includes(q))
            )
            : realGolfersPool;
          const displayedGolfers = q
            ? allMatchedGolfers.slice(0, friendsAutoReveal.visibleCount)
            : allMatchedGolfers;
          const hasMoreResults = Boolean(q && allMatchedGolfers.length > displayedGolfers.length);

          // Populate real contacts list: (1) any real contacts picked via Web Contact Picker API
          // matched against real DB golfers, plus (2) real Openclub Golf golfers from club & network (zero dummy data)
          const myClubLower = String(authenticatedPlayer?.club || "").trim().toLowerCase();
          const seenContactKeys = new Set<string>();
          let pickedContacts: Array<{ name: string; phone: string; email?: string }> = [];
          if (typeof window !== "undefined") {
            try {
              const raw = sessionStorage.getItem("openclub_real_picked_contacts");
              if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) pickedContacts = parsed;
              }
            } catch {
              pickedContacts = [];
            }
          }
          for (const pc of pickedContacts) {
            const pcEmail = String(pc.email || "").trim().toLowerCase();
            const pcName = String(pc.name || "").trim().toLowerCase();
            const match = realGolfersPool.find(
              (g) =>
                (pcEmail && g.email && g.email.toLowerCase() === pcEmail) ||
                (pcName && g.name.toLowerCase() === pcName),
            );
            if (match) {
              const key = `id:${match.id}`;
              if (!seenContactKeys.has(key)) {
                seenContactKeys.add(key);
                phoneAddressBookContacts.push({
                  id: match.id,
                  name: match.name,
                  phone: pc.phone || match.email || "",
                  isOnOpenclub: true,
                  club: match.club,
                  hcp: match.hcp,
                  email: match.email,
                  avatar: match.avatar || match.profilePhoto,
                  source: "phone_match",
                });
              }
            } else if (pc.name || pc.phone) {
              const key = `phone:${pc.phone || pc.name}`;
              if (!seenContactKeys.has(key)) {
                seenContactKeys.add(key);
                phoneAddressBookContacts.push({
                  id: `contact-${phoneAddressBookContacts.length}`,
                  name: pc.name || pc.phone,
                  phone: pc.phone || pc.email || "",
                  isOnOpenclub: false,
                  email: pc.email,
                  source: "phone_invite",
                });
              }
            }
          }
          const sortedRealNetwork = [...realGolfersPool].sort((a, b) => {
            const aSame = myClubLower && a.club.toLowerCase() === myClubLower ? 0 : 1;
            const bSame = myClubLower && b.club.toLowerCase() === myClubLower ? 0 : 1;
            return aSame - bSame;
          });
          for (const g of sortedRealNetwork) {
            const key = `id:${g.id}`;
            if (seenContactKeys.has(key)) continue;
            seenContactKeys.add(key);
            phoneAddressBookContacts.push({
              id: g.id,
              name: g.name,
              phone: g.email || g.club,
              isOnOpenclub: true,
              club: g.club,
              hcp: g.hcp,
              email: g.email,
              avatar: g.avatar || g.profilePhoto,
              source: myClubLower && g.club.toLowerCase() === myClubLower ? "clubmate" : "network",
            });
          }

          const connectedGolfers = realGolfersPool.filter((p) => (p as any)._isConnected);
          const suggestedGolfers = realGolfersPool.filter((p) => !(p as any)._isIncoming && !(p as any)._isConnected && !sentFriendRequests.includes(p.id));
          const displayedSuggestedGolfers = suggestedGolfers.slice(0, friendsAutoReveal.visibleCount);
          const hasMoreSuggested = suggestedGolfers.length > displayedSuggestedGolfers.length || Boolean(hasMoreCompetitors);

          const cq = contactsSearchQuery.trim().toLowerCase();
          const displayedContacts = phoneAddressBookContacts.filter((c) => {
            if (contactsTabFilter === "on_app" && !c.isOnOpenclub) return false;
            if (contactsTabFilter === "invite" && c.isOnOpenclub) return false;
            if (!cq) return true;
            return (
              c.name.toLowerCase().includes(cq) ||
              c.phone.toLowerCase().includes(cq) ||
              ("club" in c && (c as any).club && (c as any).club.toLowerCase().includes(cq))
            );
          });

          return (
            <div className="flex-1 h-full flex flex-col bg-[#f5f1e6] relative overflow-hidden">
              {/* FIXED TOP SECTION: Top Navigation Bar + Search Bar (Strictly Non-Scrollable) */}
              <div className="w-full shrink-0 z-20 bg-white border-b border-slate-200/60 shadow-2xs">
                <div className="w-full px-6 pt-4 pb-3 space-y-3">
                  {/* Top Navigation Bar: Unified 16px top offset, 24px horizontal gutters */}
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => (typeof goBack === "function" ? goBack("hub") : switchScreen("hub"))}
                      className="h-10 w-10 rounded-full border border-slate-200 bg-white shadow-2xs flex items-center justify-center text-[#0f3d2e] hover:bg-slate-50 active:scale-95 transition-all cursor-pointer shrink-0"
                      title="Back to Hub"
                      aria-label="Back"
                    >
                      <ArrowLeft className="h-5 w-5 text-[#0f3d2e] stroke-[2.2]" />
                    </button>
                    <h2 className="text-base font-bold text-[#0f3d2e]">Add Friends</h2>
                    <div className="w-10 shrink-0 pointer-events-none" />
                  </div>

                  {/* Search Input Bar (Fixed at top with header) */}
                  <div className="relative">
                    <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#8CA0BA]" />
                    <input
                      type="text"
                      value={friendsSearchQuery}
                      onFocus={() => {
                        openVirtualKeyboard({
                          phoneIndex: phoneIdx,
                          type: "text",
                          title: "Search Friends",
                          queryValue: friendsSearchQuery,
                          onInput: (char: any) => {
                            setFriendsSearchQuery((prev: any) => {
                              const next = prev + char;
                              setVirtualKeyboard((k: any) => (k ? { ...k, queryValue: next } : null));
                              return next;
                            });
                            setFriendsDisplayLimit(4);
                          },
                          onBackspace: () => {
                            setFriendsSearchQuery((prev: any) => {
                              const next = prev.slice(0, -1);
                              setVirtualKeyboard((k: any) => (k ? { ...k, queryValue: next } : null));
                              return next;
                            });
                            setFriendsDisplayLimit(4);
                          },
                        });
                      }}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFriendsSearchQuery(val);
                        setFriendsDisplayLimit(4);
                        setVirtualKeyboard((k: any) => (k ? { ...k, queryValue: val } : null));
                      }}
                      placeholder="Search by name or email..."
                      className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/12 text-xs font-medium text-[#0f3d2e] placeholder:text-[#8CA0BA] focus:outline-hidden focus:border-[#1f6b4f] focus:ring-2 focus:ring-[#009A60]/20 transition-all"
                    />
                    {friendsSearchQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setFriendsSearchQuery("");
                          setFriendsDisplayLimit(4);
                          setVirtualKeyboard((k: any) => (k ? { ...k, queryValue: "" } : null));
                        }}
                        className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                        title="Clear search"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* SCROLLABLE BODY CONTENT */}
              <div ref={scrollContainerRef} className="flex-1 overflow-y-auto">
                <div className="w-full px-4 py-4 space-y-4 pb-8">
                  {/* Find from Contacts Deep Green Card Banner with Fitted Topographic Contour Background */}
                  <div
                    onClick={() => {
                      switchScreen("sync-contacts");
                    }}
                    className="w-full bg-[#052417] hover:bg-[#072d1d] rounded-[22px] p-4 sm:p-4.5 border border-[#0D3826] shadow-[0_8px_24px_rgba(0,0,0,0.18)] flex items-center justify-between text-white cursor-pointer transition-colors select-none relative overflow-hidden group"
                  >
                    {/* Fitted Background Pattern: Elegant Golf Topographic & Elevation Contour Curves */}
                    <svg
                      className="absolute inset-0 w-full h-full pointer-events-none opacity-25 transition-opacity duration-300 group-hover:opacity-35"
                      viewBox="0 0 360 84"
                      fill="none"
                      preserveAspectRatio="none"
                    >
                      <defs>
                        <radialGradient id="contactsCardGlow" cx="85%" cy="50%" r="65%">
                          <stop offset="0%" stopColor="#10B981" stopOpacity="0.25" />
                          <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
                        </radialGradient>
                      </defs>
                      <rect width="100%" height="100%" fill="url(#contactsCardGlow)" />
                      {/* Elevation contour curves */}
                      <path d="M-20 54 Q 65 18, 145 48 T 290 26 T 385 52" stroke="#10B981" strokeWidth="1.3" fill="none" opacity="0.8" />
                      <path d="M-10 72 Q 80 32, 175 66 T 320 42 T 395 68" stroke="#10B981" strokeWidth="1.1" fill="none" opacity="0.6" />
                      <path d="M-15 28 Q 90 64, 210 22 T 375 40" stroke="#10B981" strokeWidth="0.9" strokeDasharray="3 3" fill="none" opacity="0.5" />
                      {/* Concentric elevation rings around action zone */}
                      <circle cx="310" cy="42" r="32" stroke="#10B981" strokeWidth="1" strokeDasharray="2 3" opacity="0.75" />
                      <circle cx="310" cy="42" r="54" stroke="#10B981" strokeWidth="0.8" opacity="0.5" />
                      <circle cx="310" cy="42" r="76" stroke="#10B981" strokeWidth="0.6" opacity="0.3" />
                    </svg>

                    <div className="relative z-10 min-w-0 flex-1 pr-3">
                      <h3 className="text-[15px] font-bold text-white leading-tight">
                        Find from Contacts
                      </h3>
                      <p className="text-xs text-[#8FAEA2] mt-1 leading-snug">
                        Connect to see who&apos;s on Openclub Golf
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        switchScreen("sync-contacts");
                      }}
                      className="relative z-10 px-4 py-2 rounded-full bg-white hover:bg-slate-100 text-[#052417] font-bold text-[10.5px] tracking-wider uppercase transition-all shadow-2xs active:scale-95 cursor-pointer shrink-0"
                    >
                      CONNECT
                    </button>
                  </div>


                  {(() => {
                    const renderGolferCard = (player: any) => {
                      const pId = String(player.id).toLowerCase().trim();
                      const pName = player.name.toLowerCase().trim();
                      const pEmail = (player.email || "").toLowerCase().trim();
                      const isSent =
                        sentFriendRequests.includes(player.id) ||
                        sentFriendRequests.some((id: string) => {
                          const sLower = String(id).toLowerCase().trim();
                          return sLower === pId || (pName && sLower === pName) || (pEmail && sLower === pEmail);
                        });
                      const isConnected =
                        !isSent &&
                        (acceptedFriendIds.some((id: string) => {
                          const aLower = String(id).toLowerCase().trim();
                          return aLower === pId || (pName && aLower === pName) || (pEmail && aLower === pEmail);
                        }));
                      const isBlocked = blockedUserIds.some((bId: any) => {
                        const bLower = String(bId).toLowerCase().trim();
                        return bLower === pId || bLower === pName || (pEmail && bLower === pEmail);
                      });
                      const matchingIncomingReq = incomingFriendRequests.find((req: any) => {
                        const rId = (req.senderId || req.id || req.userId || "").toString().toLowerCase().trim();
                        const rName = (req.senderName || req.name || "").toString().toLowerCase().trim();
                        const rEmail = (req.senderEmail || req.email || "").toString().toLowerCase().trim();
                        if (rId && rId === pId) return true;
                        if (rName && rName === pName) return true;
                        if (rEmail && pEmail && rEmail === pEmail) return true;
                        return false;
                      }) || ((player as any)._isIncoming ? {
                        id: `req_${player.id}`,
                        senderId: player.id,
                        senderName: player.name,
                        senderClub: player.club,
                        senderHcp: player.hcp,
                      } : null);
                      const isIncoming = !!matchingIncomingReq;

                      return (
                        <div
                          key={player.id}
                          onClick={() => openPlayerProfile?.(player)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              openPlayerProfile?.(player);
                            }
                          }}
                          className="w-full bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-3.5 flex items-center justify-between gap-3 transition-all hover:border-[#1f6b4f]/35 active:scale-[0.99] cursor-pointer"
                        >
                          {/* Left: Avatar with Verified Check Badge (Verified Players Only) */}
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div className="relative shrink-0">
                              {player.avatar || player.profilePhoto ? (
                                <img
                                  src={resolveMediaUrl(player.avatar || player.profilePhoto)}
                                  alt={player.name}
                                  loading="lazy"
                                  decoding="async"
                                  className="w-11 h-11 rounded-full object-cover border border-slate-200"
                                  onError={(e) => {
                                    (e.currentTarget as HTMLElement).style.display = "none";
                                    const fallback = (e.currentTarget.parentElement?.querySelector(".avatar-initials-fallback") as HTMLElement);
                                    if (fallback) fallback.style.display = "flex";
                                  }}
                                />
                              ) : null}
                              <div
                                className={`w-11 h-11 rounded-full bg-[#0f3d2e] text-white font-bold text-sm items-center justify-center avatar-initials-fallback uppercase select-none ${player.avatar || player.profilePhoto ? "hidden" : "flex"}`}
                              >
                                {getTwoInitials(player.name)}
                              </div>
                              {Boolean((player as any).isVerifiedPro) && (
                                <div className="w-4 h-4 rounded-full bg-[#0f3d2e] border-2 border-white flex items-center justify-center text-white absolute -bottom-0.5 -right-0.5 shadow-xs">
                                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                                </div>
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                                <h4 className="text-[14px] font-bold text-[#0f3d2e] leading-tight">
                                  {formatPlayerName(player.name, player)}
                                </h4>
                                {isConnected && (
                                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-[#f5f1e6] text-[#1f6b4f] text-[9px] font-bold border border-[#0f3d2e]/15 shrink-0 select-none">Friend</span>
                                )}
                              </div>
                              {/* Demarcation line '|' instead of dot '•' */}
                              <p className="text-[12px] font-medium text-[#64748B] truncate leading-tight mt-0.5 flex items-center">
                                <span className="truncate">{player.club || "Openclub Golf Member"}</span>
                                <span className="mx-1.5 text-slate-300 font-normal shrink-0">|</span>
                                <span className="shrink-0">{formatHandicap(player.hcp, "12.0")} HCP</span>
                              </p>
                            </div>
                          </div>

                          {/* Right Action Button: Authenticated Interactive States */}
                          <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
                            {isConnected ? (
                              /* Accepted Friend State: circular 3-dots action button */
                              <div className="flex items-center shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setFriendActionUser({
                                    id: player.id,
                                    name: player.name,
                                    club: player.club,
                                    hcp: player.hcp,
                                    avatar: player.avatar,
                                    profilePhoto: player.profilePhoto,
                                  })}
                                  className="w-9 h-9 rounded-full bg-[#f1f5f9]/80 hover:bg-[#e2e8f0] text-slate-600 hover:text-[#0f3d2e] border border-slate-200/90 flex items-center justify-center transition-all cursor-pointer active:scale-95 shadow-2xs shrink-0"
                                  title={`Manage connection with ${player.name}`}
                                  aria-label="Golfer Options"
                                >
                                  <MoreHorizontal className="w-4 h-4 stroke-[2.2]" />
                                </button>
                              </div>
                            ) : isBlocked ? (
                              /* Blocked State: Displays Unblock pill button */
                              <button
                                type="button"
                                onClick={() => handleUnblockUser(player.id, player.name)}
                                className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 text-xs font-semibold border border-slate-300 transition-all cursor-pointer shrink-0 shadow-2xs"
                                title={`Unblock ${player.name}`}
                                aria-label="Unblock Golfer"
                              >
                                Unblock
                              </button>
                            ) : isIncoming ? (
                              /* Incoming Friend Request State: Displays mark icon button (accept) + cancel icon button (decline) */
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleAcceptFriendRequest(matchingIncomingReq)}
                                  className="w-8 h-8 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white flex items-center justify-center shadow-2xs transition-all cursor-pointer active:scale-95"
                                  title={`Accept friend request from ${player.name}`}
                                  aria-label="Accept Request"
                                >
                                  <Check className="w-4 h-4 stroke-[2.8]" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeclineFriendRequest(matchingIncomingReq)}
                                  className="w-8 h-8 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200/80 flex items-center justify-center text-rose-500 hover:text-rose-600 transition-colors cursor-pointer active:scale-95 shadow-2xs"
                                  title={`Decline friend request from ${player.name}`}
                                  aria-label="Decline Request"
                                >
                                  <X className="w-3.5 h-3.5 stroke-[2.5]" />
                                </button>
                              </div>
                            ) : isSent ? (
                              /* Sent Friend Request State: Displays SENT text + subtle red circular X cancel button */
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                                  SENT
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCancelSentFriendRequest(player.id)}
                                  className="w-8 h-8 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200/80 flex items-center justify-center text-rose-500 hover:text-rose-600 transition-colors cursor-pointer active:scale-95 shadow-2xs"
                                  title="Cancel Request"
                                  aria-label="Cancel Request"
                                >
                                  <X className="w-3.5 h-3.5 stroke-[2.5]" />
                                </button>
                              </div>
                            ) : (
                              /* Unsent State: Displays circular emerald add friend button */
                              <button
                                type="button"
                                onClick={() => handleSendFriendRequest(player.id, player)}
                                className="w-9 h-9 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] active:scale-95 text-white flex items-center justify-center shadow-2xs transition-all cursor-pointer shrink-0"
                                title={`Add ${player.name}`}
                                aria-label="Add Friend"
                              >
                                <UserPlus className="w-4 h-4 text-white" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    };

                    if (q) {
                      return (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between pt-1">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                              SEARCH RESULTS ({allMatchedGolfers.length})
                            </span>
                            {allMatchedGolfers.length > 0 && (
                              <span className="text-[10px] font-bold text-[#94A3B8] tracking-wide">
                                {displayedGolfers.length < allMatchedGolfers.length
                                  ? `Showing ${displayedGolfers.length} of ${allMatchedGolfers.length}`
                                  : `All ${allMatchedGolfers.length}`}
                              </span>
                            )}
                          </div>
                          <div className="space-y-1.5">
                            {displayedGolfers.length > 0 ? (
                              displayedGolfers.map(renderGolferCard)
                            ) : (
                              <div className="py-12 text-center">
                                <div className="w-[76px] h-[76px] rounded-[24px] bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center mx-auto mb-4 text-[#0f3d2e] shadow-xs">
                                  <UserPlus className="w-8 h-8 text-[#1f6b4f]" />
                                </div>
                                <p className="text-base font-bold text-[#0f3d2e] mb-1">No Golfers Found</p>
                                <p className="text-xs text-[#64748B] max-w-[240px] mx-auto leading-relaxed">
                                  Try searching by a different name or email.
                                </p>
                              </div>
                            )}
                            {hasMoreResults && (
                              <div ref={friendsAutoReveal.sentinelRef} className="h-2 w-full" aria-hidden="true" />
                            )}
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div className="space-y-5">
                        {/* 3. PLAYERS YOU MAY KNOW (All golfers with IntersectionObserver lazy loading) */}
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between pt-1">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                              PLAYERS YOU MAY KNOW{suggestedGolfers.length > 0 ? ` (${suggestedGolfers.length}${hasMoreCompetitors ? "+" : ""})` : ""}
                            </span>
                            {suggestedGolfers.length > 0 && (
                              <span className="text-[10px] font-bold text-[#94A3B8] tracking-wide">
                                {displayedSuggestedGolfers.length < suggestedGolfers.length || hasMoreCompetitors
                                  ? `Showing ${displayedSuggestedGolfers.length} of ${suggestedGolfers.length}${hasMoreCompetitors ? "+" : ""}`
                                  : `All ${suggestedGolfers.length}`}
                              </span>
                            )}
                          </div>
                          <div className="space-y-1.5">
                            {displayedSuggestedGolfers.length > 0 ? (
                              <>
                                {displayedSuggestedGolfers.map(renderGolferCard)}
                                {hasMoreSuggested && (
                                  <div
                                    ref={friendsAutoReveal.sentinelRef}
                                    className="py-3 flex items-center justify-center gap-2 text-[11px] font-semibold text-[#64748B]"
                                  >
                                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1f6b4f]" />
                                    <span>{isLoadingMoreCompetitors ? "Loading more golfers..." : "Scroll for more..."}</span>
                                  </div>
                                )}
                              </>
                            ) : isLoadingCompetitors ? (
                              <div className="space-y-2 animate-pulse" aria-label="Loading golfers">
                                {[0, 1, 2, 3, 4].map((idx) => (
                                  <div
                                    key={idx}
                                    className="w-full bg-white rounded-2xl border border-slate-200/90 p-3.5 flex items-center justify-between gap-3"
                                  >
                                    <div className="flex items-center gap-3 min-w-0 flex-1">
                                      <div className="w-11 h-11 rounded-full bg-[#0f3d2e]/12 shrink-0" />
                                      <div className="space-y-2 flex-1 min-w-0">
                                        <div className="h-3.5 w-36 rounded-md bg-[#0f3d2e]/15" />
                                        <div className="h-2.5 w-28 rounded-md bg-[#0f3d2e]/8" />
                                      </div>
                                    </div>
                                    <div className="w-9 h-9 rounded-full bg-[#0f3d2e]/10 shrink-0" />
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="py-8 px-4 text-center">
                                <div className="w-14 h-14 rounded-2xl bg-[#c9f26b] border border-[#0f3d2e]/15 flex items-center justify-center mx-auto mb-3 text-[#0f3d2e] shadow-xs">
                                  <Users className="w-6 h-6 text-[#0f3d2e]" />
                                </div>
                                <h4 className="text-[14px] font-bold text-[#0f3d2e] mb-1">
                                  All Caught Up!
                                </h4>
                                <p className="text-[12px] text-[#64748B] max-w-[260px] mx-auto leading-relaxed">
                                  You are connected with all recommended golfers right now.
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Interactive Find from Contacts Bottom Drawer Sheet */}
              {showContactsModal && (
                <div
                  className="absolute inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150"
                  onClick={() => setShowContactsModal(false)}
                >
                  <div
                    className="w-full max-w-[560px] mx-auto bg-[#f5f1e6] rounded-t-[28px] px-5 pt-3 pb-6 shadow-2xl space-y-3.5 border-t border-[#0f3d2e]/12 flex flex-col max-h-[88%] animate-in slide-in-from-bottom duration-200"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* Bottom sheet drag handle */}
                    <div className="w-10 h-1 bg-[#0f3d2e]/15 rounded-full mx-auto mb-1 shrink-0" />

                    {/* Header: Address Book Squircle Badge + Title + Close Button */}
                    <div className="flex items-center justify-between pb-2 border-b border-[#0f3d2e]/10 shrink-0">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#c9f26b] border border-[#0f3d2e]/15 flex items-center justify-center text-[#0f3d2e] shadow-xs shrink-0">
                          <BookUser className="w-5 h-5 text-[#0f3d2e]" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-snug truncate">
                            Find Golfers
                          </h3>
                          <p className="text-[12.5px] font-normal text-[#0f3d2e]/60 leading-snug">
                            Clubmates &amp; phone contacts on Openclub Golf
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowContactsModal(false)}
                        className="w-9 h-9 rounded-xl border border-[#0f3d2e]/12 bg-[#fffdf7] hover:bg-white flex items-center justify-center text-[#0f3d2e]/70 cursor-pointer transition-colors shrink-0"
                        title="Close"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Connected Directory Status Card */}
                    <div className="bg-[#fffdf7] border border-[#0f3d2e]/12 rounded-2xl p-3.5 flex items-center justify-between gap-3 shrink-0 shadow-2xs">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-full bg-[#c9f26b] border border-[#0f3d2e]/10 text-[#0f3d2e] flex items-center justify-center shrink-0 shadow-xs">
                          <Check className="w-5 h-5 stroke-[2.8] text-[#0f3d2e]" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-bold text-[15px] text-[#0f3d2e] leading-tight">
                            Club &amp; Network Directory
                          </h4>
                          <span className="text-[10.5px] font-bold text-[#1f6b4f] tracking-wider uppercase block mt-0.5">
                            {phoneAddressBookContacts.length} {phoneAddressBookContacts.length === 1 ? "GOLFER" : "GOLFERS"} FOUND
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isSyncingContacts}
                        onClick={async () => {
                          setIsSyncingContacts(true);
                          try {
                            const navAny = typeof navigator !== "undefined" ? (navigator as any) : null;
                            if (navAny?.contacts && typeof navAny.contacts.select === "function") {
                              try {
                                const selected = await navAny.contacts.select(["name", "tel", "email"], { multiple: true });
                                if (Array.isArray(selected) && selected.length > 0) {
                                  const picked = selected
                                    .map((c: any) => ({
                                      name: Array.isArray(c.name) ? String(c.name[0] || "").trim() : String(c.name || "").trim(),
                                      phone: Array.isArray(c.tel) ? String(c.tel[0] || "").trim() : String(c.tel || "").trim(),
                                      email: Array.isArray(c.email) ? String(c.email[0] || "").trim() : String(c.email || "").trim(),
                                    }))
                                    .filter((c) => c.name || c.phone || c.email);
                                  if (picked.length > 0) {
                                    sessionStorage.setItem("openclub_real_picked_contacts", JSON.stringify(picked));
                                  }
                                }
                              } catch {
                                // User dismissed picker; proceed with club/network refresh
                              }
                            }
                            if (typeof ctx.refreshDiscoveryPlayers === "function") {
                              await ctx.refreshDiscoveryPlayers();
                            }
                            showToast(
                              phoneAddressBookContacts.length > 0
                                ? `Refreshed! ${phoneAddressBookContacts.length} golfers available on Openclub Golf.`
                                : "Directory refreshed. No matching golfers found yet.",
                              "success",
                              "DIRECTORY UPDATED"
                            );
                          } finally {
                            setIsSyncingContacts(false);
                          }
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-[#f5f1e6] hover:bg-[#c9f26b]/40 text-[#0f3d2e] text-[11px] font-bold border border-[#0f3d2e]/12 flex items-center gap-1.5 shadow-2xs cursor-pointer transition-all active:scale-95 shrink-0 whitespace-nowrap"
                        title="Refresh contacts & golfers"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 text-[#1f6b4f] ${isSyncingContacts ? "animate-spin" : ""}`} />
                        <span>{isSyncingContacts ? "SYNCING..." : "SYNC"}</span>
                      </button>
                    </div>

                    {/* In-App Standardized Search Input */}
                    <div className="shrink-0">
                      <div className="relative flex items-center bg-[#fffdf7] border border-[#0f3d2e]/12 rounded-2xl px-3.5 py-2.5 focus-within:border-[#1f6b4f] focus-within:ring-2 focus-within:ring-[#0f3d2e]/10 transition-all">
                        <Search className="w-4 h-4 text-[#1f6b4f]/70 mr-2.5 shrink-0 pointer-events-none" />
                        <input
                          type="text"
                          value={contactsSearchQuery}
                          onChange={(e) => setContactsSearchQuery(e.target.value)}
                          placeholder="Search golfers by name or phone..."
                          className="w-full bg-transparent text-xs text-[#0f3d2e] placeholder:text-[#0f3d2e]/45 focus:outline-hidden font-sans font-medium"
                        />
                        {contactsSearchQuery && (
                          <button
                            type="button"
                            onClick={() => setContactsSearchQuery("")}
                            className="ml-2 text-[#0f3d2e]/50 hover:text-[#0f3d2e] cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Segmented Filter Pills (single-line, zero wrapping) */}
                    <div className="flex items-center justify-between gap-1.5 shrink-0 bg-[#fffdf7] p-1 rounded-full border border-[#0f3d2e]/10">
                      <button
                        type="button"
                        onClick={() => setContactsTabFilter("all")}
                        className={`flex-1 py-2 px-2 rounded-full text-[11px] font-bold transition-all cursor-pointer text-center whitespace-nowrap ${contactsTabFilter === "all"
                          ? "bg-[#0f3d2e] text-white shadow-xs"
                          : "text-[#0f3d2e]/65 hover:text-[#0f3d2e]"
                          }`}
                      >
                        ALL ({phoneAddressBookContacts.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setContactsTabFilter("on_app")}
                        className={`flex-1 py-2 px-2 rounded-full text-[11px] font-bold transition-all cursor-pointer text-center whitespace-nowrap ${contactsTabFilter === "on_app"
                          ? "bg-[#0f3d2e] text-white shadow-xs"
                          : "text-[#0f3d2e]/65 hover:text-[#0f3d2e]"
                          }`}
                      >
                        ON APP ({phoneAddressBookContacts.filter((c) => c.isOnOpenclub).length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setContactsTabFilter("invite")}
                        className={`flex-1 py-2 px-2 rounded-full text-[11px] font-bold transition-all cursor-pointer text-center whitespace-nowrap ${contactsTabFilter === "invite"
                          ? "bg-[#0f3d2e] text-white shadow-xs"
                          : "text-[#0f3d2e]/65 hover:text-[#0f3d2e]"
                          }`}
                      >
                        INVITE ({phoneAddressBookContacts.filter((c) => !c.isOnOpenclub).length})
                      </button>
                    </div>

                    {/* Eyebrow Label: MATCHES FOUND */}
                    <div className="shrink-0 pt-1">
                      <span className="text-[11px] font-bold tracking-[0.14em] text-[#1f6b4f] uppercase block">
                        MATCHES FOUND
                      </span>
                    </div>

                    {/* Matches List */}
                    <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 min-h-[160px] max-h-[300px]">
                      {displayedContacts.length === 0 ? (
                        <div className="py-8 text-center text-xs text-[#0f3d2e]/55">
                          {contactsSearchQuery
                            ? <>No golfers found matching &ldquo;{contactsSearchQuery}&rdquo;</>
                            : "No golfers found yet."}
                        </div>
                      ) : (
                        displayedContacts.map((contact) => {
                          const isSent = sentFriendRequests.includes(contact.id);
                          const isAccepted = acceptedFriendIds.includes(contact.id);
                          const isContactBlocked = blockedUserIds.some((bId: any) => {
                            const bLower = String(bId).toLowerCase().trim();
                            return bLower === String(contact.id).toLowerCase().trim() || bLower === contact.name.toLowerCase().trim();
                          });
                          const isInvited = invitedContactPhones.includes(contact.phone);

                          return (
                            <div
                              key={contact.id}
                              className="p-3.5 rounded-2xl border border-[#0f3d2e]/10 bg-[#fffdf7] hover:border-[#0f3d2e]/25 transition-all flex items-center justify-between gap-3 shadow-2xs"
                            >
                              <div className="flex items-center gap-3 min-w-0 flex-1">
                                {/* Avatar with Bottom-Right Green Active Dot */}
                                <div className="relative shrink-0">
                                  {contact.avatar ? (
                                    <img
                                      src={resolveMediaUrl(contact.avatar)}
                                      alt={contact.name}
                                      className="w-11 h-11 rounded-full object-cover border border-slate-200/80 shadow-2xs"
                                    />
                                  ) : (
                                    <div className="w-11 h-11 rounded-full bg-[#0f3d2e] text-white font-bold text-xs flex items-center justify-center uppercase select-none shadow-2xs">
                                      {getTwoInitials(contact.name)}
                                    </div>
                                  )}
                                  {/* Green Online / Active Status Dot (Only if online, zero color if offline) */}
                                  {isPlayerOnline(contact) && (
                                    <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#0f3d2e] border-2 border-white shadow-2xs pointer-events-none" />
                                  )}
                                </div>

                                <div className="min-w-0 flex-1">
                                  <h5 className="text-[14.5px] font-bold text-[#0f3d2e] leading-tight truncate">
                                    {contact.name}
                                  </h5>
                                  <p className="text-[12px] text-[#64748B] leading-tight mt-0.5 truncate">
                                    {contact.isOnOpenclub
                                      ? (contact.club || "Openclub Golf Member")
                                      : (contact.source || "Phone Contacts")}
                                  </p>
                                </div>
                              </div>

                              <div className="shrink-0">
                                {contact.isOnOpenclub ? (
                                  isAccepted ? (
                                    <span className="px-4 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200/60 text-slate-500 text-xs font-bold capitalize select-none inline-block">
                                      Added
                                    </span>
                                  ) : isContactBlocked ? (
                                    <button
                                      type="button"
                                      onClick={() => handleUnblockUser(contact.id, contact.name)}
                                      className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-300 transition-all cursor-pointer shadow-2xs active:scale-95 capitalize"
                                      title={`Unblock ${contact.name}`}
                                    >
                                      Unblock
                                    </button>
                                  ) : isSent ? (
                                    <button
                                      type="button"
                                      onClick={() => handleCancelSentFriendRequest(contact.id)}
                                      className="px-4 py-2 rounded-xl bg-[#0f3d2e] hover:bg-red-500 text-white text-xs font-bold transition-all shadow-2xs active:scale-95 cursor-pointer group capitalize"
                                      title="Click to cancel request"
                                    >
                                      <span className="group-hover:hidden">Added</span>
                                      <span className="hidden group-hover:inline">Cancel</span>
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleSendFriendRequest(contact.id, contact)}
                                      className="px-5 py-2 rounded-xl bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-xs font-bold transition-all shadow-2xs active:scale-95 cursor-pointer capitalize"
                                    >
                                      Add
                                    </button>
                                  )
                                ) : isInvited ? (
                                  <span className="px-3.5 py-2 rounded-xl bg-slate-100 text-slate-500 text-xs font-bold capitalize select-none inline-block">
                                    Invited ✓
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setInvitedContactPhones((prev: any) => [...prev, contact.phone]);
                                      const inviteCode = getUserInviteCode(authenticatedPlayer);
                                      const currentOrigin = typeof window !== "undefined" && window.location.origin
                                        ? window.location.origin
                                        : getAppOrigin();
                                      if (typeof navigator !== "undefined" && navigator.clipboard) {
                                        navigator.clipboard.writeText(`${currentOrigin}/invite/${inviteCode}?ref=${encodeURIComponent(contact.phone)}`);
                                      }
                                      showToast(
                                        `Invite link copied for ${contact.name}!`,
                                        "success",
                                        "INVITE LINK READY"
                                      );
                                    }}
                                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0f3d2e] text-xs font-bold transition-all shadow-2xs active:scale-95 cursor-pointer capitalize"
                                  >
                                    Invite
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {/* Footer: Pinned Full-Width Dark Navy DONE Button (Matching Screenshot) */}
                    <div className="pt-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setShowContactsModal(false);
                          setShowContactsConnected(true);
                          try {
                            localStorage.setItem("openclub_contacts_synced", "true");
                          } catch { }
                        }}
                        className="w-full py-3.5 rounded-2xl bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-sm font-bold tracking-wider shadow-md cursor-pointer active:scale-[0.98] transition-all uppercase"
                      >
                        DONE
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })()}
    </>
  );
}
