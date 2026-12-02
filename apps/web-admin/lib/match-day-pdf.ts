"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import QRCode from "qrcode";
import type { TournamentSponsor } from "@/lib/api/tournaments";
import { formatHandicap, formatPlayerName, formatTeeTime, getGolfCategory } from "@/lib/utils";

const EMERALD: [number, number, number] = [0, 154, 96];
const INK: [number, number, number] = [15, 23, 42];
const MUTED: [number, number, number] = [100, 116, 139];
const BORDER: [number, number, number] = [225, 239, 229];
const SOFT_BG: [number, number, number] = [245, 250, 246];

function sanitizeFilename(str: string): string {
  return (str || "tournament")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
}

function getTitleSponsor(sponsors?: TournamentSponsor[] | null): TournamentSponsor | null {
  if (!Array.isArray(sponsors)) return null;
  return sponsors.find((s) => s.isActive !== false && s.tier === "TITLE") || null;
}

function formatRoundDate(startDate?: string | null, day = 1): string {
  if (!startDate) return new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const d = new Date(startDate);
  if (Number.isNaN(d.getTime())) return "";
  d.setDate(d.getDate() + Math.max(0, day - 1));
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getFullPlayerName(reg: any): string {
  const u = reg?.user || reg;
  const rawName = `${u?.firstName || ""} ${u?.lastName || ""}`.trim();
  return formatPlayerName(rawName, u) || u?.email || "Player";
}

function getPlayerDivision(reg: any): string {
  const u = reg?.user || reg;
  const raw = reg?.playerType || reg?.division || "";
  if (raw) {
    const upper = String(raw).trim().toUpperCase();
    if (!["MEMBER", "EXTERNAL", "PLAYER", ""].includes(upper)) {
      return String(raw).trim();
    }
  }
  const derived = getGolfCategory(u?.handicap, u);
  return derived || "Amateur";
}

function tryAddImage(
  doc: jsPDF,
  dataUrl: string | undefined,
  x: number,
  y: number,
  w: number,
  h: number
) {
  if (!dataUrl || !dataUrl.startsWith("data:image/")) return false;
  try {
    const format = dataUrl.includes("image/png")
      ? "PNG"
      : dataUrl.includes("image/jpeg") || dataUrl.includes("image/jpg")
        ? "JPEG"
        : "PNG";
    doc.addImage(dataUrl, format, x, y, w, h, undefined, "FAST");
    return true;
  } catch {
    return false;
  }
}

function drawFooter(doc: jsPDF, tournamentName: string) {
  const pageCount = doc.getNumberOfPages();
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(...BORDER);
    doc.line(14, pageH - 12, pageW - 14, pageH - 12);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(`${tournamentName} · Official Match-Day Document via OpenClubOS`, 14, pageH - 7);
    doc.text(`Page ${i} of ${pageCount}`, pageW - 14, pageH - 7, { align: "right" });
  }
}

export interface StarterSheetParams {
  tournament: {
    id: string;
    name: string;
    startDate?: string | null;
    startType?: string | null;
    sponsors?: TournamentSponsor[] | null;
  };
  day: number;
  groups: any[];
  courseName?: string | null;
}

/**
 * 1. Starter / Tee-Time Sheet PDF (A4 Portrait)
 */
