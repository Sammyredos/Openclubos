"use client";

import React from "react";
import type { Course } from "@/lib/api/courses";
import { FlagIcon, MapPinIcon } from "@heroicons/react/24/solid";
import { formatWithCommas } from "@/lib/utils";

interface GolfCourseInfoCardProps {
  course: Course | null;
}

export function GolfCourseInfoCard({ course }: GolfCourseInfoCardProps) {
  if (!course) return null;

  const computedPar =
    course.par && course.par > 0
      ? course.par
      : Array.isArray(course.holeDetails) && course.holeDetails.length > 0
        ? course.holeDetails.reduce((sum, h) => sum + (Number(h.par) || 0), 0)
        : 72;

  const totalHoles =
    course.holes && course.holes > 0
      ? course.holes
      : Array.isArray(course.holeDetails) && course.holeDetails.length > 0
        ? course.holeDetails.length
        : 18;

  const primaryTee = Array.isArray(course.teeBoxes) && course.teeBoxes.length > 0 ? course.teeBoxes[0] : null;
  const totalYardage =
    primaryTee?.yardage && primaryTee.yardage > 0
      ? primaryTee.yardage
      : Array.isArray(course.holeDetails) && course.holeDetails.length > 0
        ? course.holeDetails.reduce((sum, h) => sum + (Number(h.distance) || 0), 0)
        : null;

  const courseRating = course.courseRating ?? primaryTee?.rating ?? null;
  const slopeRating = course.slopeRating ?? primaryTee?.slope ?? null;
  const locationParts = [course.city, course.state, course.country].filter(Boolean);

  return (
    <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs p-5 sm:p-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        {/* Left: Course Identity */}
        <div className="flex items-center gap-4 min-w-0">
          {course.coverImage ? (
            <img
              src={course.coverImage}
              alt={course.name}
              className="w-14 h-14 rounded-2xl object-cover bg-white border border-[#E1EFE5] shrink-0 shadow-xs"
            />
          ) : (
            <div className="w-14 h-14 rounded-2xl bg-[#E8F5ED] border border-[#E1EFE5] text-[#009A60] flex items-center justify-center shrink-0">
              <FlagIcon className="w-6 h-6" />
            </div>
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                Host Golf Course
              </span>
              {course.type && (
                <span className="px-2 py-0.5 rounded-full bg-[#E8F5ED] text-[#009A60] text-[10px] font-semibold uppercase tracking-wide">
                  {course.type}
                </span>
              )}
            </div>
            <h2 className="text-[16px] font-semibold text-[#0F172A] leading-snug truncate mt-0.5">
              {course.name}
            </h2>
            <div className="flex items-center gap-2 flex-wrap text-[12px] font-normal text-[#64748B] mt-0.5">
              {locationParts.length > 0 && (
                <span className="inline-flex items-center gap-1">
                  <MapPinIcon className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                  {locationParts.join(", ")}
                </span>
              )}
              {course.architect && (
                <>
                  <span className="text-[#CBD5E1]">•</span>
                  <span>Architect: {course.architect}</span>
                </>
              )}
              {course.yearEstablished && (
                <>
                  <span className="text-[#CBD5E1]">•</span>
                  <span>Est. {course.yearEstablished}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right: Key Course Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 sm:gap-0 sm:divide-x sm:divide-[#E1EFE5] bg-[#F5FAF6] border border-[#E1EFE5] rounded-2xl px-4 py-3 shrink-0">
          <div className="sm:px-4 first:sm:pl-1">
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#94A3B8]">Course Par</p>
            <p className="text-[18px] font-semibold text-[#009A60] mt-0.5">Par {computedPar}</p>
          </div>
          <div className="sm:px-4">
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#94A3B8]">Holes</p>
            <p className="text-[18px] font-semibold text-[#0F172A] mt-0.5">{totalHoles}</p>
          </div>
          <div className="sm:px-4">
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#94A3B8]">Yardage</p>
            <p className="text-[18px] font-semibold text-[#0F172A] mt-0.5">
              {totalYardage && totalYardage > 0 ? `${formatWithCommas(totalYardage)} yds` : "—"}
            </p>
          </div>
          <div className="sm:px-4">
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#94A3B8]">Course Rating</p>
            <p className="text-[18px] font-semibold text-[#0F172A] mt-0.5">
              {courseRating != null ? Number(courseRating).toFixed(1) : "—"}
            </p>
          </div>
          <div className="sm:px-4 last:sm:pr-1">
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#94A3B8]">Slope Rating</p>
            <p className="text-[18px] font-semibold text-[#0F172A] mt-0.5">
              {slopeRating != null ? String(slopeRating) : "—"}
            </p>
          </div>
        </div>
      </div>

      {/* Optional Tee Boxes Row */}
      {Array.isArray(course.teeBoxes) && course.teeBoxes.length > 0 && (
        <div className="mt-4 pt-4 border-t border-[#E1EFE5] flex items-center gap-2 flex-wrap">
          <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] mr-1">
            Tee Boxes:
          </span>
          {course.teeBoxes.map((tee, idx) => (
            <span
              key={tee.id || `${tee.name}-${idx}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#FAFCFB] border border-[#E1EFE5] text-[12px] font-medium text-[#334155]"
            >
              <span
                className="w-2.5 h-2.5 rounded-full border border-slate-300 shrink-0"
                style={{ backgroundColor: tee.color || "#009A60" }}
              />
              <span>{tee.name}</span>
              {tee.yardage > 0 && (
                <span className="text-[#64748B] font-normal">
                  · {formatWithCommas(tee.yardage)} yds
                </span>
              )}
              {tee.rating != null && tee.slope != null && (
                <span className="text-[#94A3B8] font-normal">
                  ({Number(tee.rating).toFixed(1)}/{tee.slope})
                </span>
              )}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
