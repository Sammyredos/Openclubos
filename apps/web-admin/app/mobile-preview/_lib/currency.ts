"use client";

import { useEffect, useState } from "react";
import { SUPPORTED_CURRENCIES } from "./i18n";

export interface FxRatesSnapshot {
  base: string;
  rates: Record<string, number>;
  updatedAt: string;
  source: "live" | "fallback";
}

/**
 * Fallback exchange rates relative to 1 NGN (used instantaneously before live fetch resolves
 * or when completely offline on Capacitor).
 */
export const FALLBACK_NGN_RATES: Record<string, number> = {
  NGN: 1,
  USD: 0.00064,
  GBP: 0.00051,
  EUR: 0.00059,
  ZAR: 0.0117,
  KES: 0.0825,
  GHS: 0.0096,
  CAD: 0.00089,
  AED: 0.00235,
};

const FX_STORAGE_KEY = "openclub_fx_rates_v1";
const FX_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

let memorySnapshot: FxRatesSnapshot | null = null;
let inflightFxPromise: Promise<FxRatesSnapshot> | null = null;
const fxListeners = new Set<(snap: FxRatesSnapshot) => void>();
let activeCurrencyCache: string | null = null;
const currencyListeners = new Set<(code: string) => void>();

export function getCurrencySymbol(code?: string | null): string {
  const upper = String(code || "NGN").trim().toUpperCase();
  const match = SUPPORTED_CURRENCIES.find((c) => c.code === upper);
  if (match) return match.symbol;
  if (upper === "USD") return "$";
  if (upper === "GBP") return "£";
  if (upper === "EUR") return "€";
  if (upper === "NGN") return "₦";
  return `${upper} `;
}

export function getActivePreferredCurrency(): string {
  if (activeCurrencyCache) return activeCurrencyCache;
  if (typeof window === "undefined") return "NGN";
  try {
    const raw = localStorage.getItem("openclub_player_prefs_v1");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.preferredCurrency) {
        activeCurrencyCache = String(parsed.preferredCurrency).trim().toUpperCase();
        return activeCurrencyCache;
      }
    }
  } catch {
    // ignore storage errors
  }
  return "NGN";
}

export function setActivePreferredCurrency(code?: string | null) {
  const next = String(code || "NGN").trim().toUpperCase();
  if (!next) return;
  activeCurrencyCache = next;
  currencyListeners.forEach((fn) => fn(next));
}

export function usePreferredCurrency() {
  const [currency, setCurrency] = useState<string>(() => getActivePreferredCurrency());
  const [fx, setFx] = useState<FxRatesSnapshot>(() => getCachedFxRates());

  useEffect(() => {
    setCurrency(getActivePreferredCurrency());
    setFx(getCachedFxRates());
    const onCur = (next: string) => setCurrency(next);
    const onFx = (snap: FxRatesSnapshot) => setFx(snap);
    currencyListeners.add(onCur);
    fxListeners.add(onFx);
    return () => {
      currencyListeners.delete(onCur);
      fxListeners.delete(onFx);
    };
  }, []);

  const formatMoney = (
    amount: number,
    baseCurrency = "NGN",
    options?: { showBillingNote?: boolean; prefixTilde?: boolean },
  ) =>
    formatConvertedMoney(amount, baseCurrency, currency, {
      ...options,
      ratesOverride: fx.rates,
    }).display;

  const formatFeeText = (
    rawFee?: string | number | null,
    baseCurrency = "NGN",
    options?: { showBillingNote?: boolean; freeLabel?: string },
  ) => {
    if (rawFee === null || rawFee === undefined || rawFee === "") {
      return options?.freeLabel ?? "Free";
    }
    if (typeof rawFee === "number") {
      if (rawFee <= 0) return options?.freeLabel ?? "Free";
      return formatMoney(rawFee, baseCurrency, options);
    }
    const trimmed = String(rawFee).trim();
    if (!trimmed || /^free$/i.test(trimmed)) return options?.freeLabel ?? "Free";
    // Detect embedded currency symbol if baseCurrency wasn't explicit
    let detectedBase = baseCurrency || "NGN";
    if (trimmed.includes("$") && !trimmed.includes("C$")) detectedBase = "USD";
    else if (trimmed.includes("£")) detectedBase = "GBP";
    else if (trimmed.includes("€")) detectedBase = "EUR";
    else if (trimmed.includes("₦")) detectedBase = "NGN";

    const numMatch = trimmed.match(/([\d,]+(?:\.\d+)?)\s*([kKmM])?/);
    if (!numMatch) return trimmed;
    let parsed = parseFloat(numMatch[1].replace(/,/g, ""));
    if (!Number.isFinite(parsed) || parsed <= 0) return options?.freeLabel ?? "Free";
    if (numMatch[2]?.toLowerCase() === "k") parsed *= 1000;
    if (numMatch[2]?.toLowerCase() === "m") parsed *= 1_000_000;
    return formatMoney(parsed, detectedBase, options);
  };

  return { currency, fx, formatMoney, formatFeeText };
}

