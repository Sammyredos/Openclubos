"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Flag,
  History,
  Mail,
  Pencil,
  Search,
  ShieldCheck,
  Trophy,
  User as UserIcon,
  X,
} from "lucide-react";
import { SmartImage } from "@/components/ui/smart-image";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatCurrency } from "@/lib/utils";

export interface ProfileModalUser {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string;
  phone?: string | null;
  role: string;
  managerScope?: string | null;
  status: string;
  handicap?: number | null;
  profilePhoto?: string | null;
  classification?: string | null;
  isPro?: boolean | null;
  isVerifiedPro?: boolean | null;
  city?: string | null;
  state?: string | null;
  gender?: string | null;
  dob?: string | null;
  createdAt?: string | null;
  lastLoginAt?: string | null;
  wins?: number | null;
  rank?: number | string | null;
  club?: {
    id?: string;
    name: string;
    logo?: string | null;
  } | null;
}

export interface ProfileModalRegistration {
  id: string;
  status: string;
  paymentStatus: string;
  paymentReference?: string | null;
  registeredAt: string;
  tournament: {
    id: string;
    name: string;
    startDate: string;
    entryFee?: number | null;
    club?: { name?: string | null } | null;
    course?: { name?: string | null } | null;
  };
}

export interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: ProfileModalUser | null;
  registrations: ProfileModalRegistration[];
  loading?: boolean;
  onEdit?: (user: ProfileModalUser) => void;
  canEdit?: boolean;
  formatDisplayName?: (user: ProfileModalUser) => string;
}

type TabKey = "overview" | "history" | "payments" | "tournaments";

