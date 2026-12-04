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


export function RegisteredPlayersTab({ ctx }: { ctx: any }) {
  const {
    role,
    isSuperAdmin,
    activeTab,
    setActiveTab,
    selectedTournament,
    registrationsLoading,
    setRegistrationsLoading,
    registrations,
    registrationsMode,
    registrationsPage,
    setRegistrationsPage,
    registrationsPerPage,
    registrationsSearch,
    setRegistrationsSearch,
    registrationsStatusFilter,
    setRegistrationsStatusFilter,
    registrationsPaymentFilter,
    setRegistrationsPaymentFilter,
    registrationsGenderFilter,
    setRegistrationsGenderFilter,
    setViewingRegistration,
    registrationActionId,
    waitlist,
    statusCounts,
    registrationsFilteredTotal,
    registrationsPageItems,
    markingPaidId,
    activeMarkPaidDropdown,
    setActiveMarkPaidDropdown,
    markPaidDropdownAnchorEl,
    setMarkPaidDropdownAnchorEl,
    closeMarkPaidDropdown,
    handleMarkPaid,
    handleOverridePaymentStatus,
    openRemovePlayer
  } = ctx;

  return (
    <>
          {activeTab === "players" && (
            <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden">
              {/* Header */}
              <div className="p-5 sm:p-6 border-b border-[#E1EFE5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-[16px] font-semibold text-[#0F172A]">Registered Players</h2>
                  <p className="text-[14px] font-normal text-[#64748B] mt-0.5">
                    Manage tournament entrants, review registration and payment statuses, or update player details.
                  </p>
                </div>
              </div>

              {/* Filtered Tabs & Actions Header Row */}
              <div className="px-5 sm:px-6 py-3 bg-[#F4F7F5] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="inline-flex items-center gap-1.5 overflow-x-auto max-w-full">
                  {[
                    { label: "All Players", val: "All Status", count: statusCounts.all },
                    { label: "Approved", val: "APPROVED", count: statusCounts.approved },
                    { label: "Pending", val: "PENDING", count: statusCounts.pending },
                    { label: "Waitlisted", val: "WAITLISTED", count: statusCounts.waitlisted },
                    { label: "Rejected", val: "REJECTED", count: statusCounts.rejected },
                    { label: "Disqualified", val: "DISQUALIFIED", count: statusCounts.disqualified },
                  ].map((tab) => {
                    const isSelected = registrationsStatusFilter === tab.val;
                    return (
                      <button
                        key={tab.label}
                        type="button"
                        onClick={() => {
                          setRegistrationsPage(1);
                          if (registrationsMode === "server") setRegistrationsLoading(true);
                          setRegistrationsStatusFilter(tab.val as any);
                        }}
                        className={cn(
                          "px-3.5 py-2 rounded-xl text-[14px] transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5",
                          isSelected
                            ? "bg-white text-[#009A60] font-semibold shadow-xs border border-[#E1EFE5]"
                            : "text-[#475569] hover:text-[#0F172A] hover:bg-white/60 font-medium border border-transparent"
                        )}
                      >
                        <span>{tab.label}</span>
                        <span className={cn(
                          "text-[12px] px-1.5 py-0.5 rounded-full font-medium",
                          isSelected ? "bg-[#E8F5ED] text-[#009A60]" : "bg-black/5 text-[#64748B]"
                        )}>
                          {tab.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab("waitlist")}
                    className="bg-white hover:bg-[#E8F5ED] text-[#334155] hover:text-[#009A60] border border-[#E1EFE5] hover:border-[#009A60] rounded-xl text-[14px] font-medium px-4 py-2.5 shadow-xs flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <SolidClock className="w-3.5 h-3.5 text-[#009A60]" />
                    <span>Waitlist</span>
                    <span className="text-[12px] px-1.5 py-0.5 rounded-full bg-[#E8F5ED] text-[#009A60] font-medium">
                      {statusCounts.waitlisted}
                    </span>
                  </button>
                  {!(selectedTournament.statusKey === "COMPLETED" && !isSuperAdmin) && (
                    <button
                      type="button"
                      disabled={selectedTournament.statusKey === "CANCELLED"}
                      onClick={() => setActiveTab("invite")}
                      className="bg-[#009A60] hover:bg-[#008754] text-white rounded-xl text-[14px] font-medium px-4 py-2.5 shadow-md shadow-[#009A60]/20 flex items-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <SolidUserPlus className="w-3.5 h-3.5" />
                      <span>Add &amp; Invite</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Horizontal Line Divider */}
              <div className="border-b border-[#E1EFE5]" />

              {/* Search & Filter Bar */}
              <div className="p-4 sm:p-5 bg-[#F8FBF9] border-b border-[#E1EFE5] flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={registrationsSearch}
                    onChange={(e) => {
                      setRegistrationsPage(1);
                      if (registrationsMode === "server") setRegistrationsLoading(true);
                      setRegistrationsSearch(e.target.value);
                    }}
                    placeholder="Search player name, email, or registration ID..."
                    className="w-full pl-10 pr-4 h-10 rounded-xl border border-[#E8ECEA] bg-white text-[15px] font-normal text-[#334155] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#12A862] focus:ring-[3px] focus:ring-[#12A862]/25 transition-all outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <SearchableSelect
                    value={registrationsPaymentFilter}
                    onValueChange={(v: string) => {
                      setRegistrationsPage(1);
                      if (registrationsMode === "server") setRegistrationsLoading(true);
                      setRegistrationsPaymentFilter(v as any);
                    }}
                    searchable={false}
                    options={[
                      { value: "All Payments", label: "All Payments" },
                      { value: "PAID", label: "Paid" },
                      { value: "UNPAID", label: "Unpaid" },
                      { value: "REFUNDED", label: "Refunded" },
                    ]}
                    triggerClassName="h-10 text-[15px] font-normal rounded-xl bg-white"
                    className="w-40"
                  />
                  <SearchableSelect
                    value={registrationsGenderFilter}
                    onValueChange={(v: string) => {
                      setRegistrationsPage(1);
                      setRegistrationsGenderFilter(v as any);
                    }}
                    searchable={false}
                    options={[
                      { value: "All Genders", label: "All Genders" },
                      { value: "MALE", label: "Male" },
                      { value: "FEMALE", label: "Female" },
                    ]}
                    triggerClassName="h-10 text-[15px] font-normal rounded-xl bg-white"
                    className="w-36"
                  />
                </div>
              </div>

              {/* Table Area */}
              <div className="bg-white">
                {registrationsLoading ? (
                  <div className="divide-y divide-[#E1EFE5]/60 bg-white">
                    {[1, 2, 3, 4, 5, 6].map((i) => (
                      <div key={i} className="px-6 py-4 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3 w-1/4">
                          <Skeleton className="w-9 h-9 rounded-full" />
                          <div className="space-y-1.5 flex-1">
                            <Skeleton className="h-4 w-32 rounded" />
                            <Skeleton className="h-3 w-44 rounded" />
                          </div>
                        </div>
                        <Skeleton className="h-6 w-20 rounded-full" />
                        <Skeleton className="h-4 w-20 rounded" />
                        <Skeleton className="h-4 w-24 rounded" />
                        <Skeleton className="h-4 w-16 rounded" />
                        <Skeleton className="h-4 w-8 rounded" />
                        <Skeleton className="w-8 h-8 rounded-full" />
                      </div>
                    ))}
                  </div>
                ) : registrationsPageItems.length > 0 ? (
                  <div className="overflow-x-auto relative bg-white">
                    <table className="w-full text-left border-collapse min-w-[900px]">
                      <thead>
                        <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5]/70 text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em]">
                          <th className="px-6 py-4 font-medium">PLAYER</th>
                          <th className="px-6 py-4 font-medium">REG ID</th>
                          <th className="px-6 py-4 font-medium">STATUS</th>
                          <th className="px-6 py-4 font-medium">PAYMENT</th>
                          <th className="px-6 py-4 font-medium">GENDER & AGE</th>
                          <th className="px-6 py-4 font-medium">HANDICAP</th>
                          <th className="px-6 py-4 font-medium">PENALTY</th>
                          <th className="px-6 py-4 font-medium text-right">ACTIONS</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E1EFE5]/60 bg-white">
                        {registrationsPageItems.map((r: any) => {
                          const isFreeTournament = !selectedTournament.requiresPayment || !selectedTournament.entryFee || Number(selectedTournament.entryFee) <= 0;
                          const isPaid = r.paymentStatus === "PAID" || isFreeTournament;
                          const regCode = formatRegistrationCode(r.id, selectedTournament.startDate);
                          return (
                            <tr
                              key={r.id}
                              className={cn(
                                "hover:bg-[#F8FBF9] transition-colors border-b border-[#E1EFE5]/60 last:border-0",
                                r.status === "DISQUALIFIED" ? "bg-red-50/10 opacity-75" : ""
                              )}
                            >
                              {/* PLAYER */}
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-3">
                                  <div className="w-9 h-9 rounded-full overflow-hidden border border-[#E1EFE5] shrink-0 bg-gray-50">
                                    <img
                                      src={r.user?.profilePhoto || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(r.user?.email || r.id)}`}
                                      alt=""
                                      className="w-full h-full object-cover"
                                    />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <button
                                        type="button"
                                        onClick={() => setViewingRegistration(r)}
                                        className="text-[16px] font-medium text-[#0F172A] hover:text-[#009A60] transition-colors truncate text-left cursor-pointer"
                                      >
                                        {formatPlayerName(fullName(r.user?.firstName ?? null, r.user?.lastName ?? null), r.user as any)}
                                      </button>
                                      {((r.user as any)?.role === "CLUB_ADMIN" || (r.user as any)?.role === "MANAGER") && (
                                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-[0.12em] bg-purple-100 text-purple-700">
                                          STAFF
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[12px] font-normal text-[#94A3B8] truncate mt-0.5">{r.user?.email}</p>
                                  </div>
                                </div>
                              </td>

                              {/* REG ID */}
                              <td className="px-6 py-4">
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard?.writeText(regCode);
                                    toast.success(`Copied ${regCode}`);
                                  }}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F4F7F5] hover:bg-[#E8F5ED] border border-[#E1EFE5] text-[12px] font-semibold text-[#0F172A] hover:text-[#009A60] transition-colors cursor-pointer whitespace-nowrap"
                                  title="Copy Registration ID"
                                >
                                  <span>{regCode}</span>
                                  <Copy className="w-3 h-3 text-[#94A3B8]" />
                                </button>
                              </td>

                              {/* STATUS */}
                              <td className="px-6 py-4">
                                <span className={cn(
                                  "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold uppercase",
                                  r.status === "APPROVED" ? "bg-[#E8F5ED] text-[#009A60]" :
                                    r.status === "PENDING" ? "bg-sky-50 text-sky-700" :
                                      r.status === "WAITLISTED" ? "bg-amber-50 text-amber-700" :
                                        r.status === "REJECTED" ? "bg-rose-50 text-rose-600" :
                                          "bg-slate-100 text-slate-700"
                                )}>
                                  <span className={cn(
                                    "w-1.5 h-1.5 rounded-full",
                                    r.status === "APPROVED" ? "bg-[#009A60]" :
                                      r.status === "PENDING" ? "bg-sky-500" :
                                        r.status === "WAITLISTED" ? "bg-amber-500" :
                                          r.status === "REJECTED" ? "bg-rose-500" :
                                            "bg-slate-500"
                                  )} />
                                  {r.status}
                                </span>
                              </td>

                              {/* PAYMENT */}
                              <td className="px-6 py-4">
                                <div className="flex flex-col items-start gap-1">
                                  <p className="text-[15px] font-semibold text-[#0F172A] whitespace-nowrap">
                                    {selectedTournament.entryFee !== null ? formatNaira(selectedTournament.entryFee) : "Free"}
                                  </p>
                                  <span className={cn(
                                    "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[12px] font-semibold uppercase border",
                                    isPaid
                                      ? "bg-[#E8F5ED] text-[#009A60] border-emerald-200/70"
                                      : "bg-rose-50 text-rose-600 border-rose-200/70"
                                  )}>
                                    <span className={cn("w-1.5 h-1.5 rounded-full", isPaid ? "bg-[#009A60]" : "bg-rose-500")} />
                                    {isPaid ? "Paid" : "Unpaid"}
                                  </span>
                                </div>
                              </td>

                              {/* GENDER & AGE */}
                              <td className="px-6 py-4">
                                <div>
                                  <p className="text-[14px] font-normal text-[#0F172A]">
                                    {r.user?.gender ? formatTitleCase(r.user.gender) : "—"}
                                  </p>
                                  <p className="text-[12px] font-normal text-[#94A3B8] mt-0.5">
                                    {r.user?.dob ? (() => {
                                      const birthDate = new Date(r.user.dob);
                                      const today = new Date();
                                      let age = today.getFullYear() - birthDate.getFullYear();
                                      const m = today.getMonth() - birthDate.getMonth();
                                      if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
                                      return `${age} years`;
                                    })() : "—"}
                                  </p>
                                </div>
                              </td>

                              {/* HANDICAP */}
                              <td className="px-6 py-4">
                                <div>
                                  <p className="text-[15px] font-semibold text-[#0F172A]">
                                    {r.user?.handicap !== undefined && r.user?.handicap !== null ? Number(r.user.handicap).toFixed(1) : "0.0"}
                                  </p>
                                  <p className={cn(
                                    "text-[12px] font-normal mt-0.5",
                                    (r.user?.handicap ?? 0) === 0 ? "text-[#009A60]" : "text-[#94A3B8]"
                                  )}>
                                    {(r.user?.handicap ?? 0) === 0 ? "Scratch" : "HCP"}
                                  </p>
                                </div>
                              </td>

                              {/* PENALTY */}
                              <td className="px-6 py-4">
                                {typeof r.extraStrokes === "number" && r.extraStrokes > 0 ? (
                                  <span className="inline-block px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold">
                                    +{r.extraStrokes} STROKES
                                  </span>
                                ) : (
                                  <span className="text-[#94A3B8]">—</span>
                                )}
                              </td>

                              {/* ACTIONS */}
                              <td className="px-6 py-4 text-right">
                                <div className="flex items-center justify-end gap-2">
                                  {selectedTournament.statusKey !== "CANCELLED" && (selectedTournament.statusKey !== "COMPLETED" || isSuperAdmin) && (
                                    <>
                                      {selectedTournament.entryFee !== null && !isPaid && (() => {
                                        const isUnaccepted = (!r.user?.firstName?.trim() && !r.user?.lastName?.trim()) || fullName(r.user?.firstName ?? null, r.user?.lastName ?? null) === "—";
                                        const hasCommitteeAction =
                                          r.status === "DISQUALIFIED" ||
                                          (typeof r.extraStrokes === "number" && r.extraStrokes > 0);
                                        const isMarkPaidDisabled = isUnaccepted || hasCommitteeAction;
                                        return (
                                          <div className="relative inline-flex">
                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                if (isMarkPaidDisabled) return;
                                                if (activeMarkPaidDropdown === r.id) {
                                                  closeMarkPaidDropdown();
                                                } else {
                                                  setActiveMarkPaidDropdown(r.id);
                                                  setMarkPaidDropdownAnchorEl(e.currentTarget);
                                                }
                                              }}
                                              disabled={markingPaidId === r.id || isMarkPaidDisabled}
                                              className={cn(
                                                "h-9 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#009A60] text-white text-[14px] font-medium transition-colors",
                                                isMarkPaidDisabled ? "opacity-40 cursor-not-allowed" : "hover:bg-[#008754] cursor-pointer",
                                                markingPaidId === r.id && "opacity-50"
                                              )}
                                              title={
                                                hasCommitteeAction
                                                  ? "Payment actions are disabled for players with committee actions or disqualifications"
                                                  : isUnaccepted
                                                    ? "Cannot mark as paid until player accepts invitation"
                                                    : "Mark as Paid"
                                              }
                                            >
                                              {markingPaidId === r.id ? (
                                                <Loader2 className="w-4 h-4 animate-spin text-white" />
                                              ) : (
                                                <Wallet className="w-4 h-4" />
                                              )}
                                              <span className="whitespace-nowrap">Mark Paid</span>
                                              <ChevronDown className="w-3.5 h-3.5 text-white/85" />
                                            </button>
                                            <FloatingMenu
                                              open={activeMarkPaidDropdown === r.id}
                                              anchorEl={markPaidDropdownAnchorEl}
                                              onClose={closeMarkPaidDropdown}
                                              placement="bottom-end"
                                            >
                                              <div className="w-44 py-1 bg-white rounded-xl shadow-2xl border border-[#E1EFE5] flex flex-col p-1.5 z-20">
                                                <button
                                                  className="w-full px-3 py-2 flex items-center gap-2 text-left text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] rounded-lg transition-colors cursor-pointer"
                                                  onClick={() => {
                                                    handleMarkPaid(r.id, "CASH");
                                                    closeMarkPaidDropdown();
                                                  }}
                                                >
                                                  <Banknote className="w-4 h-4 text-[#009A60]" />
                                                  Cash Payment
                                                </button>
                                                <button
                                                  className="w-full px-3 py-2 flex items-center gap-2 text-left text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] rounded-lg transition-colors cursor-pointer"
                                                  onClick={() => {
                                                    handleMarkPaid(r.id, "BANK_TRANSFER");
                                                    closeMarkPaidDropdown();
                                                  }}
                                                >
                                                  <Landmark className="w-4 h-4 text-blue-500" />
                                                  Bank Transfer
                                                </button>
                                                <div className="my-1 border-t border-[#E1EFE5]" />
                                                <button
                                                  className="w-full px-3 py-2 flex items-center gap-2 text-left text-xs font-semibold text-[#009A60] hover:bg-[#E8F5ED] rounded-lg transition-colors cursor-pointer"
                                                  onClick={() => {
                                                    handleMarkPaid(r.id, "WAIVED");
                                                    closeMarkPaidDropdown();
                                                  }}
                                                >
                                                  <Shield className="w-4 h-4 text-[#009A60]" />
                                                  Waive Fee
                                                </button>
                                              </div>
                                            </FloatingMenu>
                                          </div>
                                        );
                                      })()}
                                      {!isFreeTournament && r.paymentStatus === "PAID" && (() => {
                                        const hasCommitteeAction =
                                          r.status === "DISQUALIFIED" ||
                                          (typeof r.extraStrokes === "number" && r.extraStrokes > 0);
                                        return (
                                        <div className="relative inline-flex">
                                          <button
                                            type="button"
                                            disabled={markingPaidId === r.id || hasCommitteeAction}
                                            onClick={(e) => {
                                              if (hasCommitteeAction) return;
                                              const key = `override_${r.id}`;
                                              if (activeMarkPaidDropdown === key) {
                                                closeMarkPaidDropdown();
                                              } else {
                                                setActiveMarkPaidDropdown(key);
                                                setMarkPaidDropdownAnchorEl(e.currentTarget);
                                              }
                                            }}
                                            title={
                                              hasCommitteeAction
                                                ? "Payment actions are disabled for players with committee actions or disqualifications"
                                                : "Payment Actions"
                                            }
                                            className={cn(
                                              "h-9 px-3.5 inline-flex items-center gap-1.5 rounded-xl bg-[#F5F7F6] border border-[#E8ECEA] text-[14px] font-medium text-[#334155] transition-colors",
                                              hasCommitteeAction
                                                ? "opacity-40 cursor-not-allowed"
                                                : "hover:bg-[#EDF2EF] hover:text-[#009A60] cursor-pointer",
                                              markingPaidId === r.id && "opacity-50"
                                            )}
                                          >
                                            <Shield className="w-4 h-4 text-[#009A60]" />
                                            <span>Payment</span>
                                            <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8]" />
                                          </button>
                                          <FloatingMenu
                                            open={!hasCommitteeAction && activeMarkPaidDropdown === `override_${r.id}`}
                                            anchorEl={markPaidDropdownAnchorEl}
                                            onClose={closeMarkPaidDropdown}
                                            placement="bottom-end"
                                          >
                                            <div className="w-44 py-1 bg-white rounded-xl shadow-2xl border border-[#E1EFE5] flex flex-col p-1.5 z-20">
                                              {selectedTournament.isRefundable && (
                                                <button
                                                  type="button"
                                                  className="w-full px-3 py-2 flex items-center gap-2 text-left text-xs font-semibold text-amber-700 hover:bg-amber-50 rounded-lg transition-colors cursor-pointer"
                                                  onClick={() => {
                                                    handleOverridePaymentStatus?.(r.id, "REFUNDED", "Refunded");
                                                    closeMarkPaidDropdown();
                                                  }}
                                                >
                                                  <RotateCcw className="w-3.5 h-3.5 text-amber-600" />
                                                  Mark Refunded
                                                </button>
                                              )}
                                              <button
                                                type="button"
                                                className="w-full px-3 py-2 flex items-center gap-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                                onClick={() => {
                                                  handleOverridePaymentStatus?.(r.id, "UNPAID", "Unpaid");
                                                  closeMarkPaidDropdown();
                                                }}
                                              >
                                                <Ban className="w-3.5 h-3.5 text-rose-500" />
                                                Reset to Unpaid
                                              </button>
                                            </div>
                                          </FloatingMenu>
                                        </div>
                                        );
                                      })()}
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => openRemovePlayer(r)}
                                        disabled={registrationActionId === r.id}
                                        title="Remove Player"
                                        className="h-8 w-8 p-0 bg-white rounded-lg border-red-100 text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                                      >
                                        <UserMinus className="w-4 h-4" />
                                      </Button>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="border-y border-[#E1EFE5] bg-white py-12">
                    <EmptyState
                      title="No registrations found"
                      description="Try adjusting your filters or search query to find what you're looking for."
                    />
                  </div>
                )}
              </div>

              {/* Pagination Footer */}
              {!registrationsLoading && registrationsFilteredTotal > 0 && (
                <div className="px-6 py-4 border-t border-[#E1EFE5] bg-[#FAFCFB] flex flex-col sm:flex-row sm:items-center justify-between gap-4 font-sans">
                  <p className="text-xs font-semibold text-[#64748B]">
                    Showing <span className="font-bold text-[#0F172A]">{(registrationsPage - 1) * registrationsPerPage + 1}–{Math.min(registrationsPage * registrationsPerPage, registrationsFilteredTotal)}</span> of{" "}
                    <span className="font-bold text-[#0F172A]">{formatWithCommas(registrationsFilteredTotal)}</span> registrations
                  </p>
                  <Pagination
                    currentPage={registrationsPage}
                    totalPages={Math.max(1, Math.ceil(registrationsFilteredTotal / registrationsPerPage))}
                    onPageChange={(p) => {
                      if (registrationsMode === "server") setRegistrationsLoading(true);
                      setRegistrationsPage(p);
                    }}
                  />
                </div>
              )}
            </div>
          )}
    </>
  );
}
