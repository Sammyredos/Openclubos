"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import { useDebounce } from "@/hooks/use-debounce";
import {
  Flag,
  MapPin,
  Mountain,
  CheckCircle2,
  AlertCircle,
  Ban,
  Search,
  Plus,
  Download,
  Upload,
  Eye,
  Pencil,
  Trash2,
  MoreHorizontal,
  ChevronRight,
  Filter,
  Phone,
  Globe,
  Shield,
  Trophy,
  FileText,
  FileSpreadsheet,
  TrendingUp,
  ChevronDown,
  SlidersHorizontal,
  Check,
  Trees,
  Waves,
  Sun,
  Leaf,
  Layers,
} from "lucide-react";
import { StatCard } from "@/components/dashboard/stat-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, SearchableSelect } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { Course, CourseStats, getAdminCourses, deleteCourse, updateCourse } from "@/lib/api/courses";
import { Country } from "country-state-city";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/modal";
import { Label } from "@/components/ui/label";
import { FloatingMenu } from "@/components/ui/floating-menu";
import { exportToCsv, exportToPdf } from "@/lib/export";

function StatusPill({ status }: { status: Course["status"] }) {
  const isActive = status === "ACTIVE";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap",
        isActive
          ? "bg-emerald-50 text-emerald-700 border-emerald-100"
          : "bg-rose-50 text-rose-700 border-rose-100"
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", isActive ? "bg-emerald-600" : "bg-rose-500")} />
      {isActive ? "ACTIVE" : "INACTIVE"}
    </span>
  );
}

export default function SuperAdminGolfCoursesPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [allCourses, setAllCourses] = useState<Course[]>([]);
  const [stats, setStats] = useState<CourseStats | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  const [countryFilter, setCountryFilter] = useState("All Countries");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [typeFilter, setTypeFilter] = useState("All Types");

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);

  const [statusAction, setStatusAction] = useState<"activate" | "deactivate">("activate");
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [mutating, setMutating] = useState(false);

  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [dropdownAnchorEl, setDropdownAnchorEl] = useState<HTMLButtonElement | null>(null);
  const [dropdownCourse, setDropdownCourse] = useState<Course | null>(null);
  const [exportAnchorEl, setExportAnchorEl] = useState<HTMLElement | null>(null);
  const [activeMasterFilterDropdown, setActiveMasterFilterDropdown] = useState(false);
  const [masterFilterDropdownAnchorEl, setMasterFilterDropdownAnchorEl] = useState<HTMLElement | null>(null);
  const closeTimeoutRef = useRef<number | null>(null);

  const closeMasterFilterDropdown = () => {
    setActiveMasterFilterDropdown(false);
    setMasterFilterDropdownAnchorEl(null);
  };

  const closeDropdown = () => {
    setActiveDropdown(null);
    if (closeTimeoutRef.current != null) window.clearTimeout(closeTimeoutRef.current);
    closeTimeoutRef.current = window.setTimeout(() => {
      setDropdownAnchorEl(null);
      setDropdownCourse(null);
      closeTimeoutRef.current = null;
    }, 160);
  };

  const [totalCourses, setTotalCourses] = useState(0);

  const filteredCourses = allCourses;

  const totalPages = Math.max(1, Math.ceil(totalCourses / itemsPerPage));
  const pageSafe = Math.min(currentPage, totalPages);
  const paginatedCourses = filteredCourses;

  const fetchCourses = async () => {
    setLoading(true);
    try {
      const res = await getAdminCourses({
        skip: (currentPage - 1) * itemsPerPage,
        take: itemsPerPage,
        search: debouncedSearchQuery || undefined,
        country: countryFilter !== "All Countries" ? countryFilter : undefined,
        status: statusFilter !== "All Status" ? statusFilter : undefined,
        type: typeFilter !== "All Types" ? typeFilter : undefined,
      });
      setAllCourses(res.items);
      setTotalCourses(res.total || res.items.length);
      if (res.stats) setStats(res.stats);
    } catch (e: any) {
      toast.error(e.message || "Failed to load golf courses");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCourses();
  }, [currentPage, itemsPerPage, debouncedSearchQuery, countryFilter, statusFilter, typeFilter]);

  const openStatusModal = (c: Course) => {
    setSelectedCourse(c);
    setStatusAction(c.status === "ACTIVE" ? "deactivate" : "activate");
    setIsStatusModalOpen(true);
    closeDropdown();
  };

  const confirmStatusChange = async () => {
    if (!selectedCourse?.id) return;
    setMutating(true);
    try {
      const nextStatus = statusAction === "activate" ? "ACTIVE" : "INACTIVE";
      await updateCourse(selectedCourse.id, { status: nextStatus });
      toast.success(statusAction === "activate" ? "Course activated" : "Course deactivated");
      setIsStatusModalOpen(false);
      fetchCourses();
    } catch (e: any) {
      toast.error(e.message || "Failed to update course status");
    } finally {
      setMutating(false);
    }
  };

  const openDeleteModal = (c: Course) => {
    setSelectedCourse(c);
    setDeleteConfirmText("");
    setIsDeleteModalOpen(true);
    closeDropdown();
  };

  const confirmDelete = async () => {
    if (!selectedCourse?.id) return;
    if (deleteConfirmText.trim().toUpperCase() !== "DELETE") return;
    setMutating(true);
    try {
      await deleteCourse(selectedCourse.id);
      toast.success("Course deleted successfully");
      setIsDeleteModalOpen(false);
      fetchCourses();
    } catch (e: any) {
      toast.error(e.message || "Failed to delete course");
    } finally {
      setMutating(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this course?")) return;
    try {
      await deleteCourse(id);
      toast.success("Course deleted successfully");
      fetchCourses();
    } catch (e: any) {
      toast.error(e.message || "Failed to delete course");
    }
  };

  const countries = useMemo(() => {
    const list = Country.getAllCountries().map((c) => ({ value: c.isoCode, label: c.name }));
    return [{ value: "All Countries", label: "All Countries" }, ...list];
  }, []);

  const courseTypes = [
    { value: "All Types", label: "All Types" },
    { value: "Parkland", label: "Parkland" },
    { value: "Links", label: "Links" },
    { value: "Desert", label: "Desert" },
    { value: "Heathland", label: "Heathland" },
  ];

  return (
    <div className="space-y-6 w-full max-w-full pb-10 font-sans">
      {/* Reverted Stat Cards Strip */}
      {loading ? (
        <div className="w-full bg-white rounded-lg shadow-[0px_0px_4px_0px_rgba(0,0,0,0.15)] overflow-x-auto">
          <div className="flex items-center justify-between p-8 min-w-max gap-12 font-sans">
            {[1, 2, 3, 4, 5].map((i, idx) => (
              <div key={i} className="flex items-center gap-12 flex-1">
                <div className="flex flex-col justify-start items-start gap-3.5 w-full">
                  <div className="flex justify-start items-center gap-3.5">
                    <Skeleton className="h-[22px] w-32" />
                    {i === 2 && <Skeleton className="h-6 w-24 rounded-lg" />}
                  </div>
                  <Skeleton className="h-9 w-16" />
                  <Skeleton className="h-5 w-24" />
                </div>
                {idx < 4 && <div className="w-px h-16 bg-slate-200 shrink-0" />}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="w-full bg-white rounded-lg shadow-[0px_0px_4px_0px_rgba(0,0,0,0.15)] overflow-x-auto">
          <div className="flex items-center justify-between p-8 min-w-max gap-12 font-sans">

            {/* Stat 1: Total Courses */}
            <div className="flex flex-col justify-start items-start gap-3.5 flex-1">
              <div className="flex justify-start items-center gap-3.5">
                <div className="text-zinc-700 text-[15px] font-semibold whitespace-nowrap">Total Courses</div>
              </div>
              <div className="text-[#15803D] text-3xl font-bold">{stats?.totalCourses ?? totalCourses}</div>
              <div className="text-zinc-500 text-sm font-normal">All Time</div>
            </div>

            <div className="w-px h-16 bg-slate-200" />

            {/* Stat 2: Active Courses */}
            <div className="flex flex-col justify-start items-start gap-3.5 flex-1">
              <div className="flex justify-start items-center gap-3.5">
                <div className="text-zinc-700 text-[15px] font-semibold whitespace-nowrap">Active Courses</div>
                <div className="px-2 py-1 bg-emerald-50 rounded-lg flex justify-center items-center gap-1 shrink-0 whitespace-nowrap">
                  <TrendingUp className="w-3.5 h-3.5 text-[#15803D]" />
                  <div className="text-[#15803D] text-xs font-medium">{stats && stats.totalCourses > 0 ? Math.round((stats.activeCourses / stats.totalCourses) * 100) : 0}% of total</div>
                </div>
              </div>
              <div className="text-[#15803D] text-3xl font-bold">{stats?.activeCourses ?? 0}</div>
              <div className="text-zinc-500 text-sm font-normal">Active</div>
            </div>

            <div className="w-px h-16 bg-slate-200" />

            {/* Stat 3: Inactive Courses */}
            <div className="flex flex-col justify-start items-start gap-3.5 flex-1">
              <div className="flex justify-start items-center gap-3.5">
                <div className="text-zinc-700 text-[15px] font-semibold whitespace-nowrap">Inactive Courses</div>
                <div className="px-2 py-1 bg-red-50 rounded-lg flex justify-center items-center gap-1 shrink-0 whitespace-nowrap">
                  <div className="text-red-600 text-xs font-medium">{stats && stats.totalCourses > 0 ? Math.round((stats.inactiveCourses / stats.totalCourses) * 100) : 0}% of total</div>
                </div>
              </div>
              <div className="text-[#15803D] text-3xl font-bold">{stats?.inactiveCourses ?? 0}</div>
              <div className="text-zinc-500 text-sm font-normal">Alerts</div>
            </div>

            <div className="w-px h-16 bg-slate-200" />

            {/* Stat 4: Countries */}
            <div className="flex flex-col justify-start items-start gap-3.5 flex-1">
              <div className="flex justify-start items-center gap-3.5">
                <div className="text-zinc-700 text-[15px] font-semibold whitespace-nowrap">Countries</div>
              </div>
              <div className="text-[#15803D] text-3xl font-bold">{stats?.countries ?? 0}</div>
              <div className="text-zinc-500 text-sm font-normal">Active Locations</div>
            </div>

            <div className="w-px h-16 bg-slate-200" />

            {/* Stat 5: LGAs / Cities */}
            <div className="flex flex-col justify-start items-start gap-3.5 flex-1">
              <div className="flex justify-start items-center gap-3.5">
                <div className="text-zinc-700 text-[15px] font-semibold whitespace-nowrap">LGAs</div>
              </div>
              <div className="text-[#15803D] text-3xl font-bold">{stats?.cities ?? 0}</div>
              <div className="text-zinc-500 text-sm font-normal">Across Regions</div>
            </div>

          </div>
        </div>
      )}

      {/* Main Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
        {/* Top Header Row with Segmented Tabs & Action Buttons */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 border-b border-slate-100">
          <div className="inline-flex items-center bg-[#f5faf6] border border-[#e1efe5] p-1.5 rounded-2xl gap-1 overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => {
                setStatusFilter("All Status");
                setCurrentPage(1);
              }}
              className={cn(
                "px-4 py-2 rounded-xl text-[14px] font-semibold transition-all cursor-pointer whitespace-nowrap flex items-center gap-2",
                statusFilter === "All Status"
                  ? "bg-white text-emerald-700 shadow-2xs border border-emerald-100/70"
                  : "text-slate-500 hover:text-slate-900 font-medium border border-transparent"
              )}
            >
              <span>All Courses</span>
              <span className="text-[12px] font-medium text-slate-400 ml-0.5">
                {stats?.totalCourses ?? totalCourses}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setStatusFilter("ACTIVE");
                setCurrentPage(1);
              }}
              className={cn(
                "px-4 py-2 rounded-xl text-[14px] font-semibold transition-all cursor-pointer whitespace-nowrap",
                statusFilter === "ACTIVE"
                  ? "bg-white text-emerald-700 shadow-2xs border border-emerald-100/70"
                  : "text-slate-500 hover:text-slate-900 font-medium border border-transparent"
              )}
            >
              Active
            </button>
            <button
              type="button"
              onClick={() => {
                setStatusFilter("INACTIVE");
                setCurrentPage(1);
              }}
              className={cn(
                "px-4 py-2 rounded-xl text-[14px] font-semibold transition-all cursor-pointer whitespace-nowrap",
                statusFilter === "INACTIVE"
                  ? "bg-white text-emerald-700 shadow-2xs border border-emerald-100/70"
                  : "text-slate-500 hover:text-slate-900 font-medium border border-transparent"
              )}
            >
              Inactive
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={(e) => setExportAnchorEl(e.currentTarget)}
              className="h-10 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium text-[14px] flex items-center gap-2 shadow-2xs transition-all cursor-pointer active:scale-95"
            >
              <Upload className="w-4 h-4 text-slate-500 stroke-[2.2]" />
              <span>Export</span>
            </button>
            <FloatingMenu
              open={exportAnchorEl != null}
              anchorEl={exportAnchorEl}
              onClose={() => setExportAnchorEl(null)}
              placement="bottom-end"
              className="w-48 bg-white rounded-xl shadow-xl border border-slate-200 py-2"
            >
              <button
                onClick={() => {
                  setExportAnchorEl(null);
                  exportToCsv(
                    filteredCourses,
                    [
                      { header: "Name", key: "name" },
                      { header: "Organizer", key: "club.name" },
                      { header: "Country", key: "country" },
                      { header: "State", key: "state" },
                      { header: "City", key: "city" },
                      { header: "Holes", key: "holes" },
                      { header: "Par", key: "par" },
                      { header: "Type", key: "type" },
                      { header: "Status", key: "status" },
                    ],
                    "courses-export.csv"
                  );
                }}
                className="w-full text-left px-4 py-2 text-[13px] hover:text-gray-900 transition-colors text-gray-700 hover:bg-gray-50 flex items-center gap-3"
              >
                <FileSpreadsheet className="w-4 h-4 text-openclub-800" />
                Export CSV
              </button>
              <button
                onClick={() => {
                  setExportAnchorEl(null);
                  exportToPdf(
                    filteredCourses,
                    [
                      { header: "Name", key: "name" },
                      { header: "Location", key: "city" },
                      { header: "Country", key: "country" },
                      { header: "Holes", key: "holes" },
                      { header: "Status", key: "status" },
                    ],
                    "courses-export.pdf",
                    "Golf Courses Export"
                  );
                }}
                className="w-full text-left px-4 py-2 text-[13px] hover:text-gray-900 transition-colors text-gray-700 hover:bg-gray-50 flex items-center gap-3"
              >
                <FileText className="w-4 h-4 text-rose-600" />
                Export PDF
              </button>
            </FloatingMenu>

            <button
              type="button"
              onClick={() => router.push("/super-admin/golf-courses/create")}
              className="h-10 px-4.5 rounded-xl bg-[#009A60] hover:bg-[#008753] text-white font-semibold text-[14px] flex items-center gap-2 shadow-sm transition-all cursor-pointer active:scale-95"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Add Golf Course</span>
            </button>
          </div>
        </div>

        {/* Filter & Search Controls Row */}
        <div className="p-4 sm:p-5 border-b border-[#e1efe5] bg-[#f5faf6] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500 stroke-[2.2]" />
            <Input
              placeholder="Search golf courses..."
              className="pl-10 h-11 rounded-xl text-[14px] font-semibold border-[#e1efe5] bg-white text-slate-900 focus:bg-white placeholder:text-slate-400 placeholder:font-semibold focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/20 transition-all shadow-2xs"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <SearchableSelect
              value={countryFilter}
              onValueChange={(val) => {
                setCountryFilter(val);
                setCurrentPage(1);
              }}
              options={countries}
              className="min-w-[160px]"
              triggerClassName="h-11 rounded-xl bg-white border-[#e1efe5] text-slate-800 font-semibold text-[14px] shadow-2xs"
              placeholder="All Countries"
            />
            <SearchableSelect
              value={typeFilter}
              onValueChange={(val) => {
                setTypeFilter(val);
                setCurrentPage(1);
              }}
              options={courseTypes}
              className="min-w-[150px]"
              triggerClassName="h-11 rounded-xl bg-white border-[#e1efe5] text-slate-800 font-semibold text-[14px] shadow-2xs"
              placeholder="All Types"
            />
          </div>
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto relative">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-white text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <th className="pl-6 pr-4 py-4">Course Info</th>
                <th className="px-4 py-4">Location & Country</th>
                <th className="px-4 py-4">Holes & Par</th>
                <th className="px-4 py-4">Type</th>
                <th className="px-4 py-4">Status</th>
                <th className="px-4 py-4 text-right pr-6">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={`sk-${i}`} className="hover:bg-slate-50/50 transition-colors">
                    <td className="pl-6 pr-4 py-4.5">
                      <div className="flex items-center gap-3.5">
                        <Skeleton className="w-10 h-10 rounded-xl shrink-0" />
                        <div className="space-y-1.5">
                          <Skeleton className="h-4 w-36 rounded" />
                          <Skeleton className="h-3 w-24 rounded" />
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4.5">
                      <div className="space-y-1.5">
                        <Skeleton className="h-4 w-28 rounded" />
                        <Skeleton className="h-3 w-20 rounded" />
                      </div>
                    </td>
                    <td className="px-4 py-4.5">
                      <div className="space-y-1.5">
                        <Skeleton className="h-4 w-16 rounded" />
                        <Skeleton className="h-3 w-12 rounded" />
                      </div>
                    </td>
                    <td className="px-4 py-4.5">
                      <Skeleton className="h-6 w-20 rounded-md" />
                    </td>
                    <td className="px-4 py-4.5">
                      <Skeleton className="h-6 w-16 rounded-full" />
                    </td>
                    <td className="px-4 py-4.5 text-right pr-6">
                      <div className="flex items-center justify-end gap-2">
                        <Skeleton className="h-8 w-16 rounded-lg" />
                        <Skeleton className="h-8 w-8 rounded-lg" />
                      </div>
                    </td>
                  </tr>
                ))
              ) : paginatedCourses.length > 0 ? (
                paginatedCourses.map((course, idx) => {
                  const isFlagship = idx === 0 || course.name.toLowerCase().includes("ikoyi");
                  return (
                    <tr key={course.id} className="hover:bg-slate-50/70 transition-colors group">
                      {/* Course Info */}
                      <td className="pl-6 pr-4 py-4.5">
                        <div className="flex items-center gap-3.5 min-w-[240px]">
                          <div
                            className={cn(
                              "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 overflow-hidden shadow-2xs",
                              isFlagship ? "bg-[#009A60] text-white" : "bg-[#EAF7EE] text-[#009A60]"
                            )}
                          >
                            {course.coverImage ? (
                              <img src={course.coverImage} alt={course.name} className="w-full h-full object-cover" />
                            ) : (
                              <Flag
                                className={cn(
                                  "w-4.5 h-4.5",
                                  isFlagship ? "fill-white text-white" : "fill-[#009A60] text-[#009A60]"
                                )}
                              />
                            )}
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="text-sm font-semibold text-slate-900 leading-snug truncate" title={course.name}>
                              {course.name}
                            </span>
                            <span className="text-xs text-slate-400 font-normal mt-0.5 truncate">
                              {isFlagship ? "Flagship venue" : course.club?.name || course.type || "Championship Course"}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Location & Country */}
                      <td className="px-4 py-4.5">
                        <div className="flex flex-col min-w-0">
                          <span className="text-sm font-medium text-slate-800 leading-snug truncate">
                            {course.city && course.state ? `${course.city}, ${course.state}` : course.city || "—"}
                          </span>
                          <span className="text-xs text-slate-400 font-normal mt-0.5 flex items-center gap-1.5 truncate">
                            <span className="text-[10px] font-bold uppercase text-slate-400">{course.country}</span>
                            <span>{Country.getCountryByCode(course.country)?.name || course.country}</span>
                          </span>
                        </div>
                      </td>

                      {/* Holes & Par */}
                      <td className="px-4 py-4.5">
                        <div className="flex flex-col min-w-0">
                          <span className="text-sm font-semibold text-slate-900 leading-snug">
                            {course.holes} Holes
                          </span>
                          <span className="text-xs text-slate-400 font-normal mt-0.5">
                            Par {course.par}
                          </span>
                        </div>
                      </td>

                      {/* Type */}
                      <td className="px-4 py-4.5 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-sky-50 text-sky-700 border border-sky-100 text-[11px] font-bold uppercase tracking-wider">
                          <Trees className="w-3.5 h-3.5 text-sky-600" />
                          <span>{course.type}</span>
                        </span>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-4.5 whitespace-nowrap">
                        <StatusPill status={course.status} />
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-4.5 text-right pr-6 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => router.push(`/super-admin/golf-courses/${course.id}/edit`)}
                            className="h-8 px-3 rounded-lg bg-[#009A60] hover:bg-[#008753] text-white text-xs font-semibold flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer active:scale-95"
                            title="Edit Course"
                          >
                            <Pencil className="w-3.5 h-3.5 stroke-[2.2]" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              if (activeDropdown === course.id) {
                                closeDropdown();
                              } else {
                                if (closeTimeoutRef.current != null) {
                                  window.clearTimeout(closeTimeoutRef.current);
                                  closeTimeoutRef.current = null;
                                }
                                setActiveDropdown(course.id);
                                setDropdownAnchorEl(e.currentTarget);
                                setDropdownCourse(course);
                              }
                            }}
                            className="h-8 w-8 rounded-lg bg-slate-100/80 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                            title="More Actions"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="px-6 py-20 text-center">
                    <EmptyState
                      icon={Mountain}
                      title="No golf courses found"
                      description="Try adjusting your filters or search query to find what you're looking for."
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-6 py-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-slate-500 font-medium">
            Showing <strong>{paginatedCourses.length}</strong> of <strong>{totalCourses}</strong> courses
          </p>
          <Pagination
            currentPage={pageSafe}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        </div>
      </div>


      <Modal
        isOpen={isViewModalOpen}
        onClose={() => setIsViewModalOpen(false)}
        title=""
        size="lg"
        footer={
          <div className="flex items-center justify-between w-full">
            <span className="text-[11px] text-gray-400 font-normal italic">
              Course ID: {selectedCourse?.id || "—"}
            </span>
            <Button
              variant="outline"
              onClick={() => setIsViewModalOpen(false)}
              className="rounded-lg font-normal border-[#e1efe5]"
            >
              Close Details
            </Button>
          </div>
        }
      >
        {selectedCourse ? (
          <div className="space-y-8">
            {/* Header Section */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-6 pb-8 border-b border-gray-50">
              <div className="relative">
                <div className="h-24 w-24 rounded-full border-2 border-white shadow-md bg-background overflow-hidden flex items-center justify-center">
                  {selectedCourse.coverImage ? (
                    <img src={selectedCourse.coverImage} alt={selectedCourse.name} className="w-full h-full object-cover" />
                  ) : (
                    <Mountain className="h-10 w-10 text-gray-300" />
                  )}
                </div>
                <div className={cn(
                  "absolute -bottom-1 -right-1 w-6 h-6 rounded-full border-4 border-white shadow-sm",
                  selectedCourse.status === "ACTIVE" ? "bg-openclub-700" : "bg-red-500"
                )} />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-3 mb-2">
                  <h4 className="text-[16px] font-normal text-gray-900 truncate">{selectedCourse.name}</h4>
                  <span className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-0.5 rounded-full whitespace-nowrap uppercase border ${selectedCourse.status === "ACTIVE"
                    ? "bg-[#f5faf6] text-[#15803D] border-[#e1efe5]"
                    : "bg-red-50 text-red-600 border-red-200"
                    }`}>
                    <span className={cn("w-1.5 h-1.5 rounded-full", selectedCourse.status === "ACTIVE" ? "bg-[#15803D]" : "bg-red-500")} />
                    {selectedCourse.status}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-y-2 gap-x-4">
                  <div className="flex items-center gap-2 text-[13px] text-gray-500 font-normal">
                    <MapPin className="w-4 h-4 text-gray-400" />
                    {selectedCourse.city}, {selectedCourse.state}
                  </div>
                  <div className="w-1 h-1 rounded-full bg-gray-300 hidden sm:block" />
                  <div className="flex items-center gap-2 text-[13px] text-gray-500 font-normal">
                    <Globe className="w-4 h-4 text-gray-400" />
                    {Country.getCountryByCode(selectedCourse.country)?.name || selectedCourse.country}
                  </div>
                </div>
              </div>
            </div>

            {/* Course Metrics Stats Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="bg-blue-50/50 rounded-xl p-4 border border-blue-100/50 shadow-sm">
                <p className="text-[10px] font-normal text-blue-600 uppercase tracking-widest mb-2">Course Type</p>
                <div className="flex items-end justify-between">
                  <p className="text-[14px] font-normal text-blue-900">{selectedCourse.type}</p>
                  <Trophy className="w-5 h-5 text-blue-300" />
                </div>
              </div>
              <div className="bg-emerald-50/50 rounded-xl p-4 border border-emerald-100/50 shadow-sm">
                <p className="text-[10px] font-normal text-openclub-800 uppercase tracking-widest mb-2">Total Holes</p>
                <div className="flex items-end justify-between">
                  <p className="text-[14px] font-normal text-emerald-900">{selectedCourse.holes} Holes</p>
                  <Flag className="w-5 h-5 text-emerald-300" />
                </div>
              </div>
              <div className="bg-purple-50/50 rounded-xl p-4 border border-purple-100/50 shadow-sm">
                <p className="text-[10px] font-normal text-purple-600 uppercase tracking-widest mb-2">Course Par</p>
                <div className="flex items-end justify-between">
                  <p className="text-[14px] font-normal text-purple-900">Par {selectedCourse.par}</p>
                  <Trophy className="w-5 h-5 text-purple-300" />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Location Card */}
              <div className="bg-white rounded-xl border border-[#efefef] overflow-hidden shadow-sm">
                <div className="px-5 py-4 border-b border-gray-50 bg-background/30">
                  <h5 className="text-[12px] font-normal text-gray-900 flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-gray-400" />
                    Full Address
                  </h5>
                </div>
                <div className="p-5 space-y-4">
                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] text-gray-400 font-normal uppercase tracking-wider">Street Address</span>
                    <span className="text-[14px] text-gray-900 font-normal">{selectedCourse.address}</span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] text-gray-400 font-normal uppercase tracking-wider">{selectedCourse.country === "NG" ? "LGA" : "City"} & State</span>
                    <span className="text-[14px] text-gray-900 font-normal">{selectedCourse.city}, {selectedCourse.state}</span>
                  </div>
                </div>
              </div>

              {/* Contact Card */}
              <div className="bg-white rounded-xl border border-[#efefef] overflow-hidden shadow-sm">
                <div className="px-5 py-4 border-b border-gray-50 bg-background/30">
                  <h5 className="text-[12px] font-normal text-gray-900 flex items-center gap-2">
                    <Phone className="w-4 h-4 text-gray-400" />
                    Contact Details
                  </h5>
                </div>
                <div className="p-5 space-y-4">
                  <div className="flex items-center justify-between py-1 border-b border-gray-50 last:border-0">
                    <span className="text-[13px] text-gray-500 font-normal">Email</span>
                    <span className="text-[13px] text-gray-900 font-normal">{selectedCourse.email || "—"}</span>
                  </div>
                  <div className="flex items-center justify-between py-1 border-b border-gray-50 last:border-0">
                    <span className="text-[13px] text-gray-500 font-normal">Phone</span>
                    <span className="text-[13px] text-gray-900 font-normal">{selectedCourse.phone || "—"}</span>
                  </div>
                  {selectedCourse.website && (
                    <div className="flex items-center justify-between py-1 border-b border-gray-50 last:border-0">
                      <span className="text-[13px] text-gray-500 font-normal">Website</span>
                      <a href={selectedCourse.website} target="_blank" rel="noreferrer" className="text-[13px] text-blue-600 font-normal hover:underline">Visit Site</a>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Amenities Section */}
            {selectedCourse.amenities && selectedCourse.amenities.length > 0 && (
              <div className="bg-white rounded-xl border border-[#efefef] p-6 shadow-sm">
                <h5 className="text-[12px] font-normal text-gray-900 mb-4 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-gray-400" />
                  Available Amenities
                </h5>
                <div className="flex flex-wrap gap-2.5">
                  {selectedCourse.amenities.map(a => (
                    <span key={a} className="px-4 py-2 bg-background border border-[#efefef] rounded-xl text-[12px] font-normal text-gray-700 shadow-sm flex items-center gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                      {a}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="py-20 text-center">
            <div className="w-16 h-16 rounded-full bg-background flex items-center justify-center mx-auto mb-4">
              <Mountain className="w-8 h-8 text-gray-200" />
            </div>
            <p className="text-[15px] font-normal text-gray-900">No course selected</p>
            <p className="text-[13px] text-gray-400 mt-1">Please select a golf course to view its details.</p>
          </div>
        )}
      </Modal>

      {dropdownAnchorEl && dropdownCourse && (
        <FloatingMenu
          open={Boolean(dropdownAnchorEl)}
          anchorEl={dropdownAnchorEl}
          onClose={closeDropdown}
          className="w-60 bg-white border border-[#efefef] shadow-xl rounded-xl py-2"
        >
          <button
            onClick={() => {
              setSelectedCourse(dropdownCourse);
              setIsViewModalOpen(true);
              closeDropdown();
            }}
            className="w-full text-left px-4 py-2 text-[12px] font-medium rounded-lg flex items-center gap-3 text-gray-700 hover:bg-slate-50 transition-colors"
          >
            <Eye className="w-4 h-4 text-slate-500" />
            View Course Details
          </button>
          <div className="h-px bg-background my-1 mx-2" />
          <button
            onClick={() => openStatusModal(dropdownCourse)}
            className={cn(
              "w-full text-left px-4 py-2 text-[12px] font-medium rounded-lg flex items-center gap-3 text-gray-700",
              dropdownCourse.status === "INACTIVE"
                ? "hover:bg-emerald-50"
                : "hover:bg-red-50"
            )}
          >
            {dropdownCourse.status === "INACTIVE" ? (
              <CheckCircle2 className="w-4 h-4 text-openclub-800" />
            ) : (
              <Ban className="w-4 h-4 text-red-600" />
            )}
            {dropdownCourse.status === "INACTIVE" ? "Activate Course" : "Deactivate Course"}
          </button>
          <div className="h-px bg-background my-1 mx-2" />
          <button
            onClick={() => {
              closeDropdown();
              const blob = new Blob([JSON.stringify(dropdownCourse, null, 2)], { type: "application/json" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `${(dropdownCourse.name || "course").toString().replaceAll(" ", "-").toLowerCase()}-export.json`;
              document.body.appendChild(a);
              a.click();
              a.remove();
              URL.revokeObjectURL(url);
              toast.success("Course exported");
            }}
            className="w-full text-left px-4 py-2 text-[13px] hover:text-gray-900 transition-colors text-gray-700 hover:bg-gray-50 flex items-center gap-3"
          >
            <Download className="w-4 h-4 text-gray-400" /> Export Data
          </button>
          <div className="h-px bg-background my-1 mx-2" />
          <button
            onClick={() => openDeleteModal(dropdownCourse)}
            className="w-full text-left px-4 py-2 text-[13px] font-normal text-gray-700 hover:bg-red-50 flex items-center gap-3 transition-colors"
          >
            <Trash2 className="w-4 h-4 text-red-500" /> Delete Course
          </button>
        </FloatingMenu>
      )}

      {/* Status Confirm Modal */}
      <Modal
        isOpen={isStatusModalOpen}
        onClose={() => setIsStatusModalOpen(false)}
        title=""
        footer={
          <>
            <Button variant="outline" onClick={() => setIsStatusModalOpen(false)} className="rounded-lg font-normal">
              Cancel
            </Button>
            <Button
              className={cn(
                "text-white rounded-lg font-normal px-8",
                statusAction === "activate"
                  ? "bg-[#15803D] hover:bg-[#166534] border-openclub-800/30"
                  : "bg-red-500 hover:bg-red-600 border-red-600/30",
              )}
              onClick={confirmStatusChange}
              disabled={mutating}
            >
              {statusAction === "activate" ? "Yes, Activate" : "Yes, Deactivate"}
            </Button>
          </>
        }
      >
        <div className="space-y-6">
          <div className="flex flex-col items-center text-center pt-2">
            <div
              className={cn(
                "w-20 h-20 rounded-full flex items-center justify-center mb-6",
                statusAction === "activate" ? "bg-emerald-50 text-[#15803D]" : "bg-red-50 text-red-500",
              )}
            >
              {statusAction === "activate" ? (
                <CheckCircle2 className="h-10 w-10" />
              ) : (
                <AlertCircle className="h-10 w-10" />
              )}
            </div>
            <h4 className="text-[14px] font-normal text-gray-900 mb-2">
              {statusAction === "activate" ? "Activate Course?" : "Deactivate Course?"}
            </h4>
            <p className="text-gray-500 max-w-sm">
              {statusAction === "activate"
                ? "This golf course will become visible and active on the platform."
                : "This golf course will be hidden from users until reactivated."}
            </p>
          </div>

          <div className="rounded-xl border border-[#efefef] bg-background/50 px-4 py-4 flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl overflow-hidden border border-[#efefef] bg-white flex-shrink-0 flex items-center justify-center">
              {selectedCourse?.coverImage ? (
                <img src={selectedCourse.coverImage} alt={selectedCourse.name} className="w-full h-full object-cover" />
              ) : (
                <Mountain className="w-5 h-5 text-gray-300" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[14px] font-normal text-gray-900 truncate">
                {selectedCourse?.name || "Unknown Course"}
              </p>
              <p className="text-[12px] text-gray-400 font-normal truncate">
                {selectedCourse?.city && selectedCourse?.state ? `${selectedCourse.city}, ${selectedCourse.state}` : selectedCourse?.country || "—"}
              </p>
            </div>
          </div>
        </div>
      </Modal>

      {/* Delete Confirm Modal */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title=""
        footer={
          <>
            <Button variant="outline" onClick={() => setIsDeleteModalOpen(false)} className="rounded-lg font-normal">
              Cancel
            </Button>
            <Button
              disabled={deleteConfirmText.trim().toUpperCase() !== "DELETE" || mutating}
              className="bg-red-500 hover:bg-red-600 disabled:bg-red-300 border border-red-600/30 text-white rounded-lg font-normal px-8"
              onClick={confirmDelete}
            >
              Delete Course
            </Button>
          </>
        }
      >
        <div className="space-y-6">
          <div className="flex flex-col items-center text-center py-2">
            <div className="w-20 h-20 rounded-full flex items-center justify-center mb-6 bg-red-50 text-red-500">
              <Trash2 className="h-10 w-10" />
            </div>
            <h4 className="text-[14px] font-normal text-gray-900 mb-2">Delete Course Permanently?</h4>
            <p className="text-gray-500 max-w-sm">Deleting this golf course will permanently remove its hole data, tees, ratings, and course details. Past tournaments played here may lose course reference data. This action cannot be undone.</p>
          </div>
          <div className="space-y-3">
            <Label className="font-medium text-gray-700">
              Type <span className="text-red-600">&quot;DELETE&quot;</span> to confirm:
            </Label>
            <Input
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="DELETE"
              className="rounded-xl border-[#e1efe5] focus:border-red-500"
            />
          </div>
        </div>
      </Modal>

    </div>
  );
}

