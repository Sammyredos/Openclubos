"use client";

import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { formatHandicap, formatPlayerName, formatRegistrationCode, isAmateurOnlyTournament, normalizeTournamentDivisions } from "@/lib/utils";
import { uploadMediaFileToStorage } from "@/lib/api/uploads";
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



export function ChatScreen({ ctx }: { ctx: any }) {
  const {
    targetScreen,
    showToast,
    switchScreen,
    goBack,
    dbAcceptedFriends,
    golfCompetitors,
    activeChatFriend,
    openPlayerProfile,
    format24HourTime,
    formatChatDateBadge,
    conversationsByFriendId,
    setShowE2eeModal,
    chatInputText,
    setChatInputText,
    chatScrollRef,
    handleSendMessage,
    handleSendPreset,
    isPlayerOnline,
    setFriendActionUser,
    authenticatedPlayer,
    recentRounds = [],
    currentHandicap,
  } = ctx;

  const [showChatOptionsSheet, setShowChatOptionsSheet] = useState(false);
  const [showChatAttachSheet, setShowChatAttachSheet] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);

  const compressChatImage = useCallback(async (file: File): Promise<string> => {
    const rawDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Failed to read file"));
      reader.readAsDataURL(file);
    });
    if (!file.type.startsWith("image/")) return rawDataUrl;
    return await new Promise<string>((resolve) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1200;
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
        const compressed = canvas.toDataURL("image/webp", 0.78);
        resolve(compressed.startsWith("data:image/") ? compressed : canvas.toDataURL("image/jpeg", 0.8));
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    });
  }, []);

  const handleMediaFileSelected = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>, kind: "image" | "document") => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;
      if (kind === "document" && file.size > 20 * 1024 * 1024) {
        showToast?.("Please select a document under 20MB", "error", "FILE TOO LARGE");
        return;
      }
      setUploadingMedia(true);
      try {
        const token = typeof ctx?.getInMemoryMobileToken === "function" ? ctx.getInMemoryMobileToken() : null;
        if (kind === "image" || file.type.startsWith("image/")) {
          const uploaded = await uploadMediaFileToStorage(file, "chat", token);
          const finalUrl = uploaded.storedExternally ? uploaded.url : await compressChatImage(file);
          handleSendPreset(chatInputText.trim() || "📷 Photo", {
            hasImage: true,
            imageUrl: finalUrl,
          });
          setChatInputText("");
          setShowChatAttachSheet(false);
        } else {
          const uploaded = await uploadMediaFileToStorage(file, "documents", token);
          let finalDocUrl = uploaded.url;
          if (!uploaded.storedExternally && file.size > 3 * 1024 * 1024) {
            showToast?.("Document exceeds 3MB local fallback limit.", "error", "FILE TOO LARGE");
            return;
          }
          handleSendPreset(`📄 ${file.name}`, {
            hasImage: true,
            imageUrl: finalDocUrl,
          });
          setShowChatAttachSheet(false);
        }
      } catch {
        showToast?.("Could not attach file. Please try again.", "error", "UPLOAD FAILED");
      } finally {
        setUploadingMedia(false);
      }
    },
    [compressChatImage, handleSendPreset, chatInputText, setChatInputText, showToast, ctx],
  );

  return (
    <>
        {targetScreen === "chat" && (() => {
          const activeFriend = activeChatFriend || (dbAcceptedFriends.length > 0 ? {
            id: dbAcceptedFriends[0].id,
            name: dbAcceptedFriends[0].name,
            avatar: dbAcceptedFriends[0].avatar || "",
            club: dbAcceptedFriends[0].club || "",
            hcp: dbAcceptedFriends[0].hcp ?? "",
          } : golfCompetitors.length > 0 ? {
            id: golfCompetitors[0].id,
            name: golfCompetitors[0].name,
            avatar: golfCompetitors[0].avatar || "",
            club: golfCompetitors[0].club || "",
            hcp: golfCompetitors[0].hcp ?? "",
          } : null);

          if (!activeFriend) {
            return (
              <div className="flex-1 h-full flex flex-col bg-[#f5f1e6] relative overflow-hidden font-sans">
                <div className="w-full shrink-0 z-20 bg-white border-b border-slate-200/60 shadow-2xs">
                  <div className="w-full px-4 sm:px-6 pt-4 pb-3 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => (typeof goBack === "function" ? goBack("my-friends") : switchScreen("my-friends"))}
                      className="h-10 w-10 rounded-full border border-slate-200 bg-white shadow-2xs flex items-center justify-center text-[#0f3d2e] hover:bg-slate-50 active:scale-95 transition-all cursor-pointer shrink-0"
                      title="Back to Friends"
                      aria-label="Back"
                    >
                      <ArrowLeft className="h-5 w-5 text-[#0f3d2e] stroke-[2.2]" />
                    </button>
                    <h3 className="text-[15.5px] font-bold text-[#0f3d2e]">Direct Messages</h3>
                    <div className="w-10" />
                  </div>
                </div>
                <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
                  <div className="w-[76px] h-[76px] rounded-[24px] bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e] mb-4 shadow-xs">
                    <MessageSquare className="w-8 h-8 stroke-[2]" />
                  </div>
                  <h4 className="text-base font-bold text-[#0f3d2e] mb-1.5">No Conversation Selected</h4>
                  <p className="text-xs text-[#64748B] max-w-xs mb-5">
                    Select a friend from your friends list or members directory to start chatting.
                  </p>
                  <button
                    type="button"
                    onClick={() => (typeof goBack === "function" ? goBack("my-friends") : switchScreen("my-friends"))}
                    className="px-5 py-2.5 rounded-xl bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-98 capitalize"
                  >
                    View My Friends
                  </button>
                </div>
              </div>
            );
          }

          const rawId = String(activeFriend.id || "").toLowerCase().trim();
          const rawName = String(activeFriend.name || "").toLowerCase().trim();
          const firstName = rawName.split(/\s+/)[0] || "";
          const slugName = rawName.replace(/\s+/g, "-");
          const currentChatMessages = (rawId && conversationsByFriendId[rawId])
            || (slugName && conversationsByFriendId[slugName])
            || (firstName && conversationsByFriendId[firstName])
            || (rawName && conversationsByFriendId[rawName])
            || [];

          return (
            <div className="flex-1 h-full flex flex-col bg-[#f5f1e6] relative overflow-hidden font-sans">
              {/* 1. FIXED TOP NAVIGATION BAR */}
              <div className="w-full shrink-0 z-20 bg-white border-b border-slate-200/60 shadow-2xs">
                <div className="w-full px-4 sm:px-6 pt-4 pb-3 flex items-center justify-between gap-3">
                  {/* Left: Replicated Circular Back Button + Avatar + Name */}
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => (typeof goBack === "function" ? goBack("my-friends") : switchScreen("my-friends"))}
                      className="h-10 w-10 rounded-full border border-slate-200 bg-white shadow-2xs flex items-center justify-center text-[#0f3d2e] hover:bg-slate-50 active:scale-95 transition-all cursor-pointer shrink-0"
                      title="Back to Friends"
                      aria-label="Back"
                    >
                      <ArrowLeft className="h-5 w-5 text-[#0f3d2e] stroke-[2.2]" />
                    </button>

                    {/* Recipient Avatar & Name (Tap to view Player Profile) */}
                    <button
                      type="button"
                      onClick={() => openPlayerProfile?.(activeFriend)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer active:opacity-80 transition-opacity"
                      title={`View ${activeFriend.name}'s Profile`}
                    >
                      <div className="relative shrink-0">
                        <div className="w-10 h-10 rounded-full overflow-hidden bg-[#0f3d2e] border border-slate-200 shadow-2xs flex items-center justify-center">
                          {activeFriend.avatar ? (
                            <img
                              src={resolveMediaUrl(activeFriend.avatar)}
                              alt={activeFriend.name}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                (e.currentTarget as HTMLElement).style.display = "none";
                                const fallback = (e.currentTarget.parentElement?.querySelector(".chat-fallback") as HTMLElement);
                                if (fallback) fallback.style.display = "flex";
                              }}
                            />
                          ) : null}
                          <div className={`chat-fallback w-full h-full rounded-full bg-[#0f3d2e] text-white items-center justify-center uppercase select-none ${activeFriend.avatar ? "hidden" : "flex"}`}>
                            <span className="text-xs font-bold text-white">
                              {getTwoInitials(activeFriend.name)}
                            </span>
                          </div>
                        </div>
                        {/* Online Indicator Green Dot (Only when online, zero color when offline) */}
                        {isPlayerOnline(activeFriend) && (
                          <span className="w-3 h-3 rounded-full bg-[#0f3d2e] border-2 border-white absolute -bottom-0.5 -right-0.5 shadow-2xs pointer-events-none" />
                        )}
                      </div>

                      {/* Recipient Name & Status (Full Name Display, No E2EE Call Subtitle) */}
                      <div className="min-w-0 flex-1">
                        <h3 className="text-[15.5px] font-bold text-[#0f3d2e] leading-tight break-words">
                          {activeFriend.name}
                        </h3>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          {isPlayerOnline(activeFriend) ? (
                            <span className="text-[10px] font-bold text-[#1f6b4f] tracking-wider uppercase">
                              ONLINE
                            </span>
                          ) : (
                            <span className="text-[10px] font-medium text-slate-400 tracking-wider uppercase">
                              OFFLINE
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  </div>

                  {/* Right: More Options Button (Opens Real Conversation Options Sheet) */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setShowChatAttachSheet(false);
                        setShowChatOptionsSheet((v) => !v);
                      }}
                      className="h-10 w-10 rounded-full bg-slate-50 hover:bg-slate-100 border border-slate-200/80 flex items-center justify-center text-[#0f3d2e] active:scale-95 transition-all cursor-pointer shadow-2xs shrink-0"
                      title="Conversation Options"
                      aria-label="Conversation Options"
                    >
                      <MoreVertical className="w-4 h-4 text-[#0f3d2e] stroke-[2]" />
                    </button>
                  </div>
                </div>
              </div>

              {/* 2. SCROLLABLE MESSAGE STREAM */}
              <div ref={chatScrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-3.5 scrollbar-hide no-scrollbar">
                {/* Message List or Initial State */}
                {currentChatMessages.length === 0 ? (
                  <>
                    <div className="flex justify-center my-1.5">
                      <span className="px-3.5 py-1 rounded-full bg-[#E8EEE9] text-[10px] font-bold tracking-widest text-[#5B6B7F] uppercase shadow-2xs">
                        TODAY
                      </span>
                    </div>
                    <div className="py-2 space-y-3.5 animate-in fade-in duration-200">
                      {/* Clean Image 2 End-to-End Encrypted Card (Compact, Non-Bulky Sizing) */}
                      <div className="w-full max-w-md mx-auto bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-4 sm:p-4.5 text-center">
                        {/* Compact Squircle Shield Badge */}
                        <div className="w-10 h-10 rounded-xl bg-[#c9f26b] border border-[#0f3d2e]/15 flex items-center justify-center mx-auto mb-2.5 shadow-2xs text-[#0f3d2e]">
                          <ShieldCheck className="w-5 h-5 stroke-[2.2]" />
                        </div>

                        <span className="text-[10px] font-bold tracking-[0.14em] text-[#1f6b4f] uppercase block mb-1.5">
                          END-TO-END ENCRYPTED
                        </span>

                        <p className="text-[10.5px] font-medium text-[#64748B] leading-relaxed capitalize max-w-[260px] mx-auto mb-2.5">
                          Messages and calls stay between you and {activeFriend.name.split(" ")[0]}. Not even Openclub Golf can access them.
                        </p>

                        <button
                          type="button"
                          onClick={() => setShowE2eeModal(true)}
                          className="text-[9.5px] font-bold text-[#1f6b4f] tracking-wider capitalize underline underline-offset-2 hover:text-[#008251] transition-colors cursor-pointer inline-block"
                        >
                          Tap to verify identity
                        </button>
                      </div>

                      {/* Quick Reply Templates (Image 4): Clean white bg, compact matching styling */}
                      <div className="w-full max-w-md mx-auto space-y-1.5 pt-0.5">
                        {[
                          "Ready For 18 Holes Tomorrow? ⛳",
                          "What Are The Pin Positions? 📍",
                          "Great Playing With You! 👋",
                        ].map((promptText) => (
                          <button
                            key={promptText}
                            type="button"
                            onClick={() => handleSendPreset(promptText)}
                            className="w-full bg-white hover:bg-slate-50 border border-slate-200/90 rounded-xl px-3.5 py-2.5 shadow-2xs text-[11px] font-medium text-[#64748B] hover:text-[#0f3d2e] flex items-center justify-start text-left capitalize transition-all active:scale-[0.98] cursor-pointer"
                          >
                            <span>{promptText}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                ) : (
                  /* Once a text has started: NO E2EE CARD AT ALL, only the message bubbles! */
                  currentChatMessages.map((msg: any, idx: any) => {
                    const isIncoming = msg.sender === "them";
                    const msgDateLabel = formatChatDateBadge(msg.createdAt);
                    const prevMsg = idx > 0 ? currentChatMessages[idx - 1] : null;
                    const prevDateLabel = prevMsg ? formatChatDateBadge(prevMsg.createdAt) : null;
                    const showDatePill = idx === 0 || msgDateLabel !== prevDateLabel;

                    return (
                      <React.Fragment key={msg.id || `msg-${idx}`}>
                        {showDatePill && (
                          <div className="flex justify-center my-1.5">
                            <span className="px-3.5 py-1 rounded-full bg-[#E8EEE9] text-[10px] font-bold tracking-widest text-[#5B6B7F] uppercase shadow-2xs">
                              {msgDateLabel}
                            </span>
                          </div>
                        )}

                        {isIncoming ? (
                          <div className="flex items-end gap-2.5 max-w-[85%]">
                            {/* Sender Avatar */}
                            <div className="w-7 h-7 rounded-full overflow-hidden bg-slate-200 shrink-0 mb-1 border border-slate-200/80 shadow-2xs">
                              {activeFriend.avatar ? (
                                <img
                                  src={resolveMediaUrl(activeFriend.avatar)}
                                  alt={activeFriend.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[9px] font-bold text-[#1f6b4f]">
                                  {getTwoInitials(activeFriend.name)}
                                </div>
                              )}
                            </div>

                            {/* Incoming Bubble */}
                            <div className="flex flex-col items-start min-w-0">
                              <div className="bg-white text-[#0f3d2e] px-4 py-3 rounded-2xl rounded-bl-xs shadow-2xs border border-slate-200/70 text-[13.5px] leading-relaxed">
                                {(() => {
                                  const mediaUrl = msg.attachmentImage || msg.imageUrl;
                                  const isImg = typeof mediaUrl === "string" && (mediaUrl.startsWith("data:image/") || /\.(png|jpe?g|webp|gif)(\?|$)/i.test(mediaUrl) || mediaUrl.startsWith("http"));
                                  const isDoc = typeof mediaUrl === "string" && mediaUrl.startsWith("data:") && !mediaUrl.startsWith("data:image/");
                                  return (
                                    <>
                                      {isImg && (
                                        <button
                                          type="button"
                                          onClick={() => setLightboxImage(mediaUrl)}
                                          className="mb-2 block w-full rounded-xl overflow-hidden border border-slate-200/90 shadow-2xs bg-slate-50 cursor-pointer"
                                        >
                                          <img
                                            src={resolveMediaUrl(mediaUrl)}
                                            alt="Chat photo"
                                            loading="lazy"
                                            className="w-full max-h-60 object-cover"
                                          />
                                        </button>
                                      )}
                                      {isDoc && (
                                        <a
                                          href={mediaUrl}
                                          download={msg.text?.replace(/^📄\s*/, "") || "document"}
                                          className="mb-2 flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/10 text-[#0f3d2e] text-[12px] font-semibold no-underline"
                                        >
                                          <Download className="w-4 h-4 text-[#1f6b4f] shrink-0" />
                                          <span className="truncate">{msg.text?.replace(/^📄\s*/, "") || "Download Document"}</span>
                                        </a>
                                      )}
                                      {(!isImg || (msg.text && msg.text !== "📷 Photo")) && !isDoc && (
                                        <p className="whitespace-pre-wrap">{msg.text}</p>
                                      )}
                                    </>
                                  );
                                })()}
                              </div>
                              <span className="text-[10px] text-slate-400 font-medium mt-1 ml-1">
                                {format24HourTime(msg.time, msg.createdAt)}
                              </span>
                            </div>
                          </div>
                        ) : (
                          /* Outgoing Bubble (Current Player) */
                          <div className="flex flex-col items-end max-w-[82%] ml-auto">
                            <div className="bg-[#0f3d2e] text-white px-4 py-3 rounded-2xl rounded-br-xs shadow-2xs text-[13.5px] leading-relaxed font-normal">
                              {(() => {
                                const mediaUrl = msg.attachmentImage || msg.imageUrl;
                                const isImg = typeof mediaUrl === "string" && (mediaUrl.startsWith("data:image/") || /\.(png|jpe?g|webp|gif)(\?|$)/i.test(mediaUrl) || mediaUrl.startsWith("http"));
                                const isDoc = typeof mediaUrl === "string" && mediaUrl.startsWith("data:") && !mediaUrl.startsWith("data:image/");
                                return (
                                  <>
                                    {isImg && (
                                      <button
                                        type="button"
                                        onClick={() => setLightboxImage(mediaUrl)}
                                        className="mb-2 block w-full rounded-xl overflow-hidden border border-white/15 bg-black/20 cursor-pointer"
                                      >
                                        <img
                                          src={resolveMediaUrl(mediaUrl)}
                                          alt="Sent photo"
                                          loading="lazy"
                                          className="w-full max-h-60 object-cover"
                                        />
                                      </button>
                                    )}
                                    {isDoc && (
                                      <a
                                        href={mediaUrl}
                                        download={msg.text?.replace(/^📄\s*/, "") || "document"}
                                        className="mb-1 flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/10 border border-white/15 text-white text-[12px] font-semibold no-underline"
                                      >
                                        <Download className="w-4 h-4 text-[#c9f26b] shrink-0" />
                                        <span className="truncate">{msg.text?.replace(/^📄\s*/, "") || "Document"}</span>
                                      </a>
                                    )}
                                    {(!isImg || (msg.text && msg.text !== "📷 Photo")) && !isDoc && (
                                      <p className="whitespace-pre-wrap">{msg.text}</p>
                                    )}
                                  </>
                                );
                              })()}
                            </div>
                            <div className="flex items-center gap-1 text-[10px] text-slate-400 font-medium mt-1 mr-1">
                              <span>{format24HourTime(msg.time, msg.createdAt)}</span>
                              <CheckCheck className="w-3.5 h-3.5 text-[#1f6b4f] stroke-[2.2]" />
                            </div>
                          </div>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </div>

              {/* 3. PINNED BOTTOM COMPOSER BAR */}
              <div className="w-full shrink-0 bg-white border-t border-slate-200/80 px-4 py-3 shadow-sm relative">
                {/* Hidden Media Inputs for WhatsApp-Style Tray */}
                <input
                  ref={galleryInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleMediaFileSelected(e, "image")}
                />
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => handleMediaFileSelected(e, "image")}
                />
                <input
                  ref={docInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.txt,image/*"
                  className="hidden"
                  onChange={(e) => handleMediaFileSelected(e, "document")}
                />

                {/* WhatsApp-Style Circular Attachment Tray (+ Button) */}
                {showChatAttachSheet && (
                  <div className="mb-3 rounded-[24px] bg-[#fffdf7] border border-[#0f3d2e]/12 p-4 shadow-xl animate-in fade-in slide-in-from-bottom-2 duration-150">
                    <div className="flex items-center justify-between mb-3.5 px-1">
                      <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f]">
                        {uploadingMedia ? "OPTIMIZING & SENDING..." : "ATTACH OR SHARE"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowChatAttachSheet(false)}
                        className="w-6 h-6 rounded-full bg-[#f5f1e6] text-[#0f3d2e] flex items-center justify-center cursor-pointer"
                        aria-label="Close attachments"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-y-4 gap-x-2 text-center">
                      <button
                        type="button"
                        disabled={uploadingMedia}
                        onClick={() => galleryInputRef.current?.click()}
                        className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform disabled:opacity-60"
                      >
                        <div className="w-13 h-13 rounded-full bg-[#0f3d2e] text-[#c9f26b] flex items-center justify-center shadow-sm">
                          <Upload className="w-5 h-5" />
                        </div>
                        <span className="text-[11.5px] font-semibold text-[#0f3d2e]">Gallery</span>
                      </button>

                      <button
                        type="button"
                        disabled={uploadingMedia}
                        onClick={() => cameraInputRef.current?.click()}
                        className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform disabled:opacity-60"
                      >
                        <div className="w-13 h-13 rounded-full bg-[#1f6b4f] text-white flex items-center justify-center shadow-sm">
                          <Camera className="w-5 h-5" />
                        </div>
                        <span className="text-[11.5px] font-semibold text-[#0f3d2e]">Camera</span>
                      </button>

                      <button
                        type="button"
                        disabled={uploadingMedia}
                        onClick={() => docInputRef.current?.click()}
                        className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform disabled:opacity-60"
                      >
                        <div className="w-13 h-13 rounded-full bg-[#c9f26b] text-[#0f3d2e] border border-[#0f3d2e]/10 flex items-center justify-center shadow-sm">
                          <FileCode2 className="w-5 h-5" />
                        </div>
                        <span className="text-[11.5px] font-semibold text-[#0f3d2e]">Document</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const latest = Array.isArray(recentRounds) && recentRounds.length > 0 ? recentRounds[0] : null;
                          const text = latest
                            ? `🏌️ Latest Round at ${latest.clubName || "Golf Club"}: Gross ${latest.grossScore || "—"} (Net ${latest.netScore || "—"})`
                            : "🏌️ Ready to tee off! Let's log a round together on Play Golf.";
                          handleSendPreset(text);
                          setShowChatAttachSheet(false);
                        }}
                        className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
                      >
                        <div className="w-13 h-13 rounded-full bg-[#c9f26b] text-[#0f3d2e] border border-[#0f3d2e]/10 flex items-center justify-center shadow-sm">
                          <Flag className="w-5 h-5" />
                        </div>
                        <span className="text-[11.5px] font-semibold text-[#0f3d2e]">Scorecard</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const myHcp = currentHandicap ?? authenticatedPlayer?.handicap ?? "0.0";
                          const myClub = authenticatedPlayer?.club || "Openclub Golf";
                          handleSendPreset(`⛳ My Golf Card: ${myClub} · WHS HCP ${myHcp}`);
                          setShowChatAttachSheet(false);
                        }}
                        className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
                      >
                        <div className="w-13 h-13 rounded-full bg-[#0f3d2e] text-white flex items-center justify-center shadow-sm">
                          <Award className="w-5 h-5 text-[#c9f26b]" />
                        </div>
                        <span className="text-[11.5px] font-semibold text-[#0f3d2e]">Handicap</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          handleSendPreset("🏆 Want to join a Mini Tournament on Play Golf? Let's tee off!");
                          setShowChatAttachSheet(false);
                        }}
                        className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
                      >
                        <div className="w-13 h-13 rounded-full bg-[#1f6b4f] text-[#c9f26b] flex items-center justify-center shadow-sm">
                          <Trophy className="w-5 h-5" />
                        </div>
                        <span className="text-[11.5px] font-semibold text-[#0f3d2e]">Play Invite</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Tap-to-Zoom Photo Lightbox */}
                {lightboxImage && (
                  <div
                    className="absolute inset-0 z-50 bg-black/90 backdrop-blur-xs flex items-center justify-center p-4"
                    onClick={() => setLightboxImage(null)}
                  >
                    <button
                      type="button"
                      onClick={() => setLightboxImage(null)}
                      className="absolute top-5 right-5 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center cursor-pointer"
                      aria-label="Close preview"
                    >
                      <X className="w-5 h-5" />
                    </button>
                    <img
                      src={resolveMediaUrl(lightboxImage)}
                      alt="Full preview"
                      className="max-w-full max-h-[85%] rounded-2xl object-contain shadow-2xl"
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>
                )}

                <div className="flex items-center gap-2">
                  {/* Attachment Plus Button */}
                  <button
                    type="button"
                    onClick={() => {
                      setShowChatOptionsSheet(false);
                      setShowChatAttachSheet((v) => !v);
                    }}
                    className={`h-10 w-10 rounded-full flex items-center justify-center active:scale-95 transition-all cursor-pointer shrink-0 ${
                      showChatAttachSheet
                        ? "bg-[#0f3d2e] text-white"
                        : "bg-slate-100 hover:bg-slate-200 text-slate-600"
                    }`}
                    title="Share Golf Card, Scorecard or Invite"
                    aria-label="Attach"
                  >
                    <Plus className={`w-5 h-5 stroke-[2.2] transition-transform ${showChatAttachSheet ? "rotate-45 text-white" : "text-slate-600"}`} />
                  </button>

                  {/* Text Input Field */}
                  <input
                    type="text"
                    value={chatInputText}
                    onChange={(e) => setChatInputText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                    placeholder="Type a message..."
                    className="flex-1 h-11 px-4 rounded-full bg-[#f5f1e6] border border-[#0f3d2e]/12 text-[13.5px] text-[#0f3d2e] placeholder:text-[#8CA0BA] focus:outline-hidden focus:border-[#1f6b4f] focus:ring-2 focus:ring-[#009A60]/20 transition-all font-medium"
                  />

                  {/* Send Button */}
                  <button
                    type="button"
                    onClick={handleSendMessage}
                    className="h-10 w-10 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white flex items-center justify-center active:scale-95 shadow-xs transition-all cursor-pointer shrink-0"
                    title="Send Message"
                    aria-label="Send"
                  >
                    <Send className="w-4 h-4 text-white stroke-[2.2]" />
                  </button>
                </div>
              </div>

              {/* Real Conversation Options Bottom Sheet (3-Dot Button) */}
              {showChatOptionsSheet && (
                <div
                  className="absolute inset-0 z-40 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex items-end justify-center"
                  onClick={() => setShowChatOptionsSheet(false)}
                >
                  <div
                    className="w-full bg-[#fffdf7] rounded-t-[26px] border-t border-[#0f3d2e]/12 p-5 pb-7 space-y-2.5 shadow-2xl"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-[#0f3d2e]/10">
                      <div className="min-w-0">
                        <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f]">
                          CONVERSATION OPTIONS
                        </p>
                        <p className="font-serif text-[18px] font-bold text-[#0f3d2e] truncate">
                          {activeFriend.name}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowChatOptionsSheet(false)}
                        className="w-8 h-8 rounded-full bg-[#f5f1e6] text-[#0f3d2e] flex items-center justify-center cursor-pointer"
                        aria-label="Close options"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setShowChatOptionsSheet(false);
                        openPlayerProfile?.(activeFriend);
                      }}
                      className="w-full px-4 py-3.5 rounded-2xl bg-white border border-[#0f3d2e]/10 hover:border-[#1f6b4f]/30 flex items-center justify-between text-left cursor-pointer active:scale-[0.99] transition-all"
                    >
                      <span className="text-[14px] font-semibold text-[#0f3d2e]">View Public Profile</span>
                      <ChevronRight className="w-4 h-4 text-[#0f3d2e]/45" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowChatOptionsSheet(false);
                        setShowE2eeModal?.(true);
                      }}
                      className="w-full px-4 py-3.5 rounded-2xl bg-white border border-[#0f3d2e]/10 hover:border-[#1f6b4f]/30 flex items-center justify-between text-left cursor-pointer active:scale-[0.99] transition-all"
                    >
                      <span className="text-[14px] font-semibold text-[#0f3d2e]">Verify Encryption &amp; Identity</span>
                      <ChevronRight className="w-4 h-4 text-[#0f3d2e]/45" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowChatOptionsSheet(false);
                        setFriendActionUser?.({
                          id: activeFriend.id,
                          name: activeFriend.name,
                          club: activeFriend.club,
                          hcp: activeFriend.hcp,
                          avatar: activeFriend.avatar,
                          profilePhoto: activeFriend.avatar,
                        });
                      }}
                      className="w-full px-4 py-3.5 rounded-2xl bg-rose-50/70 border border-rose-200/80 hover:bg-rose-50 flex items-center justify-between text-left cursor-pointer active:scale-[0.99] transition-all"
                    >
                      <span className="text-[14px] font-semibold text-rose-700">Unfriend, Block or Report</span>
                      <ChevronRight className="w-4 h-4 text-rose-500" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })()}
    </>
  );
}
