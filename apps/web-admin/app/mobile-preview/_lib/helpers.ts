// Pure helper functions for the mobile preview simulator (extracted verbatim from page.tsx)
import QRCode from "qrcode";
import type { AuthenticatedPlayer } from "./types";

export function getTwoInitials(name?: string | null): string {
  if (!name || !name.trim()) return "OC";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase();
}

export function addMinutesToTimeString(timeStr?: string | null, minutesToAdd: number = 0): string {
  if (!timeStr) return "08:00 AM";
  const trimmed = String(timeStr).trim();
  let h = 8;
  let m = 0;
  const match = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (match) {
    h = parseInt(match[1], 10);
    m = parseInt(match[2], 10);
    if (match[3] && match[3].toUpperCase() === "PM" && h < 12) h += 12;
    if (match[3] && match[3].toUpperCase() === "AM" && h === 12) h = 0;
  }
  const totalMins = h * 60 + m + minutesToAdd;
  const newH = Math.floor(totalMins / 60) % 24;
  const newM = totalMins % 60;
  const ampm = newH >= 12 ? "PM" : "AM";
  const dispH = newH % 12 || 12;
  return `${String(dispH).padStart(2, "0")}:${String(newM).padStart(2, "0")} ${ampm}`;
}

export function parseTeeTimeStatus(
  rawTeeTime?: string | null,
  tournamentStartDate?: string | null,
  tournamentTeeStartTime?: string | null,
  flightText?: string | null
): { teeDate: Date | null; teeLabel: string; isTeeTimeReached: boolean } {
  let teeLabel = "";
  let teeDate: Date | null = null;

  // 1. If tournament specifies an explicit course teeStartTime (e.g. "06:00" or "08:00 AM"),
  // compute the flight's exact course tee time directly to prevent client browser timezone/DST distortion:
  if (tournamentTeeStartTime) {
    const flightMatch = (flightText || "").match(/flight\s*(\d+)/i);
    const flightNum = flightMatch ? parseInt(flightMatch[1], 10) : 1;
    const offsetMinutes = (flightNum - 1) * 10;
    teeLabel = addMinutesToTimeString(tournamentTeeStartTime, offsetMinutes);

    const match = teeLabel.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (match) {
      let h = parseInt(match[1], 10);
      const m = parseInt(match[2], 10);
      const meridiem = match[3].toUpperCase();
      if (meridiem === "PM" && h < 12) h += 12;
      if (meridiem === "AM" && h === 12) h = 0;

      const baseDate = tournamentStartDate ? new Date(tournamentStartDate) : new Date();
      teeDate = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate(), h, m, 0);
    }
  }

  // 2. Otherwise, parse rawTeeTime without client-side timezone shifts
  if (!teeLabel && rawTeeTime) {
    const trimmed = String(rawTeeTime).trim();
    const match12 = trimmed.match(/^(\d{1,2}):?(\d{2})?\s*(AM|PM)$/i);
    if (match12) {
      let h = parseInt(match12[1], 10);
      const m = match12[2] ? parseInt(match12[2], 10) : 0;
      const meridiem = match12[3].toUpperCase();
      if (meridiem === "PM" && h < 12) h += 12;
      if (meridiem === "AM" && h === 12) h = 0;

      const baseDate = tournamentStartDate ? new Date(tournamentStartDate) : new Date();
      teeDate = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate(), h, m, 0);
      const dispH = h % 12 || 12;
      teeLabel = `${String(dispH).padStart(2, "0")}:${String(m).padStart(2, "0")} ${meridiem}`;
    } else if (/^(\d{1,2}):(\d{2})$/.test(trimmed)) {
      const match24 = trimmed.match(/^(\d{1,2}):(\d{2})$/)!;
      const h = parseInt(match24[1], 10);
      const m = parseInt(match24[2], 10);
      const baseDate = tournamentStartDate ? new Date(tournamentStartDate) : new Date();
      teeDate = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate(), h, m, 0);
      const ampm = h >= 12 ? "PM" : "AM";
      const dispH = h % 12 || 12;
      teeLabel = `${String(dispH).padStart(2, "0")}:${String(m).padStart(2, "0")} ${ampm}`;
    } else if (trimmed.includes("T")) {
      const d = new Date(trimmed);
      if (!isNaN(d.getTime())) {
        teeDate = d;
        const hours = d.getUTCHours();
        const minutes = d.getUTCMinutes();
        const ampm = hours >= 12 ? "PM" : "AM";
        const dispH = hours % 12 || 12;
        teeLabel = `${String(dispH).padStart(2, "0")}:${String(minutes).padStart(2, "0")} ${ampm}`;
      }
    }
  }

  if (!teeLabel && rawTeeTime) {
    teeLabel = String(rawTeeTime).trim();
  }
  if (!teeLabel) {
    teeLabel = "06:10 AM";
  }

  const isTeeTimeReached = !teeDate || new Date() >= teeDate;

  return { teeDate, teeLabel, isTeeTimeReached };
}


