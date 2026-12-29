"use client";

import React, { useEffect, useState } from "react";
import { Languages, Loader2 } from "lucide-react";
import { useMobileI18n, type SupportedLanguageCode } from "../_lib/i18n";

const clientTranslateCache = new Map<string, string>();

const LABELS: Record<
  Exclude<SupportedLanguageCode, "en">,
  { translate: string; translating: string; seeOriginal: string; translatedLabel: string }
> = {
  fr: {
    translate: "Traduire",
    translating: "Traduction...",
    seeOriginal: "Voir l'original",
    translatedLabel: "Traduit",
  },
  es: {
    translate: "Traducir",
    translating: "Traduciendo...",
    seeOriginal: "Ver original",
    translatedLabel: "Traducido",
  },
  pt: {
    translate: "Traduzir",
    translating: "Traduzindo...",
    seeOriginal: "Ver original",
    translatedLabel: "Traduzido",
  },
  ar: {
    translate: "ترجمة",
    translating: "جاري الترجمة...",
    seeOriginal: "عرض الأصل",
    translatedLabel: "مترجم",
  },
};

interface TranslatableTextProps {
  text?: string | null;
  className?: string;
  /** Use "light" on dark forest hero cards (e.g. Coach Bio), "dark" on cream/white cards */
  tone?: "dark" | "light";
}

export function TranslatableText({
  text,
  className = "text-sm text-[#0f3d2e]/70 leading-relaxed mt-2",
  tone = "dark",
}: TranslatableTextProps) {
  const { lang } = useMobileI18n();
  const cleanText = String(text || "").trim();
  const [translatedText, setTranslatedText] = useState<string | null>(null);
  const [showTranslated, setShowTranslated] = useState(false);
  const [loading, setLoading] = useState(false);

  // Reset when language or source text changes
  useEffect(() => {
    if (lang === "en" || !cleanText) {
      setTranslatedText(null);
      setShowTranslated(false);
      setLoading(false);
      return;
    }
    const key = `${lang}:::${cleanText}`;
    const mem = clientTranslateCache.get(key);
    if (mem) {
      setTranslatedText(mem);
      setShowTranslated(false);
      return;
    }
    try {
      const stored = sessionStorage.getItem(`oc_tr_${key}`);
      if (stored) {
        clientTranslateCache.set(key, stored);
        setTranslatedText(stored);
        setShowTranslated(false);
        return;
      }
    } catch {
      // ignore storage errors
    }
    setTranslatedText(null);
    setShowTranslated(false);
  }, [lang, cleanText]);

  if (!cleanText) return null;

  const handleToggleTranslate = async () => {
    if (lang === "en") return;
    if (showTranslated) {
      setShowTranslated(false);
      return;
    }
    if (translatedText) {
      setShowTranslated(true);
      return;
    }

    const key = `${lang}:::${cleanText}`;
    setLoading(true);
    try {
      const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
      const res = await fetch(`${backendBase}/translate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: cleanText, targetLang: lang }),
      });
      if (res.ok) {
        const data = await res.json();
        const result = String(data?.translatedText || "").trim();
        if (result) {
          clientTranslateCache.set(key, result);
          try {
            sessionStorage.setItem(`oc_tr_${key}`, result);
          } catch {
            // ignore quota errors
          }
          setTranslatedText(result);
          setShowTranslated(true);
        }
      }
    } catch {
      // Keep original text on network error
    } finally {
      setLoading(false);
    }
  };

  const ui = lang !== "en" ? LABELS[lang] : null;
  const displayedText = showTranslated && translatedText ? translatedText : cleanText;

  return (
    <div>
      <p className={className}>{displayedText}</p>
      {ui && (
        <button
          type="button"
          onClick={() => void handleToggleTranslate()}
          disabled={loading}
          className={`mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold shadow-2xs transition-colors cursor-pointer disabled:opacity-60 ${
            tone === "light"
              ? "bg-[#c9f26b] hover:bg-[#d8f68a] text-[#0f3d2e]"
              : "bg-[#0f3d2e] hover:bg-[#1f6b4f] text-[#c9f26b]"
          }`}
        >
          {loading ? (
            <Loader2 className="w-3 h-3 animate-spin shrink-0" />
          ) : (
            <Languages className="w-3 h-3 shrink-0" />
          )}
          <span>
            {loading
              ? ui.translating
              : showTranslated
                ? `${ui.translatedLabel} · ${ui.seeOriginal}`
                : ui.translate}
          </span>
        </button>
      )}
    </div>
  );
}