export function exportStarterSheetPdf({
  tournament,
  day,
  groups,
  courseName,
}: StarterSheetParams) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const titleSponsor = getTitleSponsor(tournament.sponsors);

  // Header Banner
  doc.setFillColor(...INK);
  doc.rect(0, 0, pageW, 30, "F");
  doc.setFillColor(...EMERALD);
  doc.rect(0, 28, pageW, 2, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(255, 255, 255);
  doc.text(tournament.name.toUpperCase(), 14, 13);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  const subParts = [
    `ROUND ${day} STARTER SHEET`,
    formatRoundDate(tournament.startDate, day),
    courseName || "",
  ].filter(Boolean);
  doc.text(subParts.join("  •  "), 14, 21);

  if (titleSponsor) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(110, 231, 183);
    doc.text("PRESENTED BY", pageW - 14, 11, { align: "right" });
    doc.setFontSize(10.5);
    doc.setTextColor(255, 255, 255);
    doc.text(titleSponsor.name, pageW - 14, 18, { align: "right" });
  }

  // Summary strip
  const totalPlayers = groups.reduce(
    (sum, g) => sum + (g.registrations?.length || 0),
    0
  );
  doc.setFillColor(...SOFT_BG);
  doc.setDrawColor(...BORDER);
  doc.roundedRect(14, 35, pageW - 28, 12, 2, 2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...INK);
  doc.text(
    `Flights: ${groups.length}    |    Players: ${totalPlayers}    |    Start Format: ${
      tournament.startType === "SHOTGUN" ? "Shotgun Start" : "Tee Times"
    }`,
    18,
    42.5
  );

  // Build rows
  const tableRows: any[][] = [];
  groups.forEach((group, idx) => {
    const flightLabel = group.name || `Flight ${idx + 1}`;
    const timeLabel = formatTeeTime(group.startTime) || "TBA";
    const regs = group.registrations || [];
    if (regs.length === 0) {
      tableRows.push([flightLabel, timeLabel, "— Unassigned Flight —", "—", "—", ""]);
      return;
    }
    regs.forEach((reg: any, pIdx: number) => {
      const u = reg.user || reg;
      const pName = getFullPlayerName(reg);
      const hcp = formatHandicap(u?.handicap);
      const div = getPlayerDivision(reg);
      tableRows.push([
        pIdx === 0 ? flightLabel : "",
        pIdx === 0 ? timeLabel : "",
        pName,
        div,
        hcp,
        "",
      ]);
    });
  });

  autoTable(doc, {
    startY: 52,
    head: [["FLIGHT", "TEE TIME", "PLAYER", "DIVISION", "HCP", "CHECK-IN"]],
    body: tableRows,
    theme: "grid",
    headStyles: {
      fillColor: EMERALD,
      textColor: 255,
      fontStyle: "bold",
      fontSize: 8.5,
      halign: "left",
    },
    bodyStyles: {
      fontSize: 9,
      textColor: INK,
      cellPadding: 2.5,
    },
    columnStyles: {
      0: { cellWidth: 26, fontStyle: "bold" },
      1: { cellWidth: 24, fontStyle: "bold", textColor: EMERALD },
      2: { cellWidth: 66 },
      3: { cellWidth: 30 },
      4: { cellWidth: 16, halign: "center" },
      5: { cellWidth: 20, halign: "center" },
    },
    didDrawCell: (data) => {
      if (data.section === "body" && data.column.index === 5) {
        const boxSize = 3.8;
        const bx = data.cell.x + (data.cell.width - boxSize) / 2;
        const by = data.cell.y + (data.cell.height - boxSize) / 2;
        doc.setDrawColor(...MUTED);
        doc.setLineWidth(0.35);
        doc.rect(bx, by, boxSize, boxSize, "S");
      }
    },
    margin: { left: 14, right: 14, bottom: 18 },
  });

  drawFooter(doc, tournament.name);
  doc.save(`${sanitizeFilename(tournament.name)}_Round${day}_StarterSheet.pdf`);
}

/**
 * 2. Cart Signs PDF (A4 Landscape — 2 Cart Signs per page with center cut line)
 */
