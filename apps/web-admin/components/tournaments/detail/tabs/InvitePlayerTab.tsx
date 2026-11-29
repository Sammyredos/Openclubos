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


export function InvitePlayerTab({ ctx }: { ctx: any }) {
  const {
    activeTab,
    selectedTournament,
    inviteEmails,
    setInviteEmails,
    emailInput,
    setEmailInput,
    isSubmittingInvite,
    handleEmailKeyDown,
    handleEmailPaste,
    addEmails,
    removeEmail,
    handleOpenInviteConfirm,
    handleSendInvite
  } = ctx;

  return (
    <>
          {activeTab === "invite" && selectedTournament && (() => {
            const isConcluded = selectedTournament.statusKey === "CANCELLED" || selectedTournament.statusKey === "COMPLETED" || (selectedTournament as any).status === "COMPLETED" || (selectedTournament as any).status === "CANCELLED";
            return (
              <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden">
                <div className="p-5 sm:p-6 border-b border-[#E1EFE5] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-[16px] font-semibold text-[#0F172A]">Invite Players</h2>
                    <p className="text-[14px] font-normal text-[#64748B] mt-0.5">Send direct email invitations with unique registration links for this tournament.</p>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">Queue:</span>
                    <span className="px-3.5 py-1.5 rounded-xl text-[12px] font-semibold bg-[#E8F5ED] text-[#009A60] border border-[#E1EFE5]">
                      {inviteEmails.length} Email{inviteEmails.length === 1 ? "" : "s"} Added
                    </span>
                  </div>
                </div>

                {/* Input / Control Bar matching Quick Player Registration */}
                <div className="p-4 sm:p-5 bg-[#F8FBF9] border-b border-[#E1EFE5]">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <div className="relative flex-1">
                      <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        placeholder={isConcluded ? "Invitations closed for concluded tournament" : "Enter player email and press Enter or comma..."}
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        onKeyDown={handleEmailKeyDown}
                        onPaste={handleEmailPaste}
                        disabled={isSubmittingInvite || isConcluded}
                        className="w-full pl-10 pr-4 h-10 rounded-xl border border-[#E1EFE5] bg-white text-[15px] font-normal text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/10 transition-all outline-none disabled:cursor-not-allowed"
                      />
                    </div>
                    <Button
                      type="button"
                      onClick={() => {
                        if (emailInput.trim()) {
                          addEmails(emailInput);
                        }
                      }}
                      disabled={!emailInput.trim() || isSubmittingInvite || isConcluded}
                      className="h-10 px-4 rounded-xl border border-[#E1EFE5] bg-white text-[#334155] hover:bg-slate-50 text-[14px] font-medium shadow-xs transition-colors cursor-pointer shrink-0"
                    >
                      <Plus className="w-4 h-4 mr-1.5" />
                      Add Email
                    </Button>
                    <Button
                      type="button"
                      onClick={handleOpenInviteConfirm}
                      disabled={isSubmittingInvite || isConcluded || (inviteEmails.length === 0 && !emailInput.trim())}
                      className="h-10 px-5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium shadow-lg shadow-[#009A60]/25 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shrink-0"
                    >
                      <UserPlus className="w-4 h-4" />
                      {isSubmittingInvite ? "Sending..." : "Send Invitations"}
                    </Button>
                  </div>
                </div>

                <div className="bg-white">
                  <div className="min-h-[300px]">
                    {inviteEmails.length > 0 ? (
                      <div className="overflow-x-auto relative bg-white">
                        <table className="w-full text-left border-collapse min-w-[700px]">
                          <thead>
                            <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5] text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em]">
                              <th className="px-6 py-4 font-medium">RECIPIENT</th>
                              <th className="px-6 py-4 font-medium">STATUS</th>
                              <th className="px-6 py-4 font-medium text-right">ACTIONS</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E1EFE5]/60 bg-white">
                            {inviteEmails.map((email: any) => (
                              <tr key={email} className="transition-all hover:bg-[#F8FBF9]">
                                <td className="px-6 py-4">
                                  <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-full overflow-hidden flex-shrink-0 border border-[#E1EFE5] bg-slate-50">
                                      <img
                                        src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(email)}`}
                                        alt=""
                                        className="w-full h-full object-cover"
                                      />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="text-[16px] font-medium text-[#0F172A] truncate">
                                        {email}
                                      </p>
                                      <p className="text-[12px] font-normal text-[#94A3B8] truncate mt-0.5">Invited Golfer</p>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-6 py-4">
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold uppercase bg-sky-50 text-sky-700">
                                    <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
                                    Ready to Send
                                  </span>
                                </td>
                                <td className="px-6 py-4 text-right">
                                  <button
                                    type="button"
                                    onClick={() => removeEmail(email)}
                                    disabled={isSubmittingInvite || isConcluded}
                                    className="px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 text-[14px] font-medium transition-colors cursor-pointer"
                                  >
                                    Remove
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="py-16 text-center">
                        <EmptyState
                          variant="minimal"
                          icon={Mail}
                          title="No Recipients in Queue"
                          description="Type an email address in the field above or paste a list of emails to send tournament invitations."
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-4 sm:p-5 border-t border-[#E1EFE5] bg-[#FAFCFB] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-[12px] text-[#64748B] font-normal">
                    Invited players will receive an email invitation containing tournament schedule, format, and personal join link.
                  </p>
                  {inviteEmails.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setInviteEmails([])}
                      disabled={isSubmittingInvite}
                      className="text-[14px] font-medium text-rose-600 hover:text-rose-700 transition-colors self-start sm:self-auto cursor-pointer"
                    >
                      Clear All
                    </button>
                  )}
                </div>
              </div>
            );
          })()}
    </>
  );
}
