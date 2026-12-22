"use client";

import React from "react";
import { Country } from "country-state-city";
import { Button } from "@/components/ui/button";
import { Input, SearchableSelect } from "@/components/ui/input";
import { Course } from "@/lib/api/courses";
import { cn, formatTitleCase } from "@/lib/utils";
import {
  InformationCircleIcon,
  ExclamationTriangleIcon,
  ShieldCheckIcon,
} from "@heroicons/react/24/solid";
import {
  Trophy,
  Sparkles,
  Loader2,
  ImagePlus,
  Upload,
  RefreshCw,
  Trash2,
  CheckCircle2,
} from "lucide-react";
import { SmartImage } from "@/components/ui/smart-image";
import { uploadMediaFileToStorage } from "@/lib/api/uploads";
import { toast } from "sonner";
import { Field } from "./FormPrimitives";
import type { TournamentFormData } from "./tournamentFormTypes";

export interface Step1BasicDetailsProps {
  formData: TournamentFormData;
  set: (field: string, value: any) => void;
  req: (val: any) => string;
  nameError: string | null;
  setNameError: (err: string | null) => void;
  countryOptions: { value: string; label: string }[];
  filteredCourses: Course[];
  handleCourseChange: (id: string) => void;
  isLocationLocked: boolean;
  tournamentId?: string;
  isSuperAdmin: boolean;
  userRole?: string;
  organizers: { id: string; name: string; logo?: string }[];
  handleClubChange: (id: string) => void;
  generateAIDescription: () => void;
  isGeneratingDesc: boolean;
  isAiLocked: boolean;
  remainingUses: string | number;
}

