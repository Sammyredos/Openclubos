"use client";

import React, { useEffect, useState } from "react";
import {
  Copy,
  Download,
  FileText,
  Image as ImageIcon,
  Loader2,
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
    if (!src.startsWith("data:") && !src.startsWith("blob:")) {
      img.crossOrigin = "anonymous";
    }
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

function dataUrlToBlob(dataUrl: string, fallbackMime = "image/png"): Blob {
  const parts = dataUrl.split(",");
  const mimeMatch = parts[0]?.match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : fallbackMime;
  const bin = atob(parts[1] || "");
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const str = String(reader.result || "");
      const idx = str.indexOf(",");
      resolve(idx >= 0 ? str.slice(idx + 1) : str);
    };
    reader.onerror = () => reject(new Error("Could not encode file"));
    reader.readAsDataURL(blob);
  });
}

async function buildBrandedSharePng(
  payload: RichSharePayload,
): Promise<{ blob: Blob; dataUrl: string }> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");

  // Wait briefly for web fonts if supported
  try {
    if (typeof document !== "undefined" && (document as any).fonts?.ready) {
      await Promise.race([
        (document as any).fonts.ready,
        new Promise((r) => setTimeout(r, 400)),
      ]);
    }
  } catch {
    // ignore
  }

  // Warm editorial cream canvas
  ctx.fillStyle = "#f5f1e6";
  ctx.fillRect(0, 0, W, H);

  // Outer card surface (deep forest)
  drawRoundedRect(ctx, 64, 64, W - 128, H - 128, 52);
  ctx.fillStyle = "#0f3d2e";
  ctx.fill();

  // Subtle decorative lime glow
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
  ctx.font = "800 22px 'TikTok Sans Variable', 'TikTok Sans', system-ui, sans-serif";
  ctx.fillText("OPENCLUB GOLF", 160, 158);

  // Eyebrow
  ctx.fillStyle = "rgba(201, 242, 107, 0.9)";
  ctx.font = "700 22px 'TikTok Sans Variable', 'TikTok Sans', system-ui, sans-serif";
  ctx.fillText(String(payload.eyebrow || "").toUpperCase(), 120, 238);

  // Title
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 58px 'TikTok Sans Variable', 'TikTok Sans', system-ui, sans-serif";
  const titleLines = wrapCanvasText(ctx, payload.title, W - 240, 2);
  let y = 308;
  for (const line of titleLines) {
    ctx.fillText(line, 120, y);
    y += 70;
  }

  // Subtitle
  if (payload.subtitle) {
    ctx.fillStyle = "rgba(245, 241, 230, 0.72)";
    ctx.font = "500 28px 'TikTok Sans Variable', 'TikTok Sans', system-ui, sans-serif";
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
      ctx.font = "700 22px 'TikTok Sans Variable', 'TikTok Sans', system-ui, sans-serif";
      ctx.fillText(payload.heroLabel.toUpperCase(), 164, y + 60);
    }
    ctx.fillStyle = "#0f3d2e";
    ctx.font = "700 84px 'TikTok Sans Variable', 'TikTok Sans', system-ui, sans-serif";
    ctx.fillText(String(payload.heroValue).slice(0, 18), 164, y + 160);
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
    ctx.font = "700 18px 'TikTok Sans Variable', 'TikTok Sans', system-ui, sans-serif";
    ctx.fillText(String(row.label || "").toUpperCase(), 120, dy);
    ctx.fillStyle = "#ffffff";
    ctx.font = "600 28px 'TikTok Sans Variable', 'TikTok Sans', system-ui, sans-serif";
    const clipped = wrapCanvasText(ctx, row.value, detailMaxW, 1)[0] || row.value;
    ctx.fillText(clipped, 120, dy + 36);
    dy += 82;
  }

  // Footer
  ctx.fillStyle = "rgba(245, 241, 230, 0.55)";
  ctx.font = "500 22px 'TikTok Sans Variable', 'TikTok Sans', system-ui, sans-serif";
  ctx.fillText("Shared via Openclub Golf · Golf Operating System", 120, H - 120);

  const dataUrl = canvas.toDataURL("image/png", 0.95);
  const blob = await new Promise<Blob>((resolve) => {
    try {
      canvas.toBlob(
        (b) => resolve(b || dataUrlToBlob(dataUrl, "image/png")),
        "image/png",
        0.95,
      );
    } catch {
      resolve(dataUrlToBlob(dataUrl, "image/png"));
    }
  });

  return { blob, dataUrl };
}

