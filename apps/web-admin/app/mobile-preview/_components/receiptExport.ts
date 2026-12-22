export interface ReceiptExportData {
  reference: string;
  tournamentName: string;
  dateDisplay: string;
  venueDisplay: string;
  playerName: string;
  playerEmail: string;
  division: string;
  handicap: string;
  amountDisplay: string;
  entryTypeDisplay: string;
  timestamp: string;
  statusLabel: "REGISTERED" | "WAITLISTED";
  isWaitlist?: boolean;
  isFree?: boolean;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = String(text || "").trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current) lines.push(current);

  if (lines.length > maxLines) {
    lines.length = maxLines;
  }
  const lastIdx = lines.length - 1;
  if (lastIdx >= 0 && ctx.measureText(lines[lastIdx]).width > maxWidth) {
    let trimmed = lines[lastIdx];
    while (trimmed.length > 3 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
      trimmed = trimmed.slice(0, -1);
    }
    lines[lastIdx] = `${trimmed}…`;
  }
  return lines;
}

export function renderReceiptCanvas(data: ReceiptExportData): HTMLCanvasElement {
  const W = 1080;
  const H = 1520;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context unavailable");
  }

  // 1. Warm Cream Background (#f5f1e6)
  ctx.fillStyle = "#f5f1e6";
  ctx.fillRect(0, 0, W, H);

  // Card geometry
  const cardX = 64;
  const cardY = 64;
  const cardW = W - 128;
  const cardH = H - 128;
  const headerH = 470;

  // Soft shadow behind ticket card
  ctx.save();
  ctx.shadowColor = "rgba(15, 61, 46, 0.14)";
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 16;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 44);
  ctx.fillStyle = "#fffdf7";
  ctx.fill();
  ctx.restore();

  // Clip to main ticket card
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 44);
  ctx.clip();

  // 2. Deep Forest Header Gradient (#0f3d2e -> #06241a)
  const grad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + headerH);
  grad.addColorStop(0, "#0f3d2e");
  grad.addColorStop(0.55, "#0d4a36");
  grad.addColorStop(1, "#06241a");
  ctx.fillStyle = grad;
  ctx.fillRect(cardX, cardY, cardW, headerH);

  // Subtle decorative lime halo in top-right of header
  ctx.save();
  ctx.beginPath();
  ctx.arc(cardX + cardW - 60, cardY + 50, 190, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(201, 242, 107, 0.10)";
  ctx.fill();
  ctx.restore();

  // Brand Row: Lime tile + Openclub Golf + Status Pill
  const padX = cardX + 60;
  let y = cardY + 64;

  // Lime icon tile
  drawRoundedRect(ctx, padX, y, 54, 54, 16);
  ctx.fillStyle = "#c9f26b";
  ctx.fill();

  // Simple golf flag glyph inside tile
  ctx.strokeStyle = "#0f3d2e";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(padX + 20, y + 40);
  ctx.lineTo(padX + 20, y + 14);
  ctx.stroke();
  ctx.fillStyle = "#0f3d2e";
  ctx.beginPath();
  ctx.moveTo(padX + 20, y + 14);
  ctx.lineTo(padX + 38, y + 21);
  ctx.lineTo(padX + 20, y + 28);
  ctx.closePath();
  ctx.fill();

  // Brand wordmark
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 32px Georgia, serif";
  ctx.textBaseline = "middle";
  ctx.fillText("Openclub Golf", padX + 72, y + 20);
  ctx.fillStyle = "rgba(245, 241, 230, 0.65)";
  ctx.font = "600 18px system-ui, -apple-system, sans-serif";
  ctx.fillText(data.isWaitlist ? "OFFICIAL WAITLIST SLIP" : "OFFICIAL ENTRY RECEIPT", padX + 72, y + 46);

  // Status Pill (top right)
  const pillText = data.statusLabel;
  ctx.font = "700 18px system-ui, -apple-system, sans-serif";
  const pillW = ctx.measureText(pillText).width + 44;
  const pillX = cardX + cardW - 60 - pillW;
  drawRoundedRect(ctx, pillX, y + 8, pillW, 40, 20);
  ctx.fillStyle = data.isWaitlist ? "#c9f26b" : "#ffffff";
  ctx.fill();
  ctx.fillStyle = "#0f3d2e";
  ctx.textAlign = "center";
  ctx.fillText(pillText, pillX + pillW / 2, y + 28);
  ctx.textAlign = "left";

  // Tournament Title
  y += 108;
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 44px Georgia, serif";
  const titleLines = wrapTextLines(ctx, data.tournamentName, cardW - 120, 2);
  for (const line of titleLines) {
    ctx.fillText(line, padX, y);
    y += 54;
  }

  // Date & Venue
  y += 8;
  ctx.fillStyle = "rgba(245, 241, 230, 0.82)";
  ctx.font = "500 23px system-ui, -apple-system, sans-serif";
  const metaLine = `${data.dateDisplay}  ·  ${data.venueDisplay}`;
  const wrappedMeta = wrapTextLines(ctx, metaLine, cardW - 120, 1)[0] || metaLine;
  ctx.fillText(wrappedMeta, padX, y);

  // Amount Paid / Free Entry Hero Box inside header
  const amountY = cardY + headerH - 110;
  drawRoundedRect(ctx, padX, amountY, cardW - 120, 82, 22);
  ctx.fillStyle = "rgba(245, 241, 230, 0.12)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = "#c9f26b";
  ctx.font = "700 18px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    data.isWaitlist ? "QUEUE STATUS" : data.isFree ? "ENTRY FEE" : "AMOUNT PAID",
    padX + 28,
    amountY + 41
  );

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 38px Georgia, serif";
  ctx.textAlign = "right";
  ctx.fillText(
    data.isWaitlist ? "Priority Waitlist" : data.amountDisplay,
    padX + cardW - 120 - 28,
    amountY + 42
  );
  ctx.textAlign = "left";

  // 3. Perforated Tear-Line
  const tearY = cardY + headerH;
  ctx.save();
  ctx.setLineDash([12, 10]);
  ctx.strokeStyle = "rgba(15, 61, 46, 0.18)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cardX + 36, tearY);
  ctx.lineTo(cardX + cardW - 36, tearY);
  ctx.stroke();
  ctx.restore();

  // Left & Right ticket notches
  ctx.fillStyle = "#f5f1e6";
  ctx.beginPath();
  ctx.arc(cardX, tearY, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cardX + cardW, tearY, 26, 0, Math.PI * 2);
  ctx.fill();

  // 4. Receipt Details Rows
  const rows: Array<{ label: string; value: string; highlight?: boolean }> = [
    { label: "Reference", value: data.reference, highlight: true },
    { label: "Player", value: data.playerName },
    { label: "Email", value: data.playerEmail },
    { label: "Division", value: data.division },
    { label: "Handicap Index", value: `${data.handicap} HCP` },
    {
      label: data.isWaitlist ? "Queue Type" : data.isFree ? "Entry Type" : "Payment Method",
      value: data.entryTypeDisplay,
    },
    { label: "Date & Time", value: data.timestamp || new Date().toLocaleDateString() },
  ];

  let rowY = tearY + 72;
  const rowStep = 94;
  const rightEdge = cardX + cardW - 60;

  rows.forEach((row, idx) => {
    if (idx > 0) {
      ctx.strokeStyle = "rgba(15, 61, 46, 0.09)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(padX, rowY - 46);
      ctx.lineTo(rightEdge, rowY - 46);
      ctx.stroke();
    }

    ctx.fillStyle = "rgba(15, 61, 46, 0.58)";
    ctx.font = "500 24px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(row.label, padX, rowY);

    ctx.fillStyle = row.highlight ? "#1f6b4f" : "#0f3d2e";
    ctx.font = row.highlight
      ? "700 26px ui-monospace, SFMono-Regular, Menlo, monospace"
      : "600 25px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "right";
    const fittedVal = wrapTextLines(ctx, row.value, cardW - 360, 1)[0] || row.value;
    ctx.fillText(fittedVal, rightEdge, rowY);
    ctx.textAlign = "left";

    rowY += rowStep;
  });

  // 5. Verified Footer Box
  const footerY = cardY + cardH - 148;
  drawRoundedRect(ctx, padX, footerY, cardW - 120, 96, 24);
  ctx.fillStyle = "#f5f1e6";
  ctx.fill();
  ctx.strokeStyle = "rgba(15, 61, 46, 0.10)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Lime verified dot
  ctx.beginPath();
  ctx.arc(padX + 36, footerY + 48, 16, 0, Math.PI * 2);
  ctx.fillStyle = "#c9f26b";
  ctx.fill();
  ctx.strokeStyle = "#0f3d2e";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(padX + 29, footerY + 48);
  ctx.lineTo(padX + 34, footerY + 53);
  ctx.lineTo(padX + 43, footerY + 42);
  ctx.stroke();

  ctx.fillStyle = "#0f3d2e";
  ctx.font = "700 22px system-ui, -apple-system, sans-serif";
  ctx.fillText("Verified by Openclub Golf", padX + 68, footerY + 36);
  ctx.fillStyle = "rgba(15, 61, 46, 0.62)";
  ctx.font = "500 19px system-ui, -apple-system, sans-serif";
  ctx.fillText("Present this confirmation at tournament check-in.", padX + 68, footerY + 64);

  ctx.restore();

  // Outer card border
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 44);
  ctx.strokeStyle = "rgba(15, 61, 46, 0.12)";
  ctx.lineWidth = 2;
  ctx.stroke();

  return canvas;
}