export function exportCartSignsPdf({
  tournament,
  day,
  groups,
  courseName,
}: StarterSheetParams) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth(); // 297
  const pageH = doc.internal.pageSize.getHeight(); // 210
  const titleSponsor = getTitleSponsor(tournament.sponsors);

  // Pair players into carts of 2 within each flight
  type CartItem = {
    flightName: string;
    teeTime: string;
    cartNumber: number;
    players: { name: string; division: string; hcp: string }[];
  };
  const carts: CartItem[] = [];
  let cartCounter = 1;

  groups.forEach((group, idx) => {
    const flightName = group.name || `Flight ${idx + 1}`;
    const teeTime = formatTeeTime(group.startTime) || "TBA";
    const regs = group.registrations || [];
    for (let i = 0; i < regs.length; i += 2) {
      const slice = regs.slice(i, i + 2).map((reg: any) => {
        const u = reg.user || reg;
        return {
          name: getFullPlayerName(reg),
          division: getPlayerDivision(reg),
          hcp: formatHandicap(u?.handicap),
        };
      });
      carts.push({
        flightName,
        teeTime,
        cartNumber: cartCounter++,
        players: slice,
      });
    }
  });

  if (carts.length === 0) {
    carts.push({
      flightName: "Flight 1",
      teeTime: "TBA",
      cartNumber: 1,
      players: [{ name: "No Assigned Players", division: "—", hcp: "—" }],
    });
  }

  const cardW = (pageW - 36) / 2; // 2 cards side by side
  const cardH = pageH - 28;

  carts.forEach((cart, idx) => {
    const slot = idx % 2;
    if (idx > 0 && slot === 0) doc.addPage();

    const x = slot === 0 ? 12 : 12 + cardW + 12;
    const y = 14;

    // Cut guide in center
    if (slot === 0) {
      doc.setDrawColor(200, 210, 215);
      doc.setLineDashPattern([2, 2], 0);
      doc.line(pageW / 2, 8, pageW / 2, pageH - 8);
      doc.setLineDashPattern([], 0);
    }

    // Outer card frame
    doc.setDrawColor(...EMERALD);
    doc.setLineWidth(0.8);
    doc.roundedRect(x, y, cardW, cardH, 4, 4, "S");

    // Top banner
    doc.setFillColor(...INK);
    doc.roundedRect(x, y, cardW, 34, 4, 4, "F");
    doc.rect(x, y + 26, cardW, 8, "F");
    doc.setFillColor(...EMERALD);
    doc.rect(x, y + 34, cardW, 2.5, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(255, 255, 255);
    doc.text(tournament.name.toUpperCase(), x + cardW / 2, y + 13, {
      align: "center",
      maxWidth: cardW - 14,
    });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(203, 213, 225);
    doc.text(
      `ROUND ${day}  •  ${formatRoundDate(tournament.startDate, day)}${courseName ? `  •  ${courseName}` : ""}`,
      x + cardW / 2,
      y + 24,
      { align: "center", maxWidth: cardW - 14 }
    );

    // Flight & Tee Time pill
    doc.setFillColor(...SOFT_BG);
    doc.setDrawColor(...BORDER);
    doc.roundedRect(x + 10, y + 43, cardW - 20, 22, 3, 3, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.setTextColor(...EMERALD);
    doc.text(`${cart.flightName.toUpperCase()}   •   ${cart.teeTime}`, x + cardW / 2, y + 54, {
      align: "center",
    });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED);
    doc.text(`CART #${cart.cartNumber}`, x + cardW / 2, y + 61, { align: "center" });

    // Players
    let py = y + 84;
    cart.players.forEach((p) => {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(20);
      doc.setTextColor(...INK);
      doc.text(p.name, x + cardW / 2, py, {
        align: "center",
        maxWidth: cardW - 18,
      });

      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(...MUTED);
      doc.text(`${p.division}   •   HCP ${p.hcp}`, x + cardW / 2, py + 8, {
        align: "center",
      });

      py += 34;
    });

    // Sponsor footer on cart sign
    const footerY = y + cardH - 22;
    doc.setDrawColor(...BORDER);
    doc.line(x + 12, footerY, x + cardW - 12, footerY);

    if (titleSponsor) {
      const hasLogo = tryAddImage(doc, titleSponsor.logoUrl, x + 14, footerY + 4, 24, 12);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(...MUTED);
      doc.text("PRESENTED BY", x + (hasLogo ? 42 : cardW / 2), footerY + 9, {
        align: hasLogo ? "left" : "center",
      });
      doc.setFontSize(11);
      doc.setTextColor(...INK);
      doc.text(titleSponsor.name, x + (hasLogo ? 42 : cardW / 2), footerY + 15.5, {
        align: hasLogo ? "left" : "center",
      });
    } else {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(...MUTED);
      doc.text("Powered by OpenClubOS", x + cardW / 2, footerY + 12, {
        align: "center",
      });
    }
  });

  doc.save(`${sanitizeFilename(tournament.name)}_Round${day}_CartSigns.pdf`);
}

export interface ScorecardPdfParams extends StarterSheetParams {
  holes?: { number: number; par: number; index?: number | null }[];
  appBaseUrl?: string;
}

