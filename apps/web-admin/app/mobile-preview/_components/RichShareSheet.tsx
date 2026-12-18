"use client";

import React, { useState } from "react";
import {
  Copy,
  Download,
  FileText,
  Image as ImageIcon,
  MessageCircle,
  Share2,
  X,
} from "lucide-react";
import { copyTextToClipboard } from "../_lib/helpers";

export interface RichSharePayload {
  eyebrow: string;
  title: string;
  subtitle?: string;
  heroValue?: string;
  heroLabel?: string;
  details?: Array<{ label: string; value: string }>;
  qrDataUrl?: string | null;
  shareText: string;
  shareUrl?: string;
  fileNameBase: string;
}

interface RichShareSheetProps {
  payload: RichSharePayload | null;
  onClose: () => void;
  showToast?: (msg: string, type?: "success" | "error" | "info", title?: string) => void;
}

async function loadImageEl(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2,
): string[] {
  const words = String(text || "").split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && cur) {
      lines.push(cur);
      cur = w;
      if (lines.length >= maxLines) break;
    } else {
      cur = test;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines;
}

async function buildBrandedSharePng(payload: RichSharePayload): Promise<Blob> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // Warm editorial cream canvas
  ctx.fillStyle = "#f5f1e6";
  ctx.fillRect(0, 0, W, H);

  // Outer card surface (deep forest)
  drawRoundedRect(ctx, 64, 64, W - 128, H - 128, 52);
  ctx.fillStyle = "#0f3d2e";
  ctx.fill();

  // Subtle decorative emerald glow
  const grad = ctx.createRadialGradient(W - 140, 160, 40, W - 140, 160, 460);
  grad.addColorStop(0, "rgba(201, 242, 107, 0.22)");
  grad.addColorStop(1, "rgba(201, 242, 107, 0)");
  ctx.fillStyle = grad;
  ctx.fill();

  // Brand pill header
  drawRoundedRect(ctx, 120, 124, 244, 52, 26);
  ctx.fillStyle = "#c9f26b";
  ctx.fill();
  ctx.fillStyle = "#0f3d2e";
  ctx.font = "800 22px Inter, system-ui, sans-serif";
  ctx.fillText("OPENCLUBOS", 160, 158);

  // Eyebrow
  ctx.fillStyle = "rgba(201, 242, 107, 0.9)";
  ctx.font = "700 22px Inter, system-ui, sans-serif";
  ctx.fillText(payload.eyebrow.toUpperCase(), 120, 238);

  // Title
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 58px 'Plus Jakarta Sans Variable', 'Plus Jakarta Sans', system-ui, sans-serif";
  const titleLines = wrapCanvasText(ctx, payload.title, W - 240, 2);
  let y = 308;
  for (const line of titleLines) {
    ctx.fillText(line, 120, y);
    y += 70;
  }

  // Subtitle
  if (payload.subtitle) {
    ctx.fillStyle = "rgba(245, 241, 230, 0.72)";
    ctx.font = "500 28px Inter, system-ui, sans-serif";
    const subLines = wrapCanvasText(ctx, payload.subtitle, W - 240, 2);
    y += 8;
    for (const line of subLines) {
      ctx.fillText(line, 120, y);
      y += 38;
    }
  }

  // Hero metric card (warm paper)
  y = Math.max(y + 36, 490);
  if (payload.heroValue) {
    drawRoundedRect(ctx, 120, y, W - 240, 210, 36);
    ctx.fillStyle = "#fffdf7";
    ctx.fill();
    if (payload.heroLabel) {
      ctx.fillStyle = "#1f6b4f";
      ctx.font = "700 22px Inter, system-ui, sans-serif";
      ctx.fillText(payload.heroLabel.toUpperCase(), 164, y + 60);
    }
    ctx.fillStyle = "#0f3d2e";
    ctx.font = "700 84px 'Plus Jakarta Sans Variable', 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(payload.heroValue.slice(0, 18), 164, y + 160);
    y += 248;
  }

  // Optional QR image + details
  const details = (payload.details || []).slice(0, 4);
  if (payload.qrDataUrl) {
    const qrImg = await loadImageEl(payload.qrDataUrl);
    if (qrImg) {
      drawRoundedRect(ctx, W - 360, y, 240, 240, 28);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.drawImage(qrImg, W - 340, y + 20, 200, 200);
    }
  }

  const detailMaxW = payload.qrDataUrl ? W - 520 : W - 240;
  let dy = y + 28;
  for (const row of details) {
    ctx.fillStyle = "rgba(201, 242, 107, 0.8)";
    ctx.font = "700 18px Inter, system-ui, sans-serif";
    ctx.fillText(row.label.toUpperCase(), 120, dy);
    ctx.fillStyle = "#ffffff";
    ctx.font = "600 28px Inter, system-ui, sans-serif";
    const clipped = wrapCanvasText(ctx, row.value, detailMaxW, 1)[0] || row.value;
    ctx.fillText(clipped, 120, dy + 36);
    dy += 82;
  }

  // Footer
  ctx.fillStyle = "rgba(245, 241, 230, 0.55)";
  ctx.font = "500 22px Inter, system-ui, sans-serif";
  ctx.fillText("Shared via OpenClubOS · Golf Operating System", 120, H - 120);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Could not generate share image"))),
      "image/png",
      0.95,
    );
  });
}

