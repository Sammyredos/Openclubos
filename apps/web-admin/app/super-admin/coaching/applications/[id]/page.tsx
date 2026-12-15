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
  const [previewDoc, setPreviewDoc] = useState<{ title: string; url: string; name: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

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
    const isImage = Boolean(url && (url.startsWith("data:image/") || /\.(png|jpe?g|webp|gif)$/i.test(url)));
    const isPdf = Boolean(url && (url.startsWith("data:application/pdf") || /\.pdf$/i.test(url)));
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
              url ? "bg-[#E8F5ED] text-[#009A60]" : "bg-rose-50 text-rose-600"
            }`}
          >
            {url ? "UPLOADED" : "MISSING"}
          </span>
        </div>

        {url ? (
          <>
            <div className="rounded-xl border border-[#E1EFE5] bg-white overflow-hidden h-52 flex items-center justify-center relative">
              {isImage ? (
                <img
                  src={url}
                  alt={title}
                  className="w-full h-full object-contain bg-[#F4F7F5]"
                />
              ) : isPdf ? (
                <div className="flex flex-col items-center justify-center gap-2 text-[#475569] p-4 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center">
                    <FileText className="w-6 h-6" />
                  </div>
                  <p className="text-[14px] font-medium text-[#0F172A]">PDF Document Attached</p>
                  <p className="text-[12px] text-[#94A3B8]">{fileName || `${title}.pdf`}</p>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center gap-2 text-[#475569]">
                  <FileText className="w-8 h-8 text-[#009A60]" />
                  <p className="text-[13px] font-medium">Document Attached</p>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  setPreviewDoc({ title, url, name: fileName || title })
                }
                className="flex-1 h-10 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#009A60] text-[13px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Inspect Full Size</span>
              </button>
              <a
                href={url}
                download={fileName || `${title.toLowerCase().replace(/\s+/g, "_")}`}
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
            </div>
            <h1 className="text-[20px] font-semibold text-[#0F172A] mt-1 truncate">
              {fullName}
            </h1>
            <p className="text-[14px] text-[#64748B] truncate">
              {app.clubName || u.club?.name || "Independent Professional"} · Submitted{" "}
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

      {/* Full-Size Document Lightbox */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] rounded-3xl bg-white border border-[#E1EFE5] shadow-2xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#E1EFE5] flex items-center justify-between gap-3">
              <div>
                <h3 className="text-[16px] font-semibold text-[#0F172A]">{previewDoc.title}</h3>
                <p className="text-[12px] text-[#94A3B8]">{previewDoc.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="px-3 py-1.5 rounded-xl border border-[#E1EFE5] text-[13px] font-medium text-[#334155] hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-[#F4F7F5] p-4 flex items-center justify-center">
              {previewDoc.url.startsWith("data:application/pdf") ? (
                <iframe
                  src={previewDoc.url}
                  title={previewDoc.title}
                  className="w-full h-[70vh] rounded-xl bg-white"
                />
              ) : (
                <img
                  src={previewDoc.url}
                  alt={previewDoc.title}
                  className="max-w-full max-h-[72vh] object-contain rounded-xl shadow-xs"
                />
              )}
            </div>
          </div>
        </div>
      )}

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