/**
 * 3. QR-Coded Official Flight Scorecards PDF (A4 Landscape — 1 Flight per page)
 */
export async function exportFlightScorecardsPdf({
  tournament,
  day,
  groups,
  holes,
  courseName,
  appBaseUrl,
}: ScorecardPdfParams) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const titleSponsor = getTitleSponsor(tournament.sponsors);

  // Build 18-hole metadata (fall back to standard par 72 if course holes not loaded)
  const holeList = Array.from({ length: 18 }, (_, i) => {
    const found = holes?.find((h) => h.number === i + 1);
    return {
      number: i + 1,
      par: found?.par ?? 4,
      si: found?.index ?? i + 1,
    };
  });

  const front9 = holeList.slice(0, 9);
  const back9 = holeList.slice(9, 18);
  const outPar = front9.reduce((s, h) => s + h.par, 0);
  const inPar = back9.reduce((s, h) => s + h.par, 0);
  const totalPar = outPar + inPar;

  // Generate QR code once for live scoring link
  const origin =
    appBaseUrl ||
    (typeof window !== "undefined" ? window.location.origin : "https://openclubos.com");
  const liveUrl = `${origin}/tournaments/${tournament.id}`;
  let qrDataUrl: string | undefined;
  try {
    qrDataUrl = await QRCode.toDataURL(liveUrl, {
      margin: 1,
      width: 140,
      color: { dark: "#0F172A", light: "#FFFFFF" },
    });
  } catch {
    qrDataUrl = undefined;
  }

  const flightsToRender = groups.length > 0 ? groups : [{ name: "Flight 1", startTime: "", registrations: [] }];

  flightsToRender.forEach((group, idx) => {
    if (idx > 0) doc.addPage();
    const flightName = group.name || `Flight ${idx + 1}`;
    const teeTime = formatTeeTime(group.startTime) || "TBA";

    // Header
    doc.setFillColor(...INK);
    doc.rect(0, 0, pageW, 28, "F");
    doc.setFillColor(...EMERALD);
    doc.rect(0, 26.5, pageW, 1.5, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(255, 255, 255);
    doc.text(`${tournament.name.toUpperCase()} — OFFICIAL SCORECARD`, 14, 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(203, 213, 225);
    doc.text(
      `ROUND ${day}  •  ${flightName.toUpperCase()}  •  TEE TIME: ${teeTime}${
        courseName ? `  •  ${courseName}` : ""
      }  •  ${formatRoundDate(tournament.startDate, day)}`,
      14,
      20
    );

    if (titleSponsor) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(110, 231, 183);
      doc.text(`PRESENTED BY ${titleSponsor.name.toUpperCase()}`, pageW - 42, 16, {
        align: "right",
      });
    }

    if (qrDataUrl) {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(pageW - 36, 3, 22, 22, 1.5, 1.5, "F");
      tryAddImage(doc, qrDataUrl, pageW - 35, 4, 20, 20);
    }

    const regs = group.registrations || [];
    const playerHandicaps: number[] = regs.map((reg: any) => {
      const u = reg.user || reg;
      const isPro = Boolean(u?.isPro || u?.classification === "PROFESSIONAL");
      if (isPro) return 0;
      return Math.max(0, Math.round(Number(u?.handicap ?? 0)));
    });
    const getStrokesOnHole = (playingHcp: number, strokeIndex: number): number => {
      if (playingHcp <= 0 || strokeIndex <= 0) return 0;
      const base = Math.floor(playingHcp / 18);
      const rem = playingHcp % 18;
      return base + (strokeIndex <= rem ? 1 : 0);
    };
    const drawStrokeDots = (
      data: any,
      holesSlice: Array<{ number: number; par: number; si: number }>
    ) => {
      if (data.section !== "body") return;
      const playerIdx = data.row.index - 2; // Row 0 = PAR, Row 1 = STROKE INDEX
      const holeIdx = data.column.index - 1; // Col 0 = Player Name
      if (playerIdx < 0 || playerIdx >= playerHandicaps.length) return;
      if (holeIdx < 0 || holeIdx >= holesSlice.length) return;
      const dots = getStrokesOnHole(playerHandicaps[playerIdx], holesSlice[holeIdx].si);
      if (dots <= 0) return;
      const dotCount = Math.min(dots, 3);
      const dotRadius = 0.7;
      const startX = data.cell.x + data.cell.width - 2.2;
      const dotY = data.cell.y + 2.1;
      doc.setFillColor(...EMERALD);
      for (let d = 0; d < dotCount; d++) {
        doc.circle(startX - d * 2.1, dotY, dotRadius, "F");
      }
    };

    const playerRowsFront = regs.map((reg: any) => {
      const u = reg.user || reg;
      const pName = getFullPlayerName(reg);
      return [`${pName} (${formatHandicap(u?.handicap)})`, "", "", "", "", "", "", "", "", "", ""];
    });
    const playerRowsBack = regs.map((reg: any) => {
      const u = reg.user || reg;
      const pName = getFullPlayerName(reg);
      return [`${pName} (${formatHandicap(u?.handicap)})`, "", "", "", "", "", "", "", "", "", "", "", ""];
    });

    // Front 9 Table
    autoTable(doc, {
      startY: 33,
      head: [["FRONT 9 — HOLE", ...front9.map((h) => String(h.number)), "OUT"]],
      body: [
        ["PAR", ...front9.map((h) => String(h.par)), String(outPar)],
        ["STROKE INDEX", ...front9.map((h) => String(h.si)), "—"],
        ...(playerRowsFront.length > 0 ? playerRowsFront : [["Player 1", "", "", "", "", "", "", "", "", "", ""]]),
      ],
      theme: "grid",
      headStyles: { fillColor: EMERALD, textColor: 255, fontSize: 8.5, halign: "center" },
      bodyStyles: { fontSize: 8.5, textColor: INK, halign: "center", cellPadding: 2.5 },
      columnStyles: { 0: { cellWidth: 62, halign: "left", fontStyle: "bold" } },
      margin: { left: 14, right: 14 },
      didDrawCell: (data) => drawStrokeDots(data, front9),
    });

    const afterFrontY = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 6 : 95;

    // Back 9 Table
    autoTable(doc, {
      startY: afterFrontY,
      head: [["BACK 9 — HOLE", ...back9.map((h) => String(h.number)), "IN", "GROSS", "NET"]],
      body: [
        ["PAR", ...back9.map((h) => String(h.par)), String(inPar), String(totalPar), "—"],
        ["STROKE INDEX", ...back9.map((h) => String(h.si)), "—", "—", "—"],
        ...(playerRowsBack.length > 0 ? playerRowsBack : [["Player 1", "", "", "", "", "", "", "", "", "", "", "", ""]]),
      ],
      theme: "grid",
      headStyles: { fillColor: INK, textColor: 255, fontSize: 8.5, halign: "center" },
      bodyStyles: { fontSize: 8.5, textColor: INK, halign: "center", cellPadding: 2.5 },
      columnStyles: { 0: { cellWidth: 62, halign: "left", fontStyle: "bold" } },
      margin: { left: 14, right: 14 },
      didDrawCell: (data) => drawStrokeDots(data, back9),
    });

    // Handicap Dot Legend + Attestation Signature Block
    const tableEndY = (doc as any).lastAutoTable?.finalY || 155;
    doc.setFillColor(...EMERALD);
    doc.circle(16, tableEndY + 5, 0.9, "F");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(
      "= 1 Handicap Stroke Received (based on Playing Handicap vs. Stroke Index). Write GROSS score in each hole box.",
      19,
      tableEndY + 5.8
    );

    const sigY = Math.min(182, tableEndY + 10);
    doc.setDrawColor(...BORDER);
    doc.setFillColor(...SOFT_BG);
    doc.roundedRect(14, sigY, pageW - 28, 18, 2, 2, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(...INK);
    doc.text("Marker Signature: ___________________________________", 20, sigY + 11);
    doc.text("Player Signature: ___________________________________", 122, sigY + 11);
    doc.text("Verified Time: ___________________", 224, sigY + 11);
  });

  drawFooter(doc, tournament.name);
  doc.save(`${sanitizeFilename(tournament.name)}_Round${day}_Scorecards.pdf`);
}

export interface OfficialResultsPdfParams {
  tournament: {
    id: string;
    name: string;
    startDate?: string | null;
    endDate?: string | null;
    scoringType?: string | null;
    sponsors?: TournamentSponsor[] | null;
  };
  rows: {
    position: string;
    playerName: string;
    division: string;
    handicap: string;
    roundScores?: (number | string)[];
    thru: string;
    total: string;
    toPar: string;
    status?: string;
  }[];
  totalDays: number;
  divisionLabel?: string;
  genderLabel?: string;
  scoringLabel?: string;
  courseName?: string | null;
}

/**
 * 4. Official Results / Noticeboard Sheet PDF (A4 Portrait)
 */
export function exportOfficialResultsPdf({
  tournament,
  rows,
  totalDays,
  divisionLabel = "All Divisions",
  genderLabel = "All",
  scoringLabel = "GROSS",
  courseName,
}: OfficialResultsPdfParams) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const titleSponsor = getTitleSponsor(tournament.sponsors);

  // Header
  doc.setFillColor(...INK);
  doc.rect(0, 0, pageW, 30, "F");
  doc.setFillColor(...EMERALD);
  doc.rect(0, 28, pageW, 2, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(255, 255, 255);
  doc.text(tournament.name.toUpperCase(), 14, 13);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  const subParts = [
    `OFFICIAL RESULTS (${scoringLabel})`,
    divisionLabel,
    genderLabel !== "All" ? genderLabel : "",
    courseName || "",
  ].filter(Boolean);
  doc.text(subParts.join("  •  "), 14, 21);

  if (titleSponsor) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(110, 231, 183);
    doc.text("PRESENTED BY", pageW - 14, 11, { align: "right" });
    doc.setFontSize(10.5);
    doc.setTextColor(255, 255, 255);
    doc.text(titleSponsor.name, pageW - 14, 18, { align: "right" });
  }

  const showRounds = totalDays > 1 && totalDays <= 4;
  const roundHeaders = showRounds
    ? Array.from({ length: totalDays }, (_, i) => `R${i + 1}`)
    : [];

  const head = [
    ["POS", "PLAYER", "DIVISION", "HCP", ...roundHeaders, "THRU", "TOTAL", "TO PAR"],
  ];

  const body = rows.map((r) => [
    r.position,
    r.playerName,
    r.division,
    r.handicap,
    ...(showRounds
      ? Array.from({ length: totalDays }, (_, i) =>
          r.roundScores?.[i] !== undefined && r.roundScores?.[i] !== null
            ? String(r.roundScores[i])
            : "—"
        )
      : []),
    r.thru,
    r.total,
    r.status && r.status !== "ACTIVE" ? r.status : r.toPar,
  ]);

  autoTable(doc, {
    startY: 36,
    head,
    body: body.length > 0 ? body : [["—", "No scored players found", "", "", ...roundHeaders.map(() => ""), "", "", ""]],
    theme: "striped",
    headStyles: {
      fillColor: EMERALD,
      textColor: 255,
      fontStyle: "bold",
      fontSize: 8.5,
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: INK,
      cellPadding: 2.5,
    },
    columnStyles: {
      0: { cellWidth: 14, halign: "center", fontStyle: "bold" },
      1: { fontStyle: "bold" },
      3: { halign: "center" },
    },
    margin: { left: 14, right: 14, bottom: 26 },
  });

  // Committee Sign-off block
  const lastY = (doc as any).lastAutoTable?.finalY || 120;
  const pageH = doc.internal.pageSize.getHeight();
  const signY = lastY + 12 > pageH - 28 ? (doc.addPage(), 24) : lastY + 12;

  doc.setDrawColor(...BORDER);
  doc.setFillColor(...SOFT_BG);
  doc.roundedRect(14, signY, pageW - 28, 16, 2, 2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...INK);
  doc.text("Tournament Director / Committee Chair: _______________________________", 18, signY + 10);
  doc.text("Date: ___________________", pageW - 56, signY + 10);

  drawFooter(doc, tournament.name);
  doc.save(`${sanitizeFilename(tournament.name)}_${sanitizeFilename(divisionLabel)}_Results.pdf`);
}