async function buildBrandedSharePdf(pngBlob: Blob): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not encode PNG"));
    reader.readAsDataURL(pngBlob);
  });
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: [148, 185] });
  doc.addImage(dataUrl, "PNG", 0, 0, 148, 185);
  return doc.output("blob");
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function RichShareSheet({ payload, onClose, showToast }: RichShareSheetProps) {
  const [busyMode, setBusyMode] = useState<"png" | "pdf" | null>(null);
  if (!payload) return null;

  const fullText = payload.shareUrl
    ? `${payload.shareText}\n${payload.shareUrl}`
    : payload.shareText;

  const handleShareFile = async (kind: "png" | "pdf") => {
    if (busyMode) return;
    setBusyMode(kind);
    try {
      const pngBlob = await buildBrandedSharePng(payload);
      const blob = kind === "pdf" ? await buildBrandedSharePdf(pngBlob) : pngBlob;
      const ext = kind === "pdf" ? "pdf" : "png";
      const mime = kind === "pdf" ? "application/pdf" : "image/png";
      const fileName = `${payload.fileNameBase}.${ext}`;
      const file = new File([blob], fileName, { type: mime });

      if (
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          title: payload.title,
          text: payload.shareText,
          files: [file],
        });
        showToast?.(`Shared ${ext.toUpperCase()} card!`, "success", "SHARED");
        onClose();
        return;
      }

      // Safe fallback on desktop / WebViews without file-share support: download file directly
      triggerBlobDownload(blob, fileName);
      showToast?.(
        `Saved ${fileName} — attach it directly in WhatsApp or any app.`,
        "success",
        kind === "pdf" ? "PDF SAVED" : "IMAGE SAVED",
      );
      onClose();
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        showToast?.("Could not generate share card right now.", "error", "SHARE FAILED");
      }
    } finally {
      setBusyMode(null);
    }
  };

  const handleWhatsApp = () => {
    const waUrl = `https://wa.me/?text=${encodeURIComponent(fullText)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
    onClose();
  };

  const handleCopy = async () => {
    await copyTextToClipboard(fullText);
    showToast?.("Copied to clipboard!", "success", "COPIED");
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[90] bg-[#0F172A]/55 backdrop-blur-[2px] flex items-end justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[430px] rounded-t-[28px] sm:rounded-[28px] bg-[#f5f1e6] border border-[#0f3d2e]/12 p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-[#0f3d2e]/15 mx-auto" />
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f] block">
              SHARE CARD
            </span>
            <h3
              className="font-serif text-[20px] font-bold text-[#0f3d2e] truncate"
              style={{ fontFamily: "'Plus Jakarta Sans Variable', 'Plus Jakarta Sans', sans-serif" }}
            >
              {payload.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share sheet"
            className="w-9 h-9 shrink-0 rounded-full bg-white border border-[#0f3d2e]/12 grid place-items-center text-[#0f3d2e] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mini Editorial Card Preview */}
        <div className="rounded-[22px] bg-[#0f3d2e] text-white p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#c9f26b] block">
              {payload.eyebrow}
            </span>
            <p
              className="font-serif text-[17px] font-bold truncate mt-0.5"
              style={{ fontFamily: "'Plus Jakarta Sans Variable', 'Plus Jakarta Sans', sans-serif" }}
            >
              {payload.heroValue || payload.title}
            </p>
            {payload.subtitle && (
              <p className="text-[11.5px] text-white/70 truncate mt-0.5">{payload.subtitle}</p>
            )}
          </div>
          <div className="w-11 h-11 shrink-0 rounded-[14px] bg-[#c9f26b] text-[#0f3d2e] grid place-items-center">
            <Share2 className="w-5 h-5" />
          </div>
        </div>

        {/* Primary Rich Format Options: Image (PNG) + PDF */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={busyMode !== null}
            onClick={() => void handleShareFile("png")}
            className="h-12 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
          >
            <ImageIcon className="w-4 h-4 text-[#c9f26b]" />
            <span>{busyMode === "png" ? "Building..." : "Share Image"}</span>
          </button>
          <button
            type="button"
            disabled={busyMode !== null}
            onClick={() => void handleShareFile("pdf")}
            className="h-12 rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/15 text-[#0f3d2e] text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
          >
            <FileText className="w-4 h-4 text-[#1f6b4f]" />
            <span>{busyMode === "pdf" ? "Building..." : "Share PDF"}</span>
          </button>
        </div>

        {/* Quick Fallbacks: WhatsApp Text + Copy */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleWhatsApp}
            className="h-11 rounded-full bg-[#c9f26b] hover:bg-[#bdf052] text-[#0f3d2e] text-[12.5px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            <span>WhatsApp</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="h-11 rounded-full bg-white hover:bg-[#fffdf7] border border-[#0f3d2e]/12 text-[#0f3d2e] text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Copy className="w-4 h-4 text-[#1f6b4f]" />
            <span>Copy Text</span>
          </button>
        </div>
      </div>
    </div>
  );
}
