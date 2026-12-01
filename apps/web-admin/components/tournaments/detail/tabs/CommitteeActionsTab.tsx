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


export function CommitteeActionsTab({ ctx }: { ctx: any }) {
  const {
    basePath,
    activeTab,
    selectedTournament,
    isSuperAdmin,
    registrationsLoading,
    setRegistrationsLoading,
    registrations,
    registrationsMode,
    registrationsAll,
    registrationsTotal,
    registrationsPage,
    setRegistrationsPage,
    registrationsPerPage,
    registrationsSearch,
    setRegistrationsSearch,
    penalizeFilter,
    setPenalizeFilter,
    penalizeStrokesFilter,
    setPenalizeStrokesFilter,
    openStrokeModal,
    registrationsFilteredTotal,
    registrationsPageItems,
    openDisqualify,
    openForfeitPlayer,
    openEnablePlayer
  } = ctx;

  const isCompletedOrganizer =
    (selectedTournament?.statusKey === "COMPLETED" ||
      (selectedTournament as any)?.status === "COMPLETED") &&
    !isSuperAdmin;

  return (
    <>
          {activeTab === "penalize" && (
            <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden">
              {/* Header Row */}
              <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E1EFE5]">
                <div className="inline-flex p-1 bg-[#E8F1EC]/60 rounded-xl gap-1 border border-[#E1EFE5] overflow-x-auto max-w-full">
                  <button
                    type="button"
                    onClick={() => {
                      setPenalizeFilter("APPROVED");
                      setRegistrationsPage(1);
                    }}
                    className={cn(
                      "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5",
                      penalizeFilter === "APPROVED"
                        ? "bg-white text-[#009A60] font-semibold shadow-xs"
                        : "text-[#475569] font-medium hover:text-[#0F172A]"
                    )}
                  >
                    <span>Active Players</span>
                    <span className={cn(
                      "text-[11px] px-1.5 py-0.5 rounded-full font-medium",
                      penalizeFilter === "APPROVED" ? "bg-[#E8F5ED] text-[#009A60]" : "bg-black/5 text-[#64748B]"
                    )}>
                      {registrationsAll.filter((r: any) => r.status === "APPROVED").length}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPenalizeFilter("DISQUALIFIED");
                      setRegistrationsPage(1);
                    }}
                    className={cn(
                      "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5",
                      penalizeFilter === "DISQUALIFIED"
                        ? "bg-white text-[#009A60] font-semibold shadow-xs"
                        : "text-[#475569] font-medium hover:text-[#0F172A]"
                    )}
                  >
                    <span>Disqualified Players</span>
                    <span className={cn(
                      "text-[11px] px-1.5 py-0.5 rounded-full font-medium",
                      penalizeFilter === "DISQUALIFIED" ? "bg-[#E8F5ED] text-[#009A60]" : "bg-black/5 text-[#64748B]"
                    )}>
                      {registrationsAll.filter((r: any) => r.status === "DISQUALIFIED").length}
                    </span>
                  </button>
                </div>
              </div>

              {/* Search & Filter Bar */}
              <div className="p-4 sm:p-5 bg-[#F8FBF9] border-b border-[#E1EFE5] flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={registrationsSearch}
                    onChange={(e) => {
                      setRegistrationsPage(1);
                      if (registrationsMode === "server") setRegistrationsLoading(true);
                      setRegistrationsSearch(e.target.value);
                    }}
                    placeholder="Search players by name or email..."
                    className="w-full pl-10 pr-4 h-10 rounded-xl border border-[#E1EFE5] bg-white text-[15px] font-normal text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/10 transition-all outline-none"
                  />
                </div>

                <div className="flex items-center gap-3">
                  <SearchableSelect
                    value={penalizeStrokesFilter}
                    onValueChange={(v: any) => {
                      setRegistrationsPage(1);
                      setPenalizeStrokesFilter(v);
                    }}
                    options={[
                      { value: "ALL", label: "All Players" },
                      { value: "WITH_STROKES", label: "With Strokes" },
                    ]}
                    className="min-w-[150px]"
                    triggerClassName="h-10 bg-white border-[#E1EFE5] text-[#475569] font-normal rounded-xl text-[15px]"
                  />
                </div>
              </div>

              {(() => {
                const penalizeSearchQuery = registrationsSearch.trim().toLowerCase();
                const penalizeListAll = registrationsMode === "client" ? registrationsAll.filter((r: any) => {
                  const matchesStatus = r.status === penalizeFilter;
                  const matchesStrokes = penalizeStrokesFilter === "WITH_STROKES" ? (r.extraStrokes ?? 0) > 0 : true;
                  const tokens = penalizeSearchQuery.split(/[\s-]+/).filter(Boolean);
                  const searchableFields = [r.user?.firstName, r.user?.lastName, r.user?.email, `${r.user?.firstName} ${r.user?.lastName}`, `${r.user?.lastName} ${r.user?.firstName}`];
                  const matchesSearch = tokens.length === 0 || tokens.every((token: any) => searchableFields.some(field => field?.toLowerCase().includes(token)));
                  return matchesStatus && matchesSearch && matchesStrokes;
                }) : registrationsPageItems.filter((r: any) => {
                  const matchesStatus = r.status === penalizeFilter;
                  const matchesStrokes = penalizeStrokesFilter === "WITH_STROKES" ? (r.extraStrokes ?? 0) > 0 : true;
                  return matchesStatus && matchesStrokes;
                });

                const penalizePageItems = registrationsMode === "client"
                  ? penalizeListAll.slice((registrationsPage - 1) * registrationsPerPage, registrationsPage * registrationsPerPage)
                  : penalizeListAll;

                const penalizeTotalPages = registrationsMode === "client"
                  ? Math.max(1, Math.ceil(penalizeListAll.length / registrationsPerPage))
                  : Math.max(1, Math.ceil(registrationsFilteredTotal / registrationsPerPage));

                return (
                  <>
                    <div className="bg-white">
                      {registrationsLoading ? (
                        <div className="divide-y divide-[#E1EFE5]/60">
                          {[1, 2, 3, 4, 5].map((i) => (
                            <div key={i} className="flex items-center justify-between px-6 py-4">
                              <div className="flex items-center gap-3 w-1/3">
                                <Skeleton className="h-10 w-10 rounded-full flex-shrink-0" />
                                <div className="space-y-1.5 flex-1">
                                  <Skeleton className="h-4 w-3/4" />
                                  <Skeleton className="h-3 w-1/2" />
                                </div>
                              </div>
                              <div className="flex items-center gap-2 w-1/4 hidden sm:flex">
                                <Skeleton className="h-5 w-16 rounded-md" />
                                <Skeleton className="h-5 w-16 rounded-md" />
                              </div>
                              <div className="flex items-center justify-end gap-2 w-1/4">
                                <Skeleton className="h-9 w-9 rounded-xl" />
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : penalizePageItems.length > 0 ? (
                        <div className="overflow-x-auto relative bg-white">
                          <table className="w-full text-left border-collapse min-w-[800px]">
                            <thead>
                              <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5] text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em]">
                                <th className="px-6 py-4 font-medium">Player</th>
                                <th className="px-6 py-4 font-medium">Status & Payment</th>
                                <th className="px-6 py-4 font-medium">Details</th>
                                <th className="px-6 py-4 font-medium text-center">Handicap / Penalty</th>
                                {!isCompletedOrganizer && (
                                  <th className="px-6 py-4 font-medium text-right">Actions</th>
                                )}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E1EFE5]/60 bg-white">
                              {penalizePageItems.map((r: any) => {
                                const isDisqualified = r.status === "DISQUALIFIED";
                                return (
                                  <tr
                                    key={r.id}
                                    className={cn(
                                      "hover:bg-[#F8FBF9] transition-colors",
                                      isDisqualified ? "bg-rose-50/20" : ""
                                    )}
                                  >
                                    <td className="px-6 py-4">
                                      <div className="flex items-center gap-3">
                                        <div className="w-9 h-9 rounded-full overflow-hidden flex-shrink-0 border border-[#E1EFE5] bg-gray-50">
                                          <img
                                            src={r.user?.profilePhoto || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(r.user?.email || r.id)}`}
                                            alt=""
                                            className="w-full h-full object-cover"
                                          />
                                        </div>
                                        <div className="min-w-0">
                                          <NextLink href={`${basePath}/users/${r.user?.id}`} className="block no-underline hover:no-underline">
                                            <p className="text-[16px] font-medium text-[#0F172A] truncate hover:text-[#009A60] transition-colors no-underline">
                                              {r.user?.firstName} {r.user?.lastName}
                                            </p>
                                          </NextLink>
                                          <p className="text-[12px] font-normal text-[#94A3B8] truncate mt-0.5">{r.user?.email}</p>
                                        </div>
                                      </div>
                                    </td>
                                    <td className="px-6 py-4">
                                      <div className="flex items-center gap-1.5">
                                        <span className={cn(
                                          "text-[12px] font-semibold px-2 py-0.5 rounded-md uppercase",
                                          (r.status === "APPROVED" && r.paymentStatus !== "PAID") ? "bg-sky-50 text-sky-700 border border-sky-100" :
                                            r.status === "APPROVED" ? "bg-[#E8F5ED] text-[#009A60] border border-[#E1EFE5]" :
                                              r.status === "PENDING" ? "bg-sky-50 text-sky-700 border border-sky-100" :
                                                r.status === "WAITLISTED" ? "bg-amber-50 text-amber-700 border border-amber-100" :
                                                  r.status === "DISQUALIFIED" ? "bg-rose-50 text-rose-600 border border-rose-100" :
                                                    "bg-slate-50 text-slate-600 border border-slate-200"
                                        )}>
                                          {(r.status === "APPROVED" && r.paymentStatus !== "PAID") ? "PENDING" : r.status}
                                        </span>
                                        <span className={cn(
                                          "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[12px] font-semibold uppercase border",
                                          r.paymentStatus === "PAID"
                                            ? "bg-[#E8F5ED] text-[#009A60] border-emerald-200/70"
                                            : "bg-rose-50 text-rose-600 border-rose-200/70"
                                        )}>
                                          <span className={cn("w-1.5 h-1.5 rounded-full", r.paymentStatus === "PAID" ? "bg-[#009A60]" : "bg-rose-500")} />
                                          {r.paymentStatus === "PAID" ? "Paid" : (r.paymentStatus || "Unpaid")}
                                        </span>
                                      </div>
                                    </td>
                                    <td className="px-6 py-4">
                                      <div>
                                        <p className="text-[14px] font-medium text-[#0F172A]">
                                          {r.user?.gender ? formatTitleCase(r.user.gender) : "—"}
                                        </p>
                                        <p className="text-[12px] font-normal text-[#94A3B8] mt-0.5">
                                          {r.user?.dob ? (() => {
                                            const birthDate = new Date(r.user.dob);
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
                                          {r.user?.handicap !== undefined && r.user?.handicap !== null ? Number(r.user.handicap).toFixed(1) : "0.0"}
                                        </p>
                                        {typeof r.extraStrokes === "number" && r.extraStrokes > 0 ? (
                                          <p className="text-[12px] font-medium text-rose-600 mt-0.5">
                                            +{r.extraStrokes} Penalty
                                          </p>
                                        ) : (
                                          <p className="text-[12px] font-medium text-[#009A60] mt-0.5">
                                            {(r.user?.handicap ?? 0) === 0 ? "Scratch" : getGolfCategory(r.user?.handicap) || "HCP"}
                                          </p>
                                        )}
                                      </div>
                                    </td>
                                    {!isCompletedOrganizer && (
                                      <td className="px-6 py-4 text-right">
                                        <div className="flex items-center justify-end">
                                          <PenalizeActionDropdown
                                            player={r}
                                            selectedTournament={selectedTournament}
                                            openStrokeModal={openStrokeModal}
                                            openDisqualify={openDisqualify}
                                            openEnablePlayer={openEnablePlayer}
                                            openForfeitPlayer={openForfeitPlayer}
                                          />
                                        </div>
                                      </td>
                                    )}
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <div className="py-16 text-center">
                          <EmptyState
                            icon={AlertTriangle}
                            title={penalizeFilter === "APPROVED" ? "No Active Players" : "No Disqualified Players"}
                            description={penalizeFilter === "APPROVED" ? "There are currently no active players matching your search." : "There are currently no disqualified players matching your search."}
                          />
                        </div>
                      )}
                    </div>

                    {/* Pagination Footer */}
                    {!registrationsLoading && (registrationsMode === "client" ? penalizeListAll.length > 0 : registrationsTotal > 0) && (
                      <div className="px-6 py-4 border-t border-[#E1EFE5] bg-[#FAFCFB] flex flex-col sm:flex-row sm:items-center justify-between gap-4 font-sans">
                        <p className="text-[12px] font-normal text-[#64748B]">
                          Showing <span className="font-semibold text-[#0F172A]">{(registrationsPage - 1) * registrationsPerPage + 1}–{registrationsMode === "client" ? Math.min(registrationsPage * registrationsPerPage, penalizeListAll.length) : Math.min(registrationsPage * registrationsPerPage, registrationsTotal)}</span> of{" "}
                          <span className="font-semibold text-[#0F172A]">{formatWithCommas(registrationsMode === "client" ? penalizeListAll.length : registrationsTotal)}</span> registrations
                        </p>
                        <Pagination
                          currentPage={registrationsPage}
                          totalPages={Math.max(1, penalizeTotalPages)}
                          onPageChange={setRegistrationsPage}
                        />
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          )}
    </>
  );
}
