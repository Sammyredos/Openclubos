"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  X,
  Copy,
  Check,
  MessageCircle,
  RefreshCcw,
  Trash2,
  Search,
  Loader2,
  QrCode,
  UserCheck,
} from "lucide-react";
import {
  assignRegisteredMarker,
  generateGroupMarkerCode,
  getMarkerCandidates,
  revokeGroupMarker,
  type GroupingItem,
  type MarkerCandidate,
} from "@/lib/api/tournaments";
import { cn, formatPlayerName, formatTeeTime } from "@/lib/utils";
import { toast } from "sonner";

function getInitials(name: string): string {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "MK";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatSpacedCode(code: string): string {
  return String(code || "")
    .toUpperCase()
    .split("")
    .join(" ");
}

export async function printMarkerQrCards(params: {
  tournamentName: string;
  day: number;
  groups: GroupingItem[];
  tournamentId: string;
  onCodesGenerated?: () => void;
}) {
  const { tournamentName, day, groups, tournamentId, onCodesGenerated } = params;
  if (!groups.length) {
    toast.error("Create at least one flight before printing Marker QR cards.");
    return;
  }

  const toastId = toast.loading("Preparing printable Marker QR cards...");
  try {
    // Ensure every flight has a marker code first
    let generatedAny = false;
    const resolvedGroups = await Promise.all(
      groups.map(async (g) => {
        if (g.markerCode) return g;
        try {
          const res = await generateGroupMarkerCode(tournamentId, g.id, false);
          generatedAny = true;
          return { ...g, markerCode: res.markerCode, markerStatus: res.markerStatus };
        } catch {
          return g;
        }
      }),
    );

    if (generatedAny) {
      onCodesGenerated?.();
    }

    const QRCode = (await import("qrcode")).default;
    const cardsHtml = await Promise.all(
      resolvedGroups.map(async (g) => {
        const code = g.markerCode || "PENDING";
        const qrPayload = `OPENCLUBOS_MARKER:${code}`;
        const qrDataUrl = await QRCode.toDataURL(qrPayload, {
          width: 200,
          margin: 1,
          color: { dark: "#0F172A", light: "#FFFFFF" },
        });
        const teeTime = g.startTime ? formatTeeTime(g.startTime) : "TBD";
        const playersHtml = (g.registrations || [])
          .map((p) => {
            const name =
              formatPlayerName(
                `${p.user?.firstName || ""} ${p.user?.lastName || ""}`.trim(),
                p.user as any,
              ) || "Golfer";
            const hcp =
              p.user?.handicap != null ? Number(p.user.handicap).toFixed(1) : "0.0";
            return `<div class="player-row"><span>${name}</span><span class="hcp">HCP ${hcp}</span></div>`;
          })
          .join("");

        return `
          <div class="card">
            <div class="card-top">
              <div>
                <div class="eyebrow">OFFICIAL FLIGHT MARKER CARD · ROUND ${day}</div>
                <div class="flight-title">${g.name || "Flight"} · ${teeTime}</div>
                <div class="tourney-name">${tournamentName}</div>
              </div>
              <img class="qr" src="${qrDataUrl}" alt="Marker QR ${code}" />
            </div>
            <div class="code-box">
              <span class="code-label">MARKER CODE</span>
              <span class="code-value">${code}</span>
            </div>
            <div class="players">${playersHtml || '<div class="player-row"><span>No players assigned</span></div>'}</div>
            <div class="footer">Open OpenClubOS Mobile App → Tournament Marker → Scan QR or Enter Code</div>
          </div>
        `;
      }),
    );

    toast.dismiss(toastId);

    const win = window.open("", "_blank", "width=960,height=780");
    if (!win) {
      toast.error("Please allow popups to print Marker QR cards.");
      return;
    }

    win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Marker QR Cards — ${tournamentName} (Round ${day})</title>
  <style>
    * { box-sizing: border-box; font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif; }
    body { margin: 0; padding: 20px; background: #F4F7F5; color: #0F172A; }
    .toolbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
    .print-btn { background: #009A60; color: #fff; border: none; padding: 10px 18px; border-radius: 10px; font-weight: 700; cursor: pointer; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
    .card { background: #fff; border: 1.5px solid #E1EFE5; border-radius: 18px; padding: 16px; page-break-inside: avoid; }
    .card-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
    .eyebrow { font-size: 10px; font-weight: 700; letter-spacing: 0.1em; color: #009A60; text-transform: uppercase; }
    .flight-title { font-size: 17px; font-weight: 800; margin-top: 4px; color: #0F172A; }
    .tourney-name { font-size: 12px; color: #64748B; margin-top: 2px; }
    .qr { width: 92px; height: 92px; border: 1px solid #E1EFE5; border-radius: 10px; padding: 4px; background: #fff; }
    .code-box { margin-top: 12px; background: #F5FAF6; border: 1px dashed #009A60; border-radius: 12px; padding: 8px 12px; display: flex; justify-content: space-between; align-items: center; }
    .code-label { font-size: 10px; font-weight: 700; letter-spacing: 0.12em; color: #64748B; }
    .code-value { font-size: 18px; font-weight: 800; letter-spacing: 0.16em; color: #0F172A; }
    .players { margin-top: 10px; border-top: 1px solid #F1F5F9; padding-top: 8px; }
    .player-row { display: flex; justify-content: space-between; font-size: 12px; padding: 3px 0; color: #0F172A; font-weight: 600; }
    .hcp { color: #64748B; font-weight: 500; }
    .footer { margin-top: 10px; font-size: 10px; color: #64748B; border-top: 1px solid #F1F5F9; padding-top: 6px; }
    @media print {
      body { background: #fff; padding: 8px; }
      .toolbar { display: none; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div><strong>${tournamentName}</strong> · Round ${day} · ${resolvedGroups.length} Flight Marker Cards</div>
    <button class="print-btn" onclick="window.print()">Print Cards</button>
  </div>
  <div class="grid">${cardsHtml.join("")}</div>
</body>
</html>`);
    win.document.close();
  } catch (err: any) {
    toast.dismiss(toastId);
    toast.error(err?.message || "Failed to generate printable QR cards");
  }
}

interface FlightMarkerModalProps {
  open: boolean;
  tournamentId: string;
  tournamentName: string;
  group: GroupingItem | null;
  initialTab?: "code" | "assign";
  onClose: () => void;
  onUpdated: () => Promise<void> | void;
}

export function FlightMarkerModal({
  open,
  tournamentId,
  tournamentName,
  group,
  initialTab = "code",
  onClose,
  onUpdated,
}: FlightMarkerModalProps) {
  const [activeTab, setActiveTab] = useState<"code" | "assign">(initialTab);
  const [markerCode, setMarkerCode] = useState<string>(group?.markerCode || "");
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [busyCode, setBusyCode] = useState(false);
  const [revoking, setRevoking] = useState(false);

  const [search, setSearch] = useState("");
  const [candidates, setCandidates] = useState<MarkerCandidate[]>([]);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string>(group?.markerUserId || "");
  const [assigning, setAssigning] = useState(false);

  useEffect(() => {
    if (!open || !group) return;
    setActiveTab(initialTab);
    setMarkerCode(group.markerCode || "");
    setSelectedUserId(group.markerUserId || "");
    setSearch("");
    setCopied(false);

    // Auto-ensure a marker code when opening Tab 1 if none exists yet
    if (!group.markerCode) {
      setBusyCode(true);
      generateGroupMarkerCode(tournamentId, group.id, false)
        .then((res) => {
          setMarkerCode(res.markerCode);
          onUpdated();
        })
        .catch(() => {})
        .finally(() => setBusyCode(false));
    }
  }, [open, group?.id, initialTab]);

  // Render scannable QR image whenever markerCode changes
  useEffect(() => {
    let active = true;
    if (!open || !markerCode) {
      setQrDataUrl("");
      return;
    }
    import("qrcode")
      .then((mod) =>
        mod.default.toDataURL(`OPENCLUBOS_MARKER:${markerCode}`, {
          width: 220,
          margin: 1,
          color: { dark: "#0F172A", light: "#FFFFFF" },
        }),
      )
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, markerCode]);

  // Fetch club markers & members for Tab 2
  useEffect(() => {
    if (!open || activeTab !== "assign") return;
    let active = true;
    setLoadingCandidates(true);
    const timer = setTimeout(() => {
      getMarkerCandidates(tournamentId, search)
        .then((list) => {
          if (active) setCandidates(list);
        })
        .catch(() => {
          if (active) setCandidates([]);
        })
        .finally(() => {
          if (active) setLoadingCandidates(false);
        });
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, activeTab, search, tournamentId]);

  const isManageMode = useMemo(() => {
    return Boolean(
      group &&
        (group.markerName ||
          group.markerUserId ||
          group.markerStatus === "ACTIVE" ||
          group.markerStatus === "ATTESTED"),
    );
  }, [group]);

  if (!open || !group) return null;

  const handleCopyCode = async () => {
    if (!markerCode) return;
    try {
      await navigator.clipboard.writeText(markerCode);
      setCopied(true);
      toast.success(`Marker code ${markerCode} copied`);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Unable to copy code");
    }
  };

  const handleShareWhatsApp = () => {
    if (!markerCode) return;
    const tee = group.startTime ? ` (${formatTeeTime(group.startTime)})` : "";
    const msg = `OpenClubOS Official Flight Marker\nTournament: ${tournamentName}\nFlight: ${group.name}${tee} · Round ${group.day || 1}\nMarker Code: ${markerCode}\n\nOpen OpenClubOS → Tournament Marker → Enter code ${markerCode} to start scoring.`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
  };

  const handleRegenerate = async () => {
    setBusyCode(true);
    try {
      const res = await generateGroupMarkerCode(tournamentId, group.id, true);
      setMarkerCode(res.markerCode);
      toast.success(`New marker code generated: ${res.markerCode}`);
      await onUpdated();
    } catch (err: any) {
      toast.error(err?.message || "Failed to regenerate marker code");
    } finally {
      setBusyCode(false);
    }
  };

  const handleRevoke = async () => {
    setRevoking(true);
    try {
      await revokeGroupMarker(tournamentId, group.id, "all");
      setMarkerCode("");
      setSelectedUserId("");
      toast.success("Marker assignment & code revoked");
      await onUpdated();
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Failed to revoke marker code");
    } finally {
      setRevoking(false);
    }
  };

  const handleAssignSelected = async () => {
    if (!selectedUserId) return;
    setAssigning(true);
    try {
      const res = await assignRegisteredMarker(tournamentId, group.id, selectedUserId);
      setMarkerCode(res.markerCode);
      toast.success(`${res.markerName} assigned as official marker for ${group.name}`);
      await onUpdated();
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Failed to assign marker");
    } finally {
      setAssigning(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[500px] rounded-3xl bg-white border border-[#E1EFE5] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#E1EFE5] flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#009A60]">
              FLIGHT MARKER
            </p>
            <h3 className="text-[18px] font-semibold text-[#0F172A] mt-0.5">
              {group.name} · {isManageMode ? "Manage marker" : "Assign marker"}
            </h3>
            {group.markerName && (
              <p className="text-[12.5px] text-[#64748B] mt-0.5">
                Current: <strong className="font-semibold text-[#0F172A]">{group.markerName}</strong>
                {group.markerStatus === "ATTESTED"
                  ? " · Attested"
                  : group.markerStatus === "ACTIVE"
                    ? ` · Active (Hole ${group.currentHole || 1})`
                    : " · Assigned"}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-xl border border-[#E1EFE5] text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FBF9] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented 2-Tab Switcher */}
        <div className="px-6 pt-5">
          <div className="grid grid-cols-2 p-1 rounded-xl bg-[#F4F7F5] border border-[#E1EFE5] gap-1">
            <button
              type="button"
              onClick={() => setActiveTab("code")}
              className={cn(
                "py-2 px-3 rounded-lg text-[13px] transition-all cursor-pointer inline-flex items-center justify-center gap-1.5",
                activeTab === "code"
                  ? "bg-white text-[#009A60] font-semibold shadow-xs"
                  : "text-[#64748B] hover:text-[#0F172A] font-medium",
              )}
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>Instant Code / QR</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("assign")}
              className={cn(
                "py-2 px-3 rounded-lg text-[13px] transition-all cursor-pointer inline-flex items-center justify-center gap-1.5",
                activeTab === "assign"
                  ? "bg-white text-[#009A60] font-semibold shadow-xs"
                  : "text-[#64748B] hover:text-[#0F172A] font-medium",
              )}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Assign Registered Marker</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="px-6 py-5">
          {activeTab === "code" ? (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-2xl bg-[#FAFCFB] border border-[#E1EFE5]">
                {/* Scannable QR Code */}
                <div className="w-36 h-36 rounded-2xl bg-white border border-[#E1EFE5] p-2 flex items-center justify-center shrink-0">
                  {busyCode ? (
                    <Loader2 className="w-7 h-7 animate-spin text-[#009A60]" />
                  ) : qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`Marker QR ${markerCode}`}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <QrCode className="w-12 h-12 text-[#94A3B8]" />
                  )}
                </div>

                {/* Code + Helper */}
                <div className="flex-1 text-center sm:text-left min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#94A3B8]">
                    MARKER CODE
                  </p>
                  <p className="text-[24px] font-bold text-[#0F172A] tracking-[0.12em] mt-1 tabular-nums">
                    {markerCode ? formatSpacedCode(markerCode) : "—"}
                  </p>
                  <p className="text-[13px] text-[#64748B] leading-relaxed mt-2">
                    Marker enters this code in the Tournament Marker app, or scans the QR card.
                  </p>
                </div>
              </div>

              {/* Primary Actions */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={!markerCode || busyCode}
                  onClick={handleCopyCode}
                  className="h-11 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm shadow-[#009A60]/20 cursor-pointer disabled:opacity-50"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? "Copied" : "Copy Code"}</span>
                </button>
                <button
                  type="button"
                  disabled={!markerCode || busyCode}
                  onClick={handleShareWhatsApp}
                  className="h-11 rounded-xl bg-white border border-[#E1EFE5] hover:bg-[#F5FAF6] text-[#0F172A] text-[13.5px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <MessageCircle className="w-4 h-4 text-[#009A60]" />
                  <span>Share via WhatsApp</span>
                </button>
              </div>

              {/* Bottom Utility Links */}
              <div className="pt-3 border-t border-[#E1EFE5] flex items-center justify-between text-[13px]">
                <button
                  type="button"
                  disabled={busyCode || revoking}
                  onClick={handleRegenerate}
                  className="text-[#009A60] hover:text-[#008754] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCcw className={cn("w-3.5 h-3.5", busyCode && "animate-spin")} />
                  <span>Regenerate code</span>
                </button>
                <button
                  type="button"
                  disabled={busyCode || revoking}
                  onClick={handleRevoke}
                  className="text-rose-600 hover:text-rose-700 font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {revoking ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  <span>Revoke code</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Search Input */}
              <div className="relative">
                <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search club markers and members..."
                  className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#E1EFE5] bg-[#FAFCFB] text-[14px] text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/10 outline-none"
                />
              </div>

              {/* Scrollable Candidate List */}
              <div className="max-h-64 overflow-y-auto rounded-2xl border border-[#E1EFE5] divide-y divide-[#F1F5F9]">
                {loadingCandidates ? (
                  <div className="py-10 flex items-center justify-center gap-2 text-[13px] text-[#64748B]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#009A60]" />
                    <span>Loading club markers...</span>
                  </div>
                ) : candidates.length === 0 ? (
                  <div className="py-10 text-center text-[13px] text-[#64748B]">
                    No matching club markers or members found.
                  </div>
                ) : (
                  candidates.map((c) => {
                    const isSelected = selectedUserId === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedUserId(c.id)}
                        className={cn(
                          "w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer",
                          isSelected ? "bg-[#F5FAF6]" : "hover:bg-[#FAFCFB]",
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-[#E8F5ED] text-[#009A60] text-[12px] font-bold flex items-center justify-center shrink-0">
                            {getInitials(c.fullName)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-[14px] font-semibold text-[#0F172A] truncate">
                              {c.fullName}
                            </p>
                            <p className="text-[12px] text-[#64748B] truncate">
                              {c.roleLabel}
                              {c.email ? ` · ${c.email}` : ""}
                            </p>
                          </div>
                        </div>
                        <span
                          className={cn(
                            "w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0",
                            isSelected
                              ? "border-[#009A60] bg-[#009A60]"
                              : "border-[#CBD5E1] bg-white",
                          )}
                        >
                          {isSelected && <span className="w-2 h-2 rounded-full bg-white" />}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Assign CTA */}
              <button
                type="button"
                disabled={!selectedUserId || assigning}
                onClick={handleAssignSelected}
                className="w-full h-11 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm shadow-[#009A60]/20 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {assigning ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <span>Assign to Flight</span>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