export async function buildReceiptPngBlob(data: ReceiptExportData): Promise<Blob> {
  const canvas = renderReceiptCanvas(data);
  const fallbackFromDataUrl = () => {
    const dataUrl = canvas.toDataURL("image/png", 1.0);
    const bytes = base64ToUint8Array(dataUrl.split(",")[1] || "");
    return new Blob([bytes.buffer as ArrayBuffer], { type: "image/png" });
  };
  return new Promise((resolve) => {
    try {
      canvas.toBlob(
        (blob) => {
          resolve(blob || fallbackFromDataUrl());
        },
        "image/png",
        1.0
      );
    } catch {
      resolve(fallbackFromDataUrl());
    }
  });
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Generates a real, self-contained binary PDF 1.4 file embedding the high-DPI
 * Openclub Golf branded receipt image (no external libraries or print popups needed).
 */
export async function buildReceiptPdfBlob(data: ReceiptExportData): Promise<Blob> {
  const canvas = renderReceiptCanvas(data);
  const jpegDataUrl = canvas.toDataURL("image/jpeg", 0.94);
  const jpegBytes = base64ToUint8Array(jpegDataUrl.split(",")[1]);

  const imgW = canvas.width;
  const imgH = canvas.height;
  // A4 width (595 pt) with proportional height (~838 pt)
  const pageW = 595;
  const pageH = Math.round((imgH / imgW) * pageW);

  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let byteLength = 0;

  const pushStr = (s: string) => {
    const b = enc.encode(s);
    chunks.push(b);
    byteLength += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    byteLength += b.length;
  };

  pushStr("%PDF-1.4\n%\xFF\xFF\xFF\xFF\n");

  // 1: Catalog
  offsets.push(byteLength);
  pushStr("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  // 2: Pages
  offsets.push(byteLength);
  pushStr("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

  // 3: Page
  offsets.push(byteLength);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  // 4: Image XObject (DCTDecode JPEG)
  offsets.push(byteLength);
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushStr("\nendstream\nendobj\n");

  // 5: Page Content Stream
  const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;
  offsets.push(byteLength);
  pushStr(`5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

  // Cross-reference table
  const xrefPos = byteLength;
  pushStr(`xref\n0 ${offsets.length}\n`);
  pushStr("0000000000 65535 f \n");
  for (let i = 1; i < offsets.length; i++) {
    pushStr(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }

  pushStr(
    `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`
  );

  const merged = new Uint8Array(byteLength);
  let cursor = 0;
  for (const chunk of chunks) {
    merged.set(chunk, cursor);
    cursor += chunk.length;
  }

  return new Blob([merged], { type: "application/pdf" });
}
