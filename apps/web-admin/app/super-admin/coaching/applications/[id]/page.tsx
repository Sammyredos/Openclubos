"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import NextLink from "next/link";
import {
  ArrowLeft,
  Download,
  ExternalLink,
  FileText,
  Mail,
  Phone,
  MapPin,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  Award,
  Building2,
  ZoomIn,
  ZoomOut,
  RotateCw,
  X,
} from "lucide-react";
import { coachingApi } from "@/lib/api/coaching";
import { SmartImage } from "@/components/ui/smart-image";
import { ActionModal } from "@/components/ui/action-modal";
import { formatHandicap } from "@/lib/utils";

export default function SuperAdminProApplicationDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const applicationId = params?.id;

  const [app, setApp] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");
  const [confirmDecision, setConfirmDecision] = useState<"APPROVED" | "REJECTED" | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<{
    title: string;
    url: string;
    name: string;
    isPdf: boolean;
  } | null>(null);
  const [previewZoom, setPreviewZoom] = useState<number>(1);
  const [previewRotation, setPreviewRotation] = useState<number>(0);
  const [toast, setToast] = useState<string | null>(null);

  const resolveDocUrl = useCallback((raw?: string | null): string => {
    if (!raw) return "";
    const trimmed = String(raw).trim();
    if (
      trimmed.startsWith("data:") ||
      trimmed.startsWith("http://") ||
      trimmed.startsWith("https://") ||
      trimmed.startsWith("blob:")
    ) {
      return trimmed;
    }
    if (trimmed.startsWith("/")) {
      const apiBase = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/api\/?$/, "");
      return apiBase ? `${apiBase}${trimmed}` : trimmed;
    }
    return trimmed;
  }, []);

  const isPdfDocument = useCallback((url?: string | null, fileName?: string | null): boolean => {
    const u = String(url || "").toLowerCase();
    const f = String(fileName || "").toLowerCase();
    return (
      u.startsWith("data:application/pdf") ||
      /\.pdf(\?|#|$)/i.test(u) ||
      f.endsWith(".pdf")
    );
  }, []);

  const openPreviewDoc = useCallback(
    (title: string, rawUrl: string, fileName?: string | null) => {
      const resolved = resolveDocUrl(rawUrl);
      setPreviewZoom(1);
      setPreviewRotation(0);
      setPreviewDoc({
        title,
        url: resolved,
        name: fileName || title,
        isPdf: isPdfDocument(resolved, fileName),
      });
    },
    [resolveDocUrl, isPdfDocument],
  );

  // Keyboard shortcuts for full-size document inspection lightbox
  useEffect(() => {
    if (!previewDoc) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewDoc(null);
      if (!previewDoc.isPdf) {
        if (e.key === "+" || e.key === "=") setPreviewZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)));
        if (e.key === "-") setPreviewZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)));
        if (e.key === "r" || e.key === "R") setPreviewRotation((r) => (r + 90) % 360);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewDoc]);

  const loadApplication = useCallback(async () => {
    if (!applicationId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await coachingApi.getAdminProApplicationById(applicationId);
      setApp(data);
      setReviewNotes(data?.reviewNotes || "");
    } catch (err: any) {
      setError(err?.message || "Could not load Pro Coaching application.");
    } finally {
      setLoading(false);
    }
  }, [applicationId]);

  useEffect(() => {
    void loadApplication();
  }, [loadApplication]);

  const handleConfirmReview = async () => {
    if (!applicationId || !confirmDecision) return;
    setSubmitting(true);
    try {
      await coachingApi.reviewAdminProApplication(applicationId, {
        status: confirmDecision,
        reviewNotes: reviewNotes.trim() || undefined,
      });
      setConfirmDecision(null);
      setToast(
        confirmDecision === "APPROVED"
          ? "Application approved! Player is now a Verified Club Pro."
          : "Application declined and applicant notified.",
      );
      setTimeout(() => setToast(null), 4000);
      await loadApplication();
    } catch (err: any) {
      setError(err?.message || "Failed to update application status.");
    } finally {
      setSubmitting(false);
    }
  };

  const renderDocumentCard = (
    title: string,
    subtitle: string,
    url?: string | null,
    fileName?: string | null,
  ) => {
    const resolvedUrl = resolveDocUrl(url);
    const isPdf = isPdfDocument(resolvedUrl, fileName);
    const isImage = Boolean(
      resolvedUrl &&
        !isPdf &&
        (resolvedUrl.startsWith("data:image/") ||
          /\.(png|jpe?g|webp|gif|bmp|avif)(\?|#|$)/i.test(resolvedUrl) ||
          /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(String(fileName || ""))),
    );
    return (
      <div className="rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB] p-4 flex flex-col justify-between gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
              {subtitle}
            </p>
            <h3 className="text-[16px] font-semibold text-[#0F172A] mt-0.5">{title}</h3>
            {fileName && (
              <p className="text-[12px] text-[#64748B] truncate mt-0.5">{fileName}</p>
            )}
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wide shrink-0 ${
              resolvedUrl ? "bg-[#E8F5ED] text-[#009A60]" : "bg-rose-50 text-rose-600"
            }`}
          >
            {resolvedUrl ? (isPdf ? "PDF · UPLOADED" : "UPLOADED") : "MISSING"}
          </span>
        </div>

        {resolvedUrl ? (
          <>
            <button
              type="button"
              onClick={() => openPreviewDoc(title, resolvedUrl, fileName)}
              className="group rounded-xl border border-[#E1EFE5] bg-white overflow-hidden h-56 flex items-center justify-center relative w-full cursor-pointer text-left"
              title={`Click to inspect ${title} full size`}
            >
              {isImage ? (
                <img
                  src={resolvedUrl}
                  alt={title}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-contain bg-[#F4F7F5] transition-transform duration-200 group-hover:scale-[1.02]"
                />
              ) : isPdf ? (
                <div className="relative w-full h-full bg-[#F4F7F5]">
                  <iframe
                    src={`${resolvedUrl}#toolbar=0&navpanes=0&scrollbar=0`}
                    title={title}
                    className="w-full h-full pointer-events-none bg-white"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/45 via-transparent to-transparent flex items-end justify-between p-3">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/95 text-[#0F172A] text-[11px] font-semibold shadow-xs">
                      <FileText className="w-3.5 h-3.5 text-[#009A60]" />
                      <span>PDF Certificate</span>
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-[#009A60] text-white text-[11px] font-semibold shadow-xs">
                      Click to inspect
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center gap-2 text-[#475569]">
                  <FileText className="w-8 h-8 text-[#009A60]" />
                  <p className="text-[13px] font-medium">Document Attached</p>
                </div>
              )}
              {isImage && (
                <div className="absolute bottom-2.5 right-2.5 opacity-0 group-hover:opacity-100 transition-opacity px-2.5 py-1 rounded-lg bg-[#0F172A]/80 text-white text-[11px] font-medium inline-flex items-center gap-1">
                  <ZoomIn className="w-3.5 h-3.5" />
                  <span>Inspect</span>
                </div>
              )}
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => openPreviewDoc(title, resolvedUrl, fileName)}
                className="flex-1 h-10 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#009A60] text-[13px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
                <span>Inspect Full Size</span>
              </button>
              <a
                href={resolvedUrl}
                download={fileName || `${title.toLowerCase().replace(/\s+/g, "_")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="h-10 px-4 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[13px] font-medium flex items-center justify-center gap-1.5 no-underline transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Download</span>
              </a>
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-dashed border-[#E1EFE5] bg-white h-40 flex items-center justify-center text-[13px] text-[#94A3B8]">
            No document uploaded
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="px-6 lg:px-10 py-8 space-y-6 bg-[#F4F7F5] min-h-screen font-sans">
        <div className="h-24 rounded-3xl bg-white border border-[#E1EFE5] animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-96 rounded-3xl bg-white border border-[#E1EFE5] animate-pulse" />
          <div className="h-96 rounded-3xl bg-white border border-[#E1EFE5] animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !app) {
    return (
      <div className="px-6 lg:px-10 py-8 bg-[#F4F7F5] min-h-screen font-sans">
        <div className="max-w-xl mx-auto rounded-3xl bg-white border border-[#E1EFE5] p-8 text-center space-y-4 shadow-xs">
          <p className="text-[16px] font-semibold text-[#0F172A]">
            {error || "Application not found"}
          </p>
          <NextLink
            href="/super-admin/coaching"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium no-underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Coaching</span>
          </NextLink>
        </div>
      </div>
    );
  }

  const u = app.user || {};
  const fullName = `${u.firstName || ""} ${u.lastName || ""}`.trim() || u.email || "Golfer";
  const isPending = app.status === "PENDING";
  const isApproved = app.status === "APPROVED";
  const initials = `${u.firstName?.[0] || ""}${u.lastName?.[0] || ""}`.toUpperCase() || "PR";

  return (
    <div className="px-6 lg:px-10 py-8 space-y-8 bg-[#F4F7F5] min-h-screen font-sans">
      {/* Top Breadcrumb & Action Header Card (Matching Web Tournament Page UI) */}
      <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-start sm:items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={() => router.push("/super-admin/coaching")}
            className="w-10 h-10 rounded-xl border border-[#E1EFE5] bg-[#FAFCFB] hover:bg-[#E8F5ED] text-[#0F172A] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            aria-label="Back to Coaching"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="w-14 h-14 rounded-2xl bg-[#009A60] text-white font-semibold text-[18px] overflow-hidden flex items-center justify-center shrink-0 border border-[#E1EFE5]">
            {u.profilePhoto ? (
              <SmartImage src={u.profilePhoto} alt={fullName} className="w-full h-full object-cover" />
            ) : (
              <span>{initials}</span>
            )}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                SUPER ADMIN / COACHING / APPLICATION
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide inline-flex items-center gap-1.5 ${
                  isApproved
                    ? "bg-[#E8F5ED] text-[#009A60]"
                    : isPending
                      ? "bg-amber-50 text-amber-700"
                      : "bg-rose-50 text-rose-600"
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current" />
                {app.status}
              </span>
              {app.clubEndorsedAt ? (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide inline-flex items-center gap-1 bg-[#E8F5ED] text-[#009A60]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Club Endorsed
                </span>
              ) : app.clubId ? (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide inline-flex items-center gap-1 bg-amber-50 text-amber-700">
                  <Clock className="w-3.5 h-3.5" />
                  Awaiting Club Endorsement
                </span>
              ) : null}
            </div>
            <h1 className="text-[20px] font-semibold text-[#0F172A] mt-1 truncate">
              {fullName}
            </h1>
            <p className="text-[14px] text-[#64748B] truncate">
              {app.clubName || u.club?.name || "Golf Club"} · Submitted{" "}
              {new Date(app.createdAt).toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </p>
          </div>
        </div>

        {isPending && (
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmDecision("REJECTED")}
              className="h-10 px-5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 text-[14px] font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <XCircle className="w-4 h-4" />
              <span>Decline</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmDecision("APPROVED")}
              className="h-10 px-5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium shadow-lg shadow-[#009A60]/25 inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Approve &amp; Verify Pro</span>
            </button>
          </div>
        )}
      </div>

      {/* Stat Summary Strip (Matching Tournament Overview StatStrip) */}
      <div className="w-full bg-white rounded-3xl border border-[#E1EFE5] shadow-xs p-6 grid grid-cols-2 lg:grid-cols-4 gap-6 divide-y lg:divide-y-0 lg:divide-x divide-[#E1EFE5]">
        <div className="flex flex-col gap-1 lg:pr-6">
          <span className="text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
            CLASSIFICATION
          </span>
          <span className="text-[18px] font-semibold text-[#0F172A]">
            {u.classification || (u.isPro ? "PROFESSIONAL" : "PLAYER")}
          </span>
          <span className="text-[12px] text-[#94A3B8]">Verified Pro eligibility</span>
        </div>
        <div className="flex flex-col gap-1 pt-4 lg:pt-0 lg:px-6">
          <span className="text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
            WHS HANDICAP
          </span>
          <span className="text-[18px] font-semibold text-[#009A60] tabular-nums">
            {formatHandicap(u.handicap ?? 0, "0.0")}
          </span>
          <span className="text-[12px] text-[#94A3B8]">Current index on file</span>
        </div>
        <div className="flex flex-col gap-1 pt-4 lg:pt-0 lg:px-6">
          <span className="text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
            PGA / TOUR ID
          </span>
          <span className="text-[18px] font-semibold text-[#0F172A]">
            {app.proTourId || "Not provided"}
          </span>
          <span className="text-[12px] text-[#94A3B8]">Official tour credential</span>
        </div>
        <div className="flex flex-col gap-1 pt-4 lg:pt-0 lg:pl-6">
          <span className="text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
            DOCUMENTS
          </span>
          <span className="text-[18px] font-semibold text-[#009A60]">
            {[app.idDocumentUrl, app.proCertificateUrl].filter(Boolean).length} / 2
          </span>
          <span className="text-[12px] text-[#94A3B8]">ID &amp; Pro Certificate</span>
        </div>
      </div>

      {/* Main 2-Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left 2 Columns: Uploaded Documents + Coaching Bio & Specialties */}
        <div className="lg:col-span-2 space-y-6">
          {/* Verification Documents Card */}
          <section className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                  COMPLIANCE &amp; KYC
                </p>
                <h2 className="text-[16px] font-semibold text-[#0F172A] mt-0.5">
                  Submitted Verification Documents
                </h2>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {renderDocumentCard(
                "Means of Identification",
                "GOVERNMENT ID",
                app.idDocumentUrl,
                app.idDocumentName,
              )}
              {renderDocumentCard(
                "Golf Professional Certificate",
                "PGA / PRO CERTIFICATION",
                app.proCertificateUrl,
                app.proCertificateName,
              )}
            </div>
          </section>

          {/* Coaching Profile & Bio Card */}
          <section className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs p-6 space-y-5">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                COACHING CREDENTIALS
              </p>
              <h2 className="text-[16px] font-semibold text-[#0F172A] mt-0.5">
                Bio, Certifications &amp; Specialties
              </h2>
            </div>

            <div className="space-y-4">
              <div className="rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB] p-4">
                <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] mb-1.5">
                  COACHING BIO
                </p>
                <p className="text-[14px] text-[#334155] leading-relaxed whitespace-pre-wrap">
                  {app.bio || "No bio provided."}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB] p-4">
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] mb-1.5">
                    CERTIFICATIONS
                  </p>
                  <p className="text-[14px] font-medium text-[#0F172A] flex items-center gap-2">
                    <Award className="w-4 h-4 text-[#009A60] shrink-0" />
                    <span>{app.certifications || "None listed"}</span>
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB] p-4">
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] mb-1.5">
                    AFFILIATED CLUB
                  </p>
                  <p className="text-[14px] font-medium text-[#0F172A] flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[#009A60] shrink-0" />
                    <span>{app.clubName || u.club?.name || "Not specified"}</span>
                  </p>
                </div>
              </div>

              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] mb-2">
                  COACHING SPECIALTIES
                </p>
                <div className="flex flex-wrap gap-2">
                  {(app.specialties || []).length > 0 ? (
                    app.specialties.map((sp: string) => (
                      <span
                        key={sp}
                        className="px-3 py-1 rounded-full bg-[#E8F5ED] text-[#009A60] text-[12px] font-semibold"
                      >
                        {sp}
                      </span>
                    ))
                  ) : (
                    <span className="text-[13px] text-[#94A3B8]">No specialties selected</span>
                  )}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: Applicant Contact Details + Super Admin Review Panel */}
        <div className="space-y-6">
          <section className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs p-6 space-y-4">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                APPLICANT PROFILE
              </p>
              <h2 className="text-[16px] font-semibold text-[#0F172A] mt-0.5">
                Contact &amp; Account Info
              </h2>
            </div>

            <div className="space-y-3 text-[14px]">
              <div className="flex items-center gap-3 text-[#475569]">
                <Mail className="w-4 h-4 text-[#009A60] shrink-0" />
                <span className="truncate">{u.email || "—"}</span>
              </div>
              <div className="flex items-center gap-3 text-[#475569]">
                <Phone className="w-4 h-4 text-[#009A60] shrink-0" />
                <span>{u.phone || "Not provided"}</span>
              </div>
              <div className="flex items-center gap-3 text-[#475569]">
                <MapPin className="w-4 h-4 text-[#009A60] shrink-0" />
                <span>
                  {[u.city, u.state, u.country].filter(Boolean).join(", ") || "Location not set"}
                </span>
              </div>
              <div className="flex items-center gap-3 text-[#475569]">
                <Clock className="w-4 h-4 text-[#009A60] shrink-0" />
                <span>
                  Member since{" "}
                  {u.createdAt ? new Date(u.createdAt).toLocaleDateString("en-GB") : "—"}
                </span>
              </div>
            </div>
          </section>

          <section className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs p-6 space-y-4">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                SUPER ADMIN DECISION
              </p>
              <h2 className="text-[16px] font-semibold text-[#0F172A] mt-0.5">
                Verification Notes
              </h2>
            </div>

            <textarea
              rows={4}
              value={reviewNotes}
              disabled={!isPending}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder="Optional internal note or feedback sent to the applicant if declined..."
              className="w-full rounded-xl border border-[#E1EFE5] bg-[#FAFCFB] px-3.5 py-2.5 text-[14px] text-[#0F172A] focus:outline-none focus:border-[#009A60] disabled:opacity-70 resize-none"
            />

            {isPending ? (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmDecision("REJECTED")}
                  className="h-11 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 text-[13px] font-semibold cursor-pointer transition-colors"
                >
                  Decline
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDecision("APPROVED")}
                  className="h-11 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[13px] font-semibold shadow-md shadow-[#009A60]/20 cursor-pointer transition-colors"
                >
                  Approve &amp; Verify
                </button>
              </div>
            ) : (
              <p className="text-[12px] text-[#94A3B8]">
                Reviewed{" "}
                {app.reviewedAt ? new Date(app.reviewedAt).toLocaleString("en-GB") : "—"}
              </p>
            )}
          </section>
        </div>
      </div>

      {/* World-Class Full-Size Document Inspection Lightbox */}
      {previewDoc && (() => {
        const docTabs = [
          app.idDocumentUrl
            ? {
                title: "Government-Issued ID",
                url: app.idDocumentUrl,
                name: app.idDocumentName || "Government ID",
              }
            : null,
          app.proCertificateUrl
            ? {
                title: "Pro Coaching Certificate",
                url: app.proCertificateUrl,
                name: app.proCertificateName || "Pro Certificate",
              }
            : null,
        ].filter(Boolean) as Array<{ title: string; url: string; name: string }>;

        return (
          <div
            className="fixed inset-0 z-50 bg-[#0F172A]/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setPreviewDoc(null)}
          >
            <div
              className="w-full max-w-5xl max-h-[92vh] rounded-3xl bg-white border border-[#E1EFE5] shadow-2xl overflow-hidden flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header Bar: Title + Document Switcher + Zoom/Rotate/Open/Download + Close */}
              <div className="px-6 py-4 border-b border-[#E1EFE5] flex flex-wrap items-center justify-between gap-3 bg-white">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-[16px] font-semibold text-[#0F172A] truncate">
                      {previewDoc.title}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-[#E8F5ED] text-[#009A60] text-[10px] font-semibold uppercase">
                      {previewDoc.isPdf ? "PDF" : "IMAGE"}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#94A3B8] truncate">{previewDoc.name}</p>
                </div>

                {/* Quick Switcher between Government ID & Pro Certificate */}
                {docTabs.length > 1 && (
                  <div className="flex items-center p-1 rounded-xl bg-[#F4F7F5] border border-[#E1EFE5]">
                    {docTabs.map((tab) => {
                      const active = previewDoc.title === tab.title;
                      return (
                        <button
                          key={tab.title}
                          type="button"
                          onClick={() => openPreviewDoc(tab.title, tab.url, tab.name)}
                          className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors cursor-pointer ${
                            active
                              ? "bg-white text-[#009A60] shadow-xs"
                              : "text-[#64748B] hover:text-[#0F172A]"
                          }`}
                        >
                          {tab.title === "Government-Issued ID" ? "Gov ID" : "Pro Certificate"}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="flex items-center gap-2">
                  {!previewDoc.isPdf && (
                    <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F4F7F5] border border-[#E1EFE5]">
                      <button
                        type="button"
                        onClick={() => setPreviewZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))}
                        className="w-8 h-8 rounded-lg hover:bg-white text-[#334155] flex items-center justify-center cursor-pointer"
                        title="Zoom Out (-)"
                        aria-label="Zoom out"
                      >
                        <ZoomOut className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewZoom(1);
                          setPreviewRotation(0);
                        }}
                        className="px-2 h-8 rounded-lg hover:bg-white text-[12px] font-semibold text-[#0F172A] tabular-nums cursor-pointer"
                        title="Reset zoom & rotation"
                      >
                        {Math.round(previewZoom * 100)}%
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))}
                        className="w-8 h-8 rounded-lg hover:bg-white text-[#334155] flex items-center justify-center cursor-pointer"
                        title="Zoom In (+)"
                        aria-label="Zoom in"
                      >
                        <ZoomIn className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewRotation((r) => (r + 90) % 360)}
                        className="w-8 h-8 rounded-lg hover:bg-white text-[#334155] flex items-center justify-center cursor-pointer"
                        title="Rotate 90° (R)"
                        aria-label="Rotate"
                      >
                        <RotateCw className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  <a
                    href={previewDoc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-9 px-3 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#009A60] text-[12px] font-semibold inline-flex items-center gap-1.5 no-underline transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>New Tab</span>
                  </a>

                  <a
                    href={previewDoc.url}
                    download={previewDoc.name}
                    className="h-9 px-3.5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[12px] font-semibold inline-flex items-center gap-1.5 no-underline transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => setPreviewDoc(null)}
                    className="w-9 h-9 rounded-xl border border-[#E1EFE5] bg-white hover:bg-slate-50 text-[#334155] flex items-center justify-center cursor-pointer"
                    aria-label="Close preview"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Preview Stage */}
              <div className="flex-1 overflow-auto bg-[#F4F7F5] p-5 flex items-center justify-center min-h-[60vh]">
                {previewDoc.isPdf ? (
                  <iframe
                    src={previewDoc.url}
                    title={previewDoc.title}
                    className="w-full h-[74vh] rounded-2xl bg-white border border-[#E1EFE5] shadow-xs"
                  />
                ) : (
                  <div className="flex items-center justify-center p-4">
                    <img
                      src={previewDoc.url}
                      alt={previewDoc.title}
                      style={{
                        transform: `scale(${previewZoom}) rotate(${previewRotation}deg)`,
                      }}
                      className="max-w-full max-h-[70vh] object-contain rounded-xl shadow-sm transition-transform duration-150 origin-center bg-white"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Confirmation ActionModal */}
      <ActionModal
        isOpen={Boolean(confirmDecision)}
        onClose={() => !submitting && setConfirmDecision(null)}
        onAction={handleConfirmReview}
        isActionLoading={submitting}
        iconType={confirmDecision === "APPROVED" ? "success" : "danger"}
        actionVariant={confirmDecision === "APPROVED" ? "default" : "destructive"}
        title={
          confirmDecision === "APPROVED"
            ? "Approve Pro Coaching Mode"
            : "Decline Pro Application"
        }
        subtitle={`Coaching Verification · ${fullName}`}
        heading={
          confirmDecision === "APPROVED"
            ? `Verify ${fullName} as Club Pro?`
            : `Decline ${fullName}'s application?`
        }
        description={
          confirmDecision === "APPROVED"
            ? "This will immediately grant Verified Club Pro status, activate their Coaching Studio on mobile, and notify the applicant."
            : "The applicant will be notified that their application was declined along with any review notes you entered."
        }
        actionLabel={
          confirmDecision === "APPROVED" ? "Approve & Verify Pro" : "Decline Application"
        }
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-[60] bg-[#0F172A] text-white rounded-2xl px-5 py-3.5 shadow-2xl text-[14px] font-semibold flex items-center gap-3">
          <span className="w-7 h-7 rounded-lg bg-[#009A60] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4 text-white" />
          </span>
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
