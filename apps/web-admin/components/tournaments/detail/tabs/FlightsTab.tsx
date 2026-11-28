"use client";

import { useDebounce } from "@/hooks/use-debounce";
import React, { useState, useEffect, Suspense, useMemo } from "react";
import { PenalizeActionDropdown } from "@/components/penalize-action-dropdown";
import { motion, AnimatePresence } from "framer-motion";
import NextLink from "next/link";
import { useRouter, useParams, useSearchParams, usePathname } from "next/navigation";
import {
  Trophy,
  Users,
  UserPlus,
  Calendar,
  Wallet,
  Search,
  Plus,
  Download,
  Filter,
  Eye,
  Edit2,
  MoreHorizontal,
  ArrowUpRight,
  Ban,
  CheckCircle2,
  Trash2,
  AlertTriangle,
  UserCog,
  Link,
  Globe,
  Lock,
  Shield,
  Check,
  Eraser,
  RotateCcw,
  UserMinus,
  Clock,
  X,
  ArrowLeft,
  Loader2,
  Flag,
  Route,
  Activity,
  Award,
  Sparkles,
  RefreshCcw,
  Home,
  Send,
  ChevronDown,
  Mail,
  ArrowUpDown,
  Layers,
  Info,
  ArrowRight,
  MapPin,
  ChevronRight,
  Shuffle,
  SlidersHorizontal,
  ArrowUp,
  ArrowDown,
  Settings2,
  MonitorPlay,
  Banknote,
  Landmark,
  MessageCircle,
  Copy,
  Phone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, SearchableSelect } from "@/components/ui/input";
import { FilterSelect } from "@/components/ui/filter-select";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatWithCommas, subscribeAdminEvents, broadcastAdminEvent, getGolfCategory, formatTeeTime, formatTitleCase, formatDateRange, formatTournamentFee, formatRegistrationCode, formatPlayerName, GOLF_DIVISIONS, normalizeTournamentDivisions } from "@/lib/utils";
import { Pagination } from "@/components/ui/pagination";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { ActionModal } from "@/components/ui/action-modal";
import { ApplyCutModal } from "@/components/tournaments/ApplyCutModal";
import {
  FlagIcon as SolidFlag,
  MapPinIcon as SolidMapPin,
  CalendarDaysIcon as SolidCalendar,
  GlobeAltIcon as SolidGlobe,
  PaperAirplaneIcon as SolidSend,
  ArrowDownTrayIcon as SolidDownload,
  LinkIcon as SolidLink,
  ClockIcon as SolidClock,
  UserPlusIcon as SolidUserPlus,
  LockClosedIcon as SolidLock,
  UsersIcon as SolidUsers,
  SparklesIcon as SolidSparkles,
  ArrowPathIcon as SolidRefresh,
  ShieldCheckIcon as SolidShieldCheck,
  ExclamationTriangleIcon as SolidExclamationTriangle,
} from "@heroicons/react/24/solid";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PlayerActionDropdown } from "@/components/player-action-dropdown";
import { HandicapIneligibleModal } from "@/components/handicap-ineligible-modal";
import { AutoTeeRuleModal } from "@/components/tournaments/auto-tee-rule-modal";
import {
  cancelTournament,
  deleteTournament,
  getTournament,
  updateTournament,
  getGroupings,
  generateGroupings,
  movePlayerInGroupings,
  updateGroupingTime,
  clearGroupings,
  publishGroupingsEmail,
  publishGroupingsWhatsApp,
  applyCut,
  type GroupingData,
  type GroupingItem,
  type GroupingPlayer,
} from "@/lib/api/tournaments";
import { getTournamentScores } from "@/lib/api/scores";
import { getAdminUsers } from "@/lib/api/members";
import { getCourse, type Course } from "@/lib/api/courses";
import { getClub, type Club } from "@/lib/api/clubs";
import {
  addRegistrationStrokes,
  clearRegistrationStrokes,
  getRegistrations,
  updateRegistrationStatus,
  deleteRegistration,
  confirmRegistrationPayment,
  type RegistrationListItem,
} from "@/lib/api/registrations";
import { toast } from "sonner";
import { FloatingMenu } from "@/components/ui/floating-menu";

import {
  type TournamentStatus,
  type TournamentRow,
  STATUS_META,
  VISIBILITY_META,
  formatPlayers,
  formatNaira,
  fullName,
} from "@/lib/tournament-shared";