async function buildBrandedSharePdf(pngDataUrl: string): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: [148, 185] });
  doc.addImage(pngDataUrl, "PNG", 0, 0, 148, 185);
  return doc.output("blob");
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Attempts native Capacitor file share (Filesystem + Share plugin) when running
 * inside the Android/iOS Capacitor wrapper. Returns true if handled natively.
 */
async function tryCapacitorNativeFileShare(
  blob: Blob,
  fileName: string,
  title: string,
  text: string,
): Promise<boolean> {
  const cap = (window as any)?.Capacitor;
  if (!cap || typeof cap.isNativePlatform !== "function" || !cap.isNativePlatform()) {
    return false;
  }
  const sharePlugin = cap.Plugins?.Share;
  const fsPlugin = cap.Plugins?.Filesystem;
  if (!sharePlugin || !fsPlugin) {
    return false;
  }
  try {
    const base64Data = await blobToBase64(blob);
    const written = await fsPlugin.writeFile({
      path: fileName,
      data: base64Data,
      directory: "CACHE",
    });
    const fileUri = written?.uri;
    if (!fileUri) return false;
    await sharePlugin.share({
      title,
      text,
      files: [fileUri],
      dialogTitle: `Share ${title}`,
    });
    return true;
  } catch (err: any) {
    if (String(err?.message || "").toLowerCase().includes("cancel")) {
      return true;
    }
    return false;
  }
}