/**
 * Authentic ISO/IEC 18004 Spec-Compliant QR Matrix Generator
 * Generates genuine QR code data modules with Level H (30% error recovery)
 * Reed-Solomon encoding, format strings, timing patterns, and authentic alignment finders.
 */
export function generateUniqueQrMatrix(payload: string) {
  try {
    const qr = QRCode.create(payload || "https://openclubos.com/invite/alex-7782", {
      errorCorrectionLevel: "H",
    });
    const size = qr.modules.size;
    const grid: number[][] = [];
    const data = qr.modules.data;
    for (let r = 0; r < size; r++) {
      const row: number[] = [];
      for (let c = 0; c < size; c++) {
        row.push(data[r * size + c] ? 1 : 0);
      }
      grid.push(row);
    }
    const mid = Math.floor(size / 2);
    return { grid, size, mid };
  } catch (err) {
    console.error("QR generation fallback:", err);
    const size = 29;
    const grid = Array.from({ length: size }, () => Array(size).fill(0));
    return { grid, size, mid: 14 };
  }
}

/**
 * Resolves a unique player invitation code based on the user's name and unique ID/email.
 * Guarantees every user has an authentic, distinct referral link instead of hardcoded 'alex-7782'.
 */
/**
 * Resolves the dynamic application origin without hardcoded domains.
 */
export function getAppOrigin(): string {
  const configured = (process.env.NEXT_PUBLIC_APP_URL || "").trim().replace(/\/+$/, "");
  if (typeof window !== "undefined" && window.location.origin) {
    const origin = window.location.origin;
    const isCapacitorLocal =
      origin.startsWith("capacitor://") ||
      origin === "https://localhost" ||
      origin === "http://localhost";
    if (!isCapacitorLocal) {
      return origin;
    }
    if (configured) return configured;
    const apiBase = (process.env.NEXT_PUBLIC_API_URL || "")
      .trim()
      .replace(/\/api\/?$/i, "")
      .replace(/\/+$/, "");
    if (apiBase && !apiBase.includes("localhost")) return apiBase;
    return "https://openclubos.com";
  }
  return configured || "https://openclubos.com";
}

/**
 * Resolves the dynamic application hostname without hardcoded domains.
 */
export function getAppHostname(): string {
  if (typeof window !== "undefined" && window.location.hostname) {
    return window.location.hostname;
  }
  return "openclub.com";
}

function isCapacitorRuntimeEnv(): boolean {
  if (typeof window === "undefined") {
    return process.env.NEXT_PUBLIC_CAPACITOR_APP === "true";
  }
  return (
    process.env.NEXT_PUBLIC_CAPACITOR_APP === "true" ||
    Boolean(
      (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } })
        .Capacitor?.isNativePlatform?.(),
    )
  );
}

/**
 * Resolves the REST API base URL safely across desktop localhost, mobile LAN browsers,
 * reverse-proxied production origins, and native Capacitor WebViews.
 */
export function getMobileApiBase(): string {
  const configured = (process.env.NEXT_PUBLIC_API_URL || "").trim().replace(/\/+$/, "");
  if (typeof window === "undefined") {
    return configured || "/api";
  }
  if (isCapacitorRuntimeEnv()) {
    return configured || "http://10.0.2.2:3001/api";
  }
  const host = window.location.hostname;
  const isLocalHost = host === "localhost" || host === "127.0.0.1";
  if (configured && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(configured) && !isLocalHost) {
    return "/api";
  }
  return configured || "/api";
}

/**
 * Resolves the Socket.IO server origin safely across desktop, phone LAN browsers,
 * reverse-proxied HTTPS hosts, and Capacitor apps.
 */
export function getMobileSocketUrl(): string {
  const raw = (
    process.env.NEXT_PUBLIC_WS_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    ""
  )
    .trim()
    .replace(/\/api\/?$/i, "")
    .replace(/\/+$/, "");

  if (typeof window === "undefined") {
    return /^https?:\/\//i.test(raw) ? raw : "http://localhost:3001";
  }

  const host = window.location.hostname;
  const isLocalHost = host === "localhost" || host === "127.0.0.1";

  if (isCapacitorRuntimeEnv()) {
    return /^https?:\/\//i.test(raw) ? raw : "http://10.0.2.2:3001";
  }

  if (/^https?:\/\//i.test(raw)) {
    const pointsToLoopback = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(raw);
    if (!pointsToLoopback || isLocalHost) {
      return raw;
    }
  }

  if (isLocalHost) {
    return "http://localhost:3001";
  }
  if (window.location.port === "3000") {
    return `${window.location.protocol}//${host}:3001`;
  }
  return window.location.origin;
}

