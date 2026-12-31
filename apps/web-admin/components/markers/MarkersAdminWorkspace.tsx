"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Printer,
  Plus,
  Sparkles,
  QrCode,
  UserCheck,
  CheckCircle2,
  Search,
  Loader2,
  MessageCircle,
  Eye,
  RefreshCcw,
  Phone,
  Mail,
  X,
  ClipboardCheck,
  AlertTriangle,
  Users,
  Trash2,
} from "lucide-react";
import {
  addClubMarker,
  assignRegisteredMarker,
  autoGenerateMissingMarkerCodes,
  getGroupings,
  getMarkerDirectory,
  getTournaments,
  removeClubMarker,
  type GroupingData,
  type GroupingItem,
  type MarkerDirectoryItem,
  type Tournament,
} from "@/lib/api/tournaments";
import {
  FlightMarkerModal,
  printMarkerQrCards,
} from "@/components/tournaments/detail/FlightMarkerModal";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { cn, formatPlayerName, formatTeeTime } from "@/lib/utils";
import { toast } from "sonner";

type MainSubTab = "assignments" | "monitor" | "directory";
type AssignmentFilter = "ALL" | "UNASSIGNED" | "ASSIGNED" | "IN_PLAY" | "ATTESTED";

function getInitials(name: string): string {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "MK";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getTournamentDayCount(t: Tournament | null): number {
  if (!t?.startDate) return 1;
  const start = new Date(t.startDate);
  const end = t.endDate ? new Date(t.endDate) : start;
  const diffDays = Math.round(
    (new Date(end.getFullYear(), end.getMonth(), end.getDate()).getTime() -
      new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime()) /
      86400000,
  );
  return Math.max(1, Math.min(7, diffDays + 1));
}

function formatDayShortDate(t: Tournament | null, dayNum: number): string {
  if (!t?.startDate) return "";
  const d = new Date(t.startDate);
  d.setDate(d.getDate() + (dayNum - 1));
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatRelativeSync(iso?: string | null): { text: string; stale: boolean } {
  if (!iso) return { text: "Not started", stale: false };
  const diffMin = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 1) return { text: "Just now", stale: false };
  if (diffMin < 60) return { text: `${diffMin}m ago`, stale: diffMin >= 25 };
  const hrs = Math.floor(diffMin / 60);
  return { text: `${hrs}h ago`, stale: true };
}

function normalizeFlightStatus(g: GroupingItem): "ATTESTED" | "IN_PLAY" | "ASSIGNED" | "UNASSIGNED" {
  const st = String(g.markerStatus || "UNASSIGNED").toUpperCase();
  if (st === "ATTESTED") return "ATTESTED";
  if (st === "ACTIVE") return "IN_PLAY";
  if (st === "ASSIGNED" || g.markerUserId || g.markerName) return "ASSIGNED";
  return "UNASSIGNED";
}

export function MarkersAdminWorkspace({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const router = useRouter();
  const routePrefix = isSuperAdmin ? "/super-admin" : "/organizer-admin";

  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [loadingTournaments, setLoadingTournaments] = useState(true);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string>("");
  const [selectedDay, setSelectedDay] = useState<number>(1);

  const [groupingsData, setGroupingsData] = useState<GroupingData | null>(null);
  const [loadingGroupings, setLoadingGroupings] = useState(false);

  const [activeSubTab, setActiveSubTab] = useState<MainSubTab>("assignments");
  const [statusFilter, setStatusFilter] = useState<AssignmentFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [generatingCodes, setGeneratingCodes] = useState(false);

  // Directory state
  const [directory, setDirectory] = useState<MarkerDirectoryItem[]>([]);
  const [loadingDirectory, setLoadingDirectory] = useState(false);

  // Modals
  const [markerModalState, setMarkerModalState] = useState<{
    group: GroupingItem;
    tab: "code" | "assign";
  } | null>(null);
  const [showAddMarkerModal, setShowAddMarkerModal] = useState(false);
  const [newMarkerForm, setNewMarkerForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
  });
  const [savingNewMarker, setSavingNewMarker] = useState(false);
  const [assignFromDirTarget, setAssignFromDirTarget] = useState<MarkerDirectoryItem | null>(null);
  const [assigningDirFlightId, setAssigningDirFlightId] = useState<string>("");

  const selectedTournament = useMemo(
    () => tournaments.find((t) => t.id === selectedTournamentId) || null,
    [tournaments, selectedTournamentId],
  );

  // Load tournaments on mount
  useEffect(() => {
    let active = true;
    setLoadingTournaments(true);
    getTournaments()
      .then((list) => {
        if (!active) return;
        const sorted = [...(list || [])].sort((a, b) => {
          const rank = (s: string) =>
            s === "ONGOING" ? 0 : s === "REGISTRATION_OPEN" ? 1 : s === "DRAFT" ? 2 : 3;
          return rank(a.status) - rank(b.status);
        });
        setTournaments(sorted);
        if (sorted.length > 0) {
          setSelectedTournamentId(sorted[0].id);
        }
      })
      .catch(() => {
        if (active) setTournaments([]);
      })
      .finally(() => {
        if (active) setLoadingTournaments(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load groupings when tournament or day changes
  const refreshGroupings = async (tid = selectedTournamentId, day = selectedDay) => {
    if (!tid) {
      setGroupingsData(null);
      return;
    }
    setLoadingGroupings(true);
    try {
      const data = await getGroupings(tid, day);
      setGroupingsData(data);
    } catch {
      setGroupingsData({ groups: [], unassigned: [] });
    } finally {
      setLoadingGroupings(false);
    }
  };

  useEffect(() => {
    if (!selectedTournamentId) return;
    void refreshGroupings(selectedTournamentId, selectedDay);
  }, [selectedTournamentId, selectedDay]);

  // Load Marker Directory
  const refreshDirectory = async (q = searchQuery) => {
    setLoadingDirectory(true);
    try {
      const list = await getMarkerDirectory(q, selectedTournament?.clubId);
      setDirectory(list);
    } catch {
      setDirectory([]);
    } finally {
      setLoadingDirectory(false);
    }
  };

  useEffect(() => {
    if (activeSubTab !== "directory") return;
    const timer = setTimeout(() => {
      void refreshDirectory(searchQuery);
    }, 180);
    return () => clearTimeout(timer);
  }, [activeSubTab, searchQuery, selectedTournament?.clubId]);

  const allGroups: GroupingItem[] = groupingsData?.groups || [];
  const totalDays = getTournamentDayCount(selectedTournament);

  // KPI Metrics
  const metrics = useMemo(() => {
    const total = allGroups.length;
    let assigned = 0;
    let inPlay = 0;
    let attested = 0;
    let unassigned = 0;
    const activeHoles: number[] = [];

    for (const g of allGroups) {
      const st = normalizeFlightStatus(g);
      if (st === "ATTESTED") {
        attested++;
        assigned++;
      } else if (st === "IN_PLAY") {
        inPlay++;
        assigned++;
        if (g.currentHole) activeHoles.push(g.currentHole);
      } else if (st === "ASSIGNED") {
        assigned++;
      } else {
        unassigned++;
      }
    }

    const minHole = activeHoles.length ? Math.min(...activeHoles) : null;
    const maxHole = activeHoles.length ? Math.max(...activeHoles) : null;

    return {
      total,
      assigned,
      inPlay,
      attested,
      unassigned,
      assignedPct: total > 0 ? Math.round((assigned / total) * 100) : 0,
      attestedPct: total > 0 ? Math.round((attested / total) * 100) : 0,
      holeRangeLabel:
        minHole && maxHole
          ? minHole === maxHole
            ? `Hole ${minHole}`
            : `Holes ${minHole}–${maxHole}`
          : "Ready at tee",
    };
  }, [allGroups]);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allGroups.filter((g) => {
      const st = normalizeFlightStatus(g);
      if (statusFilter !== "ALL" && st !== statusFilter) return false;
      if (!q) return true;
      const hay = [
        g.name,
        g.markerName,
        g.markerCode,
        ...(g.registrations || []).map(
          (r) => `${r.user?.firstName || ""} ${r.user?.lastName || ""} ${r.user?.email || ""}`,
        ),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [allGroups, statusFilter, searchQuery]);

  const monitorRows = useMemo(() => {
    return filteredGroups.filter((g) => normalizeFlightStatus(g) !== "UNASSIGNED");
  }, [filteredGroups]);

  const handleAutoGenerateMissingCodes = async () => {
    if (!selectedTournamentId) return;
    setGeneratingCodes(true);
    try {
      const res = await autoGenerateMissingMarkerCodes(selectedTournamentId, selectedDay);
      setGroupingsData({ groups: res.groups || [], unassigned: res.unassigned || [] });
      if (res.generatedCount > 0) {
        toast.success(
          `${res.generatedCount} marker ${res.generatedCount === 1 ? "code" : "codes"} generated`,
        );
      } else {
        toast.info("All flights already have marker codes");
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to generate missing codes");
    } finally {
      setGeneratingCodes(false);
    }
  };

  const handleSendWhatsApp = (group: GroupingItem) => {
    if (!group.markerCode) {
      setMarkerModalState({ group, tab: "code" });
      return;
    }
    const tee = group.startTime ? ` (${formatTeeTime(group.startTime)})` : "";
    const msg = `OpenClubOS Official Flight Marker\nTournament: ${selectedTournament?.name || "Tournament"}\nFlight: ${group.name}${tee} · Round ${selectedDay}\nMarker Code: ${group.markerCode}\n\nOpen OpenClubOS → Tournament Marker → Enter code ${group.markerCode}.`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
  };

  const handleAddClubMarkerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMarkerForm.firstName.trim() || !newMarkerForm.email.trim()) {
      toast.error("First name and email are required.");
      return;
    }
    setSavingNewMarker(true);
    try {
      await addClubMarker({
        firstName: newMarkerForm.firstName.trim(),
        lastName: newMarkerForm.lastName.trim(),
        email: newMarkerForm.email.trim(),
        phone: newMarkerForm.phone.trim() || undefined,
        clubId: selectedTournament?.clubId,
      });
      toast.success("Club marker added to directory");
      setNewMarkerForm({ firstName: "", lastName: "", email: "", phone: "" });
      setShowAddMarkerModal(false);
      if (activeSubTab === "directory") {
        await refreshDirectory(searchQuery);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to add club marker");
    } finally {
      setSavingNewMarker(false);
    }
  };

  const handleRemoveFromDirectory = async (marker: MarkerDirectoryItem) => {
    try {
      await removeClubMarker(marker.id);
      toast.success(`${marker.fullName} removed from Official Marker directory`);
      await refreshDirectory(searchQuery);
    } catch (err: any) {
      toast.error(err?.message || "Failed to remove marker");
    }
  };

  const handleQuickAssignDirectoryMarker = async (groupId: string) => {
    if (!assignFromDirTarget || !selectedTournamentId) return;
    setAssigningDirFlightId(groupId);
    try {
      await assignRegisteredMarker(selectedTournamentId, groupId, assignFromDirTarget.id);
      toast.success(`${assignFromDirTarget.fullName} assigned to flight`);
      setAssignFromDirTarget(null);
      await refreshGroupings();
      await refreshDirectory(searchQuery);
    } catch (err: any) {
      toast.error(err?.message || "Failed to assign marker to flight");
    } finally {
      setAssigningDirFlightId("");
    }
  };

  return (
    <div className="space-y-6 font-sans">
      {/* 1. TOP LIVE TELEMETRY STRIP */}
      <div className="rounded-2xl bg-[#0F172A] text-white px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-[12px] shadow-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-2 font-bold uppercase tracking-wider text-[#C9F26B]">
            <span className="w-2 h-2 rounded-full bg-[#009A60] animate-pulse" />
            LIVE NOW
          </span>
          <span className="text-white/75 tabular-nums">
            <strong className="font-bold text-white">{metrics.inPlay}</strong>{" "}
            {metrics.inPlay === 1 ? "Marker" : "Markers"} online
          </span>
          <span className="text-white/75 tabular-nums">
            <strong className="font-bold text-white">
              {metrics.assigned} / {metrics.total}
            </strong>{" "}
            Flights assigned
          </span>
          <span className="text-white/75 tabular-nums">
            <strong className="font-bold text-white">{metrics.attested}</strong>{" "}
            {metrics.attested === 1 ? "Flight" : "Flights"} attested
          </span>
        </div>
        <span className="text-white/75 font-medium truncate">
          {selectedTournament ? `${selectedTournament.name} · Round ${selectedDay}` : "No tournament selected"}
        </span>
      </div>

      {/* 2. COMMAND BAR (Tournament Context + Day Switcher + Primary Actions) */}
      <div className="bg-white rounded-2xl border border-[#E1EFE5] shadow-xs px-5 py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
        {/* Left: Tournament Selector + Round Switcher */}
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          {loadingTournaments ? (
            <Skeleton className="h-10 w-72 rounded-xl" />
          ) : (
            <select
              value={selectedTournamentId}
              onChange={(e) => {
                setSelectedTournamentId(e.target.value);
                setSelectedDay(1);
              }}
              aria-label="Select tournament"
              className="h-10 px-3.5 pr-9 rounded-xl bg-[#FAFCFB] border border-[#E1EFE5] text-[14px] font-semibold text-[#0F172A] focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/10 outline-none cursor-pointer max-w-full sm:min-w-[270px]"
            >
              {tournaments.length === 0 && <option value="">No tournaments available</option>}
              {tournaments.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} · {t.status.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          )}

          {selectedTournament && (
            <div className="inline-flex items-center bg-[#F4F7F5] border border-[#E1EFE5] p-1 rounded-xl gap-1 overflow-x-auto max-w-full">
              {Array.from({ length: totalDays }, (_, i) => i + 1).map((d, idx) => {
                const isActive = selectedDay === d;
                const dateShort = formatDayShortDate(selectedTournament, d);
                return (
                  <React.Fragment key={d}>
                    {idx > 0 && (
                      <span aria-hidden="true" className="w-px h-4 bg-[#CBD5E1]/80 shrink-0" />
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedDay(d)}
                      className={cn(
                        "px-3 py-1.5 rounded-lg text-[13px] transition-all cursor-pointer whitespace-nowrap",
                        isActive
                          ? "bg-white text-[#009A60] font-semibold shadow-xs"
                          : "text-[#64748B] hover:text-[#0F172A] font-medium",
                      )}
                    >
                      Day {d}
                      {dateShort ? ` · ${dateShort}` : ""}
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Print QR Cards + Add Club Marker */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={!allGroups.length}
            onClick={() =>
              selectedTournament &&
              printMarkerQrCards({
                tournamentName: selectedTournament.name,
                day: selectedDay,
                groups: allGroups,
                tournamentId: selectedTournament.id,
                onCodesGenerated: () => void refreshGroupings(),
              })
            }
            className="h-10 px-4 rounded-xl bg-white border border-[#E1EFE5] hover:border-[#009A60]/50 hover:bg-[#F5FAF6] text-[#0F172A] text-[13.5px] font-semibold inline-flex items-center gap-2 shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
          >
            <Printer className="w-4 h-4 text-[#009A60]" />
            <span>Print Marker QR Cards</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddMarkerModal(true)}
            className="h-10 px-4 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[13.5px] font-semibold inline-flex items-center gap-1.5 shadow-sm shadow-[#009A60]/20 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Club Marker</span>
          </button>
        </div>
      </div>

      {/* 3. KPI SUMMARY ROW (4 Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: Markers Assigned */}
        <div className="bg-white rounded-2xl border border-[#E1EFE5] p-5 shadow-2xs flex flex-col justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#64748B]">
            MARKERS ASSIGNED
          </p>
          <div className="mt-2.5 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-[28px] font-bold text-[#0F172A] leading-none">
              {metrics.assigned}
            </span>
            <span className="text-[14px] font-medium text-[#64748B]">
              / {metrics.total} flights
            </span>
          </div>
          <div className="mt-3.5 h-1.5 rounded-full bg-[#E8F5ED] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#009A60] transition-all duration-300"
              style={{ width: `${metrics.assignedPct}%` }}
            />
          </div>
        </div>

        {/* Card 2: Active on Course */}
        <div className="bg-white rounded-2xl border border-[#E1EFE5] p-5 shadow-2xs flex flex-col justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#64748B]">
            ACTIVE ON COURSE
          </p>
          <div className="mt-2.5 flex items-center gap-2.5 tabular-nums">
            <span className="w-2.5 h-2.5 rounded-full bg-[#009A60] animate-pulse shrink-0" />
            <span className="text-[28px] font-bold text-[#0F172A] leading-none">
              {metrics.inPlay}
            </span>
          </div>
          <p className="mt-3 text-[12.5px] text-[#64748B]">
            markers live · {metrics.holeRangeLabel}
          </p>
        </div>

        {/* Card 3: Flights Attested */}
        <div className="bg-white rounded-2xl border border-[#E1EFE5] p-5 shadow-2xs flex flex-col justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#64748B]">
            FLIGHTS ATTESTED
          </p>
          <div className="mt-2.5 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-[28px] font-bold text-[#0F172A] leading-none">
              {metrics.attested}
            </span>
            <span className="text-[14px] font-medium text-[#64748B]">
              / {metrics.total} locked &amp; verified
            </span>
          </div>
          <div className="mt-3.5 h-1.5 rounded-full bg-[#E8F5ED] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#009A60] transition-all duration-300"
              style={{ width: `${metrics.attestedPct}%` }}
            />
          </div>
        </div>

        {/* Card 4: Unassigned Flights */}
        <div className="bg-white rounded-2xl border border-[#E1EFE5] p-5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#64748B]">
              UNASSIGNED FLIGHTS
            </p>
            {metrics.unassigned > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[10.5px] font-semibold">
                Action needed
              </span>
            )}
          </div>
          <div className="mt-2.5 flex items-baseline gap-2 tabular-nums">
            <span className="text-[28px] font-bold text-[#0F172A] leading-none">
              {metrics.unassigned}
            </span>
          </div>
          <p className="mt-3 text-[12.5px] text-[#64748B]">
            {metrics.unassigned > 0
              ? "need a marker before tee-off"
              : "Every flight has a marker assigned"}
          </p>
        </div>
      </div>

      {/* 4. MAIN WORKSPACE CARD (3 Sub-Tabs + Content) */}
      <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden">
        {/* Sub-Tabs + Search Bar Header */}
        <div className="px-5 py-4 border-b border-[#E1EFE5] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="inline-flex items-center bg-[#F4F7F5] border border-[#E1EFE5] p-1 rounded-xl gap-1 overflow-x-auto max-w-full">
            {(
              [
                { id: "assignments", label: "Flight Assignments" },
                { id: "monitor", label: "Live Scoring Monitor" },
                { id: "directory", label: "Marker Directory" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSubTab(tab.id)}
                className={cn(
                  "px-4 py-2 rounded-lg text-[13.5px] transition-all cursor-pointer whitespace-nowrap",
                  activeSubTab === tab.id
                    ? "bg-white text-[#009A60] font-semibold shadow-xs"
                    : "text-[#64748B] hover:text-[#0F172A] font-medium",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search flight, player, or marker..."
              className="w-full h-10 pl-10 pr-4 rounded-xl border border-[#E1EFE5] bg-[#FAFCFB] text-[14px] text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/10 outline-none"
            />
          </div>
        </div>

        {/* SUB-TAB 1: FLIGHT ASSIGNMENTS */}
        {activeSubTab === "assignments" && (
          <div className="p-5 space-y-5">
            {/* Status Filter Pills + Auto-Generate Missing Codes */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: "ALL", label: `All Flights (${metrics.total})` },
                    { id: "UNASSIGNED", label: `Unassigned (${metrics.unassigned})` },
                    {
                      id: "ASSIGNED",
                      label: `Assigned (${Math.max(0, metrics.assigned - metrics.inPlay - metrics.attested)})`,
                    },
                    { id: "IN_PLAY", label: `In Play (${metrics.inPlay})` },
                    { id: "ATTESTED", label: `Attested (${metrics.attested})` },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setStatusFilter(pill.id)}
                    className={cn(
                      "px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold transition-all cursor-pointer",
                      statusFilter === pill.id
                        ? "bg-[#0F172A] text-white shadow-xs"
                        : "bg-[#F4F7F5] text-[#64748B] hover:text-[#0F172A] border border-[#E1EFE5]",
                    )}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={generatingCodes || !allGroups.length}
                onClick={handleAutoGenerateMissingCodes}
                className="h-9 px-3.5 rounded-xl bg-white border border-[#E1EFE5] hover:border-[#009A60]/50 hover:bg-[#F5FAF6] text-[#0F172A] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {generatingCodes ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#009A60]" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-[#009A60]" />
                )}
                <span>Auto-Generate Missing Codes</span>
              </button>
            </div>

            {loadingGroupings ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <Skeleton key={i} className="h-60 rounded-2xl" />
                ))}
              </div>
            ) : filteredGroups.length === 0 ? (
              <EmptyState
                icon={ClipboardCheck}
                title={allGroups.length === 0 ? "No Flights Created Yet" : "No Matching Flights"}
                description={
                  allGroups.length === 0
                    ? `Generate flights for Round ${selectedDay} inside the tournament's Flights & Tee Times tab first, then assign markers here.`
                    : "Try clearing your search or switching the status filter."
                }
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredGroups.map((group) => {
                  const st = normalizeFlightStatus(group);
                  const teeTime = group.startTime ? formatTeeTime(group.startTime) : "TBD";
                  const syncInfo = formatRelativeSync(group.markerLastActiveAt);
                  const holePct = Math.min(100, Math.round(((group.holesScoredCount || 0) / 18) * 100));

                  return (
                    <div
                      key={group.id}
                      className="bg-white rounded-2xl border border-[#E1EFE5] hover:border-[#009A60]/40 transition-all shadow-2xs flex flex-col overflow-hidden"
                    >
                      {/* Header */}
                      <div className="px-4 py-3 bg-[#F8FAFC] border-b border-[#E1EFE5]/80 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="px-2.5 py-1 rounded-lg bg-[#0F172A] text-white text-[12px] font-bold tabular-nums shrink-0">
                            {teeTime}
                          </span>
                          <div className="min-w-0">
                            <h3 className="text-[14px] font-bold text-[#0F172A] truncate">
                              {group.name}
                            </h3>
                            <p className="text-[11.5px] text-[#64748B]">
                              {selectedTournament?.startType === "SHOTGUN" ? "Shotgun" : "Hole 1"}
                            </p>
                          </div>
                        </div>

                        <span
                          className={cn(
                            "px-2.5 py-0.5 rounded-full text-[10.5px] font-bold uppercase tracking-wide shrink-0",
                            st === "ATTESTED"
                              ? "bg-[#E6F7EE] text-[#059669]"
                              : st === "IN_PLAY"
                                ? "bg-[#EBF5FF] text-[#2563EB]"
                                : st === "ASSIGNED"
                                  ? "bg-[#FEF3C7] text-[#B45309]"
                                  : "bg-[#F1F5F9] text-[#64748B]",
                          )}
                        >
                          {st === "IN_PLAY" ? "IN PLAY" : st === "UNASSIGNED" ? "NO MARKER" : st}
                        </span>
                      </div>

                      {/* Players List */}
                      <div className="px-4 py-3 flex-1 space-y-2">
                        {(group.registrations || []).length === 0 ? (
                          <p className="text-[12.5px] text-[#94A3B8] italic">No players in this flight</p>
                        ) : (
                          (group.registrations || []).map((p) => {
                            const name =
                              formatPlayerName(
                                `${p.user?.firstName || ""} ${p.user?.lastName || ""}`.trim(),
                                p.user as any,
                              ) || "Golfer";
                            const hcp =
                              p.user?.handicap != null ? Number(p.user.handicap).toFixed(1) : "0.0";
                            return (
                              <div
                                key={p.id}
                                className="flex items-center justify-between gap-2 text-[13px]"
                              >
                                <span className="font-medium text-[#0F172A] truncate">{name}</span>
                                <span className="text-[12px] text-[#64748B] tabular-nums shrink-0">
                                  HCP {hcp}
                                </span>
                              </div>
                            );
                          })
                        )}

                        {/* In-Play Progress Strip */}
                        {st === "IN_PLAY" && (
                          <div className="pt-2.5 mt-2 border-t border-[#F1F5F9]">
                            <div className="h-1.5 rounded-full bg-[#E8F5ED] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#009A60]"
                                style={{ width: `${Math.max(6, holePct)}%` }}
                              />
                            </div>
                            <div className="mt-1.5 flex items-center justify-between text-[11.5px] tabular-nums">
                              <span className="font-medium text-[#475569]">
                                Hole {group.currentHole || 1} of 18
                              </span>
                              <span
                                className={cn(
                                  "font-semibold",
                                  syncInfo.stale ? "text-amber-600" : "text-[#64748B]",
                                )}
                              >
                                Synced {syncInfo.text}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Footer */}
                      <div className="px-3.5 py-2.5 border-t border-[#E1EFE5]/80 bg-[#FAFCFB] flex items-center justify-between gap-2">
                        {st === "ATTESTED" ? (
                          <>
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E8F5ED] text-[#009A60] text-[11.5px] font-semibold truncate min-w-0">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">
                                {group.markerName || "Marker"} · Attested
                              </span>
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  router.push(
                                    `${routePrefix}/leaderboard?tournamentId=${selectedTournamentId}`,
                                  )
                                }
                                className="px-2.5 py-1 rounded-lg bg-white border border-[#E1EFE5] hover:border-[#009A60]/50 text-[11.5px] font-semibold text-[#0F172A] cursor-pointer"
                              >
                                View Card
                              </button>
                              <button
                                type="button"
                                onClick={() => setMarkerModalState({ group, tab: "code" })}
                                className="px-2.5 py-1 rounded-lg bg-white border border-[#E1EFE5] hover:border-[#009A60]/50 text-[11.5px] font-semibold text-[#0F172A] cursor-pointer"
                              >
                                Replace
                              </button>
                            </div>
                          </>
                        ) : st === "IN_PLAY" || st === "ASSIGNED" ? (
                          <>
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E8F5ED] text-[#009A60] text-[11.5px] font-semibold truncate min-w-0">
                              <UserCheck className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">
                                {group.markerName || "Marker"} ·{" "}
                                {st === "IN_PLAY"
                                  ? `Active (Hole ${group.currentHole || 1})`
                                  : "Assigned"}
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() => setMarkerModalState({ group, tab: "code" })}
                              className="px-2.5 py-1 rounded-lg bg-white border border-[#E1EFE5] hover:border-[#009A60]/50 text-[11.5px] font-semibold text-[#0F172A] shrink-0 cursor-pointer"
                            >
                              Manage
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => setMarkerModalState({ group, tab: "assign" })}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-dashed border-[#009A60]/60 bg-white hover:bg-[#E8F5ED] text-[#009A60] text-[11.5px] font-semibold cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Assign Marker</span>
                            </button>
                            {group.markerCode ? (
                              <button
                                type="button"
                                onClick={() => setMarkerModalState({ group, tab: "code" })}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#E1EFE5] hover:border-[#009A60]/50 text-[11.5px] font-semibold text-[#0F172A] tabular-nums cursor-pointer"
                              >
                                <span>{group.markerCode}</span>
                                <QrCode className="w-3.5 h-3.5 text-[#009A60]" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setMarkerModalState({ group, tab: "code" })}
                                className="text-[11.5px] font-medium text-[#94A3B8] hover:text-[#009A60] cursor-pointer"
                              >
                                No code yet
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* SUB-TAB 2: LIVE SCORING MONITOR */}
        {activeSubTab === "monitor" && (
          <div className="overflow-x-auto">
            {monitorRows.length === 0 ? (
              <div className="p-10">
                <EmptyState
                  icon={ClipboardCheck}
                  title="No Active or Assigned Markers"
                  description="Assign a marker or generate a flight code on the Flight Assignments tab to monitor live scoring progress here."
                />
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5] text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[#94A3B8]">
                    <th className="px-6 py-4">FLIGHT &amp; TEE TIME</th>
                    <th className="px-4 py-4">MARKER</th>
                    <th className="px-4 py-4">PROGRESS</th>
                    <th className="px-4 py-4">LAST SYNC</th>
                    <th className="px-4 py-4">STATUS</th>
                    <th className="px-6 py-4 text-right">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E1EFE5]/60 text-[13.5px]">
                  {monitorRows.map((group) => {
                    const st = normalizeFlightStatus(group);
                    const sync = formatRelativeSync(group.markerLastActiveAt);
                    const isStale = st === "IN_PLAY" && sync.stale;
                    const tee = group.startTime ? formatTeeTime(group.startTime) : "TBD";

                    return (
                      <tr
                        key={group.id}
                        className={cn(
                          "transition-colors",
                          isStale ? "bg-amber-50/70 hover:bg-amber-50" : "hover:bg-[#F8FBF9]",
                        )}
                      >
                        <td className="px-6 py-4">
                          <p className="font-semibold text-[#0F172A]">{group.name}</p>
                          <p className="text-[12px] text-[#64748B] tabular-nums">{tee}</p>
                        </td>
                        <td className="px-4 py-4">
                          <p className="font-medium text-[#0F172A]">
                            {group.markerName || "Unassigned"}
                          </p>
                          {group.markerCode && (
                            <p className="text-[11.5px] text-[#64748B] tabular-nums">
                              {group.markerCode}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-4 font-semibold text-[#0F172A] tabular-nums">
                          {group.holesScoredCount || 0} / 18
                        </td>
                        <td
                          className={cn(
                            "px-4 py-4 tabular-nums",
                            isStale ? "font-semibold text-amber-700" : "text-[#64748B]",
                          )}
                        >
                          {st === "ATTESTED" ? "Final" : sync.text}
                        </td>
                        <td className="px-4 py-4">
                          {isStale ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                              <AlertTriangle className="w-3 h-3" />
                              Stale · Check Radio
                            </span>
                          ) : st === "ATTESTED" ? (
                            <span className="px-2.5 py-1 rounded-full bg-[#E6F7EE] text-[#059669] text-[11px] font-bold uppercase">
                              ATTESTED
                            </span>
                          ) : st === "IN_PLAY" ? (
                            <span className="px-2.5 py-1 rounded-full bg-[#EBF5FF] text-[#2563EB] text-[11px] font-bold uppercase">
                              IN PLAY
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full bg-[#F1F5F9] text-[#64748B] text-[11px] font-bold uppercase">
                              ASSIGNED
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                router.push(
                                  `${routePrefix}/leaderboard?tournamentId=${selectedTournamentId}`,
                                )
                              }
                              className="h-8 px-2.5 rounded-lg bg-white border border-[#E1EFE5] hover:border-[#009A60]/50 text-[12px] font-medium text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5 text-[#64748B]" />
                              <span>View Scorecard</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSendWhatsApp(group)}
                              className="h-8 px-2.5 rounded-lg bg-white border border-[#E1EFE5] hover:border-[#009A60]/50 text-[12px] font-medium text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <MessageCircle className="w-3.5 h-3.5 text-[#009A60]" />
                              <span>WhatsApp</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setMarkerModalState({ group, tab: "assign" })}
                              className="h-8 px-2.5 rounded-lg bg-white border border-[#E1EFE5] hover:border-[#009A60]/50 text-[12px] font-medium text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <RefreshCcw className="w-3.5 h-3.5 text-[#64748B]" />
                              <span>Reassign</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* SUB-TAB 3: MARKER DIRECTORY */}
        {activeSubTab === "directory" && (
          <div className="p-5">
            {loadingDirectory ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <Skeleton key={i} className="h-44 rounded-2xl" />
                ))}
              </div>
            ) : directory.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No Club Markers Yet"
                description="Click '+ Add Club Marker' to build your reusable roster of official club markers, caddies, and committee volunteers."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {directory.map((m) => (
                  <div
                    key={m.id}
                    className="bg-white rounded-2xl border border-[#E1EFE5] p-5 shadow-2xs flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start gap-3">
                        <div className="w-11 h-11 rounded-full bg-[#E8F5ED] text-[#009A60] text-[13px] font-bold flex items-center justify-center shrink-0">
                          {getInitials(m.fullName)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4 className="text-[15px] font-semibold text-[#0F172A] truncate">
                            {m.fullName}
                          </h4>
                          {m.phone && (
                            <p className="text-[12px] text-[#64748B] flex items-center gap-1.5 mt-0.5 truncate">
                              <Phone className="w-3 h-3 shrink-0" />
                              <span>{m.phone}</span>
                            </p>
                          )}
                          <p className="text-[12px] text-[#94A3B8] flex items-center gap-1.5 mt-0.5 truncate">
                            <Mail className="w-3 h-3 shrink-0" />
                            <span className="truncate">{m.email}</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#E8F5ED] text-[#009A60] text-[11px] font-semibold">
                          {m.roleLabel}
                        </span>
                        <span
                          className={cn(
                            "px-2.5 py-0.5 rounded-full text-[11px] font-semibold",
                            m.availability === "On Course"
                              ? "bg-[#EBF5FF] text-[#2563EB]"
                              : "bg-[#F1F5F9] text-[#64748B]",
                          )}
                        >
                          {m.availability}
                        </span>
                      </div>

                      <p className="text-[12.5px] text-[#64748B] tabular-nums">
                        Flights Marked (<strong className="text-[#0F172A]">{m.flightsMarked}</strong>)
                        {" · "}
                        Attestation Rate (
                        <strong className="text-[#0F172A]">{m.attestationRate}%</strong>)
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={!allGroups.length}
                        onClick={() => setAssignFromDirTarget(m)}
                        className="h-9 px-3 rounded-xl bg-[#E8F5ED] hover:bg-[#009A60] text-[#009A60] hover:text-white text-[12.5px] font-semibold transition-colors cursor-pointer disabled:opacity-40"
                      >
                        Assign to Flight
                      </button>
                      {m.role === "MARKER" && (
                        <button
                          type="button"
                          onClick={() => handleRemoveFromDirectory(m)}
                          className="h-9 px-3 rounded-xl bg-white border border-[#E1EFE5] hover:border-rose-300 hover:text-rose-600 text-[#64748B] text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Manage / Assign Flight Marker Modal */}
      {selectedTournament && (
        <FlightMarkerModal
          open={markerModalState != null}
          tournamentId={selectedTournament.id}
          tournamentName={selectedTournament.name}
          group={markerModalState?.group ?? null}
          initialTab={markerModalState?.tab ?? "code"}
          onClose={() => setMarkerModalState(null)}
          onUpdated={refreshGroupings}
        />
      )}

      {/* Add Club Marker Modal */}
      {showAddMarkerModal && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowAddMarkerModal(false)}
        >
          <div
            className="w-full max-w-[460px] rounded-3xl bg-white border border-[#E1EFE5] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#E1EFE5] flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#009A60]">
                  MARKER DIRECTORY
                </p>
                <h3 className="text-[18px] font-semibold text-[#0F172A] mt-0.5">
                  Add Club Marker
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddMarkerModal(false)}
                className="w-9 h-9 rounded-xl border border-[#E1EFE5] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddClubMarkerSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#64748B] mb-1.5">
                    First Name
                  </label>
                  <input
                    required
                    value={newMarkerForm.firstName}
                    onChange={(e) =>
                      setNewMarkerForm((p) => ({ ...p, firstName: e.target.value }))
                    }
                    placeholder="Chidi"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E1EFE5] text-[14px] text-[#0F172A] focus:border-[#009A60] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#64748B] mb-1.5">
                    Last Name
                  </label>
                  <input
                    value={newMarkerForm.lastName}
                    onChange={(e) =>
                      setNewMarkerForm((p) => ({ ...p, lastName: e.target.value }))
                    }
                    placeholder="Okafor"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E1EFE5] text-[14px] text-[#0F172A] focus:border-[#009A60] outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#64748B] mb-1.5">
                  Email Address
                </label>
                <input
                  required
                  type="email"
                  value={newMarkerForm.email}
                  onChange={(e) => setNewMarkerForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="marker@club.org"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E1EFE5] text-[14px] text-[#0F172A] focus:border-[#009A60] outline-none"
                />
                <p className="text-[12px] text-[#94A3B8] mt-1">
                  If this email already belongs to a club member, they will be added to your Official
                  Marker directory.
                </p>
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#64748B] mb-1.5">
                  Phone Number (Optional)
                </label>
                <input
                  type="tel"
                  value={newMarkerForm.phone}
                  onChange={(e) => setNewMarkerForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="+234 803 555 0110"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E1EFE5] text-[14px] text-[#0F172A] focus:border-[#009A60] outline-none"
                />
              </div>

              <div className="pt-2 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddMarkerModal(false)}
                  className="h-11 rounded-xl border border-[#E1EFE5] text-[13.5px] font-semibold text-[#334155] hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingNewMarker}
                  className="h-11 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {savingNewMarker ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <span>Save Marker</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Assign Directory Marker to Flight Modal */}
      {assignFromDirTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setAssignFromDirTarget(null)}
        >
          <div
            className="w-full max-w-[440px] rounded-3xl bg-white border border-[#E1EFE5] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#E1EFE5] flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#009A60]">
                  ASSIGN TO FLIGHT · ROUND {selectedDay}
                </p>
                <h3 className="text-[17px] font-semibold text-[#0F172A] mt-0.5">
                  {assignFromDirTarget.fullName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAssignFromDirTarget(null)}
                className="w-9 h-9 rounded-xl border border-[#E1EFE5] flex items-center justify-center text-[#64748B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 max-h-80 overflow-y-auto divide-y divide-[#F1F5F9]">
              {allGroups.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  disabled={assigningDirFlightId === g.id}
                  onClick={() => handleQuickAssignDirectoryMarker(g.id)}
                  className="w-full px-3 py-3 flex items-center justify-between text-left hover:bg-[#F5FAF6] rounded-xl transition-colors cursor-pointer"
                >
                  <div>
                    <p className="text-[14px] font-semibold text-[#0F172A]">{g.name}</p>
                    <p className="text-[12px] text-[#64748B]">
                      {g.startTime ? formatTeeTime(g.startTime) : "TBD"} ·{" "}
                      {g.markerName ? `Current: ${g.markerName}` : "Unassigned"}
                    </p>
                  </div>
                  {assigningDirFlightId === g.id ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#009A60]" />
                  ) : (
                    <span className="text-[12px] font-semibold text-[#009A60]">Assign →</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