export function RichShareSheet({ payload, onClose, showToast }: RichShareSheetProps) {
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [readyPngBlob, setReadyPngBlob] = useState<Blob | null>(null);
  const [readyPdfBlob, setReadyPdfBlob] = useState<Blob | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [busyMode, setBusyMode] = useState<"png" | "pdf" | "save" | null>(null);

  // Pre-build both the real PNG image AND PDF as soon as the sheet opens so
  // tapping Share Image / Share PDF invokes navigator.share({ files }) SYNCHRONOUSLY
  // inside the user gesture (required by Android Chrome & iOS Safari).
  useEffect(() => {
    if (!payload) {
      setPreviewDataUrl(null);
      setReadyPngBlob(null);
      setReadyPdfBlob(null);
      return;
    }
    let cancelled = false;
    setPreparing(true);
    setReadyPngBlob(null);
    setReadyPdfBlob(null);
    setPreviewDataUrl(null);

    buildBrandedSharePng(payload)
      .then(async ({ blob, dataUrl }) => {
        if (cancelled) return;
        setReadyPngBlob(blob);
        setPreviewDataUrl(dataUrl);
        setPreparing(false);
        try {
          const pdfBlob = await buildBrandedSharePdf(dataUrl);
          if (!cancelled) setReadyPdfBlob(pdfBlob);
        } catch {
          // Will retry on tap if needed
        }
      })
      .catch(() => {
        if (!cancelled) setPreparing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [payload]);

  if (!payload) return null;

  const fullText = payload.shareUrl
    ? `${payload.shareText}\n${payload.shareUrl}`
    : payload.shareText;

  const handleShareFile = async (kind: "png" | "pdf") => {
    if (busyMode) return;
    setBusyMode(kind);
    try {
      const ext = kind === "pdf" ? "pdf" : "png";
      const mime = kind === "pdf" ? "application/pdf" : "image/png";
      const fileName = `${payload.fileNameBase}.${ext}`;

      // Reuse pre-built blob to preserve browser user-gesture activation
      let blob = kind === "pdf" ? readyPdfBlob : readyPngBlob;
      if (!blob) {
        const built = readyPngBlob && previewDataUrl
          ? { blob: readyPngBlob, dataUrl: previewDataUrl }
          : await buildBrandedSharePng(payload);
        blob = kind === "pdf" ? await buildBrandedSharePdf(built.dataUrl) : built.blob;
      }

      const file = new File([blob], fileName, { type: mime });

      // 1. Native Web Share API with real file attachment (works on Android Chrome, iOS Safari, Edge)
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        let canShareFiles = false;
        try {
          canShareFiles =
            typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
        } catch {
          canShareFiles = false;
        }
        if (canShareFiles) {
          await navigator.share({
            title: payload.title,
            text: payload.shareText,
            files: [file],
          });
          showToast?.(`Shared ${ext.toUpperCase()} card!`, "success", "SHARED");
          onClose();
          return;
        }
      }

      // 2. Native Capacitor Share (Android/iOS APK)
      const sharedNatively = await tryCapacitorNativeFileShare(
        blob,
        fileName,
        payload.title,
        payload.shareText,
      );
      if (sharedNatively) {
        showToast?.(`Shared ${ext.toUpperCase()} card!`, "success", "SHARED");
        onClose();
        return;
      }

      // 3. Desktop / unsupported WebView fallback: download the real PNG/PDF file directly
      triggerBlobDownload(blob, fileName);
      showToast?.(
        `Saved ${fileName} to your device.`,
        "success",
        kind === "pdf" ? "PDF SAVED" : "IMAGE SAVED",
      );
      onClose();
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        showToast?.(
          "Could not share file on this device. Tap Save Image or Copy Text instead.",
          "error",
          "SHARE FAILED",
        );
      }
    } finally {
      setBusyMode(null);
    }
  };

  const handleSaveImage = async () => {
    if (busyMode) return;
    setBusyMode("save");
    try {
      const blob = readyPngBlob || (await buildBrandedSharePng(payload)).blob;
      const fileName = `${payload.fileNameBase}.png`;
      triggerBlobDownload(blob, fileName);
      showToast?.(`Saved ${fileName} to your device.`, "success", "IMAGE SAVED");
      onClose();
    } catch {
      showToast?.("Could not save image right now.", "error", "SAVE FAILED");
    } finally {
      setBusyMode(null);
    }
  };

  const handleCopy = async () => {
    await copyTextToClipboard(fullText);
    showToast?.("Copied to clipboard!", "success", "COPIED");
    onClose();
  };

  return (
    <div
      className="absolute inset-0 z-[90] bg-[#0F172A]/55 backdrop-blur-[2px] flex flex-col justify-end"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[560px] mx-auto rounded-t-[28px] bg-[#f5f1e6] border-t border-[#0f3d2e]/12 p-5 space-y-4 shadow-2xl max-h-[90%] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-[#0f3d2e]/15 mx-auto" />
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f] block">
              SHARE CARD
            </span>
            <h3
              className="text-[19px] font-bold text-[#0f3d2e] truncate"
              style={{ fontFamily: "'TikTok Sans Variable', 'TikTok Sans', sans-serif" }}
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

        {/* Real Rendered Share Card Preview (long-pressable on mobile) */}
        <div className="rounded-[22px] bg-[#0f3d2e]/5 border border-[#0f3d2e]/10 overflow-hidden flex items-center justify-center min-h-[200px]">
          {previewDataUrl ? (
            <img
              src={previewDataUrl}
              alt={`${payload.title} share card`}
              className="w-full max-h-[260px] object-contain block"
            />
          ) : (
            <div className="py-12 flex flex-col items-center gap-2 text-[#1f6b4f]">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-[12px] font-semibold">
                {preparing ? "Preparing share card..." : "Ready to share"}
              </span>
            </div>
          )}
        </div>

        {/* Primary Rich Format Options: Real PNG Image + Real PDF */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={busyMode !== null || preparing}
            onClick={() => void handleShareFile("png")}
            className="h-12 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
          >
            <ImageIcon className="w-4 h-4 text-[#c9f26b]" />
            <span>{busyMode === "png" ? "Sharing..." : "Share Image"}</span>
          </button>
          <button
            type="button"
            disabled={busyMode !== null || preparing}
            onClick={() => void handleShareFile("pdf")}
            className="h-12 rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/15 text-[#0f3d2e] text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
          >
            <FileText className="w-4 h-4 text-[#1f6b4f]" />
            <span>{busyMode === "pdf" ? "Sharing..." : "Share PDF"}</span>
          </button>
        </div>

        {/* Direct Save Image + Copy Text (No WhatsApp button — share directly via OS sheet) */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={busyMode !== null || preparing}
            onClick={() => void handleSaveImage()}
            className="h-11 px-3 min-w-0 overflow-hidden rounded-full bg-[#c9f26b] hover:bg-[#bdf052] text-[#0f3d2e] text-[12.5px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-55"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span className="truncate">{busyMode === "save" ? "Saving..." : "Save Image"}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="h-11 px-3 min-w-0 overflow-hidden rounded-full bg-white hover:bg-[#fffdf7] border border-[#0f3d2e]/12 text-[#0f3d2e] text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Copy className="w-4 h-4 shrink-0 text-[#1f6b4f]" />
            <span className="truncate">Copy Text</span>
          </button>
        </div>
      </div>
    </div>
  );
}