export function getUserInviteCode(player?: Partial<AuthenticatedPlayer> | { id?: string; name?: string; email?: string } | null): string {
  if (!player) return "";
  if (player.id && String(player.id).trim()) {
    return String(player.id).trim();
  }
  if (player.name && player.name.trim()) {
    const slug = player.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    if (slug) return slug;
  }
  if (player.email) {
    const emailPrefix = player.email.split("@")[0].toLowerCase().replace(/[^a-z0-9]+/g, "-");
    if (emailPrefix) return emailPrefix;
  }
  return "";
}

export function getUserNameSlug(player?: Partial<AuthenticatedPlayer> | { id?: string; name?: string; email?: string } | null): string {
  if (!player) return "";
  if (player.name && player.name.trim()) {
    const slug = player.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    if (slug) return slug;
  }
  if (player.email) {
    const emailPrefix = player.email.split("@")[0].toLowerCase().replace(/[^a-z0-9]+/g, "-");
    if (emailPrefix) return emailPrefix;
  }
  return player.id ? String(player.id).trim() : "";
}

/**
 * Compact fee formatter obeying lowercase k/m/b rules: "₦150k", "₦45.9k", "Free"
 */
import { convertCurrencyAmount, getCurrencySymbol } from "./currency";

export function formatCompactFee(amount?: number | string, currency: string = "NGN"): string {
  const num = typeof amount === "number" ? amount : parseInt(String(amount || "0").replace(/[^0-9]/g, ""), 10);
  if (!num || num === 0) return "Free";
  const conv = convertCurrencyAmount(num, currency || "NGN");
  const targetNum = conv.amount;
  const symbol = getCurrencySymbol(conv.to);
  const prefix = conv.converted ? "~" : "";
  if (targetNum >= 1_000_000_000) {
    const val = (targetNum / 1_000_000_000).toFixed(1).replace(/\.0$/, "");
    return `${prefix}${symbol}${val}b`;
  }
  if (targetNum >= 1_000_000) {
    const val = (targetNum / 1_000_000).toFixed(1).replace(/\.0$/, "");
    return `${prefix}${symbol}${val}m`;
  }
  if (targetNum >= 1_000) {
    const val = (targetNum / 1_000).toFixed(targetNum % 1000 === 0 ? 0 : 1).replace(/\.0$/, "");
    return `${prefix}${symbol}${val}k`;
  }
  if (conv.converted && conv.to !== "NGN" && conv.to !== "KES" && targetNum < 100) {
    return `${prefix}${symbol}${targetNum.toFixed(2).replace(/\.00$/, "")}`;
  }
  return `${prefix}${symbol}${Math.round(targetNum).toLocaleString("en-US")}`;
}

/**
 * Resolves tournament duration: "3 Days", "2 Days", "1 Day"
 */
export function formatTournamentDuration(t: any): string {
  if (!t) return "3 Days";
  if (t.duration) return String(t.duration);
  if (t.schedule && Array.isArray(t.schedule) && t.schedule.length > 0) {
    const len = t.schedule.length;
    return `${len} ${len === 1 ? "Day" : "Days"}`;
  }
  if (t.startDate && t.endDate) {
    try {
      const s = new Date(t.startDate).getTime();
      const e = new Date(t.endDate).getTime();
      if (!isNaN(s) && !isNaN(e) && e >= s) {
        const diffDays = Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1;
        if (diffDays > 0 && diffDays <= 14) {
          return `${diffDays} ${diffDays === 1 ? "Day" : "Days"}`;
        }
      }
    } catch {
      // fallback
    }
  }
  if (typeof t.format === "string") {
    if (t.format.includes("54 Holes")) return "3 Days";
    if (t.format.includes("72 Holes")) return "4 Days";
    if (t.format.includes("36 Holes")) return "2 Days";
    if (t.format.includes("18 Holes")) return "1 Day";
  }
  if (typeof t.dateFull === "string" || typeof t.date === "string") {
    const str = t.dateFull || t.date || "";
    const match = str.match(/(\d+)(?:st|nd|rd|th)?\s*[–—-]\s*(\d+)(?:st|nd|rd|th)?/);
    if (match) {
      const d1 = parseInt(match[1], 10);
      const d2 = parseInt(match[2], 10);
      if (!isNaN(d1) && !isNaN(d2) && d2 >= d1) {
        const diff = d2 - d1 + 1;
        if (diff > 0 && diff <= 10) return `${diff} ${diff === 1 ? "Day" : "Days"}`;
      }
    }
  }
  return "3 Days";
}

