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
  CheckCircleIcon as SolidCheckCircle,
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


export function QuickRegisterTab({ ctx }: { ctx: any }) {
  const {
    activeTab,
    selectedTournament,
    registrations,
    registrationsAll,
    registerPlayerSearch,
    setRegisterPlayerSearch,
    registerPlayerResults,
    isSearchingPlayers,
    isRegistering,
    manualPaymentType,
    setManualPaymentType,
    setConfirmEnrolPlayer,
    registeredUserIdsForSearch,
    newlyRegisteredUserIds
  } = ctx;

  return (
    <>
          {activeTab === "register" && (
            <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden">
              <div className="p-5 sm:p-6 border-b border-[#E1EFE5] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-[16px] font-semibold text-[#0F172A]">Quick Player Registration</h2>
                  <p className="text-[14px] font-normal text-[#64748B] mt-0.5">Directly search and enrol members into this tournament.</p>
                </div>

                {selectedTournament?.requiresPayment && (
                  <div className="flex items-center gap-2.5">
                    <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">Initial Payment:</span>
                    <div className="inline-flex p-1 bg-[#E8F1EC]/60 rounded-xl gap-1 border border-[#E1EFE5]">
                      <button
                        type="button"
                        onClick={() => setManualPaymentType('CASH')}
                        className={cn(
                          "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5",
                          manualPaymentType === 'CASH'
                            ? "bg-white text-[#009A60] font-semibold shadow-xs"
                            : "text-[#475569] font-medium hover:text-[#0F172A]"
                        )}
                      >
                        <SolidCheckCircle className="w-4 h-4 shrink-0 text-[#009A60]" />
                        Paid
                      </button>
                      <button
                        type="button"
                        onClick={() => setManualPaymentType('WAIVED')}
                        className={cn(
                          "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5",
                          manualPaymentType === 'WAIVED'
                            ? "bg-white text-[#009A60] font-semibold shadow-xs"
                            : "text-[#475569] font-medium hover:text-[#0F172A]"
                        )}
                      >
                        <SolidShieldCheck className="w-4 h-4 shrink-0 text-[#009A60]" />
                        Waived
                      </button>
                      <button
                        type="button"
                        onClick={() => setManualPaymentType('UNPAID')}
                        className={cn(
                          "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5",
                          manualPaymentType === 'UNPAID'
                            ? "bg-white text-rose-600 font-semibold shadow-xs"
                            : "text-[#475569] font-medium hover:text-[#0F172A]"
                        )}
                      >
                        <SolidClock className="w-4 h-4 shrink-0 text-rose-500" />
                        Unpaid
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 sm:p-5 bg-[#F8FBF9] border-b border-[#E1EFE5]">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Type player name or email to search..."
                    value={registerPlayerSearch}
                    onChange={(e) => setRegisterPlayerSearch(e.target.value)}
                    className="w-full pl-10 pr-4 h-10 rounded-xl border border-[#E1EFE5] bg-white text-[15px] font-normal text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/10 transition-all outline-none"
                  />
                </div>
              </div>

              <div className="bg-white">
                <div className="min-h-[300px]">
                  {isSearchingPlayers ? (
                    <div className="overflow-x-auto relative bg-white">
                      <table className="w-full text-left border-collapse min-w-[700px]">
                        <thead>
                          <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5] text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em]">
                            <th className="px-6 py-4 font-medium">PLAYER</th>
                            <th className="px-6 py-4 font-medium">DETAILS</th>
                            <th className="px-6 py-4 font-medium text-center">HANDICAP</th>
                            <th className="px-6 py-4 font-medium text-right">ACTIONS</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E1EFE5]/60 bg-white">
                          {[1, 2, 3, 4, 5].map((i) => (
                            <tr key={i}>
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-3">
                                  <Skeleton className="w-9 h-9 rounded-full shrink-0" />
                                  <div className="space-y-1.5">
                                    <Skeleton className="h-4 w-36 rounded" />
                                    <Skeleton className="h-3 w-44 rounded" />
                                  </div>
                                </div>
                              </td>
                              <td className="px-6 py-4">
                                <div className="space-y-1.5">
                                  <Skeleton className="h-4 w-28 rounded" />
                                  <Skeleton className="h-3 w-20 rounded" />
                                </div>
                              </td>
                              <td className="px-6 py-4 text-center">
                                <Skeleton className="h-6 w-20 rounded-full mx-auto" />
                              </td>
                              <td className="px-6 py-4 text-right">
                                <Skeleton className="h-9 w-28 rounded-xl ml-auto" />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : registerPlayerResults.length > 0 ? (
                    <div className="overflow-x-auto relative bg-white">
                      <table className="w-full text-left border-collapse min-w-[700px]">
                        <thead>
                          <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5] text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em]">
                            <th className="px-6 py-4 font-medium">PLAYER</th>
                            <th className="px-6 py-4 font-medium">DETAILS</th>
                            <th className="px-6 py-4 font-medium text-center">HANDICAP</th>
                            <th className="px-6 py-4 font-medium text-right">ACTIONS</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E1EFE5]/60 bg-white">
                          {registerPlayerResults.map((player: any) => {
                            const isAlreadyRegistered =
                              registrationsAll.some((x: any) => x.user?.id === player.id) ||
                              registrations.some((x: any) => x.user?.id === player.id) ||
                              registeredUserIdsForSearch.includes(player.id) ||
                              newlyRegisteredUserIds.includes(player.id);
                            return (
                              <tr key={player.id} className="transition-all hover:bg-[#F8FBF9]">
                                <td className="px-6 py-4">
                                  <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-full overflow-hidden flex-shrink-0 border border-[#E1EFE5]">
                                      <img
                                        src={player.profilePhoto || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(player.email || player.id)}`}
                                        alt=""
                                        className="w-full h-full object-cover"
                                      />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="text-[16px] font-medium text-[#0F172A] truncate">
                                        {formatPlayerName(fullName(player.firstName ?? null, player.lastName ?? null), player as any)}
                                      </p>
                                      <p className="text-[12px] font-normal text-[#94A3B8] truncate mt-0.5">{player.email}</p>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-6 py-4">
                                  <div className="flex items-center gap-2">
                                    {player.gender && (
                                      <span className={cn(
                                        "text-[12px] font-semibold px-2 py-0.5 rounded-full uppercase",
                                        player.gender.toUpperCase() === 'MALE' ? "bg-blue-50 text-blue-700" : "bg-pink-50 text-pink-700"
                                      )}>
                                        {player.gender}
                                      </span>
                                    )}
                                    {player.dob && (
                                      <span className="text-[12px] font-semibold px-2 py-0.5 rounded-full uppercase bg-orange-50 text-orange-700">
                                        {(() => {
                                          const birthDate = new Date(player.dob);
                                          const today = new Date();
                                          let age = today.getFullYear() - birthDate.getFullYear();
                                          const m = today.getMonth() - birthDate.getMonth();
                                          if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
                                          return `${age} YRS`;
                                        })()}
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="px-6 py-4 text-center">
                                  <span className="text-[15px] font-semibold text-[#0F172A]">
                                    {player.handicap != null ? `HCP ${Number(player.handicap).toFixed(1)}` : "—"}
                                  </span>
                                </td>
                                <td className="px-6 py-4 text-right">
                                  <Button
                                    disabled={isAlreadyRegistered || isRegistering}
                                    size="sm"
                                    onClick={() => setConfirmEnrolPlayer(player)}
                                    className={cn(
                                      "rounded-xl font-medium text-[14px] px-4 h-9 shadow-xs cursor-pointer",
                                      isAlreadyRegistered
                                        ? "bg-gray-100 text-[#94A3B8] border border-[#E1EFE5] cursor-not-allowed shadow-none"
                                        : "bg-[#009A60] hover:bg-[#008754] text-white shadow-md shadow-[#009A60]/20"
                                    )}
                                  >
                                    {isRegistering ? "Registering..." : isAlreadyRegistered ? "Registered" : "Enrol Player"}
                                  </Button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : registerPlayerSearch.trim().length >= 2 ? (
                    <div className="py-12 text-center">
                      <EmptyState
                        variant="minimal"
                        icon={Search}
                        title="No players found"
                        description={`We couldn't find anyone in OpenClub matching "${registerPlayerSearch}"`}
                      />
                    </div>
                  ) : (
                    <div className="py-12 text-center">
                      <EmptyState
                        variant="minimal"
                        icon={Users}
                        title="Start Enrolling"
                        description="Type 2 or more characters of a member's name or email to retrieve matches."
                      />
                    </div>
                  )}
                </div>
              </div>

              {registerPlayerResults.length > 0 && (
                <div className="px-6 py-4 border-t border-[#E1EFE5] bg-[#FAFCFB] flex flex-col sm:flex-row sm:items-center justify-between gap-4 font-sans">
                  <p className="text-[12px] font-normal text-[#64748B]">
                    Showing <span className="font-semibold text-[#0F172A]">1–{registerPlayerResults.length}</span> of{" "}
                    <span className="font-semibold text-[#0F172A]">{formatWithCommas(registerPlayerResults.length)}</span> players
                  </p>
                  <Pagination
                    currentPage={1}
                    totalPages={1}
                    onPageChange={() => { }}
                  />
                </div>
              )}
            </div>
          )}
    </>
  );
}
