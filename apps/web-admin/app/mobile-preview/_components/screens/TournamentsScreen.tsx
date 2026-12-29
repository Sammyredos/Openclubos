"use client";

import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { formatConvertedMoney, usePreferredCurrency } from "../../_lib/currency";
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
  FlagIcon as SolidFlag,
  MapPinIcon as SolidMapPin,
  ShareIcon as SolidShare,
  BookmarkIcon as SolidBookmark,
} from "@heroicons/react/24/solid";
import { formatNumber, formatTitleCase, subscribeAdminEvents, broadcastAdminEvent, getCurrencySymbol, formatTournamentFee, formatWithOrdinal, formatShortDate, formatDateRange } from "@/lib/utils";
import { getGroupings, type GroupingData } from "@/lib/api/tournaments";
import { COURSE_BANNER_URLS, COURSE_BANNER_PERMUTATION, resolveTournamentBanner, formatFeaturedTournamentTitle } from "@/lib/tournament-banners";
import { resolveMediaUrl } from "@/components/ui/smart-image";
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
  nativeShare,
} from "../../_lib/helpers";
import { GroupPlayerAvatarItem } from "../GroupPlayerAvatarItem";
import { LuxuryClubCrest } from "../LuxuryClubCrest";
import { SplashScreen } from "../SplashScreen";
import { ScoringScreen } from "../ScoringScreen";