export function getCachedFxRates(): FxRatesSnapshot {
  if (memorySnapshot) return memorySnapshot;
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem(FX_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as FxRatesSnapshot;
        if (parsed?.rates && typeof parsed.rates.USD === "number") {
          memorySnapshot = parsed;
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
  }
  return {
    base: "NGN",
    rates: FALLBACK_NGN_RATES,
    updatedAt: new Date(0).toISOString(),
    source: "fallback",
  };
}

export function subscribeFxRates(cb: (snap: FxRatesSnapshot) => void): () => void {
  fxListeners.add(cb);
  return () => {
    fxListeners.delete(cb);
  };
}

export async function fetchLiveFxRates(force = false): Promise<FxRatesSnapshot> {
  const cached = getCachedFxRates();
  const ageMs = Date.now() - new Date(cached.updatedAt || 0).getTime();
  if (!force && cached.source === "live" && ageMs < FX_TTL_MS) {
    return cached;
  }
  if (inflightFxPromise) return inflightFxPromise;

  const apiBase = (process.env.NEXT_PUBLIC_API_URL || "/api").trim().replace(/\/+$/, "");
  inflightFxPromise = fetch(`${apiBase}/health/fx-rates`, { cache: "no-store" })
    .then(async (res) => {
      if (!res.ok) throw new Error(`FX HTTP ${res.status}`);
      const data = (await res.json()) as Partial<FxRatesSnapshot>;
      if (!data?.rates || typeof data.rates.USD !== "number") {
        throw new Error("Invalid FX payload");
      }
      const next: FxRatesSnapshot = {
        base: String(data.base || "NGN").toUpperCase(),
        rates: { ...FALLBACK_NGN_RATES, ...data.rates },
        updatedAt: data.updatedAt || new Date().toISOString(),
        source: data.source === "live" ? "live" : "fallback",
      };
      memorySnapshot = next;
      try {
        if (typeof window !== "undefined") {
          localStorage.setItem(FX_STORAGE_KEY, JSON.stringify(next));
        }
      } catch {
        // ignore storage quota errors
      }
      fxListeners.forEach((fn) => fn(next));
      return next;
    })
    .catch(() => cached)
    .finally(() => {
      inflightFxPromise = null;
    });

  return inflightFxPromise;
}

export function convertCurrencyAmount(
  amount: number,
  fromCurrency = "NGN",
  toCurrency?: string | null,
  ratesOverride?: Record<string, number>,
): { amount: number; from: string; to: string; converted: boolean } {
  const safeAmt = Number.isFinite(amount) ? amount : 0;
  const from = String(fromCurrency || "NGN").trim().toUpperCase();
  const to = String(toCurrency || getActivePreferredCurrency() || from)
    .trim()
    .toUpperCase();

  if (!to || to === from || safeAmt === 0) {
    return { amount: safeAmt, from, to: to || from, converted: false };
  }

  const rates = ratesOverride || getCachedFxRates().rates;
  const fromRate = rates[from];
  const toRate = rates[to];
  if (!fromRate || !toRate || fromRate <= 0 || toRate <= 0) {
    return { amount: safeAmt, from, to: from, converted: false };
  }

  const convertedAmt = (safeAmt / fromRate) * toRate;
  return { amount: convertedAmt, from, to, converted: true };
}

function formatRawCurrency(amount: number, currencyCode: string): string {
  const sym = getCurrencySymbol(currencyCode);
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  // Show 2 decimals for smaller amounts in major currencies (e.g. $12.50), whole numbers for larger/NGN/KES
  const needsDecimals =
    currencyCode !== "NGN" && currencyCode !== "KES" && abs > 0 && abs < 1000;
  const formattedNum = needsDecimals
    ? abs.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : Math.round(abs).toLocaleString();
  return `${sign}${sym}${formattedNum}`;
}

export function formatConvertedMoney(
  amount: number,
  baseCurrency = "NGN",
  targetCurrency?: string | null,
  options?: {
    showBillingNote?: boolean;
    prefixTilde?: boolean;
    ratesOverride?: Record<string, number>;
  },
): {
  display: string;
  original: string;
  converted: boolean;
  targetCurrency: string;
  baseCurrency: string;
  convertedAmount: number;
} {
  const base = String(baseCurrency || "NGN").trim().toUpperCase();
  const original = formatRawCurrency(amount, base);
  const conv = convertCurrencyAmount(
    amount,
    base,
    targetCurrency,
    options?.ratesOverride,
  );

  if (!conv.converted) {
    return {
      display: original,
      original,
      converted: false,
      targetCurrency: base,
      baseCurrency: base,
      convertedAmount: amount,
    };
  }

  const convertedFormatted = formatRawCurrency(conv.amount, conv.to);
  const tilde = options?.prefixTilde === false ? "" : "~";
  const display = options?.showBillingNote
    ? `${tilde}${convertedFormatted} (Billed as ${original})`
    : `${tilde}${convertedFormatted}`;

  return {
    display,
    original,
    converted: true,
    targetCurrency: conv.to,
    baseCurrency: base,
    convertedAmount: conv.amount,
  };
}