export function FlightsTab({ ctx }: { ctx: any }) {
  const {
    tournamentId,
    activeTab,
    error,
    selectedTournament,
    activeDropdown,
    setActiveDropdown,
    dropdownAnchorEl,
    setDropdownAnchorEl,
    registrations,
    setIsDayLockModalOpen,
    setPendingGroupingRule,
    setIsUngroupedPlayersModalOpen,
    isCheckingPreviousDay,
    setIsCheckingPreviousDay,
    groupingsData,
    selectedDay,
    setSelectedDay,
    groupingsSubTab,
    setGroupingsSubTab,
    groupingsLoading,
    groupingsGenerating,
    isManualGenerating,
    editingGroupNameId,
    setEditingGroupNameId,
    editingGroupNameValue,
    setEditingGroupNameValue,
    setIsGroupingRulesModalOpen,
    publishClickCount,
    publishWhatsAppClickCount,
    setJustGrouped,
    groupingsSearch,
    setGroupingsSearch,
    debouncedGroupingsSearch,
    unassignedPage,
    setUnassignedPage,
    groupsPage,
    setGroupsPage,
    unassignedPerPage,
    groupsPerPage,
    getTournamentDays,
    getSelectedDayDateFormatted,
    handlePublishGroupingsEmail,
    handlePublishGroupingsWhatsApp,
    handleGenerateGroupings,
    handleMovePlayer,
    handleUpdateGroupDetails,
    handleClearGroupings,
    applyingCut,
    setShowCutModal,
    isCutRequiredForSelectedDay
  } = ctx;

  return (
    <>
          {activeTab === "groupings" && (
            <div className="space-y-8 animate-in fade-in duration-500">
              {groupingsLoading ? (
                <div className="space-y-8">
                  {/* Day Selection Linear Flow Skeleton */}
                  <div className="flex items-center justify-between py-3 mb-8 border-b border-[#e1efe5] relative min-h-[56px]">
                    <div className="w-1/3 flex items-center min-h-[40px]">
                      <Skeleton className="h-10 w-36 rounded-xl bg-gray-100" />
                    </div>
                    <div className="absolute inset-0 flex justify-center items-center pointer-events-none">
                      <Skeleton className="h-10 w-64 rounded-xl bg-emerald-50/70 border border-emerald-100" />
                    </div>
                    <div className="w-1/3 flex justify-end min-h-[40px]">
                      <Skeleton className="h-10 w-40 rounded-xl bg-emerald-100/70" />
                    </div>
                  </div>


                  {/* Groupings Dashboard Header Skeleton */}
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-8 pt-2">
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="w-64 h-7 bg-gray-100 animate-pulse rounded-lg" />
                        <div className="w-28 h-6 bg-gray-100 animate-pulse rounded-md" />
                      </div>
                      <div className="w-96 h-4 bg-gray-100 animate-pulse rounded-md max-w-full" />
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-36 h-11 bg-gray-100 animate-pulse rounded-xl" />
                      <div className="w-44 h-11 bg-gray-100 animate-pulse rounded-xl" />
                    </div>
                  </div>

                  <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {[1, 2, 3, 4, 5, 6].map((i) => (
                        <div key={i} className="h-48 rounded-xl bg-gray-50 border border-gray-100 animate-pulse p-4 space-y-3">
                          <div className="h-6 w-24 bg-gray-200 rounded-md" />
                          <div className="h-4 w-32 bg-gray-200 rounded-md" />
                          <div className="h-20 w-full bg-gray-100 rounded-lg mt-4" />
                        </div>
                      ))}
                    </div>
                  </div>
                </div >
              ) : (
                <>
                  <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden">
                    {/* Day Selection Linear Flow */}
                    <div className="p-5 sm:p-6 border-b border-[#E1EFE5] bg-white flex items-center justify-between relative min-h-[64px]">
                      <div className="flex items-center gap-3 z-10 w-1/3 min-h-[40px]">
                        {selectedDay > 1 && (
                          <button
                            type="button"
                            onClick={() => setSelectedDay(selectedDay - 1)}
                            className="px-4 py-2 text-[14px] font-medium rounded-xl border border-[#E1EFE5] bg-white text-[#334155] hover:bg-[#F8FBF9] shadow-xs transition-colors flex items-center gap-2 cursor-pointer"
                          >
                            <ArrowLeft className="w-4 h-4" />
                            <span>Back to Day {selectedDay - 1}</span>
                          </button>
                        )}
                      </div>

                      <div className="absolute inset-0 flex justify-center items-center pointer-events-none z-0">
                        <div className="flex items-center gap-2.5 bg-[#E8F5ED] border border-[#E1EFE5] rounded-2xl px-5 py-2 shadow-xs pointer-events-auto">
                          <div className="p-1 rounded-lg">
                            <SolidCalendar className="w-4 h-4 text-[#009A60]" />
                          </div>
                          <span className="text-[#009A60] text-[14px] font-medium capitalize">{selectedTournament?.startType === 'SHOTGUN' ? 'Holes & Start Times' : 'Flights & Tee Times'} For</span>
                          <span className="text-[#0F172A] text-[14px] font-semibold bg-white px-2.5 py-0.5 rounded-lg border border-[#E1EFE5] flex items-center gap-1.5">
                            <span>Day {selectedDay}</span>
                            {(() => {
                              const dateStr = getSelectedDayDateFormatted(selectedDay);
                              return dateStr ? <span className="text-[#64748B] font-normal text-[12px]">({dateStr})</span> : null;
                            })()}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-3 z-10 w-1/3 min-h-[40px]">
                        {selectedDay < getTournamentDays() && (
                          <button
                            type="button"
                            onClick={() => setSelectedDay(selectedDay + 1)}
                            className="px-4 py-2 text-[14px] font-medium rounded-xl bg-[#009A60] hover:bg-[#008754] text-white shadow-xs transition-colors flex items-center gap-2 cursor-pointer"
                          >
                            <span>Proceed to Day {selectedDay + 1}</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {selectedTournament?.lockedGroupingsDays?.includes(selectedDay) && (
                      <div className="bg-amber-50/70 border-b border-amber-200 p-4 flex items-center gap-3 text-amber-800">
                        <SolidLock className="w-4 h-4 shrink-0 text-amber-600" />
                        <p className="text-[14px] font-medium">
                          Day {selectedDay} is locked. Groupings can no longer be modified.
                        </p>
                      </div>
                    )}

                    {isCutRequiredForSelectedDay && (
                      <div className="bg-rose-50/90 border-b border-rose-200 px-5 sm:px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-start gap-3.5">
                          <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                            <AlertTriangle className="w-5 h-5" />
                          </div>
                          <div>
                            <h4 className="text-[15px] font-semibold text-rose-900">
                              Apply Round {selectedTournament?.cutAfterRound} Cut-Off Before Grouping Day {selectedDay}
                            </h4>
                            <p className="text-[13px] font-normal text-rose-700 mt-0.5 max-w-2xl">
                              A tournament cut is configured after Round {selectedTournament?.cutAfterRound}. Manual and auto flight grouping for Day {selectedDay} are disabled until you apply the cut so eliminated players are excluded.
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowCutModal(true)}
                          disabled={applyingCut}
                          className="h-10 px-5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[14px] font-medium shadow-sm flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 shrink-0"
                        >
                          {applyingCut ? <Loader2 className="w-4 h-4 animate-spin" /> : <AlertTriangle className="w-4 h-4" />}
                          <span>{applyingCut ? "Applying Cut..." : "Apply Cut-Off"}</span>
                        </button>
                      </div>
                    )}

                    {/* Groupings Dashboard Header */}
                    <div className="p-5 sm:p-6 border-b border-[#E1EFE5] bg-[#F8FBF9] flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2.5">
                          <h3 className="text-[16px] font-semibold text-[#0F172A]">
                            Day {selectedDay} Flights
                          </h3>
                          <span className="text-[12px] font-semibold text-[#64748B] bg-white px-2.5 py-1 rounded-full border border-[#E1EFE5] shadow-xs flex items-center gap-1.5">
                            <SolidCalendar className="w-3.5 h-3.5 text-[#009A60]" />
                            {getTournamentDays()} Day Tournament
                          </span>
                        </div>
                        <p className="text-[14px] font-normal text-[#64748B]">Organize player pairings and start times for this round.</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={async () => {
                            if (selectedDay > 1 && !selectedTournament?.lockedGroupingsDays?.includes(selectedDay - 1)) {
                              if (tournamentId) {
                                setIsCheckingPreviousDay(true);
                                try {
                                  const prevData = await getGroupings(tournamentId, selectedDay - 1);
                                  if (prevData && prevData.unassigned.length > 0) {
                                    setIsUngroupedPlayersModalOpen(true);
                                    return;
                                  }
                                } catch {
                                  toast.error("Failed to verify previous day's groupings");
                                  return;
                                } finally {
                                  setIsCheckingPreviousDay(false);
                                }
                              }
                              setPendingGroupingRule("MANUAL_EMPTY");
                              setIsDayLockModalOpen(true);
                              return;
                            }
                            handleGenerateGroupings("MANUAL_EMPTY");
                          }}
                          disabled={
                            isCutRequiredForSelectedDay ||
                            selectedTournament?.lockedGroupingsDays?.includes(selectedDay) ||
                            groupingsGenerating ||
                            groupingsLoading ||
                            isCheckingPreviousDay ||
                            !groupingsData?.unassigned.length ||
                            groupingsData.unassigned.length <= groupingsData.groups.reduce((acc: any, g: any) => acc + Math.max(0, (selectedTournament?.maxPlayersPerGroup || 4) - g.registrations.length), 0)
                          }
                          title={isCutRequiredForSelectedDay ? `Apply Round ${selectedTournament?.cutAfterRound} cut-off first` : undefined}
                          className="bg-white border border-[#E1EFE5] text-[#334155] hover:bg-slate-50 rounded-xl h-10 px-4 text-[14px] font-medium gap-2 shadow-xs flex items-center transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {(isManualGenerating || isCheckingPreviousDay) ? <Loader2 className="w-4 h-4 animate-spin text-[#009A60]" /> : <SolidUsers className="w-4 h-4 text-[#009A60]" />}
                          <span>Manually Tee Players</span>
                        </button>

                        <button
                          type="button"
                          disabled={
                            isCutRequiredForSelectedDay ||
                            selectedTournament?.lockedGroupingsDays?.includes(selectedDay) ||
                            groupingsGenerating ||
                            groupingsLoading ||
                            !groupingsData?.unassigned.length
                          }
                          title={isCutRequiredForSelectedDay ? `Apply Round ${selectedTournament?.cutAfterRound} cut-off first` : undefined}
                          onClick={() => setIsGroupingRulesModalOpen(true)}
                          className="bg-[#009A60] hover:bg-[#008754] text-white rounded-xl h-10 px-4 text-[14px] font-medium gap-2 shadow-md shadow-[#009A60]/20 flex items-center transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {(groupingsGenerating && !isManualGenerating) ? <Loader2 className="w-4 h-4 animate-spin text-white" /> : <SolidSparkles className="w-4 h-4 text-white" />}
                          <span>Auto Tee Players</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleClearGroupings}
                          disabled={selectedTournament?.lockedGroupingsDays?.includes(selectedDay) || groupingsLoading || !groupingsData?.groups.length}
                          className="bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl h-10 px-4 text-[14px] font-medium gap-1.5 border border-rose-200 flex items-center transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <SolidRefresh className="w-4 h-4" />
                          <span>Reset All</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            if (activeDropdown === "more_actions") {
                              setActiveDropdown(null);
                              setDropdownAnchorEl(null);
                            } else {
                              setActiveDropdown("more_actions");
                              setDropdownAnchorEl(e.currentTarget);
                            }
                          }}
                          disabled={selectedTournament?.lockedGroupingsDays?.includes(selectedDay) || groupingsLoading || !groupingsData?.groups.length}
                          className="h-10 px-3.5 gap-1.5 inline-flex items-center justify-center rounded-xl bg-white text-[#334155] hover:bg-slate-50 transition-colors border border-[#E1EFE5] shadow-xs shrink-0 relative disabled:opacity-50 disabled:cursor-not-allowed font-medium text-[14px] cursor-pointer"
                        >
                          <MoreHorizontal className="w-4 h-4 text-[#64748B]" />
                          <span>More</span>
                          <ChevronDown className="w-4 h-4 text-[#64748B]" />
                          {groupingsData && groupingsData.unassigned.length === 0 && groupingsData.groups.length > 0 && (
                            <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500 border-2 border-white"></span>
                            </span>
                          )}
                        </button>

                        <FloatingMenu
                          open={activeDropdown === "more_actions"}
                          anchorEl={dropdownAnchorEl}
                          onClose={() => {
                            setActiveDropdown(null);
                            setDropdownAnchorEl(null);
                          }}
                          placement="bottom-end"
                          className="w-48 bg-white rounded-xl shadow-[0px_4px_16px_rgba(0,0,0,0.08)] border border-gray-100 overflow-hidden"
                        >
                          <div className="p-1.5 flex flex-col gap-0.5">
                            <button
                              onClick={async () => {
                                setActiveDropdown(null);
                                setDropdownAnchorEl(null);
                                if (!selectedTournament || !groupingsData?.groups) return;
                                try {
                                  const { generateCartSigns } = await import('@/lib/pdf-generator');
                                  await generateCartSigns(selectedTournament, groupingsData.groups);
                                  toast.success("Cart signs downloaded!");
                                } catch (err) {
                                  toast.error("Failed to generate cart signs");
                                }
                              }}
                              disabled={groupingsLoading || !groupingsData?.groups?.length}
                              className="flex items-center gap-2.5 px-3 py-2 text-[13px] text-gray-700 hover:bg-gray-50 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed text-left transition-colors font-normal"
                            >
                              <Download className="w-4 h-4 text-slate-500" />
                              Print Cart Signs
                            </button>
                            <button
                              onClick={() => {
                                setActiveDropdown(null);
                                setDropdownAnchorEl(null);
                                setJustGrouped(false);
                                handlePublishGroupingsEmail();
                              }}
                              disabled={groupingsGenerating || groupingsLoading || !groupingsData?.groups?.length}
                              className="flex items-center gap-2.5 px-3 py-2 text-[13px] text-gray-700 hover:bg-gray-50 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed text-left transition-colors font-normal"
                            >
                              <Mail className="w-4 h-4 text-[#15803D]" />
                              Send via Mail
                              {publishClickCount > 0 && (
                                <span className="ml-auto bg-emerald-50 text-emerald-600 border border-emerald-100 px-1.5 py-0.5 rounded-md text-[10px] font-normal">
                                  {publishClickCount}
                                </span>
                              )}
                            </button>
                            <button
                              onClick={() => {
                                setActiveDropdown(null);
                                setDropdownAnchorEl(null);
                                setJustGrouped(false);
                                handlePublishGroupingsWhatsApp();
                              }}
                              disabled={groupingsGenerating || groupingsLoading || !groupingsData?.groups?.length}
                              className="flex items-center gap-2.5 px-3 py-2 text-[13px] text-gray-700 hover:bg-gray-50 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed text-left transition-colors font-normal"
                            >
                              <MessageCircle className="w-4 h-4 text-[#25D366]" />
                              Send via WhatsApp
                              {publishWhatsAppClickCount > 0 && (
                                <span className="ml-auto bg-emerald-50 text-emerald-600 border border-emerald-100 px-1.5 py-0.5 rounded-md text-[10px] font-normal">
                                  {publishWhatsAppClickCount}
                                </span>
                              )}
                            </button>
                            <a
                              href={`/tv/tournaments/${selectedTournament?.id}?day=${selectedDay}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => {
                                setActiveDropdown(null);
                                setDropdownAnchorEl(null);
                              }}
                              className={cn(
                                "flex items-center gap-2.5 px-3 py-2 text-[13px] text-gray-700 hover:bg-gray-50 rounded-lg text-left transition-colors font-normal no-underline hover:no-underline",
                                (groupingsGenerating || groupingsLoading || !groupingsData?.groups?.length) ? "opacity-50 cursor-not-allowed pointer-events-none" : ""
                              )}
                            >
                              <MonitorPlay className="w-4 h-4 text-violet-600" />
                              Display on TV
                            </a>
                          </div>
                        </FloatingMenu>
                      </div>
                    </div>
                    {/* Sub-tabs and Search Bar */}
                    <div className="p-4 sm:p-5 bg-[#F8FBF9] border-b border-[#E1EFE5] flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="inline-flex p-1 bg-[#E8F1EC]/60 rounded-xl gap-1 border border-[#E1EFE5] overflow-x-auto max-w-full">
                        <button
                          type="button"
                          onClick={() => {
                            setGroupingsSubTab("grouped");
                            setGroupsPage(1);
                          }}
                          className={cn(
                            "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5",
                            groupingsSubTab === "grouped"
                              ? "bg-white text-[#009A60] font-semibold shadow-xs"
                              : "text-[#475569] font-medium hover:text-[#0F172A]"
                          )}
                        >
                          <span>Assigned Tee Flights</span>
                          <span className={cn(
                            "text-[11px] px-1.5 py-0.5 rounded-full font-medium",
                            groupingsSubTab === "grouped" ? "bg-[#E8F5ED] text-[#009A60]" : "bg-black/5 text-[#64748B]"
                          )}>
                            {groupingsData?.groups.length || 0}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setGroupingsSubTab("unassigned");
                            setUnassignedPage(1);
                          }}
                          className={cn(
                            "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5",
                            groupingsSubTab === "unassigned"
                              ? "bg-white text-[#009A60] font-semibold shadow-xs"
                              : "text-[#475569] font-medium hover:text-[#0F172A]"
                          )}
                        >
                          <span>Unassigned Players</span>
                          <span className={cn(
                            "text-[11px] px-1.5 py-0.5 rounded-full font-medium",
                            groupingsSubTab === "unassigned" ? "bg-[#E8F5ED] text-[#009A60]" : "bg-black/5 text-[#64748B]"
                          )}>
                            {groupingsData?.unassigned.length || 0}
                          </span>
                        </button>
                      </div>

                      <div className="relative flex-1 md:max-w-xs">
                        <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          placeholder="Search flights or players..."
                          value={groupingsSearch}
                          onChange={(e) => {
                            setGroupingsSearch(e.target.value);
                            setGroupsPage(1);
                            setUnassignedPage(1);
                          }}
                          className="w-full pl-10 pr-4 h-10 rounded-xl border border-[#E1EFE5] bg-white text-[15px] font-normal text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/10 transition-all outline-none"
                        />
                      </div>
                    </div>

                    {groupingsData && (groupingsData.groups.length > 0 || groupingsData.unassigned.length > 0) ? (
                      <div className="space-y-6 relative">
                        <AnimatePresence mode="wait">
                          {groupingsSubTab === "grouped" && (
                            <motion.div
                              key="grouped"
                              initial={{ opacity: 0, x: 20 }}
                              animate={{ opacity: 1, x: 0 }}
                              exit={{ opacity: 0, x: -20 }}
                              transition={{ duration: 0.2 }}
                              className="p-5 space-y-5"
                            >
                              {groupingsData.groups.length === 0 ? (
                                <div className="rounded-2xl bg-amber-50/80 border border-amber-200/80 px-4 py-3.5 flex items-center gap-2.5">
                                  <SolidExclamationTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                                  <p className="text-[14px] font-normal text-amber-900">
                                    No flights/tees created yet. Create a{" "}
                                    <span className="font-semibold text-[#0F172A]">Manually Tee Players</span> or run{" "}
                                    <span className="font-semibold text-[#0F172A]">Auto Tee Players</span> first before assigning players.
                                  </p>
                                </div>
                              ) : groupingsData.unassigned.length > 0 ? (
                                <div className="rounded-2xl bg-amber-50/80 border border-amber-200/80 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                  <div className="flex items-center gap-2.5">
                                    <SolidExclamationTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                                    <p className="text-[14px] font-normal text-amber-900">
                                      <span className="font-semibold text-[#0F172A]">
                                        {groupingsData.unassigned.length} {groupingsData.unassigned.length === 1 ? "player" : "players"}
                                      </span>{" "}
                                      {groupingsData.unassigned.length === 1 ? "needs" : "need"} to be assigned to a flight/tee.
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setGroupingsSubTab("unassigned");
                                      setUnassignedPage(1);
                                    }}
                                    className="text-[13px] font-medium text-amber-800 hover:text-amber-950 underline underline-offset-2 shrink-0 cursor-pointer self-start sm:self-auto"
                                  >
                                    View unassigned players →
                                  </button>
                                </div>
                              ) : null}

                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {[...groupingsData.groups].reverse()
                                  .filter(group => {
                                    const query = debouncedGroupingsSearch.trim().toLowerCase();
                                    if (!query) return true;
                                    const tokens = query.split(/[\s-]+/).filter(Boolean);

                                    const matchesGroupName = tokens.every((token: any) =>
                                      group.name.toLowerCase().includes(token)
                                    );

                                    const matchesPlayer = group.registrations.some((p: any) => {
                                      const searchableFields = [
                                        p.user?.firstName,
                                        p.user?.lastName,
                                        p.user?.email,
                                        `${p.user?.firstName} ${p.user?.lastName}`,
                                        `${p.user?.lastName} ${p.user?.firstName}`
                                      ];
                                      return tokens.every((token: any) =>
                                        searchableFields.some(field => field?.toLowerCase().includes(token))
                                      );
                                    });

                                    return matchesGroupName || matchesPlayer;
                                  })
                                  .slice((groupsPage - 1) * groupsPerPage, groupsPage * groupsPerPage)
                                  .map((group: GroupingItem) => {
                                    const occupancy = group.registrations.length;
                                    const capacity = selectedTournament?.maxPlayersPerGroup || 4;
                                    const isFull = occupancy >= capacity;

                                    return (
                                      <div
                                        key={group.id}
                                        className={cn(
                                          "group bg-white rounded-2xl border border-[#E1EFE5] transition-all duration-300 overflow-visible flex flex-col shadow-xs hover:border-[#009A60]/40 hover:shadow-md"
                                        )}
                                      >
                                        <div className="p-5 flex items-start justify-between bg-[#009A60] rounded-t-2xl border-b border-[#008754]">
                                          <div className="flex items-start gap-4 min-w-0">
                                            <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors bg-[#008754] text-white">
                                              <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5 text-white">
                                                <path d="M6 3v16" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                                                <path d="M6 3.5c3.5-1.2 6 1.2 9.5.2V11c-3.5 1-6-1.4-9.5-.2z" fill="currentColor" stroke="currentColor" strokeWidth="1.6" />
                                                <ellipse cx="6" cy="19" rx="3.5" ry="1.4" stroke="currentColor" strokeWidth="1.8" />
                                                <circle cx="16" cy="18" r="2.4" fill="currentColor" stroke="currentColor" strokeWidth="1.6" />
                                              </svg>
                                            </div>
                                            <div className="min-w-0 mt-0.5">
                                              {editingGroupNameId === group.id ? (
                                                <Input
                                                  autoFocus
                                                  value={editingGroupNameValue}
                                                  onChange={(e) => setEditingGroupNameValue(e.target.value)}
                                                  onBlur={() => handleUpdateGroupDetails(group.id, { name: editingGroupNameValue })}
                                                  className="h-8 py-0 px-2 text-base font-medium rounded-md border-gray-300 w-full bg-white text-gray-900"
                                                />
                                              ) : (
                                                <h3
                                                  onClick={() => { setEditingGroupNameId(group.id); setEditingGroupNameValue(group.name); }}
                                                  className="text-[16px] font-semibold text-white truncate cursor-pointer hover:text-emerald-100 transition-colors"
                                                >
                                                  {group.name}
                                                </h3>
                                              )}
                                              <p className="text-xs text-emerald-100 mt-0.5 flex items-center gap-1.5 font-medium">
                                                <SolidClock className="w-3.5 h-3.5 text-emerald-200" />
                                                {group.startTime ? group.startTime.substring(11, 16) : "TBD"}
                                              </p>
                                            </div>
                                          </div>
                                          <div className="text-right flex flex-col items-end mt-0.5">
                                            <div className="text-sm font-bold text-white tracking-tight">{occupancy}/{capacity}</div>
                                            <div className="text-xs font-semibold text-emerald-100 mt-0.5">Players</div>
                                          </div>
                                        </div>
                                        <div className="h-[2px] w-full bg-gray-100">
                                          <div
                                            className={cn("h-full transition-all duration-500", isFull ? "bg-emerald-500" : "bg-gray-300")}
                                            style={{ width: `${(occupancy / capacity) * 100}%` }}
                                          />
                                        </div>
                                        {/* Group Players (Tabular) */}
                                        <div className="flex-1 overflow-visible">
                                          <table className="w-full text-left">
                                            <tbody className="divide-y divide-[#efefef]">
                                              {group.registrations.map((player: GroupingPlayer) => (
                                                <tr key={player.id} className="hover:bg-emerald-50/20 transition-colors group/player h-[60px]">
                                                  <td className="pl-4 py-3 w-[44px] align-middle">
                                                    <div className="w-9 h-9 rounded-full overflow-hidden border border-[#E1EFE5] bg-gray-50 shadow-xs shrink-0">
                                                      <img
                                                        src={player.user?.profilePhoto || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(player.user?.email || player.id)}`}
                                                        alt=""
                                                        className="w-full h-full object-cover"
                                                      />
                                                    </div>
                                                  </td>
                                                  <td className="py-3 px-3 align-middle">
                                                    <div className="min-w-0">
                                                      <p className="text-sm font-bold text-[#0F172A] truncate">
                                                        {formatPlayerName(`${player.user?.firstName || ""} ${player.user?.lastName || ""}`.trim(), player.user as any)}
                                                      </p>
                                                      <p className="text-xs text-[#94A3B8] truncate mt-0.5">
                                                        {player.user?.gender ? formatTitleCase(player.user.gender) : "Golfer"}
                                                        {player.user?.dob ? (() => {
                                                          const birthDate = new Date(player.user.dob);
                                                          const today = new Date();
                                                          let age = today.getFullYear() - birthDate.getFullYear();
                                                          const m = today.getMonth() - birthDate.getMonth();
                                                          if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
                                                          return ` • ${age} Yrs`;
                                                        })() : ""}
                                                      </p>
                                                    </div>
                                                  </td>
                                                  <td className="py-3 px-3 align-middle text-right">
                                                    <div>
                                                      <p className="text-sm font-bold text-[#0F172A]">
                                                        {player.user?.handicap !== undefined && player.user?.handicap !== null ? Number(player.user.handicap).toFixed(1) : "0.0"}
                                                      </p>
                                                      <p className="text-xs font-bold text-[#009A60] mt-0.5 whitespace-nowrap">
                                                        {(player.user?.handicap ?? 0) === 0 ? "Scratch" : getGolfCategory(player.user?.handicap) || "HCP"}
                                                      </p>
                                                    </div>
                                                  </td>
                                                  <td className="pr-4 py-3 align-middle text-right w-[44px]">
                                                    {!selectedTournament?.lockedGroupingsDays?.includes(selectedDay) && (
                                                      <PlayerActionDropdown
                                                        player={player}
                                                        group={group}
                                                        groupingsData={groupingsData}
                                                        disabled={selectedTournament?.lockedGroupingsDays?.includes(selectedDay)}
                                                        onMovePlayer={handleMovePlayer}
                                                        capacity={selectedTournament?.maxPlayersPerGroup || 4}
                                                      />
                                                    )}
                                                  </td>
                                                </tr>
                                              ))}
                                              {Array.from({ length: Math.max(0, capacity - occupancy) }).map((_, i) => (
                                                <tr key={`empty-${i}`} className="bg-[#F8FBF9]/60 hover:bg-[#F8FBF9] transition-colors h-[60px]">
                                                  <td className="pl-4 py-3 w-[44px] align-middle">
                                                    <div className="w-9 h-9 rounded-full bg-[#E8F5ED]/60 border border-dashed border-[#009A60]/30 flex items-center justify-center text-[#009A60]">
                                                      <Plus className="w-4 h-4" />
                                                    </div>
                                                  </td>
                                                  <td className="py-3 px-3 pr-4 align-middle" colSpan={3}>
                                                    {selectedTournament?.lockedGroupingsDays?.includes(selectedDay) ? (
                                                      <div className="text-xs text-[#94A3B8] italic flex items-center h-10 font-semibold">
                                                        Empty Slot (Locked)
                                                      </div>
                                                    ) : (
                                                      <SearchableSelect
                                                        value=""
                                                        onValueChange={(playerId) => {
                                                          if (playerId) {
                                                            handleMovePlayer(playerId, group.id);
                                                          }
                                                        }}
                                                        disabled={selectedTournament?.lockedGroupingsDays?.includes(selectedDay)}
                                                        placeholder="Available Space (click to assign)"
                                                        searchPlaceholder="Search unassigned players..."
                                                        emptyMessage="No unassigned players found"
                                                        options={groupingsData.unassigned.map((p: any) => {
                                                          const name = `${p.user?.firstName || ""} ${p.user?.lastName || ""}`.trim() || "Golfer";
                                                          const hcp = p.user?.handicap !== undefined && p.user?.handicap !== null ? Number(p.user.handicap).toFixed(1) : "0.0";
                                                          const cat = getGolfCategory(p.user?.handicap, p.user) || "Category 1";
                                                          const gender = p.user?.gender ? p.user.gender.toUpperCase() : undefined;
                                                          let age: string | undefined;
                                                          if (p.user?.dob) {
                                                            const birthDate = new Date(p.user.dob);
                                                            const today = new Date();
                                                            let calculatedAge = today.getFullYear() - birthDate.getFullYear();
                                                            const m = today.getMonth() - birthDate.getMonth();
                                                            if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) calculatedAge--;
                                                            age = `${calculatedAge}Y`;
                                                          }
                                                          const photo = p.user?.profilePhoto || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(p.user?.email || p.id)}`;

                                                          return {
                                                            value: p.id,
                                                            label: `${name} (HCP ${hcp} | ${cat} | ${gender || "N/A"})`,
                                                            playerName: name,
                                                            handicap: hcp,
                                                            category: cat,
                                                            gender,
                                                            age,
                                                            image: photo,
                                                          };
                                                        })}
                                                        placeholderClassName="text-[#009A60] font-bold text-xs"
                                                        triggerClassName="h-10 text-xs bg-[#F4F7F5] hover:bg-white border border-[#E1EFE5] hover:border-[#009A60]/40 text-[#009A60] font-bold rounded-xl transition-all shadow-2xs"
                                                        className="w-full"
                                                      />
                                                    )}
                                                  </td>
                                                </tr>
                                              ))}
                                            </tbody>
                                          </table>
                                        </div>
                                      </div>
                                    );
                                  })}
                              </div>
                              {groupingsData.groups.length > 0 && (
                                <div className="-mx-5 -mb-5 mt-6 px-6 py-4 border-t border-[#E1EFE5] bg-[#FAFCFB] flex flex-col sm:flex-row sm:items-center justify-between gap-4 font-sans">
                                  <p className="text-[12px] font-normal text-[#64748B]">
                                    Showing <span className="font-semibold text-[#0F172A]">{(groupsPage - 1) * groupsPerPage + 1}–{Math.min(groupsPage * groupsPerPage, groupingsData.groups.length)}</span> of{" "}
                                    <span className="font-semibold text-[#0F172A]">{formatWithCommas(groupingsData.groups.length)}</span> flights
                                  </p>
                                  <Pagination
                                    currentPage={groupsPage}
                                    totalPages={Math.max(1, Math.ceil(groupingsData.groups.length / groupsPerPage))}
                                    onPageChange={setGroupsPage}
                                  />
                                </div>
                              )}
                            </motion.div>
                          )}

                          {groupingsSubTab === "unassigned" && (
                            <motion.div
                              key="unassigned"
                              initial={{ opacity: 0, x: -20 }}
                              animate={{ opacity: 1, x: 0 }}
                              exit={{ opacity: 0, x: 20 }}
                              transition={{ duration: 0.2 }}
                              className="bg-white border border-[#e1efe5] rounded-xl shadow-sm overflow-hidden"
                            >

                              <div className="p-6">
                                {(() => {
                                  const filtered = groupingsData.unassigned.filter((p: any) => {
                                    const query = debouncedGroupingsSearch.trim().toLowerCase();
                                    if (!query) return true;
                                    const tokens = query.split(/[\s-]+/).filter(Boolean);
                                    const searchableFields = [
                                      p.user?.firstName,
                                      p.user?.lastName,
                                      p.user?.email,
                                      `${p.user?.firstName} ${p.user?.lastName}`,
                                      `${p.user?.lastName} ${p.user?.firstName}`
                                    ];

                                    return tokens.every((token: any) =>
                                      searchableFields.some(field => field?.toLowerCase().includes(token))
                                    );
                                  });

                                  const paginated = filtered.slice((unassignedPage - 1) * unassignedPerPage, unassignedPage * unassignedPerPage);

                                  return (
                                    <>
                                      {(!groupingsData?.groups || groupingsData.groups.length === 0) && (
                                        <div className="mb-4 rounded-2xl bg-amber-50/80 border border-amber-200/80 px-4 py-3.5 text-amber-900 text-[14px] font-normal flex items-center gap-2.5">
                                          <SolidExclamationTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                                          <p>
                                            No flights have been created yet. Please ensure a flight has been created using{" "}
                                            <span className="font-semibold text-[#0F172A]">Manually Tee Players</span> or{" "}
                                            <span className="font-semibold text-[#0F172A]">Auto Tee Players</span> before players can be assigned.
                                          </p>
                                        </div>
                                      )}
                                      <div className="bg-white border border-[#E1EFE5] rounded-2xl overflow-hidden shadow-xs">
                                        <div className="overflow-x-auto">
                                          <table className="w-full text-left">
                                            <thead>
                                              <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5] text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em]">
                                                <th className="px-6 py-4 font-medium">Player</th>
                                                <th className="px-6 py-4 font-medium">Gender & Age</th>
                                                <th className="px-6 py-4 font-medium">Handicap</th>
                                                {!selectedTournament?.lockedGroupingsDays?.includes(selectedDay) && (
                                                  <th className="px-6 py-4 text-right font-medium">Actions</th>
                                                )}
                                              </tr>
                                            </thead>
                                            <tbody className="divide-y divide-[#E1EFE5]/60">
                                              {paginated.length > 0 ? (
                                                paginated.map((player: GroupingPlayer) => (
                                                  <tr key={player.id} className="hover:bg-[#F8FBF9] transition-colors group/row">
                                                    <td className="px-6 py-4 align-middle">
                                                      <div className="flex items-center gap-3 min-w-0">
                                                        <div className="w-9 h-9 rounded-full overflow-hidden shrink-0 border border-[#E1EFE5] bg-gray-50">
                                                          <img
                                                            src={player.user?.profilePhoto || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(player.user?.email || player.id)}`}
                                                            alt=""
                                                            className="w-full h-full object-cover"
                                                          />
                                                        </div>
                                                        <div className="min-w-0">
                                                          <p className="text-[16px] font-medium text-[#0F172A] truncate">
                                                            {formatPlayerName(`${player.user?.firstName || ""} ${player.user?.lastName || ""}`.trim(), player.user as any)}
                                                          </p>
                                                          <p className="text-[12px] font-normal text-[#94A3B8] truncate mt-0.5">{player.user?.email}</p>
                                                        </div>
                                                      </div>
                                                    </td>
                                                    <td className="px-6 py-4 align-middle">
                                                      <div>
                                                        <p className="text-[14px] font-medium text-[#0F172A]">
                                                          {player.user?.gender ? formatTitleCase(player.user.gender) : "—"}
                                                        </p>
                                                        <p className="text-[12px] font-normal text-[#94A3B8] mt-0.5">
                                                          {player.user?.dob ? (() => {
                                                            const birthDate = new Date(player.user.dob);
                                                            const today = new Date();
                                                            let age = today.getFullYear() - birthDate.getFullYear();
                                                            const m = today.getMonth() - birthDate.getMonth();
                                                            if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
                                                            return `${age} Years`;
                                                          })() : "—"}
                                                        </p>
                                                      </div>
                                                    </td>
                                                    <td className="px-6 py-4 align-middle">
                                                      <div>
                                                        <p className="text-[15px] font-semibold text-[#0F172A]">
                                                          {player.user?.handicap !== undefined && player.user?.handicap !== null ? Number(player.user.handicap).toFixed(1) : "0.0"}
                                                        </p>
                                                        <p className="text-[12px] font-semibold text-[#009A60] mt-0.5">
                                                          {(player.user?.handicap ?? 0) === 0 ? "Scratch" : getGolfCategory(player.user?.handicap) || "HCP"}
                                                        </p>
                                                      </div>
                                                    </td>
                                                    {!selectedTournament?.lockedGroupingsDays?.includes(selectedDay) && (
                                                      <td className="px-6 py-4 align-middle text-right">
                                                        <div className="flex justify-end">
                                                          <PlayerActionDropdown
                                                            player={player}
                                                            groupingsData={groupingsData}
                                                            disabled={selectedTournament?.lockedGroupingsDays?.includes(selectedDay) || !groupingsData?.groups?.length}
                                                            onMovePlayer={handleMovePlayer}
                                                            variant="assign"
                                                            capacity={selectedTournament?.maxPlayersPerGroup || 4}
                                                          />
                                                        </div>
                                                      </td>
                                                    )}
                                                  </tr>
                                                ))
                                              ) : (
                                                <tr>
                                                  <td colSpan={selectedTournament?.lockedGroupingsDays?.includes(selectedDay) ? 3 : 4} className="px-4 py-12">
                                                    <EmptyState
                                                      variant="minimal"
                                                      title="No players found"
                                                      description="No unassigned players matching your search query."
                                                    />
                                                  </td>
                                                </tr>
                                              )}
                                            </tbody>
                                          </table>
                                        </div>
                                        {filtered.length > 0 && (
                                          <div className="px-6 py-4 border-t border-[#E1EFE5] bg-[#FAFCFB] flex flex-col sm:flex-row sm:items-center justify-between gap-4 font-sans">
                                            <p className="text-xs font-semibold text-[#64748B]">
                                              Showing <span className="font-bold text-[#0F172A]">{(unassignedPage - 1) * unassignedPerPage + 1}–{Math.min(unassignedPage * unassignedPerPage, filtered.length)}</span> of{" "}
                                              <span className="font-bold text-[#0F172A]">{formatWithCommas(filtered.length)}</span> players
                                            </p>
                                            <Pagination
                                              currentPage={unassignedPage}
                                              totalPages={Math.max(1, Math.ceil(filtered.length / unassignedPerPage))}
                                              onPageChange={setUnassignedPage}
                                            />
                                          </div>
                                        )}
                                      </div>
                                    </>
                                  );
                                })()}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    ) : (
                      <EmptyState
                        icon={Users}
                        title="No Flights Assigned"
                        description={`Use Auto Tee Players to distribute players into flights for Day ${selectedDay}.`}
                      />
                    )}
                  </div>
                </>
              )}
            </div>
          )}
    </>
  );
}
