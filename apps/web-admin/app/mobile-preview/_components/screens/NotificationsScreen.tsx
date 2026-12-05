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
import { ALL_COMPREHENSIVE_GOLF_CLUBS, DEVICE_MODELS, CHASSIS_COLORS } from "../../_lib/constants";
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



export function NotificationsScreen({ ctx }: { ctx: any }) {
  const {
    targetScreen,
    showToast,
    switchScreen,
    setSentFriendRequests,
    incomingFriendRequests,
    setIncomingFriendRequests,
    mobileNotifications,
    setMobileNotifications,
    setNotificationsMarkedRead,
    registeredPlayers,
    authenticatedPlayer,
    getSentRequestsKey,
    getIncomingRequestsKey,
    getUserNotificationsKey,
    formatNotifTime,
    isAccountUser,
    sanitizeFlightNotif,
    handleAcceptFriendRequest,
    handleDeclineFriendRequest,
    renderBottomNav
  } = ctx;

  return (
    <>
        {targetScreen === "notifications" && (() => {
          const isAllRead = mobileNotifications.length > 0 && mobileNotifications.every((n: any) => n.isRead === true && n.unread !== true);

          const handleMarkAllRead = async () => {
            setNotificationsMarkedRead(true);
            setMobileNotifications((prev: any) =>
              prev.map((n: any) => {
                const isFriend = n.data?.type === "FRIEND_REQUEST" || n.type === "FRIEND_REQUEST";
                if (isFriend) return n;
                return { ...n, isRead: true, unread: false };
              })
            );
            if (authenticatedPlayer?.id) {
              try {
                const notifKey = getUserNotificationsKey(authenticatedPlayer.id);
                const saved = localStorage.getItem(notifKey);
                if (saved) {
                  const parsed = JSON.parse(saved);
                  const updated = parsed.map((n: any) => {
                    const isFriend = n.data?.type === "FRIEND_REQUEST" || n.type === "FRIEND_REQUEST";
                    if (isFriend) return n;
                    return { ...n, isRead: true, unread: false };
                  });
                  localStorage.setItem(notifKey, JSON.stringify(updated));
                }
                localStorage.setItem(`openclub_all_notifs_read_${authenticatedPlayer.id}`, "true");
              } catch { }
            }
            try {
              const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
              const token = typeof window !== "undefined" ? localStorage.getItem("openclub_access_token") : null;
              if (token) {
                await fetch(`${backendBase}/notifications/mark-all-read`, {
                  method: "POST",
                  headers: { Authorization: `Bearer ${token}` },
                }).catch(() => null);
              }
            } catch { }
            showToast("All notifications marked as read.", "success", "NOTIFICATIONS READ");
          };

          const handleClearAllNotifications = () => {
            // Wipe all notifications from React state
            setMobileNotifications([]);
            setIncomingFriendRequests([]);
            setSentFriendRequests([]);
            setNotificationsMarkedRead(false);

            // Wipe all localStorage notification and friend-request keys for this user
            if (authenticatedPlayer?.id) {
              const aliases = [
                authenticatedPlayer.id,
                authenticatedPlayer?.email?.toLowerCase().trim(),
                authenticatedPlayer?.name?.toLowerCase().trim().replace(/\s+/g, "_"),
              ].filter(Boolean) as string[];
              try {
                for (const alias of aliases) {
                  localStorage.removeItem(getUserNotificationsKey(alias));
                  localStorage.setItem(getSentRequestsKey(alias), JSON.stringify([]));
                  localStorage.setItem(getIncomingRequestsKey(alias), JSON.stringify([]));
                }
                localStorage.removeItem(`openclub_all_notifs_read_${authenticatedPlayer.id}`);
              } catch { }
            }
            showToast("All notifications and friend requests cleared.", "success", "CLEARED");
          };

          const handleNotificationClick = async (notif: any) => {
            if (!notif.isRead || notif.unread !== false) {
              setMobileNotifications((prev: any) =>
                prev.map((n: any) => (n.id === notif.id ? { ...n, isRead: true, unread: false } : n))
              );
              if (authenticatedPlayer?.id) {
                try {
                  const notifKey = getUserNotificationsKey(authenticatedPlayer.id);
                  const saved = localStorage.getItem(notifKey);
                  if (saved) {
                    const parsed = JSON.parse(saved);
                    if (Array.isArray(parsed)) {
                      const updated = parsed.map((n: any) => (n.id === notif.id ? { ...n, isRead: true, unread: false } : n));
                      localStorage.setItem(notifKey, JSON.stringify(updated));
                    }
                  }
                } catch { }
              }
              try {
                const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
                const token = typeof window !== "undefined" ? localStorage.getItem("openclub_access_token") : null;
                if (token && notif.id && !String(notif.id).startsWith("notif_")) {
                  fetch(`${backendBase}/notifications/${notif.id}/read`, {
                    method: "PATCH",
                    headers: { Authorization: `Bearer ${token}` },
                  }).catch(() => null);
                }
              } catch { }
            }
          };

          const now = new Date();
          const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
          const startOfYesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).getTime();

          // Helper to parse and structure flight grouping notifications
          const parseFlightGroupingNotif = (notif: any) => {
            let partners: string[] = Array.isArray(notif.data?.flightPartners) ? notif.data.flightPartners : [];
            let flightName: string = notif.data?.flightName || notif.data?.groupName || "";
            let tournamentName: string = notif.data?.tournamentName || "";

            const bodyText = notif.body || notif.desc || notif.message || "";

            if (partners.length === 0 && bodyText) {
              const multilineMatch = bodyText.match(/You are grouped with:\s*([\s\S]*?)\s*for\s+(.*?)\s+of\s+(.*?)\.?$/i);
              if (multilineMatch) {
                partners = multilineMatch[1]
                  .split("\n")
                  .map((s: string) => s.trim().replace(/-\d+$/, ""))
                  .filter((s: string) => s && !isAccountUser({ name: s }));
                flightName = flightName || multilineMatch[2].trim();
                tournamentName = tournamentName || multilineMatch[3].trim().replace(/\.$/, "");
              } else {
                const singleMatch = bodyText.match(/You are grouped with\s+(.*?)\s+for\s+(.*?)\.?$/i);
                if (singleMatch) {
                  partners = singleMatch[1]
                    .split(",")
                    .map((s: string) => s.trim().replace(/-\d+$/, ""))
                    .filter((s: string) => s && !isAccountUser({ name: s }));
                  const rest = singleMatch[2].trim();
                  if (rest.includes(" of ")) {
                    const parts = rest.split(" of ");
                    flightName = flightName || parts[0].trim();
                    tournamentName = tournamentName || parts[1].trim().replace(/\.$/, "");
                  } else {
                    flightName = flightName || rest;
                  }
                }
              }
            }

            if (!flightName && notif.title?.includes(":")) {
              flightName = notif.title.split(":")[1]?.trim() || "";
            }

            const isFlight =
              notif.type === "FLIGHT_GROUPING" ||
              notif.data?.type === "FLIGHT_GROUPING" ||
              notif.title?.toLowerCase().includes("flight grouping");

            return {
              isFlightGrouping: isFlight,
              partners,
              flightName,
              tournamentName,
            };
          };

          // Standardized Friend Request Card (Card 1 design requested by user for EVERY friend request)
          const renderFriendRequestCard = (item: any) => {
            const data = item.data || {};
            const senderId = item.senderId || data.senderId || data.userId || item.id;
            const rawSenderName =
              item.senderName ||
              data.senderName ||
              data.userName ||
              (typeof item.body === "string" ? item.body.match(/^(.+?)\s+sent/)?.[1] : "") ||
              "Golfer";

            // Look up in registeredPlayers for club/hcp/avatar if missing
            const matchedPlayer = registeredPlayers?.find(
              (rp: any) => (senderId && String(rp.id).toLowerCase() === String(senderId).toLowerCase()) ||
                (rawSenderName && rp.name?.toLowerCase() === rawSenderName.toLowerCase())
            );

            const senderName = matchedPlayer?.name || rawSenderName;
            const senderClub = item.senderClub || data.senderClub || data.club || (matchedPlayer as any)?.club || "";
            const senderHcp = item.senderHcp || data.senderHcp || data.hcp || (matchedPlayer as any)?.handicap || "";
            const senderAvatar = item.senderAvatar || data.senderAvatar || data.avatar || (matchedPlayer as any)?.avatar || (matchedPlayer as any)?.profilePhoto || "";
            const createdAt = item.createdAt || item.timestamp || item.time || Date.now();
            const reqId = item.id || data.requestId || `freq_${senderId}`;

            return (
              <div
                key={reqId}
                className="w-full bg-white border border-[#0f3d2e]/15 rounded-2xl shadow-2xs p-3.5 flex items-start gap-3.5 transition-all hover:border-slate-300 relative overflow-hidden group"
              >
                {/* Fitted Background Pattern: Welcoming Friend Greeting Ripple Waves & Social Connection Aura */}
                <svg
                  className="absolute inset-0 w-full h-full pointer-events-none opacity-40 transition-opacity duration-300 group-hover:opacity-55"
                  viewBox="0 0 340 84"
                  fill="none"
                  preserveAspectRatio="none"
                >
                  <defs>
                    <radialGradient id={`notifFriendGlow-${reqId}`} cx="12%" cy="30%" r="45%">
                      <stop offset="0%" stopColor="#009A60" stopOpacity="0.12" />
                      <stop offset="100%" stopColor="#009A60" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  <rect width="100%" height="100%" fill={`url(#notifFriendGlow-${reqId})`} />
                  {/* Connection ripples radiating from avatar */}
                  <circle cx="34" cy="28" r="28" stroke="#009A60" strokeWidth="0.9" strokeDasharray="2 3" opacity="0.18" fill="none" />
                  <circle cx="34" cy="28" r="46" stroke="#009A60" strokeWidth="0.7" opacity="0.12" fill="none" />
                  <circle cx="34" cy="28" r="68" stroke="#009A60" strokeWidth="0.6" strokeDasharray="3 4" opacity="0.08" fill="none" />
                  {/* Social handshake link curve in top right */}
                  <path d="M 240 12 Q 280 22, 320 8" stroke="#009A60" strokeWidth="0.8" strokeDasharray="2 2" opacity="0.15" fill="none" />
                </svg>

                <div className="relative z-10 shrink-0 mt-0.5">
                  {senderAvatar ? (
                    <img
                      src={senderAvatar}
                      alt={senderName}
                      className="w-8.5 h-8.5 rounded-full object-cover border border-slate-200 shadow-2xs"
                    />
                  ) : (
                    <div className="w-8.5 h-8.5 rounded-full bg-[#f5f1e6] text-[#1f6b4f] border border-[#0f3d2e]/15 flex items-center justify-center text-[10px] font-bold shadow-2xs">
                      {getTwoInitials(senderName)}
                    </div>
                  )}
                  <div className="w-3.5 h-3.5 rounded-full bg-[#0f3d2e] border-2 border-white flex items-center justify-center text-white absolute -bottom-0.5 -right-0.5 shadow-xs">
                    <UserPlus className="w-2 h-2 stroke-[3]" />
                  </div>
                </div>
                <div className="relative z-10 min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-[14px] font-bold text-[#0f3d2e] leading-tight">
                      {senderName}
                    </h4>
                    <span className="text-[11px] font-medium text-[#8CA0BA] shrink-0">
                      {formatNotifTime(createdAt)}
                    </span>
                  </div>
                  <p className="text-[12px] font-medium text-[#64748B] mt-0.5">
                    {senderClub ? `${senderClub} • HCP ${formatHandicap(senderHcp, "0.0")}` : "Sent you a friend request"}
                  </p>
                  <div className="flex items-center gap-2.5 mt-3">
                    <button
                      type="button"
                      onClick={() => handleAcceptFriendRequest({
                        ...data,
                        ...item,
                        id: reqId,
                        requestId: item.requestId || data.requestId || item.id,
                        senderId,
                        senderName,
                      })}
                      className="flex-1 py-2 rounded-xl bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[11px] font-bold uppercase tracking-wider transition-all shadow-2xs active:scale-95 cursor-pointer text-center"
                    >
                      ACCEPT
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeclineFriendRequest({
                        ...data,
                        ...item,
                        id: reqId,
                        requestId: item.requestId || data.requestId || item.id,
                        senderId,
                      })}
                      className="px-6 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200/60 text-rose-600 text-[11px] font-bold uppercase tracking-wider transition-all active:scale-95 cursor-pointer text-center"
                    >
                      DECLINE
                    </button>
                  </div>
                </div>
              </div>
            );
          };

          // Reusable card renderer ensuring concise layout and proper grouping preservation
          const renderNotificationCard = (notif: any) => {
            const isFriendReq =
              (notif.data?.type === "FRIEND_REQUEST" ||
                notif.type === "FRIEND_REQUEST") &&
              notif.data?.type !== "FRIEND_ACCEPTED" &&
              notif.type !== "FRIEND_ACCEPTED" &&
              !notif.title?.toLowerCase().includes("accepted") &&
              !notif.title?.toLowerCase().includes("connected") &&
              !notif.title?.toLowerCase().includes("sent");

            // Every friend request strictly renders as Card 1 design
            if (isFriendReq) {
              return renderFriendRequestCard(notif);
            }

            const isUnread = !isAllRead && notif.isRead !== true && notif.unread !== false;
            const flightDetails = parseFlightGroupingNotif(notif);

            return (
              <div
                key={notif.id}
                onClick={() => handleNotificationClick(notif)}
                className={`w-full bg-white ${isUnread ? "border-[#0f3d2e]/15 shadow-xs" : "border-slate-200/90 shadow-2xs"
                  } rounded-2xl border p-3.5 flex items-start gap-3.5 transition-all hover:border-slate-300 relative cursor-pointer`}
              >
                <div className="w-8 h-8 rounded-xl bg-[#c9f26b] border border-[#0f3d2e]/15/70 flex items-center justify-center text-[#0f3d2e] shrink-0 mt-0.5 shadow-2xs">
                  {notif.type === "TOURNAMENT_UPDATE" || notif.type === "TOURNAMENT_ALERT" ? (
                    <Trophy className="w-4 h-4 text-[#1f6b4f]" />
                  ) : notif.type === "PAYMENT_RECEIVED" || notif.type?.includes("WITHDRAWAL") ? (
                    <ShieldCheck className="w-4 h-4 text-[#1f6b4f]" />
                  ) : notif.data?.type === "BOOKING" || notif.title?.toLowerCase().includes("booking") ? (
                    <CalendarCheck className="w-4 h-4 text-[#1f6b4f]" />
                  ) : flightDetails.isFlightGrouping || notif.data?.type === "FRIEND_ACCEPTED" || notif.type === "FLIGHT_GROUPING" ? (
                    <Users className="w-4 h-4 text-[#1f6b4f]" />
                  ) : (
                    <Bell className="w-4 h-4 text-[#1f6b4f]" />
                  )}
                </div>
                <div className={`min-w-0 flex-1 transition-opacity duration-200 ${isUnread ? "opacity-100" : "opacity-60"}`}>
                  <div className="flex items-start justify-between gap-2">
                    {flightDetails.isFlightGrouping ? (
                      <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                        <h4 className="text-[14px] font-bold text-[#0f3d2e] leading-tight">
                          Flight Grouping
                        </h4>
                        <span className="px-1.5 py-0.5 rounded-md bg-[#f5f1e6] text-[#1f6b4f] text-[10px] font-bold border border-[#0f3d2e]/15 uppercase tracking-wide">
                          {(() => {
                            const totalBalls = flightDetails.partners.length > 0 ? flightDetails.partners.length + 1 : 4;
                            return totalBalls === 1 ? "1 BALL" : `${totalBalls} BALLS`;
                          })()}
                        </span>
                      </div>
                    ) : (
                      <h4 className="text-[14px] font-bold text-[#0f3d2e] leading-tight">
                        {notif.title}
                      </h4>
                    )}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[11px] font-medium text-[#8CA0BA]">
                        {formatNotifTime(notif.createdAt)}
                      </span>
                      {isUnread && (
                        <span className="w-2 h-2 rounded-full bg-[#0f3d2e] shrink-0" title="Unread" />
                      )}
                    </div>
                  </div>

                  {flightDetails.isFlightGrouping ? (
                    <div className="mt-1">
                      {flightDetails.tournamentName && (
                        <p className="text-[12px] font-medium text-[#64748B]">
                          {flightDetails.tournamentName}
                        </p>
                      )}
                      {flightDetails.partners.length > 0 ? (
                        <div className="mt-2.5 pt-2 border-t border-slate-100/90">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#8CA0BA] block mb-2">
                            {flightDetails.flightName ? `${flightDetails.flightName} • GROUPED WITH:` : "GROUPED WITH:"}
                          </span>
                          <div className="space-y-1.5">
                            {(() => {
                              const myDisplayName =
                                (authenticatedPlayer as any)?.name ||
                                `${(authenticatedPlayer as any)?.firstName || ""} ${(authenticatedPlayer as any)?.lastName || ""}`.trim() ||
                                "You";
                              return (
                                <div className="flex items-center gap-2.5 py-0.5">
                                  <span className="w-5 h-5 rounded-full bg-[#0f3d2e] text-white flex items-center justify-center text-[9.5px] font-bold shrink-0 shadow-2xs">
                                    {getTwoInitials(myDisplayName)}
                                  </span>
                                  <span className="text-[12.5px] font-semibold text-[#0f3d2e] truncate">
                                    {myDisplayName}
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded-full bg-[#f5f1e6] border border-[#0f3d2e]/15 text-[#1f6b4f] text-[9.5px] font-semibold shrink-0">
                                    You
                                  </span>
                                </div>
                              );
                            })()}
                            {flightDetails.partners.map((partnerName: string, pIdx: number) => (
                              <div
                                key={pIdx}
                                className="flex items-center gap-2.5 py-0.5"
                              >
                                <span className="w-5 h-5 rounded-full bg-[#f5f1e6] border border-[#0f3d2e]/15 text-[#1f6b4f] flex items-center justify-center text-[9.5px] font-bold shrink-0 shadow-2xs">
                                  {getTwoInitials(partnerName)}
                                </span>
                                <span className="text-[12.5px] font-semibold text-[#0f3d2e]">
                                  {partnerName}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <p className="text-[12.5px] text-[#475569] leading-snug mt-1 whitespace-pre-line">
                          {notif.body || notif.desc || notif.message}
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-[12.5px] text-[#475569] leading-snug mt-1 whitespace-pre-line">
                      {notif.body || notif.desc || notif.message}
                    </p>
                  )}
                </div>
              </div>
            );
          };

          // Helper to reliably extract timestamp for reverse-chronological sorting (newest first)
          const getNotificationTimestamp = (item: any): number => {
            if (!item) return 0;
            if (typeof item.timestamp === "number" && !isNaN(item.timestamp)) return item.timestamp;
            if (item.createdAt) {
              const t = new Date(item.createdAt).getTime();
              if (!isNaN(t)) return t;
            }
            if (item.time) {
              const t = new Date(item.time).getTime();
              if (!isNaN(t)) return t;
            }
            const match = String(item.id || "").match(/(\d{10,13})/);
            if (match) {
              const parsed = parseInt(match[1], 10);
              if (!isNaN(parsed)) return parsed;
            }
            return 0;
          };

          // Sort real database notifications in strict reverse-chronological order (latest notification first)
          const sortedNotifs = [...mobileNotifications].map(sanitizeFlightNotif).sort((a, b) => {
            return getNotificationTimestamp(b) - getNotificationTimestamp(a);
          });

          // Sort incoming friend requests in reverse-chronological order (latest notification first)
          const sortedIncomingFriendRequests = [...incomingFriendRequests].sort((a: any, b: any) => {
            return getNotificationTimestamp(b) - getNotificationTimestamp(a);
          });

          // Deduplicate notifications against incomingFriendRequests to prevent showing duplicate cards
          const incomingSenderIds = new Set(
            incomingFriendRequests.map((r: any) => String(r.senderId || r.id).toLowerCase().trim())
          );
          const incomingReqIds = new Set(
            incomingFriendRequests.map((r: any) => String(r.id || r.requestId).toLowerCase().trim())
          );

          const isDuplicateOfIncoming = (notif: any) => {
            const isFriend = notif.data?.type === "FRIEND_REQUEST" || notif.type === "FRIEND_REQUEST";
            if (!isFriend) return false;
            const sId = String(notif.data?.senderId || notif.data?.userId || notif.senderId || "").toLowerCase().trim();
            const rId = String(notif.data?.requestId || notif.id || "").toLowerCase().trim();
            return (sId && incomingSenderIds.has(sId)) || (rId && incomingReqIds.has(rId));
          };

          // Semantic deduplication ensuring identical cards (e.g. FRIEND_ACCEPTED or duplicate title+body) never render twice
          const seenFeedKeys = new Set<string>();
          const deduplicatedFeedNotifs = sortedNotifs.filter((n: any) => {
            if (isDuplicateOfIncoming(n)) return false;
            const parsedData = typeof n.data === "string" ? (() => { try { return JSON.parse(n.data); } catch { return {}; } })() : (n.data || {});
            const nType = (parsedData.type || n.type || "").toUpperCase();
            const normTitle = (n.title || "").trim().toLowerCase();
            const normBody = (n.body || n.desc || n.message || "").trim().toLowerCase();

            const isFriendAccepted = nType === "FRIEND_ACCEPTED" ||
              normTitle.includes("friend request accepted") ||
              normBody.includes("accepted your friend request") ||
              normBody.includes("now connected");

            const friendId = String(parsedData.userId || n.userId || parsedData.senderId || n.senderId || "").trim().toLowerCase();
            const friendName = String(parsedData.userName || parsedData.senderName || n.userName || normBody.match(/^(.*?)\s+accepted/i)?.[1] || "").trim().toLowerCase();

            const key = isFriendAccepted && (friendId || friendName)
              ? `FRIEND_ACCEPTED_${friendId || friendName}`
              : `${normTitle}:::${normBody}`;

            if (key && seenFeedKeys.has(key)) return false;
            if (key) seenFeedKeys.add(key);
            return true;
          });

          // Ensure today's notifications strictly sort latest first
          const todayNotifs = deduplicatedFeedNotifs
            .filter((n: any) => {
              if (!n.createdAt) return true;
              const t = new Date(n.createdAt).getTime();
              return isNaN(t) || t >= startOfToday;
            })
            .sort((a: any, b: any) => getNotificationTimestamp(b) - getNotificationTimestamp(a));

          // Ensure yesterday's notifications strictly sort latest first
          const yesterdayNotifs = deduplicatedFeedNotifs
            .filter((n: any) => {
              if (!n.createdAt) return false;
              const t = new Date(n.createdAt).getTime();
              return !isNaN(t) && t >= startOfYesterday && t < startOfToday;
            })
            .sort((a: any, b: any) => getNotificationTimestamp(b) - getNotificationTimestamp(a));

          // Ensure earlier notifications strictly sort latest first
          const earlierNotifs = deduplicatedFeedNotifs
            .filter((n: any) => {
              if (!n.createdAt) return false;
              const t = new Date(n.createdAt).getTime();
              return !isNaN(t) && t < startOfYesterday;
            })
            .sort((a: any, b: any) => getNotificationTimestamp(b) - getNotificationTimestamp(a));

          const hasUnreadToday = !isAllRead && (sortedIncomingFriendRequests.length > 0 || todayNotifs.some((n: any) => !n.isRead && n.unread !== false));
          const hasUnreadYesterday = !isAllRead && yesterdayNotifs.some((n: any) => !n.isRead && n.unread !== false);

          const totalCount = sortedIncomingFriendRequests.length + todayNotifs.length + yesterdayNotifs.length + earlierNotifs.length;

          return (
            <div className="flex-1 min-h-full flex flex-col bg-[#f5f1e6] relative overflow-hidden">
              {/* FIXED TOP SECTION: Top Navigation Bar (Strictly Non-Scrollable, Centered Title) */}
              <div className="w-full shrink-0 z-20 bg-white border-b border-slate-200/60 shadow-2xs">
                <div className="w-full px-6 pt-4 pb-3 flex items-center justify-between">
                  {/* Standard back button: circular white pill, border, soft drop shadow */}
                  <button
                    type="button"
                    onClick={() => switchScreen("hub")}
                    className="h-10 w-10 rounded-full border border-slate-200 bg-white shadow-2xs flex items-center justify-center text-[#0f3d2e] hover:bg-slate-50 active:scale-95 transition-all cursor-pointer shrink-0"
                    title="Back to Hub"
                    aria-label="Back"
                  >
                    <ChevronLeft className="h-5 w-5 text-[#0f3d2e] stroke-[2.2]" />
                  </button>
                  <h2 className="text-base font-bold text-[#0f3d2e]">Notifications</h2>
                  {/* Right action button: Mark All Read */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="h-10 w-10 rounded-full border border-slate-200 bg-white shadow-2xs flex items-center justify-center text-[#1f6b4f] hover:bg-slate-50 active:scale-95 transition-all cursor-pointer shrink-0"
                      title="Mark all as read"
                      aria-label="Mark all as read"
                    >
                      <CheckCheck className="h-5 w-5 text-[#1f6b4f]" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Scrollable Notifications Feed: Pure Real Database Data */}
              <div className="flex-1 overflow-y-auto">
                <div className="w-full px-4 py-3 space-y-4">
                  {totalCount === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center py-20 px-6 text-center my-auto">
                      <div className="w-[76px] h-[76px] rounded-[24px] bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center mx-auto mb-4 text-[#0f3d2e] shadow-xs">
                        <Bell className="w-8 h-8 text-[#1f6b4f]" />
                      </div>
                      <h3 className="text-base font-bold text-[#0f3d2e] mb-1">
                        No Notifications
                      </h3>
                      <p className="text-xs text-[#64748B] max-w-[280px] leading-relaxed mx-auto">
                        All caught up! Real-time tournament updates, pairings, and announcements from the database will appear here.
                      </p>
                    </div>
                  ) : (
                    <>
                      {/* SECTION: TODAY */}
                      {(sortedIncomingFriendRequests.length > 0 || todayNotifs.length > 0) && (
                        <div>
                          <div className="flex items-center justify-between px-1 mb-2.5">
                            <span className="text-[11px] font-bold tracking-widest text-[#8CA0BA] uppercase">
                              TODAY
                            </span>
                            {hasUnreadToday && (
                              <span className="w-2 h-2 rounded-full bg-[#0f3d2e] shrink-0 shadow-xs" />
                            )}
                          </div>

                          <div className="space-y-1.5">
                            {/* Real Incoming Friend Requests from database (Standardized Card 1 design, latest first) */}
                            {sortedIncomingFriendRequests.map((req: any) => renderFriendRequestCard(req))}

                            {/* Real Database Notifications for Today */}
                            {todayNotifs.map((notif: any) => renderNotificationCard(notif))}
                          </div>
                        </div>
                      )}

                      {/* SECTION: YESTERDAY */}
                      {yesterdayNotifs.length > 0 && (
                        <div>
                          <div className="flex items-center justify-between px-1 mb-2.5">
                            <span className="text-[11px] font-bold tracking-widest text-[#8CA0BA] uppercase">
                              YESTERDAY
                            </span>
                            {hasUnreadYesterday && (
                              <span className="w-2 h-2 rounded-full bg-[#0f3d2e] shrink-0 shadow-xs" />
                            )}
                          </div>

                          <div className={`space-y-1.5 ${earlierNotifs.length === 0 ? "pb-6" : ""}`}>
                            {yesterdayNotifs.map((notif: any) => renderNotificationCard(notif))}
                          </div>
                        </div>
                      )}

                      {/* SECTION: EARLIER */}
                      {earlierNotifs.length > 0 && (
                        <div>
                          <div className="flex items-center justify-between px-1 mb-2.5">
                            <span className="text-[11px] font-bold tracking-widest text-[#8CA0BA] uppercase">
                              EARLIER
                            </span>
                          </div>

                          <div className="space-y-1.5 pb-6">
                            {earlierNotifs.map((notif: any) => renderNotificationCard(notif))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
              {/* Consistent Persistent Bottom Navigation Bar */}
              {renderBottomNav("notifications")}
            </div>
          );
        })()}
    </>
  );
}