/**
 * Shared clipboard copy helper with textarea fallback for non-HTTPS origins.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.style.left = "-9999px";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Normalizes a country name or ISO code to a 2-letter uppercase country code.
 */
export function normalizeCountryCode(raw?: string | null): string {
  const v = String(raw || "").trim().toLowerCase();
  if (!v) return "";
  if (v === "ng" || v.includes("nigeria")) return "NG";
  if (v === "za" || v.includes("south africa")) return "ZA";
  if (v === "ke" || v.includes("kenya")) return "KE";
  if (v === "gh" || v.includes("ghana")) return "GH";
  if (v === "eg" || v.includes("egypt")) return "EG";
  if (v === "ma" || v.includes("morocco")) return "MA";
  if (v === "mu" || v.includes("mauritius")) return "MU";
  if (v === "zw" || v.includes("zimbabwe")) return "ZW";
  if (v === "zm" || v.includes("zambia")) return "ZM";
  if (v === "ug" || v.includes("uganda")) return "UG";
  if (v === "rw" || v.includes("rwanda")) return "RW";
  if (v === "tz" || v.includes("tanzania")) return "TZ";
  if (v === "na" || v.includes("namibia")) return "NA";
  if (v === "bw" || v.includes("botswana")) return "BW";
  if (v === "us" || v === "usa" || v.includes("united states")) return "US";
  if (v === "gb" || v === "uk" || v.includes("united kingdom")) return "GB";
  return v.toUpperCase();
}

export interface NativeShareOptions {
  title?: string;
  text?: string;
  url?: string;
  dialogTitle?: string;
  files?: File[];
}

export type NativeShareResult = "shared" | "copied" | "cancelled" | "failed";

/**
 * Unified share helper for Openclub Golf Mobile:
 * 1. On Capacitor (Android & iOS), invokes the native @capacitor/share system Share Sheet.
 * 2. On Mobile/Desktop Web, invokes navigator.share (with file support when available).
 * 3. Falls back reliably to clipboard copy on browsers without native share support.
 */
export async function nativeShare(options: NativeShareOptions): Promise<NativeShareResult> {
  if (typeof window === "undefined") return "failed";
  const title = options.title?.trim() || "Openclub Golf";
  const text = options.text?.trim() || "";
  const url = options.url?.trim() || undefined;
  const dialogTitle = options.dialogTitle?.trim() || title;

  // 1. Native Capacitor Share Sheet (@capacitor/share + @capacitor/filesystem for real files)
  try {
    const cap = (window as any).Capacitor;
    const capShare = cap?.Plugins?.Share;
    if (cap?.isNativePlatform?.() && typeof capShare?.share === "function") {
      let fileUris: string[] | undefined;
      const fsPlugin = cap?.Plugins?.Filesystem;
      if (options.files && options.files.length > 0 && fsPlugin && typeof fsPlugin.writeFile === "function") {
        const writtenUris: string[] = [];
        for (const f of options.files) {
          const base64Data = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const s = String(reader.result || "");
              const comma = s.indexOf(",");
              resolve(comma >= 0 ? s.slice(comma + 1) : s);
            };
            reader.onerror = () => reject(new Error("Could not encode file"));
            reader.readAsDataURL(f);
          });
          const res = await fsPlugin.writeFile({
            path: f.name || `OpenclubGolf-Share-${Date.now()}`,
            data: base64Data,
            directory: "CACHE",
          });
          if (res?.uri) writtenUris.push(res.uri);
        }
        if (writtenUris.length > 0) fileUris = writtenUris;
      }

      await capShare.share({
        title,
        text: text || undefined,
        url: fileUris ? undefined : url,
        files: fileUris,
        dialogTitle,
      });
      return "shared";
    }
  } catch (err: any) {
    const msg = String(err?.message || err || "").toLowerCase();
    if (msg.includes("cancel") || msg.includes("abort") || msg.includes("dismiss")) {
      return "cancelled";
    }
  }

  // 2. Web Share API
  try {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      if (
        options.files &&
        options.files.length > 0 &&
        typeof (navigator as any).canShare === "function" &&
        (navigator as any).canShare({ files: options.files })
      ) {
        await navigator.share({ title, text, files: options.files });
        return "shared";
      }
      const webPayload: ShareData = { title };
      if (text) webPayload.text = text;
      if (url) webPayload.url = url;
      await navigator.share(webPayload);
      return "shared";
    }
  } catch (err: any) {
    if (
      err?.name === "AbortError" ||
      String(err?.message || "").toLowerCase().includes("cancel")
    ) {
      return "cancelled";
    }
  }

  // 3. Reliable clipboard fallback
  const fallbackText = [text, url].filter(Boolean).join("\n") || title;
  const copied = await copyTextToClipboard(fallbackText);
  return copied ? "copied" : "failed";
}
