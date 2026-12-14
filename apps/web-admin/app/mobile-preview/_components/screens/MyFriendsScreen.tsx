"use client";

import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { formatHandicap, formatPlayerName, formatRegistrationCode, isAmateurOnlyTournament, normalizeTournamentDivisions } from "@/lib/utils";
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
import { forfeitTournamentRound } from "@/lib/api/scores";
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
import { DART_CODE_MAP } from "../../_lib/dart-snippets";
import { GroupPlayerAvatarItem } from "../GroupPlayerAvatarItem";
import { LuxuryClubCrest } from "../LuxuryClubCrest";
import { SplashScreen } from "../SplashScreen";
import { ScoringScreen } from "../ScoringScreen";



export function MyFriendsScreen({ ctx }: { ctx: any }) {
  const {
    activeTournament,
    targetScreen,
    switchScreen,
    goBack,
    sentFriendRequests,
    acceptedFriendIds,
    dbAcceptedFriends,
    incomingFriendRequests,
    myFriendsSearchQuery,
    setMyFriendsSearchQuery,
    myFriendsDisplayLimit,
    setMyFriendsDisplayLimit,
    networkSortMode,
    setNetworkSortMode,
    golfCompetitors,
    friendsOnCourse,
    setActiveChatFriend,
    setFriendActionUser,
    blockedUserIds,
    mobileNotifications,
    registeredPlayers,
    authenticatedPlayer,
    isAccountUser,
    isPlayerOnline,
    getFriendUnreadCount,
    clearFriendUnread,
    renderBottomNav
  } = ctx;

  return (
    <>
        {targetScreen === "my-friends" && (() => {
          const phoneAddressBookContacts: Array<any> = [];

          const getShortName = (name: string) => {
            if (!name) return "Golfer";
            const parts = name.trim().split(/\s+/);
            if (parts.length > 1) {
              return `${parts[0]} ${parts[parts.length - 1][0]}.`;
            }
            return parts[0];
          };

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
            const seenIds = new Set<string>();
            const seenNames = new Set<string>();
            const seenEmails = new Set<string>();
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

            // Add real database accepted friends authoritatively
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

            // Add incoming friend request senders
            for (const req of incomingFriendRequests) {
              const sId = req.senderId || req.id || req.userId;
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

            // Ensure all accepted friend IDs are represented in the pool immediately in real-time
            const allFriendIds = Array.from(new Set(acceptedFriendIds));
            for (const fid of allFriendIds) {
              if (!fid) continue;
              const fLower = String(fid).toLowerCase().trim();
              const exists = list.some((p) => String(p.id).toLowerCase().trim() === fLower || p.name.toLowerCase().trim() === fLower);
              if (!exists) {
                const matchedDb = dbAcceptedFriends.find(
                  (dbf: any) => String(dbf.id).toLowerCase().trim() === fLower || (dbf.name && dbf.name.toLowerCase().trim() === fLower)
                );
                const matchedComp = golfCompetitors.find((c: any) => c.id === fid || c.name.toLowerCase() === fLower);
                const matchedPlayer = registeredPlayers.find((rp: any) => rp.id === fid || rp.name.toLowerCase() === fLower);
                const resolvedName = matchedDb?.name || (matchedDb ? [matchedDb.firstName, matchedDb.lastName].filter(Boolean).join(" ") : null) || matchedComp?.name || matchedPlayer?.name;
                const fidStr = String(fid || "");
                const displayName = resolvedName || (fidStr.length > 20 && fidStr.includes("-") ? `Golfer ${fidStr.substring(0, 6)}` : fidStr);
                const resolvedClassification = (matchedDb as any)?.classification || (matchedComp as any)?.classification || (matchedPlayer as any)?.classification;
                const resolvedIsPro = Boolean(
                  (matchedDb as any)?.isPro ||
                  (matchedComp as any)?.isPro ||
                  (matchedPlayer as any)?.isPro ||
                  String(resolvedClassification || "").toUpperCase() === "PROFESSIONAL"
                );
                tryAddGolfer({
                  id: fidStr,
                  name: displayName,
                  club: matchedDb?.club || matchedComp?.club || (matchedPlayer as any)?.club || "",
                  hcp: String(matchedDb?.handicap !== undefined && matchedDb?.handicap !== null ? matchedDb.handicap : (matchedDb?.hcp ?? matchedComp?.hcp ?? (matchedPlayer as any)?.handicap ?? "12")),
                  initial: getTwoInitials(displayName),
                  avatar: matchedDb?.profilePhoto || matchedDb?.avatar || matchedComp?.avatar || matchedPlayer?.avatar,
                  profilePhoto: matchedDb?.profilePhoto || matchedDb?.avatar || matchedComp?.profilePhoto || matchedPlayer?.profilePhoto,
                  isPro: resolvedIsPro,
                  classification: resolvedClassification,
                });
              }
            }

            const currentId = authenticatedPlayer?.id;
            const currentName = authenticatedPlayer?.name?.toLowerCase().trim();
            const currentNameTokens = currentName ? currentName.split(/\s+/).sort().join(" ") : "";
            const currentEmail = authenticatedPlayer?.email?.toLowerCase().trim();

            return list.filter((p) => {
              const pId = String(p.id).toLowerCase().trim();
              const pName = p.name.toLowerCase().trim();
              const pNameTokens = pName.split(/\s+/).sort().join(" ");
              const pEmail = (p.email || "").toLowerCase().trim();

              if (currentId && pId === String(currentId).toLowerCase().trim()) return false;
              if (currentName && pName === currentName) return false;
              if (currentNameTokens && pNameTokens === currentNameTokens) return false;
              if (currentEmail && pEmail && pEmail === currentEmail) return false;
              if (isAccountUser(p)) return false;

              const isBlocked = blockedUserIds.some((bId: any) => {
                const bLower = String(bId).toLowerCase().trim();
                return bLower === pId || bLower === pName || (pEmail && bLower === pEmail);
              });
              if (isBlocked) return false;

              const isIncomingRequest = incomingFriendRequests.some((req: any) => {
                const rId = req.senderId || req.id || req.userId;
                const rName = req.senderName || req.name;
                const rEmail = req.senderEmail || req.email;
                if (rId && String(rId).toLowerCase().trim() === pId) return true;
                if (rName && String(rName).toLowerCase().trim() === pName) return true;
                if (rEmail && pEmail && String(rEmail).toLowerCase().trim() === pEmail) return true;
                return false;
              });

              const isSentRequest = sentFriendRequests.some((id: string) => {
                const sLower = String(id).toLowerCase().trim();
                return sLower === pId || (pName && sLower === pName) || (pEmail && sLower === pEmail);
              });

              const isConnected =
                !isSentRequest &&
                (
                  acceptedFriendIds.some((id: string) => String(id).toLowerCase().trim() === pId) ||
                  acceptedFriendIds.some((id: string) => String(id).toLowerCase().trim() === pName) ||
                  acceptedFriendIds.some((id: string) => {
                    const idTokens = String(id).toLowerCase().trim().split(/\s+/).sort().join(" ");
                    return idTokens && idTokens === pNameTokens;
                  }) ||
                  dbAcceptedFriends.some((f: any) => {
                    const fId = String(f.id).toLowerCase().trim();
                    const fName = (f.name || [f.firstName, f.lastName].filter(Boolean).join(" ")).toLowerCase().trim();
                    const fEmail = (f.email || "").toLowerCase().trim();
                    return fId === pId || fName === pName || (fEmail && pEmail && fEmail === pEmail);
                  })
                );

              (p as any)._isIncoming = isIncomingRequest;
              (p as any)._isConnected = isConnected;
              return true;
            });
          })();

          const seenConnectedNames = new Set<string>();
          const connectedGolfers = realGolfersPool
            .filter((p) => (p as any)._isConnected)
            .filter((p) => {
              const nameKey = p.name.toLowerCase().trim().split(/\s+/).sort().join(" ");
              if (seenConnectedNames.has(nameKey)) return false;
              seenConnectedNames.add(nameKey);
              return true;
            });

          const mq = myFriendsSearchQuery.trim().toLowerCase();

          const filteredConnected = mq
            ? connectedGolfers.filter(
              (p) =>
                p.name.toLowerCase().includes(mq) ||
                (p.club && p.club.toLowerCase().includes(mq)) ||
                (p.id && String(p.id).toLowerCase().includes(mq))
            )
            : connectedGolfers;

          // Sort filtered friends (WhatsApp-style: friends who sent unread messages bubble to top)
          const sortedConnected = [...filteredConnected].sort((a, b) => {
            const unreadA = getFriendUnreadCount(a);
            const unreadB = getFriendUnreadCount(b);
            if (unreadA !== unreadB) {
              return unreadB - unreadA;
            }
            if (networkSortMode === "hcp_asc") {
              return parseFloat(a.hcp || "0") - parseFloat(b.hcp || "0");
            }
            if (networkSortMode === "hcp_desc") {
              return parseFloat(b.hcp || "0") - parseFloat(a.hcp || "0");
            }
            if (networkSortMode === "name_asc") {
              return a.name.localeCompare(b.name);
            }
            return 0;
          });

          // Paginated All Friends list: 5 at a time with Show More
          const displayedConnected = sortedConnected.slice(0, myFriendsDisplayLimit);
          const remainingFriendsCount = sortedConnected.length - displayedConnected.length;

          return (
            <div className="flex-1 h-full flex flex-col bg-[#f5f1e6] relative overflow-hidden">
              {/* 1. FIXED TOP NAVIGATION & CONTROLS (NETWORK HEADER) */}
              <div className="w-full shrink-0 z-20 bg-white border-b border-slate-200/60 shadow-2xs">
                <div className="w-full px-6 pt-4 pb-3.5">
                  {/* Navigation Bar Row: Back Button, Title with Friends Count, and Spacer */}
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => (typeof goBack === "function" ? goBack("hub") : switchScreen("hub"))}
                      className="h-10 w-10 rounded-full border border-slate-200 bg-white shadow-2xs flex items-center justify-center text-[#0f3d2e] hover:bg-slate-50 active:scale-95 transition-all cursor-pointer shrink-0"
                      title="Back to Home"
                      aria-label="Back"
                    >
                      <ChevronLeft className="h-5 w-5 text-[#0f3d2e] stroke-[2.2]" />
                    </button>

                    <h2 className="text-base font-bold text-[#0f3d2e]">Friends ({connectedGolfers.length})</h2>

                    <div className="w-10 shrink-0 pointer-events-none" />
                  </div>

                  {/* Search Bar Input */}
                  <div className="relative mt-2.5">
                    <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-[#8CA0BA]" />
                    <input
                      type="text"
                      value={myFriendsSearchQuery}
                      onChange={(e) => {
                        setMyFriendsSearchQuery(e.target.value);
                        setMyFriendsDisplayLimit(5);
                      }}
                      placeholder="Search friends by name or ID..."
                      className="w-full pl-10 pr-9 py-2.5 rounded-2xl bg-[#f5f1e6] border border-[#0f3d2e]/12 text-xs sm:text-[13px] font-medium text-[#0f3d2e] placeholder:text-[#8CA0BA] focus:outline-hidden focus:border-[#1f6b4f] focus:ring-2 focus:ring-[#009A60]/20 transition-all"
                    />
                    {myFriendsSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setMyFriendsSearchQuery("")}
                        className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                        title="Clear search"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* 2. SCROLLABLE BODY (YOUR FRIENDS) */}
              <div className="flex-1 overflow-y-auto">
                <div className="w-full px-4 py-4 space-y-6 pb-12">
                  {/* ALL FRIENDS LIST SECTION */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between px-0.5">
                      <span className="text-[11px] font-bold tracking-[0.14em] text-[#64748B] uppercase block">
                        YOUR FRIENDS ({sortedConnected.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setNetworkSortMode((curr: any) =>
                            curr === "default" ? "name_asc" : curr === "name_asc" ? "hcp_asc" : curr === "hcp_asc" ? "hcp_desc" : "default"
                          );
                        }}
                        className="text-[11px] font-bold tracking-wider text-[#1f6b4f] hover:text-[#008251] uppercase flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <span>
                          {networkSortMode === "default"
                            ? "SORT BY DATE"
                            : networkSortMode === "name_asc"
                              ? "SORT BY NAME"
                              : networkSortMode === "hcp_asc"
                                ? "HCP: LOW TO HIGH"
                                : "HCP: HIGH TO LOW"}
                        </span>
                        <ChevronDown className="w-3.5 h-3.5 text-[#1f6b4f]" />
                      </button>
                    </div>

                    {sortedConnected.length > 0 ? (
                      <div className="space-y-1.5">
                        {displayedConnected.map((friend) => (
                          <div
                            key={friend.id}
                            className="w-full bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-3.5 flex items-center justify-between gap-3 transition-all hover:border-slate-300"
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              {/* Squircle Avatar with Bottom-Right Online Status */}
                              <div className="relative shrink-0">
                                <div className="w-12 h-12 rounded-2xl bg-[#0f3d2e] border border-[#0f3d2e]/15 overflow-hidden flex items-center justify-center">
                                  {friend.avatar || friend.profilePhoto ? (
                                    <img
                                      src={friend.avatar || friend.profilePhoto}
                                      alt={friend.name}
                                      className="w-full h-full object-cover"
                                      onError={(e) => {
                                        (e.currentTarget as HTMLElement).style.display = "none";
                                        const fallback = (e.currentTarget.parentElement?.querySelector(".avatar-initials-fallback") as HTMLElement);
                                        if (fallback) fallback.style.display = "flex";
                                      }}
                                    />
                                  ) : null}
                                  <div
                                    className={`w-full h-full items-center justify-center avatar-initials-fallback bg-[#0f3d2e] ${friend.avatar || friend.profilePhoto ? "hidden" : "flex"
                                      }`}
                                  >
                                    <span className="text-sm font-bold text-white uppercase">
                                      {friend.initial || getTwoInitials(friend.name)}
                                    </span>
                                  </div>
                                </div>
                                {/* Online Indicator Green Dot (Only when player is online, zero color when offline) */}
                                {isPlayerOnline(friend) && (
                                  <div className="w-3.5 h-3.5 rounded-full bg-[#0f3d2e] border-2 border-white absolute -bottom-0.5 -right-0.5 shadow-2xs pointer-events-none" />
                                )}
                              </div>

                              {/* Middle Golfer Info */}
                              <div className="min-w-0 flex-1">
                                <h4 className="text-[14.5px] font-bold text-[#0f3d2e] leading-tight truncate">
                                  {formatPlayerName(friend.name, friend)}
                                </h4>
                                <p className="text-[12px] font-medium text-[#64748B] truncate leading-tight mt-0.5 flex items-center">
                                  <span className="truncate">{friend.club || "OpenClub Golfer"}</span>
                                  <span className="mx-1.5 text-slate-300 font-normal shrink-0">|</span>
                                  <span className="shrink-0">{formatHandicap(friend.hcp, "12.0")} HCP</span>
                                </p>
                              </div>
                            </div>

                            {/* Right Chat & More Options Action Buttons */}
                            <div className="shrink-0 flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  clearFriendUnread(friend);
                                  setActiveChatFriend({
                                    id: friend.id,
                                    name: friend.name,
                                    avatar: friend.avatar || friend.profilePhoto,
                                    club: friend.club || "Independent Golfer",
                                    hcp: friend.hcp || "12.0",
                                    isOnline: isPlayerOnline(friend),
                                  });
                                  switchScreen("chat");
                                }}
                                className="relative w-9 h-9 rounded-xl bg-[#c9f26b] hover:bg-[#c9f26b] border border-[#0f3d2e]/12 flex items-center justify-center text-[#64748B] hover:text-[#0f3d2e] transition-all cursor-pointer shadow-2xs active:scale-95 shrink-0"
                                title={`Message ${friend.name}`}
                                aria-label="Message Friend"
                              >
                                <MessageSquare className="w-4 h-4 stroke-[2]" />
                                {getFriendUnreadCount(friend) > 0 && (
                                  <span className="absolute -top-1.5 -right-1.5 min-w-[17px] h-[17px] rounded-full bg-[#0f3d2e] border-2 border-white text-white text-[9.5px] font-bold flex items-center justify-center px-1 shadow-xs leading-none">
                                    {getFriendUnreadCount(friend)}
                                  </span>
                                )}
                              </button>

                              {/* Circular 3-Dots Action Button (Image 3) */}
                              <button
                                type="button"
                                onClick={() => setFriendActionUser(friend)}
                                className="w-9 h-9 rounded-full bg-[#f1f5f9]/80 hover:bg-[#e2e8f0] text-slate-600 hover:text-[#0f3d2e] border border-slate-200/90 flex items-center justify-center transition-all cursor-pointer active:scale-95 shadow-2xs shrink-0"
                                title={`More options for ${friend.name}`}
                                aria-label="Golfer Options"
                              >
                                <MoreHorizontal className="w-4 h-4 stroke-[2.2]" />
                              </button>
                            </div>
                          </div>
                        ))}
                        {remainingFriendsCount > 0 && (
                          <button
                            type="button"
                            onClick={() => setMyFriendsDisplayLimit((prev: any) => prev + 5)}
                            className="w-full py-3 rounded-2xl bg-white border border-slate-200/90 shadow-2xs text-[13px] font-bold text-[#1f6b4f] hover:bg-[#f5f1e6] hover:border-[#0f3d2e]/15 transition-all cursor-pointer active:scale-[0.98] flex items-center justify-center gap-2"
                          >
                            <ChevronDown className="w-4 h-4 stroke-[2.5]" />
                            Show More ({remainingFriendsCount} remaining)
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="py-12 px-6 text-center">
                        <div className="w-[76px] h-[76px] rounded-[24px] bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center mx-auto mb-4 text-[#0f3d2e] shadow-xs">
                          <Users className="w-8 h-8" />
                        </div>
                        <h3 className="text-base font-bold text-[#0f3d2e] mb-1">
                          {mq ? "No Matching Friends" : "No Friends Added Yet"}
                        </h3>
                        <p className="text-xs text-[#64748B] max-w-[270px] mx-auto mb-5 leading-relaxed">
                          {mq
                            ? "Try searching with a different name or ID."
                            : "Connect with golfers on OpenclubOS to track rounds, view leaderboards, and schedule matches."}
                        </p>
                        <button
                          type="button"
                          onClick={() => switchScreen("add-friends")}
                          className="px-5 py-2.5 rounded-xl bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white font-bold text-xs capitalize transition-all shadow-2xs active:scale-95 cursor-pointer inline-flex items-center gap-1.5"
                        >
                          <UserPlus className="w-4 h-4" />
                          <span>Add Golf Friends</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              {/* Consistent Persistent Bottom Navigation Bar */}
              {renderBottomNav("my-friends")}
            </div>
          );
        })()}
    </>
  );
}
