"use client";

import React, { useCallback, useEffect, useState } from "react";
import { coachingApi } from "@/lib/api/coaching";
import { formatCurrency, formatNumber, cn } from "@/lib/utils";
import { StatStrip, StatItem } from "@/components/ui/stat-strip";
import { ActionModal } from "@/components/ui/action-modal";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SmartImage } from "@/components/ui/smart-image";
import { toast } from "sonner";
import {
  CheckCircle2,
  Search,
  Settings,
  ShieldCheck,
  ShieldOff,
  SlidersHorizontal,
} from "lucide-react";

interface CoachingAdminWorkspaceProps {
  isSuperAdmin?: boolean;
}

export function CoachingAdminWorkspace({ isSuperAdmin = false }: CoachingAdminWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<"bookings" | "pros">("bookings");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  // Verify / Revoke Pro Modal
  const [verifyTarget, setVerifyTarget] = useState<any | null>(null);
  const [verifyLoading, setVerifyLoading] = useState(false);

  // Super Admin Commission & Policy Settings Modal
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [feePercent, setFeePercent] = useState("10");
  const [cutoffHours, setCutoffHours] = useState("24");
  const [maxReschedules, setMaxReschedules] = useState("2");
  const [savingSettings, setSavingSettings] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await coachingApi.getAdminOverview({
        status: statusFilter,
        search: search.trim() || undefined,
      });
      setData(res);
      if (res?.config) {
        setFeePercent(String(res.config.platformFeePercent ?? 10));
        setCutoffHours(String(res.config.rescheduleCutoffHours ?? 24));
        setMaxReschedules(String(res.config.maxReschedules ?? 2));
      }
    } catch (e: any) {
      toast.error(e?.message || "Failed to load coaching data");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadOverview();
    }, 250);
    return () => clearTimeout(t);
  }, [loadOverview]);

  const handleToggleVerify = async () => {
    if (!verifyTarget) return;
    setVerifyLoading(true);
    try {
      const nextState = !verifyTarget.isVerifiedPro;
      await coachingApi.verifyProStatus(verifyTarget.id, {
        isVerifiedPro: nextState,
      });
      toast.success(
        nextState
          ? `${verifyTarget.firstName || "Pro"} is now a Verified Club Pro`
          : `Coaching verification revoked for ${verifyTarget.firstName || "Pro"}`,
      );
      setVerifyTarget(null);
      await loadOverview();
    } catch (e: any) {
      toast.error(e?.message || "Failed to update Pro verification");
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    try {
      await coachingApi.updatePlatformConfig({
        platformFeePercent: Number(feePercent),
        rescheduleCutoffHours: Number(cutoffHours),
        maxReschedules: Number(maxReschedules),
      });
      toast.success("Coaching commission & policy settings updated");
      setShowSettingsModal(false);
      await loadOverview();
    } catch (e: any) {
      toast.error(e?.message || "Failed to update coaching settings");
    } finally {
      setSavingSettings(false);
    }
  };

  const stats = data?.stats || {
    totalBookings: 0,
    confirmedUpcoming: 0,
    grossVolume: 0,
    platformCommission: 0,
    verifiedProsCount: 0,
  };
  const bookings = Array.isArray(data?.bookings) ? data.bookings : [];
  const pros = Array.isArray(data?.pros) ? data.pros : [];

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[20px] font-semibold text-[#0F172A]">Pro Coaching &amp; Bookings</h1>
          <p className="text-[14px] font-normal text-[#64748B] mt-0.5">
            {isSuperAdmin
              ? "Manage verified club professionals, lesson bookings, and platform commission across all clubs."
              : "Verify your club's professional golfers and track coaching bookings."}
          </p>
        </div>
        {isSuperAdmin && (
          <Button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            className="h-10 px-4 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            <Settings className="w-4 h-4" />
            <span>Commission &amp; Policy ({data?.config?.platformFeePercent ?? 10}%)</span>
          </Button>
        )}
      </div>

      {/* KPI Stat Strip */}
      <StatStrip>
        <StatItem
          label="Total Bookings"
          value={formatNumber(stats.totalBookings)}
          caption={`${stats.confirmedUpcoming} confirmed upcoming`}
        />
        <StatItem
          label="Verified Club Pros"
          value={formatNumber(stats.verifiedProsCount)}
          caption={`${pros.length} total pros registered`}
        />
        <StatItem
          label="Gross Lesson Volume"
          value={formatCurrency(stats.grossVolume, "NGN")}
          caption="Paid coaching sessions"
        />
        <StatItem
          label="Platform Commission"
          value={formatCurrency(stats.platformCommission, "NGN")}
          caption={`${data?.config?.platformFeePercent ?? 10}% service fee`}
        />
      </StatStrip>

      {/* Main Card */}
      <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden">
        {/* Toolbar */}
        <div className="p-5 sm:p-6 border-b border-[#E1EFE5] flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex p-1 rounded-xl bg-[#F4F7F5] border border-[#E1EFE5]">
            <button
              type="button"
              onClick={() => setActiveTab("bookings")}
              className={cn(
                "px-4 py-2 rounded-lg text-[14px] transition-all cursor-pointer",
                activeTab === "bookings"
                  ? "bg-white text-[#009A60] font-semibold shadow-xs"
                  : "text-[#64748B] font-medium hover:text-[#0F172A]",
              )}
            >
              Coaching Bookings ({bookings.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("pros")}
              className={cn(
                "px-4 py-2 rounded-lg text-[14px] transition-all cursor-pointer",
                activeTab === "pros"
                  ? "bg-white text-[#009A60] font-semibold shadow-xs"
                  : "text-[#64748B] font-medium hover:text-[#0F172A]",
              )}
            >
              Club Professionals ({pros.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-64">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search player, pro, or code..."
                className="w-full h-10 pl-10 pr-4 rounded-xl bg-[#F4F7F5] border border-[#E1EFE5] text-[15px] text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#009A60] focus:bg-white transition-all"
              />
            </div>

            {activeTab === "bookings" && (
              <div className="inline-flex p-1 rounded-xl bg-[#F4F7F5] border border-[#E1EFE5] text-[13px]">
                {["ALL", "CONFIRMED", "COMPLETED", "CANCELLED"].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={cn(
                      "px-3 py-1.5 rounded-lg transition-all cursor-pointer",
                      statusFilter === st
                        ? "bg-white text-[#009A60] font-semibold shadow-xs"
                        : "text-[#64748B] font-medium hover:text-[#0F172A]",
                    )}
                  >
                    {st === "ALL" ? "All" : st.charAt(0) + st.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Table Content */}
        {loading ? (
          <div className="p-8 space-y-3 animate-pulse">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-[#F4F7F5]" />
            ))}
          </div>
        ) : activeTab === "bookings" ? (
          bookings.length === 0 ? (
            <div className="py-16 px-6 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#E8F5ED] text-[#009A60] grid place-items-center mx-auto mb-3">
                <SlidersHorizontal className="w-5 h-5" />
              </div>
              <p className="text-[16px] font-semibold text-[#0F172A]">No coaching bookings yet</p>
              <p className="text-[14px] text-[#64748B] mt-1">
                Confirmed paid bookings from the mobile app will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5]">
                    <th className="px-6 py-4 text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                      Code
                    </th>
                    <th className="px-6 py-4 text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                      Player
                    </th>
                    <th className="px-6 py-4 text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                      Verified Pro
                    </th>
                    <th className="px-6 py-4 text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                      Service &amp; Club
                    </th>
                    <th className="px-6 py-4 text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                      Session Date
                    </th>
                    <th className="px-6 py-4 text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                      Total / Fee
                    </th>
                    <th className="px-6 py-4 text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E1EFE5]/60">
                  {bookings.map((b: any) => (
                    <tr key={b.id} className="hover:bg-[#F8FBF9] transition-colors">
                      <td className="px-6 py-4 text-[14px] font-semibold text-[#0F172A] whitespace-nowrap">
                        {b.bookingCode}
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-[15px] font-medium text-[#0F172A]">
                          {`${b.player?.firstName || ""} ${b.player?.lastName || ""}`.trim() || "Player"}
                        </div>
                        <div className="text-[12px] text-[#94A3B8]">{b.player?.email || ""}</div>
                      </td>
                      <td className="px-6 py-4 text-[14px] font-medium text-[#0F172A] whitespace-nowrap">
                        {`${b.pro?.firstName || ""} ${b.pro?.lastName || ""}`.trim() || "Club Pro"}
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-[14px] font-medium text-[#0F172A]">{b.service?.title}</div>
                        <div className="text-[12px] text-[#94A3B8]">
                          {b.club?.name} · {b.durationMinutes} min
                        </div>
                      </td>
                      <td className="px-6 py-4 text-[13px] font-medium text-[#64748B] whitespace-nowrap">
                        {new Date(b.scheduledStart).toLocaleString("en-US", {
                          month: "short",
                          day: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-[14px] font-semibold text-[#0F172A]">
                          {formatCurrency(b.totalPaidAmount, b.currency || "NGN")}
                        </div>
                        <div className="text-[12px] text-[#009A60]">
                          Fee: {formatCurrency(b.platformFeeAmount, b.currency || "NGN")}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={cn(
                            "px-2.5 py-1 rounded-full text-[12px] font-semibold uppercase",
                            b.status === "CONFIRMED"
                              ? "bg-[#E8F5ED] text-[#009A60]"
                              : b.status === "COMPLETED"
                                ? "bg-gray-100 text-[#64748B]"
                                : "bg-rose-50 text-rose-600",
                          )}
                        >
                          {b.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : pros.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <p className="text-[16px] font-semibold text-[#0F172A]">No Professional golfers found</p>
            <p className="text-[14px] text-[#64748B] mt-1">
              Promote a player to Professional in the Players directory to verify them for coaching.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5]">
                  <th className="px-6 py-4 text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                    Professional
                  </th>
                  <th className="px-6 py-4 text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                    Home Club
                  </th>
                  <th className="px-6 py-4 text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                    Services
                  </th>
                  <th className="px-6 py-4 text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                    Completed
                  </th>
                  <th className="px-6 py-4 text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                    Status
                  </th>
                  <th className="px-6 py-4 text-right text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1EFE5]/60">
                {pros.map((pro: any) => {
                  const fullName =
                    `${pro.firstName || ""} ${pro.lastName || ""}`.trim() || pro.email;
                  return (
                    <tr key={pro.id} className="hover:bg-[#F8FBF9] transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-[#E8F5ED] text-[#009A60] font-semibold text-[12px] grid place-items-center overflow-hidden shrink-0">
                            <SmartImage
                              src={pro.profilePhoto || undefined}
                              alt={fullName}
                              className="w-full h-full object-cover"
                              fallback={<span>{fullName.slice(0, 2).toUpperCase()}</span>}
                            />
                          </div>
                          <div>
                            <div className="text-[15px] font-medium text-[#0F172A]">{fullName}</div>
                            <div className="text-[12px] text-[#94A3B8]">
                              {pro.proTourId || pro.email}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-[14px] text-[#475569]">
                        {pro.club?.name || "—"}
                      </td>
                      <td className="px-6 py-4 text-[14px] font-semibold text-[#0F172A]">
                        {pro._count?.coachingServices ?? 0}
                      </td>
                      <td className="px-6 py-4 text-[14px] font-semibold text-[#0F172A]">
                        {pro._count?.proBookings ?? 0}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={cn(
                            "px-2.5 py-1 rounded-full text-[12px] font-semibold uppercase inline-flex items-center gap-1",
                            pro.isVerifiedPro
                              ? "bg-[#E8F5ED] text-[#009A60]"
                              : "bg-amber-50 text-amber-700",
                          )}
                        >
                          {pro.isVerifiedPro ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>VERIFIED PRO</span>
                            </>
                          ) : (
                            <span>PENDING APPROVAL</span>
                          )}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => setVerifyTarget(pro)}
                          className={cn(
                            "px-3.5 py-2 rounded-xl text-[13px] font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5",
                            pro.isVerifiedPro
                              ? "border border-[#E1EFE5] bg-white text-rose-600 hover:bg-rose-50"
                              : "bg-[#009A60] hover:bg-[#008754] text-white",
                          )}
                        >
                          {pro.isVerifiedPro ? (
                            <>
                              <ShieldOff className="w-3.5 h-3.5" />
                              <span>Revoke</span>
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>Verify Pro</span>
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Verify / Revoke Pro Confirmation Modal */}
      <ActionModal
        isOpen={Boolean(verifyTarget)}
        onClose={() => setVerifyTarget(null)}
        title={verifyTarget?.isVerifiedPro ? "Revoke Pro Verification" : "Verify Club Professional"}
        subtitle={`Pro Coaching · ${verifyTarget?.club?.name || "Golf Club"}`}
        iconType={verifyTarget?.isVerifiedPro ? "danger" : "success"}
        heading={
          verifyTarget?.isVerifiedPro
            ? `Revoke coaching approval for ${verifyTarget?.firstName || "this Pro"}?`
            : `Approve ${verifyTarget?.firstName || "this Pro"} as a Verified Club Pro?`
        }
        description={
          verifyTarget?.isVerifiedPro
            ? "Their coaching services will be hidden from new bookings. Existing confirmed lessons remain intact."
            : "They will immediately unlock the My Coaching studio on the mobile app to list paid lessons and accept bookings under their home club."
        }
        cancelLabel="Cancel"
        actionLabel={verifyLoading ? "Updating..." : verifyTarget?.isVerifiedPro ? "Revoke Verification" : "Verify Club Pro"}
        onAction={handleToggleVerify}
        isActionLoading={verifyLoading}
      />

      {/* Super Admin Commission & Policy Settings Modal */}
      {showSettingsModal && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowSettingsModal(false)}
        >
          <div
            className="w-full max-w-[480px] rounded-3xl bg-white border border-[#E1EFE5] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-5 border-b border-[#E1EFE5]">
              <h3 className="text-[18px] font-semibold text-[#0F172A]">
                Coaching Commission &amp; Policy
              </h3>
              <p className="text-[14px] text-[#64748B] mt-0.5">
                Platform-wide booking fee and reschedule cutoff rules.
              </p>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="text-[12px] font-medium uppercase tracking-[0.14em] text-[#64748B] block mb-1.5">
                  Platform Service Fee (%)
                </label>
                <Input
                  type="number"
                  min={0}
                  max={50}
                  step="0.5"
                  value={feePercent}
                  onChange={(e) => setFeePercent(e.target.value)}
                />
                <p className="text-[12px] text-[#64748B] mt-1.5">
                  Example: ₦50,000 lesson + {feePercent || 0}% fee = ₦
                  {Math.round(50000 + (50000 * Number(feePercent || 0)) / 100).toLocaleString()} total due.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[12px] font-medium uppercase tracking-[0.14em] text-[#64748B] block mb-1.5">
                    Reschedule Cutoff (Hours)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    max={168}
                    value={cutoffHours}
                    onChange={(e) => setCutoffHours(e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-[12px] font-medium uppercase tracking-[0.14em] text-[#64748B] block mb-1.5">
                    Max Reschedules
                  </label>
                  <Input
                    type="number"
                    min={0}
                    max={10}
                    value={maxReschedules}
                    onChange={(e) => setMaxReschedules(e.target.value)}
                  />
                </div>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-[#E1EFE5] bg-[#FAFCFB] grid grid-cols-2 gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowSettingsModal(false)}
                className="h-11 rounded-xl border-[#E1EFE5] text-[14px] font-medium cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleSaveSettings}
                disabled={savingSettings}
                className="h-11 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium cursor-pointer"
              >
                {savingSettings ? "Saving..." : "Save Settings"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
