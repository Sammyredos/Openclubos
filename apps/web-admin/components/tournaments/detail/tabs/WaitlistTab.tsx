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


export function WaitlistTab({ ctx }: { ctx: any }) {
  const {
    activeTab,
    waitlistLoading,
    waitlist,
    waitlistSearch,
    setWaitlistSearch,
    waitlistPage,
    setWaitlistPage,
    waitlistTotal,
    waitlistPerPage,
    waitlistActionId,
    waitlistFilter,
    setWaitlistFilter,
    selectedWaitlistIds,
    setSelectedWaitlistIds,
    setIsApproveWaitlistModalOpen,
    setIsRemoveWaitlistModalOpen
  } = ctx;

  return (
    <>
          {activeTab === "waitlist" && (
            <div className="space-y-6">
              <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden">
                {/* Header */}
                <div className="p-5 sm:p-6 border-b border-[#E1EFE5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-[16px] font-semibold text-[#0F172A]">Waitlisted Players</h2>
                    <p className="text-[14px] font-normal text-[#64748B] mt-0.5">
                      Review players waiting for a spot, approve entrants into the tournament, or manage rejected entries.
                    </p>
                  </div>
                </div>

                {/* Header Row: Tabs (Left) + Search & Actions (Extreme Right) */}
                <div className="px-5 sm:px-6 py-3 bg-[#F4F7F5] flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#E1EFE5]">
                  <div className="inline-flex items-center gap-1.5 overflow-x-auto max-w-full">
                    <button
                      type="button"
                      onClick={() => {
                        setWaitlistFilter("PENDING");
                        setWaitlistPage(1);
                        setSelectedWaitlistIds([]);
                      }}
                      className={cn(
                        "px-3.5 py-2 rounded-xl text-[14px] transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5",
                        waitlistFilter === "PENDING"
                          ? "bg-white text-[#009A60] font-semibold shadow-xs border border-[#E1EFE5]"
                          : "text-[#475569] font-medium hover:text-[#0F172A] hover:bg-white/60 border border-transparent"
                      )}
                    >
                      <span>Pending Queue</span>
                      <span className={cn(
                        "text-[11px] px-1.5 py-0.5 rounded-full font-medium",
                        waitlistFilter === "PENDING" ? "bg-[#E8F5ED] text-[#009A60]" : "bg-black/5 text-[#64748B]"
                      )}>
                        {waitlist.filter((w: any) => w.status === "WAITLISTED").length}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWaitlistFilter("REJECTED");
                        setWaitlistPage(1);
                        setSelectedWaitlistIds([]);
                      }}
                      className={cn(
                        "px-3.5 py-2 rounded-xl text-[14px] transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5",
                        waitlistFilter === "REJECTED"
                          ? "bg-white text-[#009A60] font-semibold shadow-xs border border-[#E1EFE5]"
                          : "text-[#475569] font-medium hover:text-[#0F172A] hover:bg-white/60 border border-transparent"
                      )}
                    >
                      <span>Rejected</span>
                      <span className={cn(
                        "text-[11px] px-1.5 py-0.5 rounded-full font-medium",
                        waitlistFilter === "REJECTED" ? "bg-[#E8F5ED] text-[#009A60]" : "bg-black/5 text-[#64748B]"
                      )}>
                        {waitlist.filter((w: any) => w.status === "REJECTED").length}
                      </span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 md:ml-auto">
                    {waitlistFilter === "PENDING" && waitlist.length > 0 && (
                      <label className="flex items-center gap-2 cursor-pointer text-[13px] font-medium text-[#64748B] select-none whitespace-nowrap">
                        <input
                          type="checkbox"
                          id="selectAllWaitlist"
                          className="w-4 h-4 rounded border-[#E1EFE5] text-[#009A60] focus:ring-[#009A60] cursor-pointer"
                          checked={selectedWaitlistIds.length === waitlist.length && waitlist.length > 0}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedWaitlistIds(waitlist.map((i: any) => i.id));
                            } else {
                              setSelectedWaitlistIds([]);
                            }
                          }}
                        />
                        <span>Select All</span>
                      </label>
                    )}

                    {selectedWaitlistIds.length > 0 && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setIsApproveWaitlistModalOpen(true)}
                          className="h-10 bg-[#009A60] hover:bg-[#008754] text-white rounded-xl text-[13px] font-medium px-3.5 shadow-sm flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Approve ({selectedWaitlistIds.length})</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsRemoveWaitlistModalOpen(true)}
                          className="h-10 border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-xl text-[13px] font-medium px-3.5 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>Remove</span>
                        </button>
                      </div>
                    )}

                    <div className="relative w-full md:w-72">
                      <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        placeholder="Search waitlist by name or email..."
                        className="w-full pl-10 pr-4 h-10 rounded-xl border border-[#E1EFE5] bg-white text-[14px] font-normal text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/10 transition-all outline-none"
                        value={waitlistSearch}
                        onChange={(e) => {
                          setWaitlistSearch(e.target.value);
                          setWaitlistPage(1);
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="bg-white">
                  <div className="overflow-x-auto relative bg-white">
                    <table className="w-full text-left border-collapse min-w-[700px]">
                      <thead>
                        <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5] text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em]">
                          {waitlistFilter === "PENDING" && (
                            <th className="w-12 px-6 py-4 text-center font-medium"></th>
                          )}
                          <th className={cn("px-6 py-4 font-medium", waitlistFilter !== "PENDING" && "pl-6")}>Player</th>
                          <th className="px-6 py-4 font-medium">Details</th>
                          <th className="px-6 py-4 text-center font-medium">Handicap</th>
                          <th className="px-6 py-4 text-right font-medium">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E1EFE5]/60 bg-white">
                        {waitlistLoading ? (
                          [1, 2, 3, 4, 5].map((i) => (
                            <tr key={i}>
                              {waitlistFilter === "PENDING" && (
                                <td className="px-6 py-4 text-center">
                                  <Skeleton className="h-4 w-4 rounded mx-auto" />
                                </td>
                              )}
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-3">
                                  <Skeleton className="h-9 w-9 rounded-full flex-shrink-0" />
                                  <div className="space-y-1.5 flex-1 max-w-[200px]">
                                    <Skeleton className="h-4 w-3/4" />
                                    <Skeleton className="h-3 w-1/2" />
                                  </div>
                                </div>
                              </td>
                              <td className="px-6 py-4">
                                <div className="space-y-1.5">
                                  <Skeleton className="h-4 w-16" />
                                  <Skeleton className="h-3 w-12" />
                                </div>
                              </td>
                              <td className="px-6 py-4">
                                <div className="space-y-1.5 flex flex-col items-center">
                                  <Skeleton className="h-4 w-10" />
                                  <Skeleton className="h-3 w-14" />
                                </div>
                              </td>
                              <td className="px-6 py-4 text-right">
                                <div className="flex items-center justify-end gap-2">
                                  <Skeleton className="h-9 w-9 rounded-xl" />
                                  <Skeleton className="h-9 w-9 rounded-xl" />
                                </div>
                              </td>
                            </tr>
                          ))
                        ) : waitlist.filter((w: any) => waitlistFilter === "PENDING" ? w.status === "WAITLISTED" : w.status === "REJECTED").length > 0 ? (
                          waitlist
                            .filter((w: any) => waitlistFilter === "PENDING" ? w.status === "WAITLISTED" : w.status === "REJECTED")
                            .map((item: any) => (
                              <tr key={item.id} className={cn("hover:bg-[#F8FBF9] transition-colors", selectedWaitlistIds.includes(item.id) ? "bg-[#E8F5ED]/40" : "")}>
                                {waitlistFilter === "PENDING" && (
                                  <td className="px-6 py-4 text-center">
                                    <input
                                      type="checkbox"
                                      className="w-4 h-4 rounded border-[#E1EFE5] text-[#009A60] focus:ring-[#009A60] cursor-pointer"
                                      checked={selectedWaitlistIds.includes(item.id)}
                                      onChange={(e) => {
                                        if (e.target.checked) {
                                          setSelectedWaitlistIds((prev: any) => [...prev, item.id]);
                                        } else {
                                          setSelectedWaitlistIds((prev: any) => prev.filter((id: any) => id !== item.id));
                                        }
                                      }}
                                    />
                                  </td>
                                )}
                                <td className={cn("px-6 py-4", waitlistFilter !== "PENDING" && "pl-6")}>
                                  <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-full overflow-hidden flex-shrink-0 border border-[#E1EFE5] bg-gray-50">
                                      <img
                                        src={item.user?.profilePhoto || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(item.user?.email || item.id)}`}
                                        alt=""
                                        className="w-full h-full object-cover"
                                      />
                                    </div>
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-2">
                                        <p className="text-[16px] font-medium text-[#0F172A] truncate">
                                          {formatPlayerName(fullName(item.user?.firstName ?? null, item.user?.lastName ?? null), item.user as any)}
                                        </p>
                                        {item.status === "REJECTED" && (
                                          <span className="px-2 py-0.5 rounded-full text-[12px] font-semibold bg-rose-50 text-rose-600 uppercase">Rejected</span>
                                        )}
                                      </div>
                                      <p className="text-[12px] font-normal text-[#94A3B8] truncate mt-0.5">{item.user?.email}</p>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-6 py-4">
                                  <div>
                                    <p className="text-[14px] font-medium text-[#0F172A]">
                                      {item.user?.gender ? formatTitleCase(item.user.gender) : "—"}
                                    </p>
                                    <p className="text-[12px] font-normal text-[#94A3B8] mt-0.5">
                                      {item.user?.dob ? (() => {
                                        const birthDate = new Date(item.user.dob);
                                        const today = new Date();
                                        let age = today.getFullYear() - birthDate.getFullYear();
                                        const m = today.getMonth() - birthDate.getMonth();
                                        if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
                                        return `${age} Years`;
                                      })() : "—"}
                                    </p>
                                  </div>
                                </td>
                                <td className="px-6 py-4 text-center">
                                  <div>
                                    <p className="text-[15px] font-semibold text-[#0F172A]">
                                      {item.user?.handicap !== undefined && item.user?.handicap !== null ? Number(item.user.handicap).toFixed(1) : "0.0"}
                                    </p>
                                    <p className="text-[12px] font-semibold text-[#009A60] mt-0.5">
                                      {(item.user?.handicap ?? 0) === 0 ? "Scratch" : getGolfCategory(item.user?.handicap) || "HCP"}
                                    </p>
                                  </div>
                                </td>
                                <td className="px-6 py-4 text-right">
                                  <div className="flex items-center justify-end gap-2">
                                    {item.status !== "REJECTED" && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (!selectedWaitlistIds.includes(item.id)) setSelectedWaitlistIds([item.id]);
                                          setIsApproveWaitlistModalOpen(true);
                                        }}
                                        disabled={waitlistActionId === item.id}
                                        title="Approve"
                                        className="w-9 h-9 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white flex items-center justify-center shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                                      >
                                        {waitlistActionId === item.id ? (
                                          <Loader2 className="w-4 h-4 animate-spin text-white" />
                                        ) : (
                                          <CheckCircle2 className="w-4 h-4" />
                                        )}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (!selectedWaitlistIds.includes(item.id)) setSelectedWaitlistIds([item.id]);
                                        setIsRemoveWaitlistModalOpen(true);
                                      }}
                                      disabled={waitlistActionId === item.id || item.status === "REJECTED"}
                                      title={item.status === "REJECTED" ? "Rejected" : "Reject"}
                                      className="w-9 h-9 rounded-xl border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                                    >
                                      <UserMinus className="w-4 h-4" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))
                        ) : (
                          <tr>
                            <td colSpan={waitlistFilter === "PENDING" ? 5 : 4} className="py-16 text-center">
                              <EmptyState
                                icon={Clock}
                                title={waitlistSearch ? "No waitlisted players found" : "Waitlist is empty"}
                                description={waitlistSearch ? "Try adjusting your search terms." : "No players currently in the queue for this tournament."}
                              />
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Pagination Footer */}
                <div className="px-6 py-4 border-t border-[#E1EFE5] bg-[#FAFCFB] flex flex-col sm:flex-row sm:items-center justify-between gap-4 font-sans">
                  <p className="text-[12px] font-normal text-[#64748B]">
                    Showing <span className="font-semibold text-[#0F172A]">{waitlist.length > 0 ? (waitlistPage - 1) * waitlistPerPage + 1 : 0}–{Math.min(waitlistPage * waitlistPerPage, waitlistTotal)}</span> of{" "}
                    <span className="font-semibold text-[#0F172A]">{formatWithCommas(waitlistTotal)}</span> players
                  </p>
                  <Pagination
                    currentPage={waitlistPage}
                    totalPages={Math.max(1, Math.ceil(waitlistTotal / waitlistPerPage))}
                    onPageChange={setWaitlistPage}
                  />
                </div>
              </div>

              {/* Important Callout */}
              <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 flex items-center gap-3.5">
                <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0" />
                <p className="text-[14px] text-amber-800 leading-relaxed font-normal">
                  <span className="font-semibold text-amber-900">Important Note:</span> Any rejected player cannot be approved again for this tournament. Please be absolutely certain before you reject a player from the waitlist queue.
                </p>
              </div>
            </div>
          )}
    </>
  );
}