export function Step1BasicDetails({
  formData,
  set,
  req,
  nameError,
  setNameError,
  countryOptions,
  filteredCourses,
  handleCourseChange,
  isLocationLocked,
  tournamentId,
  isSuperAdmin,
  userRole,
  organizers,
  handleClubChange,
  generateAIDescription,
  isGeneratingDesc,
  isAiLocked,
  remainingUses,
}: Step1BasicDetailsProps) {
  const [uploadingBanner, setUploadingBanner] = React.useState(false);
  const [isDraggingBanner, setIsDraggingBanner] = React.useState(false);
  const [bannerMeta, setBannerMeta] = React.useState<{ name: string; sizeLabel: string } | null>(null);
  const bannerInputRef = React.useRef<HTMLInputElement | null>(null);

  const bannerPreviewSrc = formData.bannerPreview || formData.bannerUrl || "";

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleBannerFile = async (file?: File | null) => {
    if (!file) return;
    if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
      toast.error("Please select a PNG, JPG, or WebP tournament image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Tournament banner image must be 5 MB or smaller.");
      return;
    }
    setUploadingBanner(true);
    try {
      const res = await uploadMediaFileToStorage(file, "banners");
      set("bannerUrl", res.url);
      set("bannerPreview", res.url);
      setBannerMeta({ name: file.name, sizeLabel: formatFileSize(file.size) });
      toast.success("Tournament banner image uploaded.");
    } catch (err: any) {
      toast.error(err?.message || "Banner image upload failed.");
    } finally {
      setUploadingBanner(false);
    }
  };

  const handleBannerSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    await handleBannerFile(file);
  };

  const handleBannerDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingBanner(false);
    if (uploadingBanner) return;
    const file = e.dataTransfer.files?.[0];
    await handleBannerFile(file);
  };

  const handleRemoveBanner = () => {
    set("bannerUrl", "");
    set("bannerPreview", "");
    setBannerMeta(null);
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="px-6 py-4 border-b border-[#E1EFE5] bg-[#FAFCFB] flex items-center gap-3.5">
        <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] flex items-center justify-center text-[#009A60] shrink-0">
          <Trophy className="w-4.5 h-4.5" />
        </div>
        <div>
          <h4 className="text-[16px] font-semibold text-[#0F172A]">Basic Details</h4>
          <p className="text-[14px] font-normal text-[#64748B]">
            Essential information about the tournament
          </p>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* ── General Information ── */}
        <div className="space-y-4">
          <div>
            <h4 className="text-[16px] font-semibold text-[#0F172A]">General Information</h4>
            <p className="text-[14px] font-normal text-[#64748B]">
              Provide the official tournament name and title.
            </p>
          </div>
          <Field label="Tournament Name" required error={nameError || undefined}>
            <div className="relative">
              <Trophy className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94A3B8]" />
              <Input
                value={formData.name}
                onChange={(e) => {
                  set("name", e.target.value);
                  if (nameError) setNameError(null);
                }}
                onBlur={(e) => {
                  if (e.target.value.trim()) {
                    set("name", formatTitleCase(e.target.value.trim()));
                  }
                }}
                placeholder="e.g. Sunshine Tour 2026"
                className={cn(
                  "pl-11",
                  nameError ? "!border-red-500 !focus:border-red-500" : req(formData.name),
                )}
              />
            </div>
            {!nameError && (
              <p className="text-[12px] font-normal text-[#94A3B8] mt-1">
                Include the year so recurring tournaments stay unique — e.g. Lagos Open 2026.
              </p>
            )}
          </Field>
        </div>

        <hr className="border-t border-[#E1EFE5]" />

        {/* ── Location & Host Venue ── */}
        <div className="space-y-4">
          <div>
            <h4 className="text-[16px] font-semibold text-[#0F172A]">Location &amp; Host Venue</h4>
            <p className="text-[14px] font-normal text-[#64748B]">
              Select the country, host golf course, and organizer.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Field label="Country" required>
              <SearchableSelect
                value={formData.venue}
                onValueChange={(v) => {
                  set("venue", v);
                  set("courseId", "");
                  set("location", "");
                  const detectedCurrency = Country.getCountryByCode(v)?.currency;
                  if (detectedCurrency) {
                    set("currency", detectedCurrency.toUpperCase());
                  }
                }}
                options={countryOptions}
                placeholder="Select country..."
                disabled={isLocationLocked}
                triggerClassName={cn(
                  req(formData.venue),
                  isLocationLocked && "bg-gray-50/70 border-gray-200 text-gray-500 cursor-not-allowed",
                )}
              />
            </Field>
            <Field label="Golf Course" required>
              <SearchableSelect
                value={formData.courseId}
                onValueChange={handleCourseChange}
                options={filteredCourses.map((c) => ({
                  value: c.id,
                  label: c.name,
                  image:
                    c.coverImage ||
                    `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(c.name)}&backgroundColor=10b981`,
                }))}
                placeholder="Select course..."
                disabled={isLocationLocked || !formData.venue}
                triggerClassName={cn(
                  req(formData.courseId),
                  isLocationLocked && "bg-gray-50/70 border-gray-200 text-gray-500 cursor-not-allowed",
                )}
              />
            </Field>
          </div>

          {isLocationLocked ? (
            <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl p-3.5 flex items-start gap-3">
              <ExclamationTriangleIcon className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="text-[14px] font-medium text-amber-900">
                  Location and Host Venue Locked
                </p>
                <p className="text-[14px] font-normal text-amber-800 leading-relaxed">
                  Location and host venue are locked on an already created tournament. Contact platform support if this tournament needs to be relocated.
                </p>
              </div>
            </div>
          ) : tournamentId && isSuperAdmin ? (
            <div className="bg-[#F4FBF7] border border-[#E1EFE5] rounded-2xl p-3.5 flex items-start gap-3">
              <ShieldCheckIcon className="w-4 h-4 text-[#009A60] shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="text-[14px] font-medium text-emerald-900">
                  Administrator Access
                </p>
                <p className="text-[14px] font-normal text-emerald-800 leading-relaxed">
                  You have administrative permissions to reassign the host venue, country, or course for this tournament.
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#F4FBF7] border border-[#E1EFE5] px-4 py-3.5 flex items-center gap-2.5">
              <InformationCircleIcon className="w-4 h-4 text-[#009A60] shrink-0" />
              <p className="text-[13px] font-medium text-[#009A60]">
                You will only see golf courses available in the selected country.
              </p>
            </div>
          )}

          {userRole === "SUPER_ADMIN" && (
            <Field label="Organizer" required>
              <SearchableSelect
                value={formData.clubId}
                onValueChange={handleClubChange}
                options={organizers.map((o) => ({
                  value: o.id,
                  label: o.name,
                  image: o.logo || undefined,
                }))}
                placeholder="Select organizer..."
                triggerClassName={cn(req(formData.clubId))}
              />
            </Field>
          )}
        </div>

        <hr className="border-t border-[#E1EFE5]" />

        {/* ── Tournament Description ── */}
        <div className="space-y-4">
          <div>
            <h4 className="text-[16px] font-semibold text-[#0F172A]">Tournament Description</h4>
            <p className="text-[14px] font-normal text-[#64748B]">
              Provide an overview of the event, prizes, schedule highlights, and general details.
            </p>
          </div>
          <Field label="Description" required>
            <div className="relative">
              <textarea
                value={formData.description}
                onChange={(e) => set("description", e.target.value)}
                placeholder="Brief description of the tournament, eligibility criteria, schedule highlights, and prize information..."
                className={cn(
                  "flex h-36 w-full rounded-xl border border-[#E8ECEA] bg-[#F5F7F6] px-4 py-3 pb-12 text-[15px] text-[#334155] transition-all placeholder:text-[#94A3B8] focus:bg-white focus:border-[#12A862] focus:ring-[3px] focus:ring-[#12A862]/25 focus-visible:outline-none resize-none font-normal",
                  req(formData.description),
                )}
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={generateAIDescription}
                disabled={isGeneratingDesc || !!tournamentId || isAiLocked || !formData.name?.trim()}
                className="absolute bottom-3 right-3 h-8 px-3 text-[14px] font-medium bg-[#E8F5ED] hover:bg-emerald-100 text-[#009A60] border border-[#E1EFE5] flex items-center shadow-xs rounded-lg disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {isGeneratingDesc ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                    Writing...
                  </>
                ) : isAiLocked ? (
                  <>Limit Reached</>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                    Write with AI ({remainingUses === "Unlimited" ? "Unlimited" : `${remainingUses} left`})
                  </>
                )}
              </Button>
            </div>
          </Field>

          {/* Tournament Banner / Flyer Image */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                Tournament Banner / Flyer (Optional)
              </label>
              {bannerPreviewSrc && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#E8F5ED] text-[#009A60] text-[11px] font-semibold uppercase tracking-wide">
                  Ready
                </span>
              )}
            </div>

            <input
              ref={bannerInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={handleBannerSelected}
            />

            {!bannerPreviewSrc ? (
              <div
                onClick={() => !uploadingBanner && bannerInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!uploadingBanner) setIsDraggingBanner(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  setIsDraggingBanner(false);
                }}
                onDrop={handleBannerDrop}
                className={cn(
                  "rounded-2xl border-2 border-dashed p-7 text-center transition-colors cursor-pointer",
                  isDraggingBanner
                    ? "border-[#009A60] bg-[#E8F5ED]/60"
                    : "border-[#E1EFE5] bg-[#F8FBF9] hover:border-[#009A60]/50",
                )}
              >
                <div className="mx-auto w-12 h-12 rounded-xl bg-[#E8F5ED] flex items-center justify-center text-[#009A60] mb-3">
                  {uploadingBanner ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <ImagePlus className="w-5 h-5" />
                  )}
                </div>

                <p className="text-[15px] font-semibold text-[#0F172A]">
                  {uploadingBanner ? "Uploading Tournament Banner..." : "Upload Tournament Banner / Flyer"}
                </p>
                <p className="text-[13px] font-normal text-[#64748B] mt-1">
                  Drag and drop your image here, or click to browse
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-white border border-[#E1EFE5] text-[12px] font-medium text-[#64748B]">
                    PNG, JPG or WebP
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-white border border-[#E1EFE5] text-[12px] font-medium text-[#64748B]">
                    Max 5 MB
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-white border border-[#E1EFE5] text-[12px] font-medium text-[#64748B]">
                    16:9 Recommended
                  </span>
                </div>

                <div className="mt-5">
                  <Button
                    type="button"
                    disabled={uploadingBanner}
                    onClick={(e) => {
                      e.stopPropagation();
                      bannerInputRef.current?.click();
                    }}
                    className="h-10 px-5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium inline-flex items-center gap-2 shadow-sm shadow-[#009A60]/20 cursor-pointer"
                  >
                    {uploadingBanner ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Uploading...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4" />
                        <span>Choose Image</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-[#E1EFE5] bg-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-36 h-20 rounded-xl overflow-hidden border border-[#E1EFE5] bg-[#F4F7F5] shrink-0">
                    <SmartImage
                      src={bannerPreviewSrc}
                      alt="Tournament banner preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <p className="text-[14px] font-semibold text-[#0F172A] truncate">
                      {bannerMeta?.name || "Tournament Banner Image"}
                    </p>
                    {bannerMeta?.sizeLabel && (
                      <p className="text-[12px] font-normal text-[#64748B]">
                        {bannerMeta.sizeLabel} · 16:9 Banner
                      </p>
                    )}
                    <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#009A60]">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Ready for tournament page &amp; mobile app</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={uploadingBanner}
                    onClick={() => bannerInputRef.current?.click()}
                    className="h-9 px-3.5 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#F8FBF9] text-[13px] font-medium text-[#334155] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {uploadingBanner ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#009A60]" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5 text-[#64748B]" />
                    )}
                    <span>Replace</span>
                  </Button>
                  <button
                    type="button"
                    onClick={handleRemoveBanner}
                    disabled={uploadingBanner}
                    aria-label="Remove tournament banner"
                    title="Remove banner"
                    className="h-9 w-9 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-100 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