function defaultDisplayName(u: ProfileModalUser | null): string {
  if (!u) return "Unknown User";
  const raw = `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim();
  const base = raw || u.email || "Unknown User";
  const isPro =
    u.isPro ||
    u.isVerifiedPro ||
    u.classification === "PROFESSIONAL" ||
    u.classification === "SENIOR_PROFESSIONAL";
  if (isPro && !/^PRO\.?\s+/i.test(base)) {
    return `PRO. ${base}`;
  }
  return base;
}

function getInitials(name: string): string {
  const cleaned = name.replace(/^PRO\.?\s+/i, "").trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatDateLabel(dateStr?: string | null): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatRoleLabel(role?: string | null, managerScope?: string | null): string {
  if (!role) return "Player";
  if (role === "SUPER_ADMIN") return "Super Admin";
  if (role === "CLUB_ADMIN") {
    if (managerScope) return `Manager (${managerScope.replaceAll("_", " ")})`;
    return "Organizer Admin";
  }
  if (role === "PLAYER") return "Player";
  return role
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function getRegistrationPillStyle(status: string): { label: string; className: string } {
  const s = (status || "").toUpperCase();
  if (s === "APPROVED" || s === "CONFIRMED" || s === "REGISTERED") {
    return { label: s === "APPROVED" ? "Registered" : s.charAt(0) + s.slice(1).toLowerCase(), className: "bg-[#E8F5ED] text-[#008754]" };
  }
  if (s === "WAITLISTED" || s === "PENDING") {
    return { label: s.charAt(0) + s.slice(1).toLowerCase(), className: "bg-amber-50 text-amber-700" };
  }
  if (s === "REJECTED" || s === "CANCELLED" || s === "WITHDRAWN") {
    return { label: s.charAt(0) + s.slice(1).toLowerCase(), className: "bg-rose-50 text-rose-600" };
  }
  return { label: status || "Active", className: "bg-slate-100 text-[#475569]" };
}

export function UserProfileModal({
  isOpen,
  onClose,
  user,
  registrations,
  loading = false,
  onEdit,
  canEdit = true,
  formatDisplayName,
}: UserProfileModalProps) {
  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  const [copiedUuid, setCopiedUuid] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (isOpen) {
      setActiveTab("overview");
      setSearchQuery("");
      setCopiedUuid(false);
    }
  }, [isOpen, user?.id]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const filteredRegistrations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return registrations;
    return registrations.filter(
      (r) =>
        (r.tournament?.name || "").toLowerCase().includes(q) ||
        (r.paymentReference || "").toLowerCase().includes(q) ||
        (r.status || "").toLowerCase().includes(q),
    );
  }, [registrations, searchQuery]);

  const paidOrBillableRegistrations = useMemo(
    () =>
      filteredRegistrations.filter(
        (r) =>
          (r.tournament?.entryFee && r.tournament.entryFee > 0) ||
          Boolean(r.paymentReference) ||
          r.paymentStatus === "PAID",
      ),
    [filteredRegistrations],
  );

  if (!isOpen || !user) return null;

  const displayName = formatDisplayName ? formatDisplayName(user) : defaultDisplayName(user);
  const initials = getInitials(displayName);
  const isActive = (user.status || "ACTIVE").toUpperCase() === "ACTIVE";
  const isPlayer = user.role === "PLAYER";
  const roleLabel = formatRoleLabel(user.role, user.managerScope);
  const locationText = [user.city, user.state].filter(Boolean).join(", ");
  const genderDobText = [
    user.gender ? user.gender.charAt(0).toUpperCase() + user.gender.slice(1).toLowerCase() : null,
    user.dob ? formatDateLabel(user.dob) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const handleCopyUuid = () => {
    if (!user.id || typeof navigator === "undefined" || !navigator.clipboard) return;
    navigator.clipboard.writeText(user.id).then(() => {
      setCopiedUuid(true);
      setTimeout(() => setCopiedUuid(false), 1800);
    });
  };

  const tabs: { id: TabKey; label: string; icon: React.ComponentType<{ className?: string }>; count?: number }[] = [
    { id: "overview", label: "Overview", icon: UserIcon },
    { id: "history", label: "History", icon: History },
    { id: "payments", label: "Payments", icon: CreditCard },
    { id: "tournaments", label: "Tournaments", icon: Trophy, count: registrations.length > 0 ? registrations.length : undefined },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4 sm:p-6 backdrop-blur-[3px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`User profile for ${displayName}`}
    >
      <div
        className="flex max-h-[calc(100vh-48px)] w-full max-w-[760px] flex-col overflow-hidden rounded-[24px] border border-[#E1EFE5] bg-white shadow-[0_40px_100px_-20px_rgba(15,23,42,0.35)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between px-6 sm:px-8 pt-6 pb-4">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#009A60]">
            USER PROFILE
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile modal"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E1EFE5] bg-white text-[#64748B] transition-colors hover:bg-[#F4F7F5] hover:text-[#0F172A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Identity Header */}
        <div className="px-6 sm:px-8 pb-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="relative h-20 w-20 shrink-0">
              {user.profilePhoto ? (
                <SmartImage
                  src={user.profilePhoto}
                  alt={displayName}
                  className="h-20 w-20 rounded-2xl object-cover border border-[#E1EFE5] bg-[#0F172A]"
                />
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-[#0F172A] text-[24px] font-semibold tracking-tight text-white shadow-sm">
                  {initials}
                </div>
              )}
              <span
                className={cn(
                  "absolute -bottom-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full border-[3px] border-white shadow-sm",
                  isActive ? "bg-[#009A60] text-white" : "bg-rose-500 text-white",
                )}
                title={isActive ? "Active Account" : user.status}
              >
                <Check className="h-3 w-3 stroke-[3]" />
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="truncate text-[22px] font-semibold tracking-tight text-[#0F172A]">
                  {displayName}
                </h2>
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.06em]",
                    isActive
                      ? "bg-[#E8F5ED] text-[#008754]"
                      : "bg-rose-50 text-rose-600",
                  )}
                >
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      isActive ? "bg-[#009A60]" : "bg-rose-500",
                    )}
                  />
                  {user.status || "ACTIVE"}
                </span>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-[#64748B]">
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
                  <span className="truncate">{user.email || "No email provided"}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#009A60]" />
                  <span className="font-medium text-[#0F172A]">{roleLabel}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
                  <span>Joined {formatDateLabel(user.createdAt)}</span>
                </span>
              </div>
            </div>
          </div>

          {/* Segmented Tab Bar */}
          <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-1 rounded-xl border border-[#E1EFE5]/80 bg-[#F4F7F5] p-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setSearchQuery("");
                  }}
                  className={cn(
                    "flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-[13px] transition-all",
                    isSelected
                      ? "bg-white font-semibold text-[#008754] shadow-xs ring-1 ring-[#E1EFE5]"
                      : "font-medium text-[#64748B] hover:text-[#0F172A]",
                  )}
                >
                  <Icon
                    className={cn(
                      "h-3.5 w-3.5 shrink-0",
                      isSelected ? "text-[#009A60]" : "text-[#94A3B8]",
                    )}
                  />
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none",
                        isSelected
                          ? "bg-[#E8F5ED] text-[#008754]"
                          : "bg-white/80 text-[#64748B]",
                      )}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto px-6 sm:px-8 pb-6">
          {loading ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-24 w-full rounded-2xl" />
                ))}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Skeleton className="h-44 w-full rounded-2xl" />
                <Skeleton className="h-44 w-full rounded-2xl" />
              </div>
            </div>
          ) : activeTab === "overview" ? (
            <div className="space-y-5">
              {/* 4 KPI Cards (Players) */}
              {isPlayer && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                  <div className="rounded-2xl border border-[#E1EFE5] bg-[#F5FAF6] p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#008754]">
                        HANDICAP
                      </span>
                      <Flag className="h-4 w-4 text-[#009A60]/70" />
                    </div>
                    <p className="mt-2.5 text-[24px] font-semibold tracking-tight text-[#008754]">
                      {user.handicap != null ? Number(user.handicap).toFixed(1) : "0.0"}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-sky-100 bg-sky-50/60 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-sky-700">
                        TOURNAMENTS
                      </span>
                      <Trophy className="h-4 w-4 text-sky-500/70" />
                    </div>
                    <p className="mt-2.5 text-[24px] font-semibold tracking-tight text-sky-700">
                      {registrations.length}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-violet-100 bg-violet-50/60 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-violet-700">
                        WINS
                      </span>
                      <CheckCircle2 className="h-4 w-4 text-violet-500/70" />
                    </div>
                    <p className="mt-2.5 text-[24px] font-semibold tracking-tight text-violet-700">
                      {user.wins ?? 0}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-amber-100 bg-amber-50/60 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-amber-700">
                        RANK
                      </span>
                      <ShieldCheck className="h-4 w-4 text-amber-500/70" />
                    </div>
                    <p className="mt-2.5 text-[24px] font-semibold tracking-tight text-amber-700">
                      {user.rank != null ? `#${user.rank}` : "—"}
                    </p>
                  </div>
                </div>
              )}

              {/* Two-Column Info Cards */}
              <div className="grid grid-cols-1 md:grid-cols-[1.35fr_1fr] gap-5">
                {/* Personal Information Card */}
                <div className="rounded-2xl border border-[#E1EFE5] bg-white p-5">
                  <div className="mb-4 flex items-center gap-2 border-b border-[#E1EFE5]/70 pb-3">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E8F5ED] text-[#009A60]">
                      <UserIcon className="h-3.5 w-3.5" />
                    </div>
                    <h3 className="text-[14px] font-semibold text-[#0F172A]">
                      Personal information
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                        FULL NAME
                      </p>
                      <p className="mt-1 text-[14px] font-medium text-[#0F172A]">
                        {displayName}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                        PHONE NUMBER
                      </p>
                      <p className="mt-1 text-[14px] font-normal text-[#0F172A]">
                        {user.phone || "—"}
                      </p>
                    </div>
                    <div className="sm:col-span-2">
                      <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                        EMAIL ADDRESS
                      </p>
                      <p className="mt-1 break-all text-[14px] font-normal text-[#0F172A]">
                        {user.email || "—"}
                      </p>
                    </div>
                    <div className="sm:col-span-2">
                      <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                        {isPlayer ? "HOME GOLF CLUB" : "ORGANIZATION"}
                      </p>
                      {user.club?.name ? (
                        <div className="mt-1.5 flex items-center gap-2">
                          {user.club.logo ? (
                            <SmartImage
                              src={user.club.logo}
                              alt={user.club.name}
                              className="h-6 w-6 rounded-md border border-[#E1EFE5] object-cover bg-[#F4F7F5]"
                            />
                          ) : (
                            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#E8F5ED] text-[10px] font-semibold text-[#008754]">
                              {user.club.name.charAt(0).toUpperCase()}
                            </span>
                          )}
                          <span className="text-[14px] font-medium text-[#0F172A]">
                            {user.club.name}
                          </span>
                        </div>
                      ) : (
                        <p className="mt-1 text-[14px] font-normal text-[#64748B]">—</p>
                      )}
                    </div>
                    {(locationText || genderDobText) && (
                      <>
                        {locationText && (
                          <div>
                            <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                              LOCATION
                            </p>
                            <p className="mt-1 text-[13px] font-normal text-[#0F172A]">
                              {locationText}
                            </p>
                          </div>
                        )}
                        {genderDobText && (
                          <div>
                            <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                              GENDER & DOB
                            </p>
                            <p className="mt-1 text-[13px] font-normal text-[#0F172A]">
                              {genderDobText}
                            </p>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Account Details Card */}
                <div className="rounded-2xl border border-[#E1EFE5] bg-white p-5">
                  <div className="mb-4 flex items-center gap-2 border-b border-[#E1EFE5]/70 pb-3">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E8F5ED] text-[#009A60]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                    </div>
                    <h3 className="text-[14px] font-semibold text-[#0F172A]">
                      Account details
                    </h3>
                  </div>

                  <div className="divide-y divide-[#E1EFE5]/70">
                    <div className="flex items-center justify-between py-3 first:pt-0">
                      <span className="text-[13px] text-[#64748B]">System role</span>
                      <span className="inline-flex items-center rounded-full bg-[#F4F7F5] border border-[#E1EFE5] px-2.5 py-0.5 text-[12px] font-medium text-[#0F172A]">
                        {roleLabel}
                      </span>
                    </div>

                    <div className="flex items-center justify-between py-3">
                      <span className="text-[13px] text-[#64748B]">Account status</span>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.05em]",
                          isActive
                            ? "bg-[#E8F5ED] text-[#008754]"
                            : "bg-rose-50 text-rose-600",
                        )}
                      >
                        <span
                          className={cn(
                            "h-1.5 w-1.5 rounded-full",
                            isActive ? "bg-[#009A60]" : "bg-rose-500",
                          )}
                        />
                        {user.status || "ACTIVE"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between py-3 last:pb-0">
                      <span className="text-[13px] text-[#64748B]">
                        {user.lastLoginAt ? "Last sign-in" : "Member since"}
                      </span>
                      <span className="text-[13px] font-medium text-[#0F172A]">
                        {formatDateLabel(user.lastLoginAt || user.createdAt)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : activeTab === "history" ? (
            <div className="space-y-4">
              {registrations.length > 3 && (
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search activity history..."
                    className="h-10 w-full rounded-xl border border-[#E1EFE5] bg-[#FAFCFB] pl-10 pr-4 text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#009A60] focus:outline-none focus:ring-4 focus:ring-[#009A60]/10"
                  />
                </div>
              )}

              {filteredRegistrations.length > 0 ? (
                <div className="divide-y divide-[#E1EFE5]/70 rounded-2xl border border-[#E1EFE5] bg-white overflow-hidden">
                  {filteredRegistrations.map((r) => {
                    const pill = getRegistrationPillStyle(r.status);
                    return (
                      <div
                        key={r.id}
                        className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-[#F8FBF9]"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E8F5ED] text-[#009A60]">
                            <Clock className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-[14px] font-medium text-[#0F172A]">
                              Registered for {r.tournament?.name || "Tournament"}
                            </p>
                            <p className="mt-0.5 text-[12px] text-[#94A3B8]">
                              {formatDateLabel(r.registeredAt)}
                            </p>
                          </div>
                        </div>
                        <span
                          className={cn(
                            "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold",
                            pill.className,
                          )}
                        >
                          {pill.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB] py-14 px-6 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E8F5ED] text-[#009A60]">
                    <History className="h-5 w-5" />
                  </div>
                  <p className="mt-4 text-[15px] font-semibold text-[#0F172A]">
                    No activity history yet
                  </p>
                  <p className="mt-1 max-w-xs text-[13px] text-[#64748B]">
                    Registrations, rounds, and account actions will appear here once recorded.
                  </p>
                </div>
              )}
            </div>
          ) : activeTab === "payments" ? (
            <div className="space-y-4">
              {paidOrBillableRegistrations.length > 3 && (
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search payments or references..."
                    className="h-10 w-full rounded-xl border border-[#E1EFE5] bg-[#FAFCFB] pl-10 pr-4 text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#009A60] focus:outline-none focus:ring-4 focus:ring-[#009A60]/10"
                  />
                </div>
              )}

              {paidOrBillableRegistrations.length > 0 ? (
                <div className="divide-y divide-[#E1EFE5]/70 rounded-2xl border border-[#E1EFE5] bg-white overflow-hidden">
                  {paidOrBillableRegistrations.map((r) => {
                    const isPaid = (r.paymentStatus || "").toUpperCase() === "PAID";
                    return (
                      <div
                        key={r.id}
                        className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-[#F8FBF9]"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E8F5ED] text-[#009A60]">
                            <CreditCard className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-[14px] font-medium text-[#0F172A]">
                              {r.tournament?.name || "Tournament Entry"}
                            </p>
                            <p className="mt-0.5 truncate text-[12px] text-[#94A3B8]">
                              {r.paymentReference ? `Ref: ${r.paymentReference}` : formatDateLabel(r.registeredAt)}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-[14px] font-semibold text-[#0F172A]">
                            {r.tournament?.entryFee && r.tournament.entryFee > 0
                              ? formatCurrency(r.tournament.entryFee)
                              : "Free"}
                          </span>
                          <span
                            className={cn(
                              "rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.04em]",
                              isPaid
                                ? "bg-[#E8F5ED] text-[#008754]"
                                : "bg-amber-50 text-amber-700",
                            )}
                          >
                            {r.paymentStatus || "PENDING"}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB] py-14 px-6 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E8F5ED] text-[#009A60]">
                    <CreditCard className="h-5 w-5" />
                  </div>
                  <p className="mt-4 text-[15px] font-semibold text-[#0F172A]">
                    No payments recorded
                  </p>
                  <p className="mt-1 max-w-xs text-[13px] text-[#64748B]">
                    Tournament entry fees and coaching receipts will be listed here.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {registrations.length > 3 && (
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search tournaments..."
                    className="h-10 w-full rounded-xl border border-[#E1EFE5] bg-[#FAFCFB] pl-10 pr-4 text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#009A60] focus:outline-none focus:ring-4 focus:ring-[#009A60]/10"
                  />
                </div>
              )}

              {filteredRegistrations.length > 0 ? (
                <div className="divide-y divide-[#E1EFE5]/70 rounded-2xl border border-[#E1EFE5] bg-white overflow-hidden">
                  {filteredRegistrations.map((r) => {
                    const pill = getRegistrationPillStyle(r.status);
                    const clubOrCourse =
                      r.tournament?.course?.name || r.tournament?.club?.name || null;
                    const feeLabel =
                      r.tournament?.entryFee && r.tournament.entryFee > 0
                        ? formatCurrency(r.tournament.entryFee)
                        : "Free";
                    return (
                      <div
                        key={r.id}
                        className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-[#F8FBF9]"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E8F5ED] text-[#009A60]">
                            <Trophy className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-[14px] font-semibold text-[#0F172A]">
                              {r.tournament?.name || "Tournament"}
                            </p>
                            <p className="mt-0.5 truncate text-[12px] text-[#64748B]">
                              {[clubOrCourse, formatDateLabel(r.tournament?.startDate), feeLabel]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          </div>
                        </div>
                        <span
                          className={cn(
                            "shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold",
                            pill.className,
                          )}
                        >
                          {pill.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB] py-14 px-6 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E8F5ED] text-[#009A60]">
                    <Trophy className="h-5 w-5" />
                  </div>
                  <p className="mt-4 text-[15px] font-semibold text-[#0F172A]">
                    No tournaments yet
                  </p>
                  <p className="mt-1 max-w-xs text-[13px] text-[#64748B]">
                    When this user registers for tournaments, they will show up here.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E1EFE5] bg-[#FAFCFB] px-6 sm:px-8 py-4">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#94A3B8]">
              USER UUID
            </span>
            <code className="max-w-[180px] sm:max-w-[260px] truncate rounded-lg border border-[#E1EFE5] bg-white px-2.5 py-1 font-mono text-[11px] text-[#475569]">
              {user.id}
            </code>
            <button
              type="button"
              onClick={handleCopyUuid}
              title="Copy User UUID"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E1EFE5] bg-white text-[#64748B] transition-colors hover:bg-[#E8F5ED] hover:text-[#008754]"
            >
              {copiedUuid ? (
                <Check className="h-3.5 w-3.5 text-[#009A60]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-xl border border-[#E1EFE5] bg-white px-4 text-[13px] font-medium text-[#334155] transition-colors hover:bg-[#F4F7F5]"
            >
              Close profile
            </button>
            {onEdit && canEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(user);
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#009A60] px-4 text-[13px] font-medium text-white shadow-sm shadow-[#009A60]/20 transition-colors hover:bg-[#008754]"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit profile
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
