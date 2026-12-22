"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Plus, Edit2, Trash2, X, Search, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { getPlans, createPlan, updatePlan, deletePlan } from "@/lib/api/subscriptions";
import { Button } from "@/components/ui/button";
import { Input, SearchableSelect } from "@/components/ui/input";
import { cn, formatCurrency, formatThousandsInput } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { Modal } from "@/components/ui/modal";

export default function PlansPage() {
  const [plans, setPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<any>(null);
  const [audienceTab, setAudienceTab] = useState<"ALL" | "ORGANIZER" | "PLAYER" | "ACTIVE">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [cycleFilter, setCycleFilter] = useState("All Cycles");

  const [formData, setFormData] = useState({
    name: "",
    description: "",
    amount: "",
    currency: "NGN",
    billingCycle: "MONTHLY",
    targetAudience: "ORGANIZER",
    features: [] as string[],
    isActive: true,
  });

  const [featureInput, setFeatureInput] = useState("");

  const fetchAllPlans = async () => {
    try {
      setLoading(true);
      const data = await getPlans();
      setPlans(data);
    } catch (error) {
      console.error("Failed to load plans", error);
      toast.error("Failed to load subscription plans");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllPlans();
  }, []);

  const handleOpenModal = (plan: any = null) => {
    if (plan) {
      setEditingPlan(plan);
      setFormData({
        name: plan.name,
        description: plan.description || "",
        amount: plan.amount.toString(),
        currency: plan.currency,
        billingCycle: plan.billingCycle,
        targetAudience: plan.targetAudience,
        features: plan.features || [],
        isActive: plan.isActive,
      });
    } else {
      setEditingPlan(null);
      setFormData({
        name: "",
        description: "",
        amount: "",
        currency: "NGN",
        billingCycle: "MONTHLY",
        targetAudience: "ORGANIZER",
        features: [],
        isActive: true,
      });
    }
    setFeatureInput("");
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingPlan(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const toastId = toast.loading(editingPlan ? "Updating plan..." : "Creating plan...");
    try {
      const payload = {
        ...formData,
        amount: parseFloat(formData.amount.replace(/,/g, "")),
      };

      if (editingPlan) {
        await updatePlan(editingPlan.id, payload);
        toast.success("Plan updated successfully", { id: toastId });
      } else {
        await createPlan(payload);
        toast.success("Plan created successfully", { id: toastId });
      }
      handleCloseModal();
      fetchAllPlans();
    } catch (error) {
      console.error("Failed to save plan", error);
      toast.error("Error saving plan. Ensure name is unique.", { id: toastId });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this plan?")) return;
    const toastId = toast.loading("Deleting plan...");
    try {
      await deletePlan(id);
      toast.success("Plan deleted successfully", { id: toastId });
      fetchAllPlans();
    } catch (error) {
      console.error("Failed to delete plan", error);
      toast.error("Failed to delete plan", { id: toastId });
    }
  };

  const filteredPlans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return plans.filter((plan) => {
      if (audienceTab === "ORGANIZER" && String(plan.targetAudience).toUpperCase() !== "ORGANIZER") return false;
      if (audienceTab === "PLAYER" && String(plan.targetAudience).toUpperCase() !== "PLAYER") return false;
      if (audienceTab === "ACTIVE" && !plan.isActive) return false;
      if (cycleFilter !== "All Cycles" && String(plan.billingCycle).toUpperCase() !== cycleFilter.toUpperCase()) {
        return false;
      }
      if (!q) return true;
      return (
        String(plan.name || "").toLowerCase().includes(q) ||
        String(plan.description || "").toLowerCase().includes(q)
      );
    });
  }, [plans, audienceTab, cycleFilter, searchQuery]);

  return (
    <div className="space-y-8 w-full max-w-full px-2 pb-10 font-sans">
      <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden font-sans">
        {/* Top Header Row: Segmented Tabs + New Plan CTA */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6">
          <div className="inline-flex items-center bg-[#E8F1EC]/60 border border-[#E1EFE5] p-1 rounded-xl gap-1 overflow-x-auto max-w-full">
            {(
              [
                { id: "ALL", label: "All Plans" },
                { id: "ORGANIZER", label: "Organizers" },
                { id: "PLAYER", label: "Players" },
                { id: "ACTIVE", label: "Active" },
              ] as const
            ).map((tab) => {
              const isSelected = audienceTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAudienceTab(tab.id)}
                  className={cn(
                    "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap",
                    isSelected
                      ? "bg-white text-[#009A60] font-semibold shadow-xs"
                      : "text-[#475569] font-medium hover:text-[#0F172A]",
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => handleOpenModal()}
            className="h-10 px-5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium shadow-lg shadow-[#009A60]/25 transition-colors flex items-center gap-2 cursor-pointer active:scale-95"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>New Plan</span>
          </button>
        </div>

        {/* Horizontal Divider Line */}
        <div className="border-b border-[#E1EFE5]" />

        {/* Filter & Search Controls Row (#F8FBF9) */}
        <div className="p-4 sm:p-5 border-b border-[#E1EFE5] bg-[#F8FBF9] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8] stroke-[2.2] pointer-events-none" />
            <Input
              placeholder="Search plan name or description..."
              className="pl-10 h-10 rounded-xl text-[15px] font-normal border-[#E1EFE5] bg-white text-[#0F172A] focus:bg-white placeholder:text-[#94A3B8] focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/20 transition-all shadow-xs"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <SearchableSelect
              value={cycleFilter}
              onValueChange={setCycleFilter}
              options={[
                { value: "All Cycles", label: "All Cycles" },
                { value: "MONTHLY", label: "Monthly" },
                { value: "YEARLY", label: "Yearly" },
                { value: "ONE_TIME", label: "One-Time" },
              ]}
              className="min-w-[155px]"
              triggerClassName="h-10 rounded-xl bg-white border-[#E1EFE5] text-[#475569] font-normal text-[15px] shadow-xs hover:border-[#009A60]"
              placeholder="All Cycles"
            />
          </div>
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto relative min-h-[340px]">
          <table className="w-full text-left border-collapse text-sm whitespace-nowrap">
            <thead>
              <tr className="text-[12px] font-medium text-[#94A3B8] tracking-[0.14em] bg-[#FAFCFB] border-b border-[#E1EFE5]/70">
                <th className="pl-6 pr-4 py-4 font-medium">Plan</th>
                <th className="px-4 py-4 font-medium">Audience &amp; Cycle</th>
                <th className="px-4 py-4 font-medium">Amount</th>
                <th className="px-4 py-4 font-medium">Status</th>
                <th className="px-4 py-4 font-medium text-right pr-6">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1EFE5]/60">
              {filteredPlans.length > 0 ? (
                filteredPlans.map((plan) => (
                  <tr key={plan.id} className="hover:bg-[#F8FBF9] transition-colors group">
                    <td className="pl-6 pr-4 py-4">
                      <div className="flex flex-col min-w-0">
                        <span className="text-[15px] font-semibold text-[#0F172A] leading-snug whitespace-nowrap">
                          {plan.name}
                        </span>
                        <span className="text-[12px] font-normal text-[#94A3B8] truncate max-w-[340px] mt-0.5">
                          {plan.description || "Subscription tier"}
                        </span>
                        {Array.isArray(plan.features) && plan.features.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {plan.features.slice(0, 3).map((feature: string, idx: number) => (
                              <span
                                key={idx}
                                className="bg-[#F4F7F5] text-[#475569] border border-[#E1EFE5] text-[11px] font-medium px-2 py-0.5 rounded-full truncate max-w-[140px]"
                              >
                                {feature}
                              </span>
                            ))}
                            {plan.features.length > 3 && (
                              <span className="bg-[#E8F5ED] text-[#009A60] text-[11px] font-medium px-2 py-0.5 rounded-full">
                                +{plan.features.length - 3} more
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col items-start gap-1">
                        <span className="text-[14px] font-medium text-[#0F172A] capitalize">
                          {String(plan.targetAudience || "").toLowerCase()}
                        </span>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#E8F5ED] text-[#009A60] text-[11px] font-medium capitalize">
                          {String(plan.billingCycle || "").replaceAll("_", " ").toLowerCase()}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <span className="text-[15px] font-semibold text-[#0F172A] whitespace-nowrap">
                        {formatCurrency(plan.amount)}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-medium whitespace-nowrap",
                          plan.isActive
                            ? "bg-[#E8F5ED] text-[#009A60]"
                            : "bg-slate-100 text-[#64748B]",
                        )}
                      >
                        <span
                          className={cn(
                            "w-1.5 h-1.5 rounded-full",
                            plan.isActive ? "bg-[#009A60]" : "bg-[#94A3B8]",
                          )}
                        />
                        {plan.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="pl-4 pr-6 py-4 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenModal(plan)}
                          className="h-9 px-3.5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[13px] font-medium inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Manage</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(plan.id)}
                          className="h-9 w-9 inline-flex items-center justify-center rounded-xl border border-[#E1EFE5] bg-white text-[#64748B] hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition-colors cursor-pointer"
                          title="Delete Plan"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : loading ? (
                [1, 2, 3, 4].map((i) => (
                  <tr key={i}>
                    <td className="px-6 py-4" colSpan={5}>
                      <Skeleton className="h-10 w-full rounded-xl" />
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="px-6 py-16 text-center text-[#64748B] text-[14px]">
                    No subscription plans found. Create one to get started.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit/Create Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title={editingPlan ? "Edit Subscription Plan" : "Create Subscription Plan"}
        size="md"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={handleCloseModal}
              className="h-11 rounded-xl border-[#E1EFE5] text-[#475569] font-medium"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="subscription-plan-form"
              className="h-11 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white font-medium"
            >
              {editingPlan ? "Update Plan" : "Create Plan"}
            </Button>
          </>
        }
      >
        <form id="subscription-plan-form" onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-1.5">
              Plan Name <span className="text-rose-500">*</span>
            </label>
            <Input
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g. Professional"
              className="h-10 rounded-xl bg-[#F5F7F6] border-[#E8ECEA] text-[14px]"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-1.5">
                Amount <span className="text-rose-500">*</span>
              </label>
              <Input
                required
                type="text"
                value={formData.amount}
                onChange={(e) => setFormData({ ...formData, amount: formatThousandsInput(e.target.value) })}
                placeholder="150,000"
                className="h-10 rounded-xl bg-[#F5F7F6] border-[#E8ECEA] text-[14px]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-1.5">
                Currency
              </label>
              <Input
                required
                value={formData.currency}
                onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                className="h-10 rounded-xl bg-[#F5F7F6] border-[#E8ECEA] text-[14px]"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-1.5">
                Audience
              </label>
              <select
                value={formData.targetAudience}
                onChange={(e) => setFormData({ ...formData, targetAudience: e.target.value })}
                className="w-full h-10 px-3 text-[14px] text-[#0F172A] bg-[#F5F7F6] border border-[#E8ECEA] rounded-xl focus:outline-none focus:ring-[3px] focus:ring-[#12A862]/25"
              >
                <option value="ORGANIZER">Organizer</option>
                <option value="PLAYER">Player</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-1.5">
                Billing Cycle
              </label>
              <select
                value={formData.billingCycle}
                onChange={(e) => setFormData({ ...formData, billingCycle: e.target.value })}
                className="w-full h-10 px-3 text-[14px] text-[#0F172A] bg-[#F5F7F6] border border-[#E8ECEA] rounded-xl focus:outline-none focus:ring-[3px] focus:ring-[#12A862]/25"
              >
                <option value="MONTHLY">Monthly</option>
                <option value="ANNUAL">Annual</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-1.5">
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Detailed description of the plan"
              className="w-full h-20 px-3.5 py-2.5 text-[14px] text-[#0F172A] bg-[#F5F7F6] border border-[#E8ECEA] rounded-xl focus:outline-none focus:ring-[3px] focus:ring-[#12A862]/25 resize-y"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-1.5">
              Features <span className="text-rose-500">*</span>
            </label>
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <Input
                  value={featureInput}
                  onChange={(e) => setFeatureInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (featureInput.trim()) {
                        setFormData({ ...formData, features: [...formData.features, featureInput.trim()] });
                        setFeatureInput("");
                      }
                    }
                  }}
                  placeholder="Type a feature and press Enter"
                  className="h-10 rounded-xl bg-[#F5F7F6] border-[#E8ECEA] text-[14px]"
                />
                <Button
                  type="button"
                  onClick={() => {
                    if (featureInput.trim()) {
                      setFormData({ ...formData, features: [...formData.features, featureInput.trim()] });
                      setFeatureInput("");
                    }
                  }}
                  className="h-10 px-4 rounded-xl bg-[#F5F7F6] border border-[#E8ECEA] text-[#334155] hover:bg-[#EDF2EF]"
                >
                  Add
                </Button>
              </div>
              {formData.features.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-1">
                  {formData.features.map((feature, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 bg-[#E8F5ED] text-[#009A60] border border-[#E1EFE5] text-[12px] font-medium px-2.5 py-1 rounded-lg"
                    >
                      {feature}
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, features: formData.features.filter((_, i) => i !== idx) })}
                        className="hover:text-rose-600 focus:outline-none cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
