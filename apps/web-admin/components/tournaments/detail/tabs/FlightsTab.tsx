"use client";

import React, { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users,
  Search,
  Plus,
  Edit2,
  MoreHorizontal,
  Lock,
  Unlock,
  Check,
  RotateCcw,
  Clock,
  X,
  Loader2,
  Sparkles,
  Send,
  ChevronDown,
  Mail,
  MonitorPlay,
  MessageCircle,
  Printer,
  Scissors,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import { Input, SearchableSelect } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  cn,
  formatWithCommas,
  getGolfCategory,
  formatTeeTime,
  formatTitleCase,
  formatPlayerName,
} from "@/lib/utils";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState } from "@/components/ui/empty-state";
import { PlayerActionDropdown } from "@/components/player-action-dropdown";
import { FloatingMenu } from "@/components/ui/floating-menu";
import {
  getGroupings,
  type GroupingItem,
  type GroupingPlayer,
} from "@/lib/api/tournaments";
import { toast } from "sonner";

function getInitials(name: string): string {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "GL";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function FlightsTab({ ctx }: { ctx: any }) {
  const {
    tournamentId,
    activeTab,
    isSuperAdmin,
    setUnlockDayTarget,
    selectedTournament,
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
    isCutRequiredForSelectedDay,
    dayTeeStartTimes,
    dayTeeIntervals,
    dayMaxPlayersPerGroup,
    updatingStartTime,
    handleUpdateDayStartTime,
    handleUpdateDayMaxPlayers,
  } = ctx;

  const [isEditingStartTime, setIsEditingStartTime] = useState(false);
  const [draftStartTime, setDraftStartTime] = useState("");
  const [draftInterval, setDraftInterval] = useState("10");
  const [flightSizeAnchorEl, setFlightSizeAnchorEl] = useState<HTMLElement | null>(null);
  const [slotFilter, setSlotFilter] = useState<"ALL" | "OPEN" | "FULL">("ALL");
  const [publishAnchorEl, setPublishAnchorEl] = useState<HTMLElement | null>(null);
  const [overflowAnchorEl, setOverflowAnchorEl] = useState<HTMLElement | null>(null);
  const [cardMenuAnchor, setCardMenuAnchor] = useState<{ el: HTMLElement; group: GroupingItem } | null>(null);

  const currentStartTime =
    dayTeeStartTimes?.[selectedDay] ?? (selectedTournament as any)?.teeStartTime ?? "08:00";
  const teeIntervalMinutes = Number(
    dayTeeIntervals?.[selectedDay] ?? (selectedTournament as any)?.teeIntervalMinutes ?? 10,
  );
  const capacity = Number(
    dayMaxPlayersPerGroup?.[selectedDay] ?? selectedTournament?.maxPlayersPerGroup ?? 4,
  );
  const totalDays = Math.max(1, Number(getTournamentDays?.() || 1));

  const formatStartTimeDisplay = (val: string) => {
    const clean = String(val || "08:00").trim();
    if (/am|pm/i.test(clean)) return clean;
    const [h, m] = clean.split(":").map(Number);
    if (isNaN(h) || isNaN(m)) return clean;
    return `${String(h % 12 || 12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
  };

  useEffect(() => {
    setIsEditingStartTime(false);
  }, [selectedDay]);

  const isCompletedOrganizer =
    (selectedTournament?.statusKey === "COMPLETED" ||
      (selectedTournament as any)?.status === "COMPLETED") &&
    !isSuperAdmin;
  const isDayLocked = Boolean(selectedTournament?.lockedGroupingsDays?.includes(selectedDay));
  const isDayReadOnly = isCompletedOrganizer || isDayLocked;

  const allGroups: GroupingItem[] = groupingsData?.groups || [];
  const allUnassigned: GroupingPlayer[] = groupingsData?.unassigned || [];

  const assignedCount = useMemo(
    () => allGroups.reduce((sum, g) => sum + (g.registrations?.length || 0), 0),
    [allGroups],
  );
  const totalPlayersCount = assignedCount + allUnassigned.length;
  const assignedPct =
    totalPlayersCount > 0 ? Math.min(100, Math.round((assignedCount / totalPlayersCount) * 100)) : 0;

  const openSlotsAcrossGroups = useMemo(
    () => allGroups.reduce((acc, g) => acc + Math.max(0, capacity - (g.registrations?.length || 0)), 0),
    [allGroups, capacity],
  );

  const filteredGroups = useMemo(() => {
    const query = String(debouncedGroupingsSearch || "").trim().toLowerCase();
    const tokens = query ? query.split(/[\s-]+/).filter(Boolean) : [];
    return [...allGroups].filter((group) => {
      const occ = group.registrations?.length || 0;
      if (slotFilter === "OPEN" && occ >= capacity) return false;
      if (slotFilter === "FULL" && occ < capacity) return false;
      if (tokens.length === 0) return true;
      const matchesGroupName = tokens.every((t) => group.name.toLowerCase().includes(t));
      const matchesPlayer = (group.registrations || []).some((p: any) => {
        const fields = [
          p.user?.firstName,
          p.user?.lastName,
          p.user?.email,
          `${p.user?.firstName || ""} ${p.user?.lastName || ""}`,
          `${p.user?.lastName || ""} ${p.user?.firstName || ""}`,
        ];
        return tokens.every((t) => fields.some((f) => f?.toLowerCase().includes(t)));
      });
      return matchesGroupName || matchesPlayer;
    });
  }, [allGroups, debouncedGroupingsSearch, slotFilter, capacity]);

  const filteredUnassigned = useMemo(() => {
    const query = String(debouncedGroupingsSearch || "").trim().toLowerCase();
    if (!query) return allUnassigned;
    const tokens = query.split(/[\s-]+/).filter(Boolean);
    return allUnassigned.filter((p: any) => {
      const fields = [
        p.user?.firstName,
        p.user?.lastName,
        p.user?.email,
        `${p.user?.firstName || ""} ${p.user?.lastName || ""}`,
        `${p.user?.lastName || ""} ${p.user?.firstName || ""}`,
      ];
      return tokens.every((t) => fields.some((f) => f?.toLowerCase().includes(t)));
    });
  }, [allUnassigned, debouncedGroupingsSearch]);

  const handleAddEmptyFlight = async () => {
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
  };

  const unassignedSelectOptions = useMemo(
    () =>
      allUnassigned.map((p: any) => {
        const name = `${p.user?.firstName || ""} ${p.user?.lastName || ""}`.trim() || "Golfer";
        const hcp =
          p.user?.handicap !== undefined && p.user?.handicap !== null
            ? Number(p.user.handicap).toFixed(1)
            : "0.0";
        const cat = getGolfCategory(p.user?.handicap, p.user) || "Cat 1";
        const gender = p.user?.gender ? p.user.gender.toUpperCase() : undefined;
        const photo =
          p.user?.profilePhoto ||
          `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(p.user?.email || p.id)}`;
        return {
          value: p.id,
          label: `${name} (HCP ${hcp} · ${cat})`,
          playerName: name,
          handicap: hcp,
          category: cat,
          gender,
          image: photo,
        };
      }),
    [allUnassigned],
  );

  if (activeTab !== "groupings") return null;

  return (
    <div className="space-y-4 animate-in fade-in duration-300 font-sans">
      {groupingsLoading ? (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-[#E1EFE5] p-4 flex items-center justify-between gap-4">
            <Skeleton className="h-10 w-80 rounded-xl" />
            <Skeleton className="h-10 w-72 rounded-xl" />
          </div>
          <div className="bg-white rounded-2xl border border-[#E1EFE5] p-5">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <Skeleton key={i} className="h-60 rounded-2xl" />
              ))}
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* 1. ORGANIZED TWO-ROW COMMAND BAR */}
          <div className="bg-white rounded-2xl border border-[#E1EFE5] shadow-xs px-5 py-4 relative">
            {/* Row 1: Day Switcher (Left) + Players Per Tee Flight & Start-Time/Interval (Extreme Right) */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center bg-[#F4F7F5] border border-[#E1EFE5] p-1 rounded-xl gap-1 overflow-x-auto max-w-full">
                {Array.from({ length: totalDays }, (_, i) => i + 1).map((d, idx) => {
                  const isActive = selectedDay === d;
                  const locked = Boolean(selectedTournament?.lockedGroupingsDays?.includes(d));
                  const dateLabel = getSelectedDayDateFormatted?.(d);
                  return (
                    <React.Fragment key={d}>
                      {idx > 0 && (
                        <span
                          aria-hidden="true"
                          className="w-px h-4 bg-[#CBD5E1]/80 shrink-0"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedDay(d)}
                        className={cn(
                          "px-3 py-1.5 rounded-lg text-[13.5px] transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap",
                          isActive
                            ? "bg-white text-[#009A60] font-semibold shadow-xs"
                            : "text-[#64748B] hover:text-[#0F172A] font-medium",
                        )}
                      >
                        {locked && <Lock className="w-3.5 h-3.5 text-[#94A3B8]" />}
                        <span>
                          Day {d}
                          {dateLabel ? ` · ${dateLabel}` : ""}
                        </span>
                      </button>
                    </React.Fragment>
                  );
                })}
              </div>

              {/* Extreme Right: Players Per Tee Flight + Start Time & Interval */}
              <div className="flex flex-wrap items-center gap-2.5 ml-auto">
                {/* Players Per Tee Flight Selector (Editable per Day!) */}
                <button
                  type="button"
                  disabled={isDayReadOnly}
                  onClick={(e) => {
                    if (isDayReadOnly) return;
                    setFlightSizeAnchorEl(e.currentTarget);
                  }}
                  title={`Change players per tee flight for Day ${selectedDay}`}
                  className={cn(
                    "h-10 px-3.5 rounded-xl bg-white border text-[13.5px] font-medium text-[#0F172A] inline-flex items-center gap-2 transition-colors whitespace-nowrap",
                    flightSizeAnchorEl
                      ? "border-[#009A60] ring-2 ring-[#009A60]/15 text-[#009A60]"
                      : "border-[#E1EFE5] hover:border-[#009A60]/50",
                    isDayReadOnly ? "opacity-75 cursor-default" : "cursor-pointer",
                  )}
                >
                  <Users className="w-4 h-4 text-[#009A60] shrink-0" />
                  <span className="tabular-nums">
                    {capacity} {capacity === 1 ? "Player" : "Players"} / Flight
                  </span>
                  {!isDayReadOnly && <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8]" />}
                </button>
                <FloatingMenu
                  open={flightSizeAnchorEl != null}
                  anchorEl={flightSizeAnchorEl}
                  onClose={() => setFlightSizeAnchorEl(null)}
                  placement="bottom-end"
                  className="w-56 bg-white rounded-2xl shadow-xl border border-[#E1EFE5] p-1.5 z-50"
                >
                  <div className="px-3 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#94A3B8]">
                    Day {selectedDay} · Players Per Flight
                  </div>
                  {[
                    { val: 1, label: "1 Ball (Single / Solo)" },
                    { val: 2, label: "2 Balls (Twosome)" },
                    { val: 3, label: "3 Balls (Threesome)" },
                    { val: 4, label: "4 Balls (Foursome)" },
                    { val: 5, label: "5 Balls (Fivesome)" },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => {
                        setFlightSizeAnchorEl(null);
                        handleUpdateDayMaxPlayers?.(opt.val);
                      }}
                      className={cn(
                        "w-full text-left px-3 py-2 rounded-xl text-[13px] flex items-center justify-between gap-2 cursor-pointer transition-colors",
                        capacity === opt.val
                          ? "bg-[#E8F5ED] text-[#009A60] font-semibold"
                          : "text-[#0F172A] hover:bg-[#F8FBF9] font-medium",
                      )}
                    >
                      <span>{opt.label}</span>
                      {capacity === opt.val && <Check className="w-3.5 h-3.5 text-[#009A60]" />}
                    </button>
                  ))}
                </FloatingMenu>

                {/* Start-Time & Interval Chip + Inline Popover */}
                <div className="relative">
                  <button
                    type="button"
                    disabled={isDayReadOnly}
                    onClick={() => {
                      if (isDayReadOnly) return;
                      setDraftStartTime(currentStartTime);
                      setDraftInterval(String(teeIntervalMinutes));
                      setIsEditingStartTime((v) => !v);
                    }}
                    className={cn(
                      "h-10 px-3.5 rounded-xl bg-white border text-[13.5px] font-medium text-[#0F172A] inline-flex items-center gap-2 transition-colors whitespace-nowrap",
                      isEditingStartTime
                        ? "border-[#009A60] ring-2 ring-[#009A60]/15"
                        : "border-[#E1EFE5] hover:border-[#009A60]/50",
                      isDayReadOnly ? "opacity-75 cursor-default" : "cursor-pointer",
                    )}
                  >
                    <Clock className="w-4 h-4 text-[#64748B] shrink-0" />
                    <span className="tabular-nums">
                      {formatStartTimeDisplay(currentStartTime)} · {teeIntervalMinutes}m interval
                    </span>
                    {!isDayReadOnly && <Edit2 className="w-3.5 h-3.5 text-[#94A3B8]" />}
                  </button>

                  {isEditingStartTime && !isDayReadOnly && (
                    <div className="absolute right-0 top-12 z-40 w-80 rounded-2xl bg-white border border-[#E1EFE5] shadow-xl p-4 space-y-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-[14px] font-semibold text-[#0F172A]">
                            Day {selectedDay} Tee Schedule
                          </h4>
                          <p className="text-[12px] text-[#64748B] mt-0.5">
                            Set first tee-off time and spacing between flights.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setIsEditingStartTime(false)}
                          className="p-1 rounded-lg text-[#94A3B8] hover:text-[#0F172A] hover:bg-slate-100 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-medium uppercase tracking-wider text-[#64748B] mb-1">
                            Start Time
                          </label>
                          <div className="h-10 rounded-xl border border-[#E1EFE5] bg-[#FAFCFB] px-2.5 flex items-center gap-1.5 focus-within:border-[#009A60]">
                            <Clock className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                            <input
                              type="time"
                              value={draftStartTime}
                              onChange={(e) => setDraftStartTime(e.target.value)}
                              aria-label={`Day ${selectedDay} start time`}
                              className="w-full bg-transparent text-[13.5px] font-semibold text-[#0F172A] focus:outline-none tabular-nums"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium uppercase tracking-wider text-[#64748B] mb-1">
                            Interval (min)
                          </label>
                          <div className="h-10 rounded-xl border border-[#E1EFE5] bg-[#FAFCFB] px-2.5 flex items-center focus-within:border-[#009A60]">
                            <input
                              type="number"
                              min={1}
                              max={60}
                              value={draftInterval}
                              onChange={(e) => setDraftInterval(e.target.value)}
                              aria-label={`Day ${selectedDay} tee interval minutes`}
                              className="w-full bg-transparent text-[13.5px] font-semibold text-[#0F172A] focus:outline-none tabular-nums"
                            />
                          </div>
                        </div>
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={updatingStartTime || !draftStartTime}
                          onClick={async () => {
                            await handleUpdateDayStartTime?.(
                              draftStartTime,
                              Number(draftInterval) || teeIntervalMinutes,
                            );
                            setIsEditingStartTime(false);
                          }}
                          className="h-9 px-4 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          {updatingStartTime ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <span>Save Schedule</span>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Row 2: Action Buttons Starting from Left with Proper Spacing & Divider */}
            <div className="mt-4 pt-4 border-t border-[#E1EFE5]/80 flex flex-wrap items-center justify-start gap-2.5">
              {!isCompletedOrganizer && (
                <>
                  <button
                    type="button"
                    disabled={
                      isCutRequiredForSelectedDay ||
                      isDayLocked ||
                      groupingsGenerating ||
                      !allUnassigned.length
                    }
                    onClick={() => setIsGroupingRulesModalOpen(true)}
                    className="h-10 px-4 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-semibold inline-flex items-center gap-2 shadow-sm shadow-[#009A60]/20 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    {groupingsGenerating && !isManualGenerating ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                    <span>Auto-Assign Flights</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleAddEmptyFlight}
                    disabled={
                      isCutRequiredForSelectedDay ||
                      isDayLocked ||
                      groupingsGenerating ||
                      isCheckingPreviousDay ||
                      !allUnassigned.length ||
                      allUnassigned.length <= openSlotsAcrossGroups
                    }
                    className="h-10 px-3.5 rounded-xl bg-white border border-[#E1EFE5] hover:bg-[#F8FBF9] text-[#0F172A] text-[14px] font-medium inline-flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    {isManualGenerating || isCheckingPreviousDay ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[#009A60]" />
                    ) : (
                      <Plus className="w-4 h-4 text-[#009A60]" />
                    )}
                    <span>Create Empty Flights</span>
                  </button>
                </>
              )}

              {/* Publish & TV Dropdown */}
              <button
                type="button"
                onClick={(e) => setPublishAnchorEl(e.currentTarget)}
                className={cn(
                  "h-10 px-3.5 rounded-xl bg-white border text-[14px] font-medium text-[#0F172A] inline-flex items-center gap-2 shadow-2xs transition-colors cursor-pointer whitespace-nowrap",
                  publishAnchorEl
                    ? "border-[#009A60] text-[#009A60]"
                    : "border-[#E1EFE5] hover:bg-[#F8FBF9]",
                )}
              >
                <Send className="w-3.5 h-3.5 text-[#0F172A]" />
                <span>Publish &amp; TV</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
              </button>
              <FloatingMenu
                open={publishAnchorEl != null}
                anchorEl={publishAnchorEl}
                onClose={() => setPublishAnchorEl(null)}
                placement="bottom-end"
                className="w-56 bg-white rounded-2xl shadow-xl border border-[#E1EFE5] p-1.5 z-50"
              >
                <button
                  type="button"
                  onClick={() => {
                    setPublishAnchorEl(null);
                    handlePublishGroupingsEmail?.();
                  }}
                  disabled={!allGroups.length}
                  className="w-full text-left px-3 py-2.5 rounded-xl text-[13px] font-medium text-[#0F172A] hover:bg-[#F5FAF6] hover:text-[#009A60] flex items-center gap-2.5 cursor-pointer disabled:opacity-40"
                >
                  <Mail className="w-4 h-4 text-[#64748B]" />
                  <span>Publish via Email</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPublishAnchorEl(null);
                    handlePublishGroupingsWhatsApp?.();
                  }}
                  disabled={!allGroups.length}
                  className="w-full text-left px-3 py-2.5 rounded-xl text-[13px] font-medium text-[#0F172A] hover:bg-[#F5FAF6] hover:text-[#009A60] flex items-center gap-2.5 cursor-pointer disabled:opacity-40"
                >
                  <MessageCircle className="w-4 h-4 text-[#009A60]" />
                  <span>Share to WhatsApp</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPublishAnchorEl(null);
                    window.open(
                      `/tv/tournaments/${tournamentId}?day=${selectedDay}`,
                      "_blank",
                      "noopener,noreferrer",
                    );
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl text-[13px] font-medium text-[#0F172A] hover:bg-[#F5FAF6] hover:text-[#009A60] flex items-center gap-2.5 cursor-pointer"
                >
                  <MonitorPlay className="w-4 h-4 text-[#64748B]" />
                  <span>Open TV Tee-Off Display</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPublishAnchorEl(null);
                    window.print();
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl text-[13px] font-medium text-[#0F172A] hover:bg-[#F5FAF6] hover:text-[#009A60] flex items-center gap-2.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-[#64748B]" />
                  <span>Print / Export Tee Sheet (PDF)</span>
                </button>
              </FloatingMenu>

              {/* ⋯ Overflow Menu (Reset All Flights + Super Admin Unlock Day) */}
              {!isCompletedOrganizer && (
                <>
                  <button
                    type="button"
                    aria-label="More flight actions"
                    onClick={(e) => setOverflowAnchorEl(e.currentTarget)}
                    className={cn(
                      "h-10 px-3.5 rounded-xl bg-white border inline-flex items-center justify-center gap-2 text-[14px] font-medium text-[#0F172A] shadow-2xs transition-colors cursor-pointer whitespace-nowrap",
                      overflowAnchorEl
                        ? "border-[#009A60] text-[#009A60]"
                        : "border-[#E1EFE5] hover:bg-[#F8FBF9]",
                    )}
                  >
                    <MoreHorizontal className="w-4 h-4 text-[#64748B]" />
                    <span>More</span>
                  </button>
                  <FloatingMenu
                    open={overflowAnchorEl != null}
                    anchorEl={overflowAnchorEl}
                    onClose={() => setOverflowAnchorEl(null)}
                    placement="bottom-end"
                    className="w-60 bg-white rounded-2xl shadow-xl border border-[#E1EFE5] p-1.5 z-50"
                  >
                    <button
                      type="button"
                      disabled={isDayLocked || !allGroups.length}
                      onClick={() => {
                        setOverflowAnchorEl(null);
                        handleClearGroupings();
                      }}
                      className="w-full text-left px-3 py-2.5 rounded-xl text-[13px] font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <RotateCcw className="w-4 h-4 shrink-0" />
                      <span>Reset All Flights</span>
                    </button>
                    {isSuperAdmin && isDayLocked && (
                      <button
                        type="button"
                        onClick={() => {
                          setOverflowAnchorEl(null);
                          setUnlockDayTarget?.(selectedDay);
                        }}
                        className="w-full text-left px-3 py-2.5 rounded-xl text-[13px] font-medium text-[#0F172A] hover:bg-[#F5FAF6] flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <Unlock className="w-4 h-4 text-[#64748B]" />
                          <span>Unlock Day {selectedDay}</span>
                        </span>
                        <span className="text-[9.5px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                          SUPER ADMIN
                        </span>
                      </button>
                    )}
                  </FloatingMenu>
                </>
              )}
            </div>
          </div>

          {/* 2. CONTEXTUAL ALERTS (Only when Cut Pending or Day Locked) */}
          {!isCompletedOrganizer && isCutRequiredForSelectedDay && (
            <div className="rounded-2xl bg-[#FFF1F2] border border-[#FECDD3] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-white border border-[#FECDD3] flex items-center justify-center text-rose-600 shrink-0 shadow-2xs">
                  <Scissors className="w-4 h-4" />
                </div>
                <p className="text-[14px] font-semibold text-[#BE123C]">
                  Round {selectedTournament?.cutAfterRound} cut is pending. Apply it before
                  publishing Day {selectedDay} tee sheets.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCutModal(true)}
                disabled={applyingCut}
                className="h-9 px-4 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer shrink-0 disabled:opacity-50"
              >
                {applyingCut ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <>
                    <span>Apply Round {selectedTournament?.cutAfterRound} Cut-Off</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          )}

          {isDayLocked && (
            <div className="rounded-2xl bg-amber-50/80 border border-amber-200 px-4 py-2.5 flex items-center justify-between gap-3 text-amber-900">
              <div className="flex items-center gap-2.5 text-[13.5px] font-medium">
                <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Day {selectedDay} is locked — pairings are read-only.</span>
              </div>
              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => setUnlockDayTarget?.(selectedDay)}
                  className="text-[12.5px] font-semibold text-amber-800 hover:text-amber-950 underline underline-offset-2 cursor-pointer"
                >
                  Unlock Day
                </button>
              )}
            </div>
          )}

          {/* 3. MAIN WORKSPACE CARD (Filter & Progress Bar + 3-Col Flight Grid / Unassigned Table) */}
          <div className="bg-white rounded-2xl border border-[#E1EFE5] shadow-xs overflow-hidden">
            {/* Slim Filter & Progress Sub-Toolbar */}
            <div className="px-4 sm:px-5 py-3.5 border-b border-[#E1EFE5] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              {/* Left: Flights / Unassigned Switcher + Assigned Progress Meter */}
              <div className="flex flex-wrap items-center gap-4">
                <div className="inline-flex items-center bg-[#F4F7F5] border border-[#E1EFE5] p-1 rounded-xl gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setGroupingsSubTab("grouped");
                      setGroupsPage(1);
                    }}
                    className={cn(
                      "px-3.5 py-1.5 rounded-lg text-[13.5px] transition-all cursor-pointer whitespace-nowrap",
                      groupingsSubTab === "grouped"
                        ? "bg-white text-[#009A60] font-semibold shadow-xs"
                        : "text-[#64748B] hover:text-[#0F172A] font-medium",
                    )}
                  >
                    Flights ({allGroups.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGroupingsSubTab("unassigned");
                      setUnassignedPage(1);
                    }}
                    className={cn(
                      "px-3.5 py-1.5 rounded-lg text-[13.5px] transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap",
                      groupingsSubTab === "unassigned"
                        ? "bg-white text-[#009A60] font-semibold shadow-xs"
                        : "text-[#64748B] hover:text-[#0F172A] font-medium",
                    )}
                  >
                    <span>Unassigned ({allUnassigned.length})</span>
                    {allUnassigned.length > 0 && (
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                    )}
                  </button>
                </div>

                {/* Progress Meter */}
                <div className="flex items-center gap-2.5">
                  <span className="text-[13px] text-[#64748B] tabular-nums whitespace-nowrap">
                    <strong className="font-semibold text-[#0F172A]">{assignedCount}</strong> /{" "}
                    {totalPlayersCount} players assigned
                  </span>
                  <div className="w-24 h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden shrink-0">
                    <div
                      className="h-full rounded-full bg-[#009A60] transition-all duration-300"
                      style={{ width: `${assignedPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Right: Search + Slot Filter (All Flights | Has Open Slots | Full) */}
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 sm:w-56">
                  <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    placeholder="Search player or flight..."
                    value={groupingsSearch}
                    onChange={(e) => {
                      setGroupingsSearch(e.target.value);
                      setGroupsPage(1);
                      setUnassignedPage(1);
                    }}
                    className="w-full pl-9 pr-3.5 h-9 rounded-xl border border-[#E1EFE5] bg-white text-[14px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/10 outline-none transition-all"
                  />
                </div>

                {groupingsSubTab === "grouped" && (
                  <div className="inline-flex items-center bg-[#F4F7F5] border border-[#E1EFE5] p-1 rounded-xl gap-0.5">
                    {(
                      [
                        { id: "ALL", label: "All Flights" },
                        { id: "OPEN", label: "Has Open Slots" },
                        { id: "FULL", label: "Full" },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          setSlotFilter(f.id);
                          setGroupsPage(1);
                        }}
                        className={cn(
                          "px-2.5 py-1 rounded-lg text-[12.5px] transition-all cursor-pointer whitespace-nowrap",
                          slotFilter === f.id
                            ? "bg-white text-[#009A60] font-semibold shadow-2xs"
                            : "text-[#64748B] hover:text-[#0F172A] font-medium",
                        )}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Content Area */}
            <AnimatePresence mode="wait">
              {groupingsSubTab === "grouped" ? (
                <motion.div
                  key="grouped"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="p-4 sm:p-5"
                >
                  {filteredGroups.length === 0 ? (
                    <EmptyState
                      icon={Users}
                      title={allGroups.length === 0 ? "No Flights Assigned Yet" : "No Matching Flights"}
                      description={
                        allGroups.length === 0
                          ? `Use Auto-Assign Flights or Create Empty Flights to start grouping players for Day ${selectedDay}.`
                          : "Try adjusting your search or slot filter."
                      }
                    />
                  ) : (
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                        {filteredGroups
                          .slice((groupsPage - 1) * groupsPerPage, groupsPage * groupsPerPage)
                          .map((group) => {
                            const occupancy = group.registrations?.length || 0;
                            const isFull = occupancy >= capacity;
                            const teeTimeLabel = group.startTime
                              ? formatTeeTime(group.startTime)
                              : "TBD";

                            return (
                              <div
                                key={group.id}
                                className="bg-white rounded-2xl border border-[#E1EFE5] hover:border-[#009A60]/40 transition-all shadow-2xs flex flex-col overflow-visible"
                              >
                                {/* Airy Light Header (#F8FAFC) + Dark #0F172A Tee-Time Pill */}
                                <div className="px-4 py-3 bg-[#F8FAFC] border-b border-[#E1EFE5]/80 rounded-t-2xl flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-3 min-w-0">
                                    <span className="px-2.5 py-1 rounded-lg bg-[#0F172A] text-white text-[12.5px] font-bold tabular-nums shrink-0">
                                      {teeTimeLabel}
                                    </span>
                                    <div className="min-w-0">
                                      {editingGroupNameId === group.id && !isDayReadOnly ? (
                                        <Input
                                          autoFocus
                                          value={editingGroupNameValue}
                                          onChange={(e) => setEditingGroupNameValue(e.target.value)}
                                          onBlur={() =>
                                            handleUpdateGroupDetails(group.id, {
                                              name: editingGroupNameValue,
                                            })
                                          }
                                          onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                              handleUpdateGroupDetails(group.id, {
                                                name: editingGroupNameValue,
                                              });
                                            }
                                          }}
                                          className="h-7 py-0 px-2 text-[13.5px] font-semibold rounded-md border-[#009A60] w-32 bg-white text-[#0F172A]"
                                        />
                                      ) : (
                                        <h3
                                          onClick={() => {
                                            if (isDayReadOnly) return;
                                            setEditingGroupNameId(group.id);
                                            setEditingGroupNameValue(group.name);
                                          }}
                                          className={cn(
                                            "text-[14px] font-bold text-[#0F172A] truncate leading-tight",
                                            !isDayReadOnly && "cursor-pointer hover:text-[#009A60]",
                                          )}
                                        >
                                          {group.name}
                                        </h3>
                                      )}
                                      <p className="text-[11.5px] text-[#64748B] mt-0.5">
                                        {selectedTournament?.startType === "SHOTGUN"
                                          ? "Shotgun"
                                          : "Hole 1"}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <span
                                      className={cn(
                                        "px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tabular-nums",
                                        isFull
                                          ? "bg-[#F1F5F9] text-[#64748B]"
                                          : "bg-[#E8F5ED] text-[#009A60]",
                                      )}
                                    >
                                      {occupancy} / {capacity}
                                      {isFull ? " FULL" : ""}
                                    </span>
                                    {!isDayReadOnly && (
                                      <button
                                        type="button"
                                        aria-label="Flight options"
                                        onClick={(e) =>
                                          setCardMenuAnchor({ el: e.currentTarget, group })
                                        }
                                        className="w-7 h-7 rounded-lg bg-white border border-[#E1EFE5] hover:border-[#009A60]/40 text-[#64748B] hover:text-[#0F172A] flex items-center justify-center cursor-pointer"
                                      >
                                        <MoreHorizontal className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>

                                {/* Player Rows */}
                                <div className="divide-y divide-[#F1F5F9] flex-1">
                                  {(group.registrations || []).map((player: GroupingPlayer) => {
                                    const pName =
                                      formatPlayerName(
                                        `${player.user?.firstName || ""} ${player.user?.lastName || ""}`.trim(),
                                        player.user as any,
                                      ) || "Golfer";
                                    const hcpStr =
                                      player.user?.handicap !== undefined &&
                                      player.user?.handicap !== null
                                        ? Number(player.user.handicap).toFixed(1)
                                        : "0.0";
                                    const catStr =
                                      (player.user?.handicap ?? 0) === 0
                                        ? "Scratch"
                                        : getGolfCategory(player.user?.handicap, player.user) ||
                                          "Cat 1";

                                    return (
                                      <div
                                        key={player.id}
                                        className="px-4 py-2.5 flex items-center justify-between gap-2 hover:bg-[#F8FBF9] transition-colors group/row"
                                      >
                                        <div className="flex items-center gap-3 min-w-0">
                                          {player.user?.profilePhoto ? (
                                            <img
                                              src={player.user.profilePhoto}
                                              alt=""
                                              className="w-8 h-8 rounded-full object-cover border border-[#E1EFE5] shrink-0"
                                            />
                                          ) : (
                                            <div className="w-8 h-8 rounded-full bg-[#E8F5ED] text-[#009A60] text-[11px] font-bold flex items-center justify-center shrink-0">
                                              {getInitials(pName)}
                                            </div>
                                          )}
                                          <div className="min-w-0">
                                            <p className="text-[13.5px] font-semibold text-[#0F172A] truncate leading-snug">
                                              {pName}
                                            </p>
                                            <p className="text-[11.5px] text-[#64748B] truncate">
                                              HCP {hcpStr} · {catStr}
                                            </p>
                                          </div>
                                        </div>

                                        {!isDayReadOnly && (
                                          <div className="shrink-0">
                                            <PlayerActionDropdown
                                              player={player}
                                              group={group}
                                              groupingsData={groupingsData}
                                              disabled={isDayReadOnly}
                                              onMovePlayer={handleMovePlayer}
                                              capacity={capacity}
                                            />
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}

                                  {/* Open Slots (Dashed Inline Assign Button) */}
                                  {Array.from({ length: Math.max(0, capacity - occupancy) }).map(
                                    (_, i) => (
                                      <div key={`open-${i}`} className="px-3 py-2">
                                        {isDayReadOnly ? (
                                          <div className="h-9 rounded-xl border border-dashed border-[#E2E8F0] px-3 flex items-center text-[12px] text-[#94A3B8] italic">
                                            {isCompletedOrganizer
                                              ? "Open slot"
                                              : "Open slot (Locked)"}
                                          </div>
                                        ) : (
                                          <SearchableSelect
                                            value=""
                                            onValueChange={(playerId) => {
                                              if (playerId) handleMovePlayer(playerId, group.id);
                                            }}
                                            disabled={isDayLocked}
                                            placeholder="+ Assign player to slot"
                                            searchPlaceholder="Search unassigned players..."
                                            emptyMessage="No unassigned players available"
                                            options={unassignedSelectOptions}
                                            placeholderClassName="text-[#64748B] font-medium text-[12.5px]"
                                            triggerClassName="h-9 rounded-xl border border-dashed border-[#CBD5E1] hover:border-[#009A60] bg-white hover:bg-[#F5FAF6] text-[12.5px] text-[#64748B] hover:text-[#009A60] shadow-none transition-colors"
                                            className="w-full"
                                          />
                                        )}
                                      </div>
                                    ),
                                  )}
                                </div>
                              </div>
                            );
                          })}
                      </div>

                      {/* Card Context Menu */}
                      <FloatingMenu
                        open={cardMenuAnchor != null}
                        anchorEl={cardMenuAnchor?.el ?? null}
                        onClose={() => setCardMenuAnchor(null)}
                        placement="bottom-end"
                        className="w-44 bg-white rounded-2xl shadow-xl border border-[#E1EFE5] p-1.5 z-50"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (cardMenuAnchor?.group) {
                              setEditingGroupNameId(cardMenuAnchor.group.id);
                              setEditingGroupNameValue(cardMenuAnchor.group.name);
                            }
                            setCardMenuAnchor(null);
                          }}
                          className="w-full text-left px-3 py-2 rounded-xl text-[13px] font-medium text-[#0F172A] hover:bg-[#F5FAF6] hover:text-[#009A60] flex items-center gap-2 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Rename Flight</span>
                        </button>
                      </FloatingMenu>

                      {/* Pagination Footer */}
                      {filteredGroups.length > groupsPerPage && (
                        <div className="-mx-4 sm:-mx-5 -mb-4 sm:-mb-5 mt-5 px-6 py-4 border-t border-[#E1EFE5] bg-[#FAFCFB] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <p className="text-[12px] text-[#64748B]">
                            Showing{" "}
                            <span className="font-semibold text-[#0F172A]">
                              {(groupsPage - 1) * groupsPerPage + 1}–
                              {Math.min(groupsPage * groupsPerPage, filteredGroups.length)}
                            </span>{" "}
                            of{" "}
                            <span className="font-semibold text-[#0F172A]">
                              {formatWithCommas(filteredGroups.length)}
                            </span>{" "}
                            flights
                          </p>
                          <Pagination
                            currentPage={groupsPage}
                            totalPages={Math.max(1, Math.ceil(filteredGroups.length / groupsPerPage))}
                            onPageChange={setGroupsPage}
                          />
                        </div>
                      )}
                    </>
                  )}
                </motion.div>
              ) : (
                /* UNASSIGNED TAB TABLE VIEW (UX Pilot Exact Layout + Empty State) */
                <motion.div
                  key="unassigned"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                >
                  {allUnassigned.length === 0 ? (
                    <div className="py-16 px-6 text-center flex flex-col items-center">
                      <div className="w-14 h-14 rounded-2xl bg-[#E8F5ED] border border-[#C6E4D1] flex items-center justify-center text-[#009A60] mb-3.5">
                        <CheckCircle2 className="w-7 h-7" />
                      </div>
                      <h4 className="text-[16px] font-semibold text-[#0F172A]">
                        Every player has a flight
                      </h4>
                      <p className="text-[13.5px] text-[#64748B] mt-1">
                        New registrations will appear here.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse min-w-[680px]">
                          <thead>
                            <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5] text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em]">
                              <th className="px-6 py-3.5">Player</th>
                              <th className="px-4 py-3.5">Division · Category</th>
                              <th className="px-4 py-3.5 text-center">HCP</th>
                              <th className="px-4 py-3.5">Gender</th>
                              {!isDayReadOnly && (
                                <th className="px-6 py-3.5 text-right">Assign to Flight</th>
                              )}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E1EFE5]/60">
                            {filteredUnassigned
                              .slice(
                                (unassignedPage - 1) * unassignedPerPage,
                                unassignedPage * unassignedPerPage,
                              )
                              .map((player: GroupingPlayer) => {
                                const pName =
                                  formatPlayerName(
                                    `${player.user?.firstName || ""} ${player.user?.lastName || ""}`.trim(),
                                    player.user as any,
                                  ) || "Golfer";
                                const cat =
                                  (player.user?.handicap ?? 0) === 0
                                    ? "Scratch"
                                    : getGolfCategory(player.user?.handicap, player.user) || "Cat 1";
                                return (
                                  <tr
                                    key={player.id}
                                    className="hover:bg-[#F8FBF9] transition-colors"
                                  >
                                    <td className="px-6 py-3.5">
                                      <div className="flex items-center gap-3">
                                        {player.user?.profilePhoto ? (
                                          <img
                                            src={player.user.profilePhoto}
                                            alt=""
                                            className="w-9 h-9 rounded-full object-cover border border-[#E1EFE5] shrink-0"
                                          />
                                        ) : (
                                          <div className="w-9 h-9 rounded-full bg-[#E8F5ED] text-[#009A60] text-[12px] font-bold flex items-center justify-center shrink-0">
                                            {getInitials(pName)}
                                          </div>
                                        )}
                                        <div className="min-w-0">
                                          <p className="text-[15px] font-medium text-[#0F172A] truncate">
                                            {pName}
                                          </p>
                                          <p className="text-[12px] text-[#94A3B8] truncate">
                                            {player.user?.email}
                                          </p>
                                        </div>
                                      </div>
                                    </td>
                                    <td className="px-4 py-3.5 text-[13.5px] text-[#475569]">
                                      {cat}
                                    </td>
                                    <td className="px-4 py-3.5 text-center text-[14.5px] font-semibold text-[#0F172A] tabular-nums">
                                      {player.user?.handicap !== undefined &&
                                      player.user?.handicap !== null
                                        ? Number(player.user.handicap).toFixed(1)
                                        : "0.0"}
                                    </td>
                                    <td className="px-4 py-3.5 text-[13.5px] text-[#475569]">
                                      {player.user?.gender
                                        ? formatTitleCase(player.user.gender)
                                        : "—"}
                                    </td>
                                    {!isDayReadOnly && (
                                      <td className="px-6 py-3.5 text-right">
                                        <div className="flex justify-end">
                                          <PlayerActionDropdown
                                            player={player}
                                            groupingsData={groupingsData}
                                            disabled={isDayReadOnly || !allGroups.length}
                                            onMovePlayer={handleMovePlayer}
                                            variant="assign"
                                            capacity={capacity}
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

                      {filteredUnassigned.length > unassignedPerPage && (
                        <div className="px-6 py-4 border-t border-[#E1EFE5] bg-[#FAFCFB] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <p className="text-[12px] text-[#64748B]">
                            Showing{" "}
                            <span className="font-semibold text-[#0F172A]">
                              {(unassignedPage - 1) * unassignedPerPage + 1}–
                              {Math.min(
                                unassignedPage * unassignedPerPage,
                                filteredUnassigned.length,
                              )}
                            </span>{" "}
                            of{" "}
                            <span className="font-semibold text-[#0F172A]">
                              {formatWithCommas(filteredUnassigned.length)}
                            </span>{" "}
                            players
                          </p>
                          <Pagination
                            currentPage={unassignedPage}
                            totalPages={Math.max(
                              1,
                              Math.ceil(filteredUnassigned.length / unassignedPerPage),
                            )}
                            onPageChange={setUnassignedPage}
                          />
                        </div>
                      )}
                    </>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </>
      )}
    </div>
  );
}