export function TournamentsScreen({ ctx }: { ctx: any }) {
  const { formatMoney } = usePreferredCurrency();
  const {
    targetScreen,
    phoneIdx,
    setVirtualKeyboard,
    openVirtualKeyboard,
    showToast,
    copied,
    tournamentsHeroCarouselRef,
    activeHeroTournamentIndex,
    setActiveHeroTournamentIndex,
    tournamentsDisplayLimit,
    setTournamentsDisplayLimit,
    parseHandicapDisplay,
    formatFeaturedDateWithSuffix,
    formatBalancedTitle,
    parseTournamentDateBadge,
    switchScreen,
    tournamentFilter,
    setTournamentFilter,
    tournamentSearchQuery,
    setTournamentSearchQuery,
    showTournamentFilterModal,
    setShowTournamentFilterModal,
    tournamentFormatFilter,
    setTournamentFormatFilter,
    tournamentFeeFilter,
    setTournamentFeeFilter,
    tournamentClubFilter,
    setTournamentClubFilter,
    isHostClubDropdownOpen,
    setIsHostClubDropdownOpen,
    hostClubSearchQuery,
    setHostClubSearchQuery,
    filterProximityKm,
    filterWhen,
    filterFeeMax,
    tournamentSortOrder,
    setTournamentSortOrder,
    openTournamentDetails,
    bookmarkedTournaments,
    setBookmarkedTournaments,
    toggleTournamentBookmark,
    liveTournaments,
    isLoadingTournaments,
    isHydratingAuth = false,
    courseHoles,
    registeredTournamentIds,
    myRegistrationsMap,
    openEligibilityModal,
    getTournamentEligibility,
    handleJoinTournamentClick,
    renderTournamentsSkeleton,
    renderBottomNav,
    isTablet
  } = ctx;

  return (
    <>
      {targetScreen === "tournaments" && (() => {
        if (isLoadingTournaments || isHydratingAuth) {
          return renderTournamentsSkeleton();
        }
        // Dynamic real tournaments directly wired to the database
        const dynamicFromDb = (liveTournaments.length > 0 ? liveTournaments : []).map((t: any, idx: any) => {
          const fmtStr = (t.format || "").toLowerCase();
          const formatType = fmtStr.includes("match")
            ? "Matchplay"
            : fmtStr.includes("stableford")
              ? "Stableford"
              : fmtStr.includes("scramble")
                ? "Scramble"
                : fmtStr.includes("four") || fmtStr.includes("best_ball") || fmtStr.includes("best ball")
                  ? "Four-Ball"
                  : "Strokeplay";

          return {
            id: t.id,
            name: t.name,
            venue: t.venue,
            courseName: t.courseName || t.venue || t.organizerClub || "OpenClub Championship Course",
            club: t.courseName || t.venue || t.organizerClub || "OpenClub Golf Course",
            city: t.organizerCity || "",
            clubLogo: t.clubLogo || null,
            category: t.status === "LIVE" ? "Ongoing" : t.status === "COMPLETED" ? "Completed" : "Upcoming",
            fee: (() => {
              const rawAmt =
                t.rawFee ?? (parseInt((t.entryFee || "0").replace(/[^0-9]/g, ""), 10) || 0);
              if (!rawAmt || rawAmt <= 0) return t.entryFee || "Free";
              return formatConvertedMoney(rawAmt, t.currency || "NGN").display;
            })(),
            feeAmount: t.rawFee ?? (parseInt((t.entryFee || "0").replace(/[^0-9]/g, ""), 10) || 0),
            currency: t.currency || "NGN",
            date: formatDateRange(t.startDate || t.deadline || "Open Entry", t.endDate),
            dateFull: formatDateRange(t.startDate || t.deadline || "Open Entry", t.endDate),
            startDate: t.startDate,
            endDate: t.endDate,
            startType: t.startType || "TEE_TIMES",
            teeStartTime: t.teeStartTime || undefined,
            teeIntervalMinutes: t.teeIntervalMinutes ?? 10,
            format: `${t.divisions || "Championship"} • ${t.courseHoles || 18} Holes`,
            formatType: formatType,
            purse: t.purse || "Official Openclub Golf Purse",
            rawPurse: t.rawPurse,
            holes: t.courseHoles || 18,
            cutLine: t.cutLine || "Standard Cut",
            bannerUrl: resolveTournamentBanner(idx, t.bannerUrl),
            status: t.status === "LIVE" ? "Live" : t.status === "COMPLETED" ? "Closed" : "Open",
            isOpen: t.status !== "COMPLETED",
            fieldCount: t.fieldCount || 0,
            maxPlayers: t.maxPlayers || 120,
            divisions: t.divisions || "Grand Final Series",
            rawDivisions: Array.isArray((t as any).rawDivisions) ? (t as any).rawDivisions : [],
            strictProOnly: Boolean((t as any).strictProOnly),
            viewerEligibility: (t as any).viewerEligibility ?? null,
            viewerRegistration: (t as any).viewerRegistration ?? null,
            description: t.description,
            hcpLimit: t.hcpLimit && t.hcpLimit !== "No Limit"
              ? t.hcpLimit
              : (t.maxHandicap != null
                ? (t.minHandicap ? `HCP ${t.minHandicap}–${t.maxHandicap}` : `Max ${t.maxHandicap} HCP`)
                : (t.hasHandicapRestriction ? "HCP Restricted" : "No Limit")),
            minHandicap: t.minHandicap,
            maxHandicap: t.maxHandicap,
            hasHandicapRestriction: Boolean(t.hasHandicapRestriction || (t.maxHandicap != null && Number(t.maxHandicap) > 0)),
            gender: t.gender,
            genderRestriction: t.genderRestriction || "MIXED",
            visibility: t.visibility || "PUBLIC",
            playerTypes: Array.isArray(t.playerTypes) ? t.playerTypes : [],
            rawStatus: t.rawStatus,
            registrationOpenAt: t.registrationOpenAt,
            registrationCloseAt: t.registrationCloseAt,
            enableWaitlist: Boolean(t.enableWaitlist),
            rawFee: t.rawFee,
          };
        });

        // Strictly display tournaments from the database (no dummy or fallback tournaments)
        const combinedTournaments = dynamicFromDb;

        // Filter by search query, categories, formats, fees, host club, and sort order
        const filteredTournaments = combinedTournaments
          .filter((t: any) => {
            // 1. Search Query
            if (tournamentSearchQuery.trim()) {
              const q = tournamentSearchQuery.toLowerCase().trim();
              const matchName = t.name.toLowerCase().includes(q);
              const matchClub = t.club.toLowerCase().includes(q);
              const matchFormat = t.format.toLowerCase().includes(q);
              const matchDate = t.date.toLowerCase().includes(q);
              const matchFee = t.fee.toLowerCase().includes(q);
              if (!matchName && !matchClub && !matchFormat && !matchDate && !matchFee) return false;
            }

            // 2. Tournament Lifecycle Status Filter
            const isCompletedTournament = t.status === "Closed" || t.status === "Completed" || !t.isOpen;
            if (tournamentFilter === "All") {
              if (isCompletedTournament) return false;
            } else if (tournamentFilter === "Ongoing") {
              if (t.status !== "Live" && t.category !== "Ongoing") return false;
              if (isCompletedTournament) return false;
            } else if (tournamentFilter === "Upcoming") {
              if (isCompletedTournament) return false;
            } else if (tournamentFilter === "Completed") {
              if (!isCompletedTournament) return false;
            }

            // 3. Format Filter
            if (tournamentFormatFilter !== "All") {
              const fmt = tournamentFormatFilter.toLowerCase();
              const tFmt = t.format.toLowerCase();
              if ((fmt === "strokeplay" || fmt === "stroke play") && !tFmt.includes("strokeplay") && !tFmt.includes("stroke play")) return false;
              if ((fmt === "matchplay" || fmt === "match play") && !tFmt.includes("matchplay") && !tFmt.includes("match play")) return false;
              if ((fmt === "four-ball" || fmt === "four ball") && !tFmt.includes("four-ball") && !tFmt.includes("four ball") && !tFmt.includes("best ball") && !tFmt.includes("best_ball")) return false;
              if (fmt === "scramble" && !tFmt.includes("scramble")) return false;
              if (fmt === "stableford" && !tFmt.includes("stableford")) return false;
            }

            // 4. Fee Filter
            if (tournamentFeeFilter !== "All") {
              if (tournamentFeeFilter === "Free" && t.feeAmount > 0 && !t.fee.toLowerCase().includes("free")) return false;
              if (tournamentFeeFilter === "Under ₦100,000" && t.feeAmount >= 100000) return false;
              if (tournamentFeeFilter === "₦100,000+" && t.feeAmount < 100000) return false;
            }
            if (filterFeeMax < 250000 && t.feeAmount > filterFeeMax) {
              return false;
            }

            // 5. Host Club Filter
            if (tournamentClubFilter !== "All" && t.club !== tournamentClubFilter) {
              return false;
            }

            return true;
          })
          .sort((a: any, b: any) => {
            if (tournamentSortOrder === "fee_asc") return a.feeAmount - b.feeAmount;
            if (tournamentSortOrder === "fee_desc") return b.feeAmount - a.feeAmount;
            if (tournamentSortOrder === "name") return a.name.localeCompare(b.name);
            return 0;
          });

        // 2. Select All Featured Tournaments (Strict parity with Home Screen: all featured tournaments from database)
        const featuredTournaments = (() => {
          const activeOnly = combinedTournaments.filter((t: any) => t.status !== "Closed" && t.status !== "Completed" && t.isOpen);
          return activeOnly.length > 0 ? activeOnly : combinedTournaments;
        })();

        const isCustomFilterActive = tournamentFilter !== "All" || tournamentFormatFilter !== "All" || tournamentFeeFilter !== "All" || tournamentClubFilter !== "All" || filterFeeMax < 250000 || filterProximityKm !== 25 || filterWhen !== "Anytime" || tournamentSortOrder !== "date";

        return (
          <div className="flex-1 flex flex-col bg-[#f5f1e6] text-[#0f3d2e] min-h-0 relative select-none font-sans">
            {/* FIXED TOP SECTION: Unified Editorial Discover Header + Search Bar */}
            <div className="w-full shrink-0 z-20 bg-[#f5f1e6]/95 backdrop-blur-md">
              <div className="w-full px-5 pt-5 pb-3 space-y-3.5">
                {/* Editorial Top Header */}
                <div className="flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <span className="block text-[11px] font-semibold uppercase tracking-[0.2em] text-[#1f6b4f] mb-1">
                      DISCOVER
                    </span>
                    <h2
                      className="font-serif text-[30px] font-bold text-[#0f3d2e] leading-none tracking-tight text-left"
                      style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                    >
                      Tournaments
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchScreen("tournament-filter")}
                    className="h-10 w-10 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e] hover:bg-white shadow-2xs transition-all cursor-pointer relative shrink-0"
                    title="Tournament Filter"
                    aria-label="Tournament Filter"
                  >
                    <SlidersHorizontal className="h-[18px] w-[18px] text-[#0f3d2e]" />
                    {isCustomFilterActive && (
                      <span className="w-2.5 h-2.5 rounded-full bg-[#c9f26b] border border-[#0f3d2e] absolute top-0.5 right-0.5" />
                    )}
                  </button>
                </div>

                {/* Unified Search Input Bar */}
                <div className="relative">
                  <Search className="w-4 h-4 text-[#0f3d2e]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={tournamentSearchQuery}
                    onFocus={() => {
                      openVirtualKeyboard({
                        phoneIndex: phoneIdx,
                        type: "text",
                        title: "Search Tournaments",
                        queryValue: tournamentSearchQuery,
                        onInput: (char: any) => {
                          setTournamentSearchQuery((prev: any) => {
                            const next = prev + char;
                            setVirtualKeyboard((k: any) => (k ? { ...k, queryValue: next } : null));
                            return next;
                          });
                        },
                        onBackspace: () => {
                          setTournamentSearchQuery((prev: any) => {
                            const next = prev.slice(0, -1);
                            setVirtualKeyboard((k: any) => (k ? { ...k, queryValue: next } : null));
                            return next;
                          });
                        },
                      });
                    }}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTournamentSearchQuery(val);
                      setVirtualKeyboard((k: any) => (k ? { ...k, queryValue: val } : null));
                    }}
                    placeholder="Search golf tournaments, clubs, courses..."
                    className="w-full h-11 pl-10 pr-9 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/12 text-[13.5px] font-medium text-[#0f3d2e] placeholder:text-[#0f3d2e]/45 focus:outline-none focus:border-[#1f6b4f] shadow-2xs transition-all"
                  />
                  {tournamentSearchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setTournamentSearchQuery("");
                        setVirtualKeyboard((k: any) => (k ? { ...k, queryValue: "" } : null));
                      }}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[#EAE6DF] text-[#0f3d2e] flex items-center justify-center cursor-pointer"
                      title="Clear search"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto scrollbar-hide no-scrollbar pt-2 pb-24">
              <div className="w-full">
                {/* 1. Category Filter Pills & Active Filter Tags */}
                <div
                  data-pills-container="true"
                  onWheel={(e) => {
                    if (e.deltaX !== 0) {
                      e.currentTarget.scrollLeft += e.deltaX;
                    } else if (e.deltaY !== 0) {
                      e.currentTarget.scrollLeft += e.deltaY;
                    }
                  }}
                  onMouseDown={(e) => {
                    const el = e.currentTarget;
                    el.dataset.isDown = "true";
                    el.dataset.startX = String(e.pageX - el.offsetLeft);
                    el.dataset.scrollLeft = String(el.scrollLeft);
                    el.dataset.moved = "false";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.dataset.isDown = "false";
                  }}
                  onMouseUp={(e) => {
                    e.currentTarget.dataset.isDown = "false";
                  }}
                  onMouseMove={(e) => {
                    const el = e.currentTarget;
                    if (el.dataset.isDown !== "true") return;
                    e.preventDefault();
                    const x = e.pageX - el.offsetLeft;
                    const startX = Number(el.dataset.startX);
                    const scrollLeftStart = Number(el.dataset.scrollLeft);
                    const walk = (x - startX) * 1.5;
                    if (Math.abs(walk) > 4) {
                      el.dataset.moved = "true";
                    }
                    el.scrollLeft = scrollLeftStart - walk;
                  }}
                  onTouchStart={(e) => {
                    const el = e.currentTarget;
                    el.dataset.isDown = "true";
                    el.dataset.startX = String(e.touches[0].pageX - el.offsetLeft);
                    el.dataset.scrollLeft = String(el.scrollLeft);
                    el.dataset.moved = "false";
                  }}
                  onTouchEnd={(e) => {
                    e.currentTarget.dataset.isDown = "false";
                  }}
                  onTouchMove={(e) => {
                    const el = e.currentTarget;
                    if (el.dataset.isDown !== "true") return;
                    const x = e.touches[0].pageX - el.offsetLeft;
                    const startX = Number(el.dataset.startX);
                    const scrollLeftStart = Number(el.dataset.scrollLeft);
                    const walk = (x - startX) * 1.2;
                    if (Math.abs(walk) > 4) {
                      el.dataset.moved = "true";
                    }
                    el.scrollLeft = scrollLeftStart - walk;
                  }}
                  className="w-full overflow-x-auto scrollbar-hide no-scrollbar scroll-smooth cursor-grab active:cursor-grabbing select-none touch-pan-x px-4 pt-3.5 pb-2.5"
                  style={{ scrollbarWidth: "none", msOverflowStyle: "none", WebkitOverflowScrolling: "touch" }}
                >
                  <div className="flex items-center gap-1.5 w-max min-w-max pe-4">
                    {(["All", "Ongoing", "Upcoming", "Completed"] as const).map((cat) => {
                      const isActive = tournamentFilter === cat;
                      const catCount = combinedTournaments.filter((t: any) => {
                        const isComp = t.status === "Closed" || t.status === "Completed" || !t.isOpen;
                        if (cat === "All") return !isComp;
                        if (cat === "Ongoing") return !isComp && (t.status === "Live" || t.category === "Ongoing");
                        if (cat === "Upcoming") return !isComp;
                        return isComp;
                      }).length;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={(e) => {
                            const container = e.currentTarget.closest('[data-pills-container]') as HTMLElement | null;
                            if (container?.dataset.moved === "true") {
                              container.dataset.moved = "false";
                              return;
                            }
                            setTournamentFilter(cat);
                            e.currentTarget.scrollIntoView({
                              behavior: "smooth",
                              inline: "nearest",
                              block: "nearest",
                            });
                          }}
                          className={`px-3 py-1.5 rounded-full text-[11.5px] font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${isActive
                            ? "bg-[#0f3d2e] text-white shadow-xs"
                            : "bg-[#fffdf7] text-[#0f3d2e]/70 border border-[#0f3d2e]/12 hover:text-[#0f3d2e]"
                            }`}
                        >
                          {`${cat} (${catCount})`}
                        </button>
                      );
                    })}

                    {tournamentFormatFilter !== "All" && (
                      <button
                        type="button"
                        onClick={(e) => {
                          const container = e.currentTarget.closest('[data-pills-container]') as HTMLElement | null;
                          if (container?.dataset.moved === "true") {
                            container.dataset.moved = "false";
                            return;
                          }
                          setTournamentFormatFilter("All");
                        }}
                        className="rounded-full pl-3 pr-2 py-1.5 text-[11.5px] bg-[#fffdf7] text-[#1f6b4f] border border-[#0f3d2e]/12 font-bold whitespace-nowrap flex items-center gap-1.5 shrink-0 cursor-pointer hover:text-[#0f3d2e]"
                        title="Remove format filter"
                      >
                        <span>{tournamentFormatFilter}</span>
                        <X className="w-3 h-3" />
                      </button>
                    )}

                    {tournamentFeeFilter !== "All" && (
                      <button
                        type="button"
                        onClick={(e) => {
                          const container = e.currentTarget.closest('[data-pills-container]') as HTMLElement | null;
                          if (container?.dataset.moved === "true") {
                            container.dataset.moved = "false";
                            return;
                          }
                          setTournamentFeeFilter("All");
                        }}
                        className="rounded-full pl-3 pr-2 py-1.5 text-[11.5px] bg-[#fffdf7] text-[#1f6b4f] border border-[#0f3d2e]/12 font-bold whitespace-nowrap flex items-center gap-1.5 shrink-0 cursor-pointer hover:text-[#0f3d2e]"
                        title="Remove fee filter"
                      >
                        <span>{tournamentFeeFilter}</span>
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                {(() => {
                  const nextEvents = filteredTournaments;

                  return (
                    <>
                      {/* 2. Hero Carousel (Bypassed for unified UX Pilot Discovery Feed) */}
                      {false && (
                        <div className="mb-6">
                          <div
                            ref={tournamentsHeroCarouselRef}
                            data-hero-carousel="true"
                            onMouseDown={(e) => {
                              const el = e.currentTarget;
                              el.dataset.isDown = "true";
                              el.dataset.startX = String(e.pageX - el.offsetLeft);
                              el.dataset.scrollLeft = String(el.scrollLeft);
                              el.dataset.moved = "false";
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.dataset.isDown = "false";
                            }}
                            onMouseUp={(e) => {
                              e.currentTarget.dataset.isDown = "false";
                            }}
                            onMouseMove={(e) => {
                              const el = e.currentTarget;
                              if (el.dataset.isDown !== "true") return;
                              e.preventDefault();
                              const x = e.pageX - el.offsetLeft;
                              const startX = Number(el.dataset.startX);
                              const scrollLeftStart = Number(el.dataset.scrollLeft);
                              const walk = (x - startX) * 1.5;
                              if (Math.abs(walk) > 4) {
                                el.dataset.moved = "true";
                              }
                              el.scrollLeft = scrollLeftStart - walk;
                            }}
                            onTouchStart={(e) => {
                              const el = e.currentTarget;
                              el.dataset.isDown = "true";
                              el.dataset.startX = String(e.touches[0].pageX - el.offsetLeft);
                              el.dataset.scrollLeft = String(el.scrollLeft);
                              el.dataset.moved = "false";
                            }}
                            onTouchEnd={(e) => {
                              e.currentTarget.dataset.isDown = "false";
                            }}
                            onTouchMove={(e) => {
                              const el = e.currentTarget;
                              if (el.dataset.isDown !== "true") return;
                              const x = e.touches[0].pageX - el.offsetLeft;
                              const startX = Number(el.dataset.startX);
                              const scrollLeftStart = Number(el.dataset.scrollLeft);
                              const walk = (x - startX) * 1.2;
                              if (Math.abs(walk) > 4) {
                                el.dataset.moved = "true";
                              }
                              el.scrollLeft = scrollLeftStart - walk;
                            }}
                            onScroll={(e) => {
                              const el = e.currentTarget;
                              const card = el.querySelector<HTMLElement>('[data-hero-card]');
                              const cardWidth = card ? card.offsetWidth + 12 : 300;
                              const newIndex = Math.round(el.scrollLeft / cardWidth);
                              setActiveHeroTournamentIndex(Math.max(0, Math.min(featuredTournaments.length - 1, newIndex)));
                            }}
                            className="w-full overflow-x-auto scrollbar-hide no-scrollbar scroll-smooth cursor-grab active:cursor-grabbing select-none touch-pan-x snap-x snap-mandatory px-4"
                            style={{ scrollbarWidth: "none", msOverflowStyle: "none", WebkitOverflowScrolling: "touch" }}
                          >
                            <div className="flex items-stretch gap-3 w-max min-w-max pe-4">
                              {featuredTournaments.map((tournament: any, idx: any) => {
                                const hcpInfo = parseHandicapDisplay(
                                  tournament.hcpLimit,
                                  tournament.minHandicap,
                                  tournament.maxHandicap,
                                  {
                                    divisions: tournament.rawDivisions || tournament.divisions,
                                    strictProOnly: Boolean(tournament.strictProOnly),
                                  },
                                );

                                return (
                                  <div
                                    key={tournament.id || idx}
                                    data-hero-card="true"
                                    className="w-[315px] h-[224px] rounded-[22px] overflow-hidden shrink-0 relative bg-[#052417] border border-[#10B981]/25 shadow-md hover:shadow-lg transition-all group select-none snap-center"
                                  >
                                    {/* Luxury Forest Green Base Background */}
                                    <div className="absolute inset-0 bg-gradient-to-br from-[#062c1d] via-[#052417] to-[#02180f] pointer-events-none" />


                                    {/* Subtle photo texture from tournament banner */}
                                    <div
                                      className="absolute inset-0 bg-cover bg-center opacity-15 mix-blend-luminosity pointer-events-none transition-transform duration-500 group-hover:scale-105"
                                      style={{ backgroundImage: `url('${resolveMediaUrl(tournament.bannerUrl) || "/images/tournaments/ikoyi_sunrise_fairway.jpg"}')` }}
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-[#052417]/90 via-transparent to-black/20 pointer-events-none" />

                                    {/* Card Content */}
                                    <div className="relative z-10 flex flex-col h-full p-3.5 pb-2.5">
                                      {/* Top Row: Badges, Title + Action Buttons */}
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="flex flex-col min-w-0 flex-1 pr-1">
                                          {/* Badges: Divisions */}
                                          <div className="flex items-center gap-1.5 flex-nowrap overflow-hidden mb-1.5">
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[9.5px] font-bold uppercase tracking-wider bg-[#0f3d2e]/35 text-emerald-300 border border-[#1f6b4f]/50 backdrop-blur-xs shadow-xs whitespace-nowrap truncate max-w-full">
                                              {tournament.divisions || "Championship"}
                                            </span>
                                          </div>

                                          {/* Title: Breaks gracefully without lone orphan numbers/words */}
                                          <h4
                                            className={`font-bold text-white tracking-tight leading-snug drop-shadow-sm ${isTablet ? "max-w-[340px]" : "max-w-[240px]"
                                              } break-words [text-wrap:balance] line-clamp-2 ${isTablet
                                                ? tournament.name.length > 36
                                                  ? "text-[14px]"
                                                  : tournament.name.length > 26
                                                    ? "text-[15px]"
                                                    : "text-[16px]"
                                                : tournament.name.length > 36
                                                  ? "text-[12.5px]"
                                                  : tournament.name.length > 26
                                                    ? "text-[13px]"
                                                    : "text-[14px]"
                                              }`}
                                          >
                                            {formatBalancedTitle(tournament.name)}
                                          </h4>
                                        </div>

                                        {/* Action Buttons Top Right: Share + Bookmark */}
                                        <div className="flex items-center gap-1.5 shrink-0 mt-0.5">
                                          <button
                                            type="button"
                                            onClick={async (e) => {
                                              e.stopPropagation();
                                              const container = e.currentTarget.closest('[data-hero-carousel]') as HTMLElement | null;
                                              if (container?.dataset.moved === "true") {
                                                container.dataset.moved = "false";
                                                return;
                                              }
                                              const tournId = tournament.id || "";
                                              const shareTitle = tournament.name || "Tournament";
                                              const venueName = tournament.courseName || tournament.venue || tournament.club || "OpenClub Championship Course";
                                              const shareText = `Join the ${shareTitle} at ${venueName} on the Openclub Golf app!`;
                                              const shareUrl = `${getAppOrigin()}/tournaments/${tournId}`;
                                              if (typeof ctx?.openRichShare === "function") {
                                                ctx.openRichShare({
                                                  eyebrow: "OPENCLUB GOLF TOURNAMENT",
                                                  title: shareTitle,
                                                  subtitle: venueName,
                                                  heroLabel: "EVENT DATE",
                                                  heroValue: tournament.date || "Upcoming Event",
                                                  details: [
                                                    { label: "Course / Club", value: venueName },
                                                    { label: "Registration Link", value: shareUrl },
                                                  ],
                                                  shareText,
                                                  shareUrl,
                                                  fileNameBase: `OpenclubGolf-${tournId || "Tournament"}`,
                                                });
                                                return;
                                              }

                                              const res = await nativeShare({
                                                title: shareTitle,
                                                text: shareText,
                                                url: shareUrl,
                                                dialogTitle: `Share ${shareTitle}`,
                                              });
                                              if (res === "shared") {
                                                showToast(`Shared ${shareTitle}`, "success", "SHARE TOURNAMENT");
                                              } else if (res === "copied") {
                                                showToast(`${shareTitle} link copied to clipboard!`, "success", "LINK COPIED");
                                              }
                                            }}
                                            className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 border border-white/10 backdrop-blur-xs flex items-center justify-center cursor-pointer transition-all"
                                            title="Share Tournament"
                                          >
                                            <Share2 className="w-3.5 h-3.5 text-white hover:text-emerald-400 transition-colors" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              const container = e.currentTarget.closest('[data-hero-carousel]') as HTMLElement | null;
                                              if (container?.dataset.moved === "true") {
                                                container.dataset.moved = "false";
                                                return;
                                              }
                                              showToast(`${tournament.name} saved to bookmarks`, "success", "BOOKMARKED");
                                            }}
                                            className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 border border-white/10 backdrop-blur-xs flex items-center justify-center cursor-pointer transition-all"
                                            title="Bookmark Tournament"
                                          >
                                            <Bookmark className="w-3.5 h-3.5 text-emerald-400" />
                                          </button>
                                        </div>
                                      </div>

                                      {/* Tight spacing directly under tournament title */}
                                      <div className="h-2" />

                                      {/* Middle: 2x2 Metadata Grid */}
                                      <div className="grid grid-cols-2 gap-x-2.5 gap-y-1.5">
                                        {/* 1. Venue */}
                                        <div className="flex items-center gap-2 min-w-0">
                                          <div className="w-8 h-8 rounded-xl bg-white/10 border border-white/10 backdrop-blur-xs flex items-center justify-center shrink-0">
                                            <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                                          </div>
                                          <div className="flex flex-col min-w-0">
                                            <span className="text-[8.5px] font-semibold text-slate-300/80 uppercase tracking-wider">
                                              VENUE
                                            </span>
                                            <span className="text-[12px] font-bold text-white tracking-tight leading-tight truncate" title={tournament.club}>
                                              {tournament.club}
                                            </span>
                                          </div>
                                        </div>

                                        {/* 2. Entry Fee */}
                                        <div className="flex items-center gap-2 min-w-0">
                                          <div className="w-8 h-8 rounded-xl bg-white/10 border border-white/10 backdrop-blur-xs flex items-center justify-center shrink-0">
                                            <Banknote className="w-3.5 h-3.5 text-emerald-400" />
                                          </div>
                                          <div className="flex flex-col min-w-0">
                                            <span className="text-[8.5px] font-semibold text-slate-300/80 uppercase tracking-wider">
                                              ENTRY FEE
                                            </span>
                                            <span className="text-[12px] font-bold text-white tracking-tight leading-tight truncate">
                                              {tournament.fee || formatCompactFee(tournament.feeAmount, tournament.currency || "NGN")}
                                            </span>
                                          </div>
                                        </div>

                                        {/* 3. HCP Limit */}
                                        <div className="flex items-center gap-1.5 min-w-0">
                                          <div className="w-7 h-7 rounded-lg bg-white/10 border border-white/10 backdrop-blur-xs flex items-center justify-center shrink-0">
                                            <Award className="w-3.5 h-3.5 text-emerald-400" />
                                          </div>
                                          <div className="flex flex-col min-w-0 flex-1">
                                            <span className="text-[8.5px] font-semibold text-slate-300/80 uppercase tracking-wider leading-none mb-1">
                                              HCP LIMIT
                                            </span>
                                            <span className="block text-[11px] font-bold text-white tracking-tight leading-tight truncate" title={`${hcpInfo.value}${hcpInfo.unit ? ` ${hcpInfo.unit}` : ""}`}>
                                              {hcpInfo.value}
                                              {hcpInfo.unit ? (
                                                <span className="text-[9px] font-medium text-slate-300 tracking-normal ml-1">{hcpInfo.unit}</span>
                                              ) : null}
                                            </span>
                                          </div>
                                        </div>

                                        {/* 4. Date */}
                                        <div className="flex items-center gap-1.5 min-w-0">
                                          <div className="w-7 h-7 rounded-lg bg-white/10 border border-white/10 backdrop-blur-xs flex items-center justify-center shrink-0">
                                            <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                                          </div>
                                          <div className="flex flex-col min-w-0 flex-1">
                                            <span className="text-[8.5px] font-semibold text-slate-300/80 uppercase tracking-wider leading-none mb-1">
                                              DATE
                                            </span>
                                            <span
                                              className="text-[10.5px] font-bold text-white tracking-tight leading-tight whitespace-nowrap truncate"
                                              title={tournament.dateFull || tournament.date || "Open"}
                                            >
                                              {formatFeaturedDateWithSuffix(tournament.date || tournament.dateFull)}
                                            </span>
                                          </div>
                                        </div>
                                      </div>

                                      {/* Flexible Spacer */}
                                      <div className="flex-1 min-h-1.5" />

                                      {/* Bottom Action Buttons (Register 70%, Details 30%) */}
                                      {(() => {
                                        const heroViewerReg = (tournament as any).viewerRegistration;
                                        const heroIsReg =
                                          Boolean(heroViewerReg) ||
                                          Boolean(tournament.id && registeredTournamentIds.includes(tournament.id));
                                        const heroRegEntry = tournament.id ? myRegistrationsMap[tournament.id] : undefined;
                                        const heroIsWaitlisted =
                                          heroIsReg &&
                                          String(heroViewerReg?.status || heroRegEntry?.status || "").toUpperCase() === "WAITLISTED";
                                        const heroElig = getTournamentEligibility(tournament);
                                        const heroLabel =
                                          tournament.status === "Live"
                                            ? "View Live Scores"
                                            : heroIsReg
                                              ? heroIsWaitlisted
                                                ? "On Waitlist"
                                                : "Registered"
                                              : heroElig.eligible
                                                ? heroElig.buttonLabel === "Register Now"
                                                  ? "Register Now"
                                                  : heroElig.buttonLabel
                                                : "View Details";
                                        return (
                                          <div className="flex items-center gap-2">
                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                const container = e.currentTarget.closest('[data-hero-carousel]') as HTMLElement | null;
                                                if (container?.dataset.moved === "true") {
                                                  container.dataset.moved = "false";
                                                  return;
                                                }
                                                openTournamentDetails(tournament);
                                              }}
                                              className="flex-[7] h-[38px] rounded-xl font-semibold text-[12.5px] flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer active:scale-[0.98] bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white"
                                            >
                                              {heroIsReg && <Check className="w-3.5 h-3.5 text-[#c9f26b] stroke-[2.5] shrink-0" />}
                                              <span className="truncate">{heroLabel}</span>
                                              {!heroIsReg && <ChevronRight className="w-4 h-4 shrink-0" />}
                                            </button>

                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                const container = e.currentTarget.closest('[data-hero-carousel]') as HTMLElement | null;
                                                if (container?.dataset.moved === "true") {
                                                  container.dataset.moved = "false";
                                                  return;
                                                }
                                                openTournamentDetails(tournament);
                                              }}
                                              className="flex-[3] h-[38px] rounded-xl bg-white hover:bg-slate-100 active:scale-[0.98] text-[#0f3d2e] font-semibold text-[12px] flex items-center justify-center gap-1.5 shadow-2xs transition-all cursor-pointer border border-slate-200/60 hover:border-slate-300 capitalize"
                                              title="Tournament Details"
                                            >
                                              <Info className="w-3.5 h-3.5 text-[#1f6b4f]" />
                                              <span>Details</span>
                                            </button>
                                          </div>
                                        );
                                      })()}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          {/* Pagination Dots (When multiple featured tournaments are present) */}
                          {featuredTournaments.length > 1 && (
                            <div className="flex items-center justify-center gap-1.5 mt-3 select-none">
                              {featuredTournaments.map((_: any, idx: any) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => {
                                    if (tournamentsHeroCarouselRef.current) {
                                      const cards = tournamentsHeroCarouselRef.current.querySelectorAll('[data-hero-card]');
                                      if (cards[idx]) {
                                        cards[idx].scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
                                      }
                                    }
                                    setActiveHeroTournamentIndex(idx);
                                  }}
                                  className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${activeHeroTournamentIndex === idx
                                    ? "w-6 bg-[#0f3d2e]"
                                    : "w-1.5 bg-slate-300 hover:bg-slate-400"
                                    }`}
                                  aria-label={`Go to featured tournament ${idx + 1}`}
                                />
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {/* 3. Section Header */}
                      <div className="px-4 pt-5 mb-3.5 select-none">
                        <span className="text-[12px] font-bold tracking-wider text-[#64748B] uppercase block">
                          AVAILABLE NOW ({nextEvents.length})
                        </span>
                      </div>

                      {/* 4. Editorial Tournament Discovery Cards */}
                      {nextEvents.length === 0 ? (
                        <div className="py-12 px-4 text-center">
                          <div className="w-[76px] h-[76px] rounded-[24px] bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center mx-auto mb-4 text-[#0f3d2e] shadow-xs">
                            <Search className="w-8 h-8 text-[#1f6b4f]" />
                          </div>
                          <h4
                            className="font-serif text-lg font-bold text-[#0f3d2e] mb-1"
                            style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                          >
                            No Tournaments Found
                          </h4>
                          <p className="text-xs text-[#0f3d2e]/65 max-w-[260px] mx-auto mb-4 leading-relaxed">
                            No tournament events match your search term or active filter criteria.
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setTournamentSearchQuery("");
                              setTournamentFilter("All");
                              setTournamentFormatFilter("All");
                              setTournamentFeeFilter("All");
                              setVirtualKeyboard((k: any) => (k ? { ...k, queryValue: "" } : null));
                            }}
                            className="px-5 py-2.5 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[12px] font-semibold transition-all cursor-pointer"
                          >
                            Clear Search & Filters
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-5 px-4 pt-1">
                          {nextEvents.slice(0, tournamentsDisplayLimit).map((tournament: any, tIdx: any) => {
                            const dateBadge = parseTournamentDateBadge(tournament, tIdx);
                            const venueText = tournament.courseName || tournament.venue || tournament.club || "OpenClub Golf Course";
                            const clubLogo = tournament.clubLogo || null;
                            const feeNum = Number(tournament.feeAmount) || (typeof tournament.fee === "number" ? tournament.fee : Number(String(tournament.fee || "0").replace(/[^0-9.]/g, "")) || 0);
                            const hasPositiveFee = feeNum > 0;
                            const isFree = !hasPositiveFee;
                            const feeDisplay = hasPositiveFee
                              ? formatCompactFee(feeNum, tournament.currency || "NGN")
                              : "FREE";

                            const durationDisplay = formatTournamentDuration(tournament);
                            const formatDisplay = tournament.formatType === "Strokeplay" || tournament.formatType === "Stroke Play"
                              ? "Strokeplay"
                              : (tournament.formatType || (tournament.format?.split("•")[0]?.trim()) || "Strokeplay");
                            const hcpInfo = parseHandicapDisplay(
                              tournament.hcpLimit,
                              tournament.minHandicap,
                              tournament.maxHandicap,
                              {
                                divisions: tournament.rawDivisions || tournament.divisions,
                                strictProOnly: Boolean((tournament as any).strictProOnly),
                              },
                            );
                            const handicapDisplay =
                              hcpInfo.value === "Open"
                                ? "All HCP"
                                : hcpInfo.value === "Pros Only"
                                  ? "Pros Only"
                                  : hcpInfo.value === "Pro-Am Tour"
                                    ? "Pro-Am Tour"
                                    : `${hcpInfo.value} ${hcpInfo.unit}`;

                            const viewerReg = (tournament as any).viewerRegistration;
                            const isUserReg = Boolean(viewerReg) || Boolean(tournament.id && registeredTournamentIds.includes(tournament.id));
                            const myReg = tournament.id ? myRegistrationsMap[tournament.id] : undefined;
                            const isUserWaitlisted = isUserReg && String(viewerReg?.status || myReg?.status || "").toUpperCase() === "WAITLISTED";
                            const rawSt = String((tournament as any).rawStatus || "").toUpperCase();
                            const closeAt = (tournament as any).registrationCloseAt || (tournament as any).registrationDeadline;
                            const isDeadlinePassed = Boolean(closeAt && !isNaN(new Date(closeAt).getTime()) && Date.now() > new Date(closeAt).getTime());
                            const maxP = Number((tournament as any).maxPlayers || 0);
                            const curP = Number((tournament as any).currentPlayers ?? (tournament as any).playersCount ?? 0);
                            const isFull = maxP > 0 && curP >= maxP;
                            const waitlistEnabled = Boolean((tournament as any).enableWaitlist);
                            const isInviteOnly = String((tournament as any).visibility || "").toUpperCase() === "INVITE_ONLY";
                            const isClosed = isDeadlinePassed || rawSt === "REGISTRATION_CLOSED" || tournament.isOpen === false || String(tournament.status || "").toUpperCase() === "CLOSED" || (isFull && !waitlistEnabled) || tournament.status === "Completed" || rawSt === "COMPLETED";
                            const eligibility = getTournamentEligibility(tournament);

                            const startYear = tournament.startDate && !isNaN(new Date(tournament.startDate).getTime())
                              ? new Date(tournament.startDate).getFullYear()
                              : 2026;
                            const formattedMonthTitle = dateBadge.month
                              ? `${dateBadge.month.charAt(0).toUpperCase()}${dateBadge.month.slice(1).toLowerCase()}`
                              : "Feb";

                            return (
                              <div
                                key={tournament.id}
                                className="w-full bg-[#fffdf7] rounded-[28px] border border-[#0f3d2e]/10 shadow-[0_6px_24px_rgba(15,61,46,0.06)] transition-all duration-200 overflow-hidden group"
                              >
                                {/* 1. Top Full-Bleed Scenic Cover Image */}
                                <div className="relative w-full h-52 overflow-hidden bg-[#0f3d2e]">
                                  <img
                                    src={resolveMediaUrl(
                                      tournament.bannerUrl
                                        ? tournament.bannerUrl
                                        : resolveTournamentBanner(tIdx, null),
                                    )}
                                    alt={tournament.name}
                                    loading="lazy"
                                    decoding="async"
                                    onError={(e) => {
                                      const fallback = resolveTournamentBanner(tIdx, null);
                                      if (e.currentTarget.dataset.fallbackApplied !== "1") {
                                        e.currentTarget.dataset.fallbackApplied = "1";
                                        e.currentTarget.src = fallback;
                                      }
                                    }}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                  />
                                  <div className="absolute inset-0 bg-gradient-to-t from-[#0f3d2e]/90 via-[#0f3d2e]/25 to-transparent pointer-events-none" />

                                  {/* Top-Left Status Pill */}
                                  <div className="absolute top-4 left-4 z-10">
                                    {(() => {
                                      if (isUserWaitlisted) {
                                        return (
                                          <span className="px-3.5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-sky-500 text-white inline-flex items-center gap-1.5">
                                            <Clock className="w-3 h-3 stroke-[2.5]" />
                                            WAITLISTED
                                          </span>
                                        );
                                      }
                                      if (isUserReg) {
                                        return (
                                          <span className="px-3 py-1.5 rounded-full text-[11px] font-medium uppercase tracking-wider bg-[#009A60] text-white border border-white/25 shadow-sm inline-flex items-center gap-1.5">
                                            <Check className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
                                            <span>YOU&apos;RE REGISTERED</span>
                                          </span>
                                        );
                                      }
                                      if (tournament.status === "Live" || rawSt === "IN_PROGRESS" || rawSt === "ONGOING") {
                                        return (
                                          <span className="px-3.5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#DC2626] text-white inline-flex items-center gap-1.5">
                                            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                                            LIVE NOW
                                          </span>
                                        );
                                      }
                                      if (tournament.status === "Completed" || rawSt === "COMPLETED") {
                                        return (
                                          <span className="px-3.5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#0f3d2e]/85 text-white/80">
                                            COMPLETED
                                          </span>
                                        );
                                      }
                                      if (rawSt === "CANCELLED" || String(tournament.status || "").toUpperCase() === "CANCELLED") {
                                        return (
                                          <span className="px-3.5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-rose-900/90 text-rose-100">
                                            CANCELLED
                                          </span>
                                        );
                                      }
                                      if (isClosed) {
                                        return (
                                          <span className="px-3.5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-rose-600 text-white">
                                            CLOSED
                                          </span>
                                        );
                                      }
                                      if (isFull && waitlistEnabled) {
                                        return (
                                          <span className="px-3.5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-amber-400 text-[#0f3d2e]">
                                            JOIN WAITLIST
                                          </span>
                                        );
                                      }
                                      if (isInviteOnly) {
                                        return (
                                          <span className="px-3.5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-purple-600 text-white">
                                            INVITE ONLY
                                          </span>
                                        );
                                      }
                                      if (!eligibility.eligible) {
                                        return (
                                          <span className="px-3.5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-amber-100 text-amber-950 border border-amber-300/80 inline-flex items-center gap-1.5">
                                            <Lock className="w-3 h-3 shrink-0" />
                                            {eligibility.buttonLabel || "NOT ELIGIBLE"}
                                          </span>
                                        );
                                      }
                                      return (
                                        <span className="px-3.5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#c9f26b] text-[#0f3d2e] inline-flex items-center gap-1.5">
                                          <span className="w-1.5 h-1.5 rounded-full bg-[#0f3d2e]" />
                                          JOINABLE
                                        </span>
                                      );
                                    })()}
                                  </div>

                                  {/* Top-Right Translucent Glass Share & Bookmark Buttons */}
                                  <div className="absolute top-3.5 right-3.5 z-10 flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={async (e) => {
                                        e.stopPropagation();
                                        const tournId = tournament.id || "";
                                        const shareTitle = tournament.name || "Tournament";
                                        const venueName = tournament.courseName || tournament.venue || tournament.club || "OpenClub Championship Course";
                                        const shareText = `Join the ${shareTitle} at ${venueName} on the Openclub Golf app!`;
                                        const shareUrl = `${getAppOrigin()}/tournaments/${tournId}`;
                                        if (typeof ctx?.openRichShare === "function") {
                                          ctx.openRichShare({
                                            eyebrow: "OPENCLUB GOLF TOURNAMENT",
                                            title: shareTitle,
                                            subtitle: venueName,
                                            heroLabel: "EVENT DATE",
                                            heroValue: tournament.date || "Upcoming Event",
                                            details: [
                                              { label: "Course / Club", value: venueName },
                                              { label: "Registration Link", value: shareUrl },
                                            ],
                                            shareText,
                                            shareUrl,
                                            fileNameBase: `OpenclubGolf-${tournId || "Tournament"}`,
                                          });
                                          return;
                                        }

                                        const res = await nativeShare({
                                          title: shareTitle,
                                          text: shareText,
                                          url: shareUrl,
                                          dialogTitle: `Share ${shareTitle}`,
                                        });
                                        if (res === "shared") {
                                          showToast(`Shared ${shareTitle}`, "success", "SHARE TOURNAMENT");
                                        } else if (res === "copied") {
                                          showToast(`${shareTitle} link copied to clipboard!`, "success", "LINK COPIED");
                                        }
                                      }}
                                      className="w-9 h-9 rounded-full bg-white/25 hover:bg-white/35 active:scale-95 border border-white/25 backdrop-blur-md flex items-center justify-center cursor-pointer transition-all"
                                      title="Share Tournament"
                                    >
                                      <SolidShare className="w-4 h-4 text-white" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (typeof toggleTournamentBookmark === "function") {
                                          void toggleTournamentBookmark(tournament.id, tournament.name);
                                        } else {
                                          setBookmarkedTournaments((prev: any) => ({ ...prev, [tournament.id]: !prev[tournament.id] }));
                                        }
                                      }}
                                      className="w-9 h-9 rounded-full bg-white/25 hover:bg-white/35 active:scale-95 border border-white/25 backdrop-blur-md flex items-center justify-center cursor-pointer transition-all"
                                      title="Bookmark Tournament"
                                    >
                                      {bookmarkedTournaments[tournament.id] ? (
                                        <SolidBookmark className="w-4 h-4 text-[#c9f26b]" />
                                      ) : (
                                        <Bookmark className="w-4 h-4 text-white stroke-[2]" />
                                      )}
                                    </button>
                                  </div>

                                  {/* Editorial Serif Title & Date Overlaid on Bottom of Image */}
                                  <div className="absolute bottom-4 left-4 right-4 z-10">
                                    <h4
                                      className="font-serif text-white font-bold text-[22px] leading-[1.12] tracking-tight drop-shadow-xs mb-1.5 line-clamp-2"
                                      style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                                    >
                                      {formatBalancedTitle(tournament.name)}
                                    </h4>
                                    <div className="flex items-center gap-1.5 text-white/90 text-[12.5px] font-medium">
                                      <Calendar className="w-3.5 h-3.5 text-white/85 shrink-0" />
                                      <span>{formattedMonthTitle} {String(dateBadge.day).padStart(2, "0")}, {startYear}</span>
                                    </div>
                                  </div>
                                </div>

                                {/* 2. Venue, Location & Entry Fee Row */}
                                <div className="px-4 pt-4 pb-3.5">
                                  <div className="flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-3 min-w-0 flex-1">
                                      <div className="w-12 h-12 rounded-full bg-white border border-[#0f3d2e]/10 flex items-center justify-center shrink-0 overflow-hidden p-2">
                                        {clubLogo ? (
                                          <img
                                            src={resolveMediaUrl(clubLogo)}
                                            alt={venueText}
                                            loading="lazy"
                                            decoding="async"
                                            className="w-full h-full object-contain"
                                            onError={(e) => {
                                              e.currentTarget.style.display = "none";
                                              const fallback = e.currentTarget.parentElement?.querySelector(".fallback-pin");
                                              if (fallback) (fallback as HTMLElement).classList.remove("hidden");
                                            }}
                                          />
                                        ) : null}
                                        <div className={`w-full h-full flex items-center justify-center fallback-pin ${clubLogo ? "hidden" : "flex"}`}>
                                          <SolidFlag className="w-5 h-5 text-[#1f6b4f]" />
                                        </div>
                                      </div>
                                      <div className="min-w-0 flex-1">
                                        <h5 className="text-[15px] font-semibold text-[#0f3d2e] truncate leading-tight">
                                          {venueText}
                                        </h5>
                                        <div className="flex items-center gap-1 mt-1 text-[12px] font-normal text-[#0f3d2e]/60">
                                          <SolidMapPin className="w-3.5 h-3.5 text-[#1f6b4f] shrink-0" />
                                          <span className="truncate">
                                            {tournament.city && !/eti[\s-]?osa/i.test(tournament.city) ? tournament.city : "Lagos, Nigeria"}
                                          </span>
                                        </div>
                                      </div>
                                    </div>

                                    {/* Serif Entry Fee */}
                                    <div className="text-right shrink-0">
                                      <div
                                        className="font-serif text-[20px] font-bold text-[#1f6b4f] leading-none"
                                        style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                                      >
                                        {isFree ? "FREE" : feeDisplay}
                                      </div>
                                      <span className="block text-[9.5px] font-semibold text-[#0f3d2e]/45 uppercase tracking-[0.12em] mt-1.5">
                                        ENTRY FEE
                                      </span>
                                    </div>
                                  </div>

                                  {/* 3. Dark Forest Spec Strip: DURATION | FORMAT | HANDICAP */}
                                  <div className="mt-4 rounded-[20px] bg-[#0f3d2e] py-3.5 px-2 grid grid-cols-3 divide-x divide-white/10 select-none text-center">
                                    <div className="min-w-0 overflow-hidden flex flex-col items-center justify-center px-1.5">
                                      <span className="text-[10px] font-bold text-[#c9f26b] uppercase tracking-[0.1em] block mb-1">
                                        DURATION
                                      </span>
                                      <span className="text-[13.5px] font-semibold text-white truncate w-full">
                                        {durationDisplay}
                                      </span>
                                    </div>

                                    <div className="min-w-0 overflow-hidden flex flex-col items-center justify-center px-1.5">
                                      <span className="text-[10px] font-bold text-[#c9f26b] uppercase tracking-[0.1em] block mb-1">
                                        FORMAT
                                      </span>
                                      <span className="text-[13.5px] font-semibold text-white truncate w-full">
                                        {formatDisplay}
                                      </span>
                                    </div>

                                    <div className="min-w-0 overflow-hidden flex flex-col items-center justify-center px-1.5">
                                      <span className="text-[10px] font-bold text-[#c9f26b] uppercase tracking-[0.1em] block mb-1">
                                        HANDICAP
                                      </span>
                                      <span className="text-[13.5px] font-semibold text-white truncate w-full" title={handicapDisplay}>
                                        {handicapDisplay}
                                      </span>
                                    </div>
                                  </div>

                                  {/* 4. Full-Width Lime Pill CTA */}
                                  <div className="mt-3.5">
                                    {isUserReg ? (
                                      <button
                                        type="button"
                                        onClick={() => openTournamentDetails(tournament)}
                                        className="w-full h-12 rounded-full bg-[#0f3d2e]/10 hover:bg-[#0f3d2e]/15 active:scale-[0.99] text-[#0f3d2e] font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer transition-all"
                                      >
                                        <span>{isUserWaitlisted ? "On Waitlist" : "View Details"}</span>
                                        <ArrowRight className="w-4 h-4 text-[#1f6b4f] stroke-[2.4]" />
                                      </button>
                                    ) : isClosed ? (
                                      <button
                                        type="button"
                                        onClick={() => openTournamentDetails(tournament)}
                                        className="w-full h-12 rounded-full bg-[#0f3d2e]/8 hover:bg-[#0f3d2e]/12 text-[#0f3d2e]/60 font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer transition-all"
                                      >
                                        <Lock className="w-4 h-4" />
                                        <span>Registration closed</span>
                                      </button>
                                    ) : !eligibility.eligible ? (
                                      <button
                                        type="button"
                                        onClick={() => openTournamentDetails(tournament)}
                                        className="w-full h-12 rounded-full bg-[#0f3d2e]/10 hover:bg-[#0f3d2e]/15 active:scale-[0.99] text-[#0f3d2e] font-semibold text-[14px] flex items-center justify-center gap-2 transition-all cursor-pointer"
                                      >
                                        <span>View Details</span>
                                        <ArrowRight className="w-4 h-4 text-[#1f6b4f] stroke-[2.4]" />
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => openTournamentDetails(tournament)}
                                        className="w-full h-12 rounded-full bg-[#c9f26b] hover:bg-[#bdf052] active:scale-[0.99] text-[#0f3d2e] font-semibold text-[14px] flex items-center justify-center gap-2 transition-all cursor-pointer"
                                      >
                                        <span>
                                          {eligibility.eligible && !eligibility.isWaitlist
                                            ? "Join tournament"
                                            : eligibility.buttonLabel}
                                        </span>
                                        <ArrowRight className="w-4 h-4 text-[#0f3d2e] stroke-[2.4]" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}

                          {/* Lazy Loading / Disclosure: Show More Button */}
                          {nextEvents.length > tournamentsDisplayLimit && (
                            <button
                              type="button"
                              onClick={() => setTournamentsDisplayLimit((prev: any) => prev + 5)}
                              className={`w-full ${isTablet ? "col-span-full" : ""} py-3 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/12 text-[13px] font-semibold text-[#0f3d2e] hover:bg-[#0f3d2e] hover:text-white transition-all cursor-pointer active:scale-[0.98] flex items-center justify-center gap-2 mt-1`}
                            >
                              <ChevronDown className="w-4 h-4 stroke-[2.5]" />
                              <span>Show More ({nextEvents.length - tournamentsDisplayLimit} remaining)</span>
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>

            {/* Consistent Persistent Bottom Navigation Bar */}
            {renderBottomNav("tournaments")}

            {/* Tournament Settings & Filter Bottom Sheet Modal (Matching QR Code Geometry) */}
            {showTournamentFilterModal && (
              <div
                className="absolute inset-0 z-50 bg-black/60 backdrop-blur-xs flex flex-col justify-end animate-in fade-in duration-150"
                onClick={() => setShowTournamentFilterModal(false)}
              >
                <div
                  className="relative z-10 bg-[#f5f1e6] rounded-t-[28px] border-t border-[#0f3d2e]/12 shadow-2xl p-5 pb-6 animate-in slide-in-from-bottom duration-200 max-h-[88%] flex flex-col w-full max-w-[560px] mx-auto"
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Drag Handle */}
                  <div className="w-10 h-1 bg-[#0f3d2e]/15 rounded-full mx-auto mb-3.5 shrink-0" />

                  {/* Sheet Header matching Player Classification design */}
                  <div className="flex items-start justify-between pb-3 border-b border-[#0f3d2e]/10 mb-3.5 shrink-0">
                    <div className="pr-3">
                      <h3 className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-snug">
                        Tournament Filter
                      </h3>
                      <p className="text-[13px] text-[#0f3d2e]/60 font-normal mt-0.5 leading-snug">
                        Refine by category, format, fee or host club
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowTournamentFilterModal(false);
                        setIsHostClubDropdownOpen(false);
                      }}
                      className="h-8 w-8 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/15 flex items-center justify-center text-[#0f3d2e]/70 hover:text-[#0f3d2e] hover:bg-white transition-colors cursor-pointer shrink-0 mt-0.5"
                      title="Close"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Sheet Body: Scrollable Content */}
                  <div className="overflow-y-auto max-h-[440px] scrollbar-hide space-y-4 py-2 text-xs">

                    {/* Category Filter */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#64748B] block">
                          Tournament Status
                        </label>
                        <span className="text-[10px] font-bold text-[#1f6b4f]">
                          {tournamentFilter === "All" ? "All status" : tournamentFilter}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {(["All", "Ongoing", "Upcoming", "Completed"] as const).map((cat) => {
                          const active = tournamentFilter === cat;
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => setTournamentFilter(cat)}
                              className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all border text-center cursor-pointer ${active
                                ? "bg-[#0f3d2e] text-white border-[#0f3d2e] shadow-xs"
                                : "bg-[#fffdf7] text-[#0f3d2e]/80 border-[#0f3d2e]/12 hover:bg-white hover:border-[#0f3d2e]/25"
                                }`}
                            >
                              {cat === "All" ? "All Tournaments" : cat}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Playing Format */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#64748B] block">
                          Playing Format
                        </label>
                        <span className="text-[10px] font-bold text-[#1f6b4f]">
                          {tournamentFormatFilter === "All" ? "All formats" : tournamentFormatFilter}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {["All", "Strokeplay", "Matchplay", "Four-Ball", "Scramble", "Stableford"].map((fmt) => {
                          const active = tournamentFormatFilter === fmt;
                          return (
                            <button
                              key={fmt}
                              type="button"
                              onClick={() => setTournamentFormatFilter(fmt)}
                              className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all border text-center cursor-pointer ${active
                                ? "bg-[#0f3d2e] text-white border-[#0f3d2e] shadow-xs"
                                : "bg-[#fffdf7] text-[#0f3d2e]/80 border-[#0f3d2e]/12 hover:bg-white hover:border-[#0f3d2e]/25"
                                }`}
                            >
                              {fmt === "All" ? "All Formats" : fmt}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Entry Fee Range */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#64748B] block">
                          Entry Fee Range
                        </label>
                        <span className="text-[10px] font-bold text-[#1f6b4f]">
                          {tournamentFeeFilter === "All" ? "All fees" : tournamentFeeFilter}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {["All", "Free", "Under ₦100,000", "₦100,000+"].map((fee) => {
                          const active = tournamentFeeFilter === fee;
                          const feeChipLabel =
                            fee === "All"
                              ? "All Fees"
                              : fee === "Under ₦100,000"
                                ? `Under ${formatMoney(100000, "NGN")}`
                                : fee === "₦100,000+"
                                  ? `${formatMoney(100000, "NGN")}+`
                                  : fee;
                          return (
                            <button
                              key={fee}
                              type="button"
                              onClick={() => setTournamentFeeFilter(fee)}
                              className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all border text-center cursor-pointer ${active
                                ? "bg-[#0f3d2e] text-white border-[#0f3d2e] shadow-xs"
                                : "bg-[#fffdf7] text-[#0f3d2e]/80 border-[#0f3d2e]/12 hover:bg-white hover:border-[#0f3d2e]/25"
                                }`}
                            >
                              {feeChipLabel}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Host Golf Club */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#64748B] block">
                          Host Golf Club
                        </label>
                        <span className="text-[10px] font-bold text-[#1f6b4f]">
                          {tournamentClubFilter === "All" ? "All clubs" : tournamentClubFilter}
                        </span>
                      </div>
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => {
                            setIsHostClubDropdownOpen((prev: any) => !prev);
                            setHostClubSearchQuery("");
                          }}
                          className={`w-full h-11 bg-[#fffdf7] border rounded-xl px-3 text-xs font-semibold text-[#0f3d2e] flex items-center justify-between transition-all cursor-pointer select-none active:scale-[0.99] ${isHostClubDropdownOpen
                            ? "border-[#1f6b4f] ring-2 ring-[#1f6b4f]/20 shadow-xs"
                            : "border-[#0f3d2e]/12 hover:bg-white hover:border-[#0f3d2e]/25"
                            }`}
                        >
                          <span className="truncate">
                            {tournamentClubFilter === "All"
                              ? `All Host Clubs (${Array.from(new Set(combinedTournaments.map((t: any) => t.club).filter(Boolean))).length} Total)`
                              : tournamentClubFilter}
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${isHostClubDropdownOpen ? "rotate-180 text-[#1f6b4f]" : ""
                              }`}
                          />
                        </button>

                        {/* Searchable Options Dropdown */}
                        {isHostClubDropdownOpen && (
                          <div className="mt-1.5 p-2 bg-white rounded-xl border border-[#0f3d2e]/12 shadow-lg space-y-2 animate-in fade-in-50 slide-in-from-top-1 duration-150">
                            {/* Search Input Inside the Option Select */}
                            <div className="relative">
                              <Search className="w-3.5 h-3.5 text-[#8CA0BA] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                type="text"
                                value={hostClubSearchQuery}
                                onChange={(e) => setHostClubSearchQuery(e.target.value)}
                                placeholder="Search host golf clubs..."
                                autoFocus
                                className="w-full h-8 pl-8 pr-7 bg-[#f5f1e6] border border-[#0f3d2e]/12 rounded-lg text-xs font-medium text-[#0f3d2e] placeholder:text-[#8CA0BA] focus:outline-hidden focus:border-[#1f6b4f] focus:ring-1 focus:ring-[#009A60]/20 transition-all"
                              />
                              {hostClubSearchQuery && (
                                <button
                                  type="button"
                                  onClick={() => setHostClubSearchQuery("")}
                                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              )}
                            </div>

                            {/* Options List */}
                            <div className="max-h-40 overflow-y-auto space-y-1 pr-1 scrollbar-thin">
                              {/* "All Host Clubs" Option */}
                              {(!hostClubSearchQuery.trim() ||
                                "all host clubs".includes(hostClubSearchQuery.toLowerCase().trim())) && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setTournamentClubFilter("All");
                                      setIsHostClubDropdownOpen(false);
                                      setHostClubSearchQuery("");
                                    }}
                                    className={`w-full px-2.5 py-2 rounded-lg text-xs text-left font-semibold flex items-center justify-between transition-colors cursor-pointer ${tournamentClubFilter === "All"
                                      ? "bg-[#f5f1e6] text-[#1f6b4f] border border-[#0f3d2e]/15"
                                      : "text-slate-700 hover:bg-[#f5f1e6]"
                                      }`}
                                  >
                                    <span className="truncate">
                                      All Host Clubs ({Array.from(new Set(combinedTournaments.map((t: any) => t.club).filter(Boolean))).length} Total)
                                    </span>
                                    {tournamentClubFilter === "All" && (
                                      <Check className="w-3.5 h-3.5 text-[#1f6b4f] shrink-0 ml-1.5" />
                                    )}
                                  </button>
                                )}

                              {/* Filtered Club Options */}
                              {Array.from(new Set<string>(combinedTournaments.map((t: any) => String(t.club || "")).filter(Boolean)))
                                .filter((club: string) =>
                                  club.toLowerCase().includes(hostClubSearchQuery.toLowerCase().trim())
                                )
                                .map((club: string) => {
                                  const isSelected = tournamentClubFilter === club;
                                  return (
                                    <button
                                      key={club}
                                      type="button"
                                      onClick={() => {
                                        setTournamentClubFilter(club);
                                        setIsHostClubDropdownOpen(false);
                                        setHostClubSearchQuery("");
                                      }}
                                      className={`w-full px-2.5 py-2 rounded-lg text-xs text-left flex items-center justify-between transition-colors cursor-pointer ${isSelected
                                        ? "bg-[#f5f1e6] text-[#1f6b4f] font-bold border border-[#0f3d2e]/15"
                                        : "text-slate-700 font-medium hover:bg-[#f5f1e6]"
                                        }`}
                                    >
                                      <span className="truncate">{club}</span>
                                      {isSelected && (
                                        <Check className="w-3.5 h-3.5 text-[#1f6b4f] shrink-0 ml-1.5" />
                                      )}
                                    </button>
                                  );
                                })}

                              {/* Empty state when no clubs match */}
                              {Array.from(new Set<string>(combinedTournaments.map((t: any) => String(t.club || "")).filter(Boolean))).filter((club: string) =>
                                club.toLowerCase().includes(hostClubSearchQuery.toLowerCase().trim())
                              ).length === 0 &&
                                hostClubSearchQuery.trim() && (
                                  <div className="py-3 px-2 text-center text-[11px] text-slate-400">
                                    No clubs found matching &ldquo;{hostClubSearchQuery}&rdquo;
                                  </div>
                                )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Sort Tournaments By */}
                    <div>
                      <label className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#64748B] block mb-2">
                        Sort Tournaments By
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { id: "date", label: "Upcoming Date" },
                          { id: "name", label: "Tournament Name" },
                          { id: "fee_asc", label: "Fee: Low to High" },
                          { id: "fee_desc", label: "Fee: High to Low" },
                        ].map((sortItem) => {
                          const active = tournamentSortOrder === sortItem.id;
                          return (
                            <button
                              key={sortItem.id}
                              type="button"
                              onClick={() => setTournamentSortOrder(sortItem.id as any)}
                              className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all border text-center cursor-pointer ${active
                                ? "bg-[#0f3d2e] text-white border-[#0f3d2e] shadow-xs"
                                : "bg-[#fffdf7] text-[#0f3d2e]/80 border-[#0f3d2e]/12 hover:bg-white hover:border-[#0f3d2e]/25"
                                }`}
                            >
                              {sortItem.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Footer Buttons */}
                  <div className="flex gap-2.5 pt-3 mt-2 border-t border-[#0f3d2e]/10 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setTournamentFilter("All");
                        setTournamentFormatFilter("All");
                        setTournamentFeeFilter("All");
                        setTournamentClubFilter("All");
                        setTournamentSortOrder("date");
                        setIsHostClubDropdownOpen(false);
                        setHostClubSearchQuery("");
                        showToast("Filters reset to default", "success", "FILTERS RESET");
                      }}
                      className="py-3 px-4 rounded-xl border border-[#0f3d2e]/15 bg-[#fffdf7] hover:bg-white active:scale-98 text-[#0f3d2e] font-semibold text-xs shadow-2xs transition-all cursor-pointer shrink-0"
                    >Reset All</button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowTournamentFilterModal(false);
                        setIsHostClubDropdownOpen(false);
                        setHostClubSearchQuery("");
                        showToast(`Showing ${filteredTournaments.length} tournaments`, "success", "FILTERS APPLIED");
                      }}
                      className="flex-1 py-3 rounded-xl bg-[#0f3d2e] hover:bg-[#1f6b4f] active:scale-98 text-white font-semibold text-xs shadow-xs transition-all cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Apply Filters</span>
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
