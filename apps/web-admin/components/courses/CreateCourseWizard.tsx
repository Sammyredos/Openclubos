"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { Modal } from "@/components/ui/modal";
import { ActionModal } from "@/components/ui/action-modal";
import { Button } from "@/components/ui/button";
import { SearchableSelect } from "@/components/ui/input";
import { Country, State } from "country-state-city";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { CheckCircleIcon, ExclamationTriangleIcon } from "@heroicons/react/24/solid";
import { Plus, Minus, Trash2, Check, Globe, Info, Map as MapIcon, MapPin, Navigation, Target, Flag, ArrowLeft, Building2, ShoppingBag, Coffee, Users, Car, ChevronRight, CircleDot, Calculator, RotateCcw, Lock, Upload, Pencil, Search, Sparkles, Droplets, Monitor, GraduationCap, Wrench, Wifi, Utensils, Wine } from "lucide-react";
import { createCourse, updateCourse, getCourse, TeeBox } from "@/lib/api/courses";
import { getNigerianStates, getNigerianLGAs } from "@/lib/nigerian-states-lgas";
import { validateAndSanitizeImageFile } from "@/lib/image-security";

interface HoleDetail {
  number: number;
  par: number;
  index: number;
  distance: number;
}

interface WizardProps {
  isOpen?: boolean;
  onClose: () => void;
  onSuccess: () => void;
  courseId?: string | null;
  isPageMode?: boolean;
}

const STEPS = ["General", "Specifications", "Amenities", "Tee Boxes", "Hole Details"];

type AmenityCategory = "Facilities" | "Services" | "Food & Drink" | "Custom";

const AMENITIES: { name: string; category: AmenityCategory; icon: React.ComponentType<{ className?: string }> }[] = [
  { name: "Driving range", category: "Facilities", icon: Target },
  { name: "Putting green", category: "Facilities", icon: CircleDot },
  { name: "Chipping area", category: "Facilities", icon: Flag },
  { name: "Locker rooms", category: "Facilities", icon: Lock },
  { name: "Showers", category: "Facilities", icon: Droplets },
  { name: "Golf simulator", category: "Facilities", icon: Monitor },
  { name: "Pro shop", category: "Services", icon: ShoppingBag },
  { name: "Golf lessons", category: "Services", icon: GraduationCap },
  { name: "Caddie service", category: "Services", icon: Users },
  { name: "Buggy hire", category: "Services", icon: Car },
  { name: "Club hire", category: "Services", icon: Wrench },
  { name: "Wi-Fi", category: "Services", icon: Wifi },
  { name: "Restaurant", category: "Food & Drink", icon: Utensils },
  { name: "Clubhouse bar", category: "Food & Drink", icon: Wine },
  { name: "Coffee lounge", category: "Food & Drink", icon: Coffee },
];

const DEFAULT_FORM = {
  name: "",
  alsoKnownAs: "",
  type: "Public",
  country: "NG",
  state: "",
  city: "",
  latitude: "",
  longitude: "",
  holes: 18,
  par: 72,
  yearEstablished: "",
  courseRating: "",
  slopeRating: "",
  website: "",
  bookingUrl: "",
  amenities: [] as string[],
  coverImage: "",
  status: "ACTIVE" as "ACTIVE" | "INACTIVE",
  isFeatured: false,
  teeBoxes: [] as TeeBox[],
  holeDetails: [] as HoleDetail[],
};

type FormData = typeof DEFAULT_FORM;

const Field = ({ label, required, children, error }: { label: string; required?: boolean; children: React.ReactNode; error?: string }) => (
  <div className="space-y-1.5">
    <Label className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">{label}{required && <span className="text-red-500 ml-0.5">*</span>}</Label>
    {children}
    {error && <p className="text-[12px] text-rose-500 font-medium">{error}</p>}
  </div>
);

export function CreateCourseWizard({ isOpen, onClose, onSuccess, courseId, isPageMode }: WizardProps) {
  const [step, setStep] = useState(1);
  const [showValidation, setShowValidation] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(Boolean(courseId));
  const [formData, setFormData] = useState<FormData>(DEFAULT_FORM);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [ruleModal, setRuleModal] = useState<{
    title: string;
    subtitle: string;
    iconType?: "warning" | "danger" | "info";
    heading: string;
    description: React.ReactNode;
    metrics?: { label: string; value: React.ReactNode; highlight?: boolean }[];
    contextNote?: { left: React.ReactNode; right?: React.ReactNode };
    cancelLabel?: string;
    actionLabel?: string;
    hideAction?: boolean;
    onAction?: () => void;
  } | null>(null);
  const [customAmenityInput, setCustomAmenityInput] = useState("");
  const [amenitySearch, setAmenitySearch] = useState("");
  const [amenityCategory, setAmenityCategory] = useState<"All" | "Facilities" | "Services" | "Food & Drink">("All");
  const [teeGenderFilter, setTeeGenderFilter] = useState<"All" | "Men" | "Women">("All");
  const [selectedTeeIndex, setSelectedTeeIndex] = useState<number | null>(null);
  const [teeDraft, setTeeDraft] = useState<TeeBox | null>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const countryOptions = useMemo(() => Country.getAllCountries().map(c => ({ value: c.isoCode, label: c.name })), []);
  const stateOptions = useMemo(() => {
    if (!formData.country) return [];
    if (formData.country === "NG") {
      return getNigerianStates();
    }
    return State.getStatesOfCountry(formData.country).map(s => ({ value: s.isoCode, label: s.name }));
  }, [formData.country]);
  const lgaOptions = useMemo(() => {
    if (!formData.country || !formData.state) return [];
    if (formData.country === "NG") {
      return getNigerianLGAs(formData.state);
    }
    return [];
  }, [formData.country, formData.state]);

  const req = (val: any) => (showValidation && !val ? "!border-red-500" : "");

  // Auto-calculate Par, Total Distance, and live Handicap Index validation
  const calculatedPar = useMemo(() => {
    if (!formData.holeDetails.length) return 0;
    return formData.holeDetails.reduce((sum, hole) => sum + (hole.par || 0), 0);
  }, [formData.holeDetails]);

  const totalDistance = useMemo(() => {
    if (!formData.holeDetails.length) return 0;
    return formData.holeDetails.reduce((sum, hole) => sum + (Number.isFinite(hole.distance) ? hole.distance : 0), 0);
  }, [formData.holeDetails]);

  const holeIndexCheck = useMemo(() => {
    const count = formData.holes || formData.holeDetails.length || 18;
    const seen = new Map<number, number[]>();
    const invalidHoleNumbers = new Set<number>();

    for (const h of formData.holeDetails) {
      const idx = Number(h.index);
      if (!Number.isInteger(idx) || idx < 1 || idx > count) {
        invalidHoleNumbers.add(h.number);
      } else {
        const list = seen.get(idx) || [];
        list.push(h.number);
        seen.set(idx, list);
      }
    }

    for (const [, holeNums] of seen.entries()) {
      if (holeNums.length > 1) {
        holeNums.forEach((n) => invalidHoleNumbers.add(n));
      }
    }

    return {
      isValid: invalidHoleNumbers.size === 0 && seen.size === count,
      invalidHoleNumbers,
    };
  }, [formData.holeDetails, formData.holes]);

  const resetHoleDefaults = () => {
    const count = formData.holes || 18;
    const basePars = [4, 5, 3, 4, 4, 3, 4, 5, 4, 4, 4, 3, 5, 4, 3, 4, 5, 4];
    const baseIndexes = [7, 3, 15, 9, 1, 17, 5, 11, 13, 6, 10, 16, 2, 12, 18, 4, 8, 14];
    const baseDists = [371, 502, 158, 388, 424, 171, 361, 515, 402, 396, 365, 149, 521, 381, 166, 411, 499, 427];

    const newHoles: HoleDetail[] = Array.from({ length: count }, (_, i) => {
      const cycle = Math.floor(i / 18);
      const pos = i % 18;
      const idx = count === 18 ? baseIndexes[pos] : count === 36 ? baseIndexes[pos] + cycle * 18 : i + 1;
      return {
        number: i + 1,
        par: basePars[pos],
        index: idx,
        distance: baseDists[pos],
      };
    });
    set("holeDetails", newHoles);
  };

  useEffect(() => {
    if (isOpen || isPageMode) {
      setStep(1);
      setShowValidation(false);
      if (courseId) {
        loadCourse(courseId);
      } else {
        setFormData(DEFAULT_FORM);
      }
    }
  }, [isOpen, courseId, isPageMode]);

  // Sync holeDetails when holes count changes
  useEffect(() => {
    const count = formData.holes || 18;
    if (formData.holeDetails.length !== count) {
      const newHoles: HoleDetail[] = Array.from({ length: count }, (_, i) => {
        const existing = formData.holeDetails.find(h => h.number === i + 1);
        return existing || { number: i + 1, par: 4, index: i + 1, distance: 0 };
      });
      setFormData(prev => ({ ...prev, holeDetails: newHoles }));
    }
  }, [formData.holes, formData.holeDetails.length]);

  const loadCourse = async (id: string) => {
    setFetching(true);
    try {
      const c = await getCourse(id);

      const loadedCountry = c.country || "NG";
      let loadedState = c.state || "";
      let loadedCity = c.city || "";

      if (loadedCountry === "NG" && loadedState) {
        const matchedState = getNigerianStates().find(
          s => s.value.toLowerCase() === loadedState.toLowerCase()
        );
        if (matchedState) {
          loadedState = matchedState.value;

          // Now match LGA (city)
          const matchedLga = getNigerianLGAs(loadedState).find(
            l => l.value.toLowerCase() === loadedCity.toLowerCase()
          );
          if (matchedLga) {
            loadedCity = matchedLga.value;
          }
        }
      } else if (loadedCountry && loadedState) {
        const matchedState = State.getStatesOfCountry(loadedCountry).find(
          s => s.isoCode.toLowerCase() === loadedState.toLowerCase() || s.name.toLowerCase() === loadedState.toLowerCase()
        );
        if (matchedState) {
          loadedState = matchedState.isoCode;
        }
      }

      setFormData({
        name: c.name || "",
        alsoKnownAs: c.alsoKnownAs || "",
        type: c.type || "Public",
        country: loadedCountry,
        state: loadedState,
        city: loadedCity,
        latitude: c.latitude?.toString() || "",
        longitude: c.longitude?.toString() || "",
        holes: c.holes || 18,
        par: c.par || 72,
        yearEstablished: c.yearEstablished?.toString() || "",
        courseRating: c.courseRating?.toString() || "",
        slopeRating: c.slopeRating?.toString() || "",
        website: c.website || "",
        bookingUrl: c.bookingUrl || "",
        amenities: c.amenities || [],
        coverImage: c.coverImage || "",
        status: c.status || "ACTIVE",
        isFeatured: c.isFeatured || false,
        teeBoxes: c.teeBoxes || [],
        holeDetails: (c as any).holeDetails || [],
      });
    } catch (e) {
      toast.error("Failed to load course details");
      onClose();
    } finally {
      setFetching(false);
    }
  };

  const set = (field: keyof FormData, value: any) => setFormData((p) => ({ ...p, [field]: value }));

  const validateStep = (s: number) => {
    if (s === 1) {
      if (!formData.name.trim()) return "Course name is required";
      if (!formData.country) return "Country is required";
    }
    if (s === 2) {
      if (formData.courseRating.trim()) {
        const cr = parseFloat(formData.courseRating);
        if (Number.isNaN(cr) || cr < 60 || cr > 80) {
          return "Enter a course rating between 60 and 80";
        }
      }
      if (formData.slopeRating.trim()) {
        const sr = parseFloat(formData.slopeRating);
        if (Number.isNaN(sr) || sr < 55 || sr > 155) {
          return "Enter a slope rating between 55 and 155";
        }
      }
      if (!formData.latitude) return "Latitude is required";
      if (!formData.longitude) return "Longitude is required";
    }
    if (s === 3) {
      // No validation needed for amenities
    }
    if (s === 4) {
      for (const tb of formData.teeBoxes) {
        if (!tb.name.trim()) return "All tee boxes must have a name";
        if (!tb.color) return "All tee boxes must have a color";
      }
    }
    if (s === 5) {
      if (!holeIndexCheck.isValid) {
        return `Each handicap index from 1 to ${formData.holes} must be unique`;
      }
    }
    return null;
  };

  const openStepRuleModal = (_targetStep: number): boolean => {
    return false;
  };

  const handleNext = () => {
    const err = validateStep(step);
    if (err) {
      setShowValidation(true);
      if (openStepRuleModal(step)) return;
      toast.error(err);
      return;
    }
    setStep((p) => Math.min(p + 1, STEPS.length));
  };

  const handleBack = () => {
    setStep((p) => Math.max(p - 1, 1));
  };

  const handleStepClick = (targetStep: number) => {
    if (targetStep < step) {
      setStep(targetStep);
      setShowValidation(false);
      return;
    }

    for (let s = 1; s < targetStep; s++) {
      const err = validateStep(s);
      if (err) {
        setShowValidation(true);
        setStep(s);
        if (openStepRuleModal(s)) return;
        toast.error(`Please complete Step ${s} before proceeding.`);
        return;
      }
    }
    setStep(targetStep);
    setShowValidation(false);
  };

  const handleSubmit = async () => {
    const err = validateStep(step);
    if (err) {
      setShowValidation(true);
      if (openStepRuleModal(step)) return;
      toast.error(err);
      return;
    }
    setLoading(true);
    const toastId = toast.loading(courseId ? "Saving course..." : "Creating course...");
    try {
      const payload = {
        ...formData,
        par: calculatedPar,
        yearEstablished: formData.yearEstablished ? parseInt(formData.yearEstablished) : null,
        courseRating: formData.courseRating ? parseFloat(formData.courseRating) : null,
        slopeRating: formData.slopeRating ? parseInt(formData.slopeRating) : null,
        amenities: formData.amenities,
      };

      if (courseId) {
        await updateCourse(courseId, payload);
        toast.success("Course updated successfully", { id: toastId });
      } else {
        await createCourse(payload);
        toast.success("Course created successfully", { id: toastId });
      }

      if (isPageMode) {
        setIsRedirecting(true);
        setTimeout(() => {
          onSuccess();
          onClose();
        }, 150);
      } else {
        onSuccess();
        onClose();
      }
    } catch (e: any) {
      toast.error(e.message || "Failed to save course", { id: toastId });
    } finally {
      setLoading(false);
    }
  };

  const TEE_COLOR_OPTIONS = [
    { value: "Black", label: "Black", hex: "#0F172A", light: false },
    { value: "Blue", label: "Blue", hex: "#2563EB", light: false },
    { value: "White", label: "White", hex: "#FFFFFF", light: true },
    { value: "Gold", label: "Gold", hex: "#EAB308", light: false },
    { value: "Yellow", label: "Yellow", hex: "#FACC15", light: true },
    { value: "Red", label: "Red", hex: "#EF4444", light: false },
    { value: "Green", label: "Green", hex: "#009A60", light: false },
  ];

  const getTeeColorMeta = (color: string) =>
    TEE_COLOR_OPTIONS.find((c) => c.value.toLowerCase() === (color || "").toLowerCase()) || {
      value: color || "Green",
      label: color || "Green",
      hex: "#009A60",
      light: false,
    };

  const TEE_DIVISION_OPTIONS: { value: "PRO" | "AMATEUR" | "SENIOR" | "JUNIOR"; label: string }[] = [
    { value: "PRO", label: "Championship / Pro" },
    { value: "AMATEUR", label: "Club / Amateur" },
    { value: "SENIOR", label: "Forward / Senior" },
    { value: "JUNIOR", label: "Forward / Junior" },
  ];

  const getTeeDivisionLabel = (div?: string | null) => {
    const key = String(div || "AMATEUR").toUpperCase();
    return TEE_DIVISION_OPTIONS.find((o) => o.value === key)?.label || "Club / Amateur";
  };

  const getTeeGender = (tb: TeeBox): "Men" | "Women" | "Mixed" => {
    if (tb.gender) return tb.gender;
    if (/lad|fem|women/i.test(tb.name || "") || (tb.color || "").toLowerCase() === "red") return "Women";
    if (/mix/i.test(tb.name || "")) return "Mixed";
    return "Men";
  };

  // Keep selectedTeeIndex & teeDraft in sync when entering Step 4 or loading tees
  useEffect(() => {
    if (formData.teeBoxes.length === 0) {
      setSelectedTeeIndex(null);
      setTeeDraft(null);
      return;
    }
    if (selectedTeeIndex === null || selectedTeeIndex >= formData.teeBoxes.length) {
      setSelectedTeeIndex(0);
      const first = formData.teeBoxes[0];
      setTeeDraft({ ...first, gender: getTeeGender(first) });
    }
  }, [formData.teeBoxes.length]);

  const selectTeeForEdit = (index: number) => {
    const tb = formData.teeBoxes[index];
    if (!tb) return;
    setSelectedTeeIndex(index);
    setTeeDraft({ ...tb, gender: getTeeGender(tb) });
  };

  const addTeeBox = () => {
    const usedColors = new Set(formData.teeBoxes.map((t) => (t.color || "").toLowerCase()));
    const nextColor =
      TEE_COLOR_OPTIONS.find((c) => !usedColors.has(c.value.toLowerCase()))?.value || "Green";
    const newTee: TeeBox = {
      name: `${nextColor} Tees`,
      color: nextColor,
      gender: nextColor === "Red" ? "Women" : "Mixed",
      division: nextColor === "Black" ? "PRO" : "AMATEUR",
      yardage: 5000,
      rating: 68.0,
      slope: 115,
    };
    const nextTees = [...formData.teeBoxes, newTee];
    set("teeBoxes", nextTees);
    setTeeGenderFilter("All");
    setSelectedTeeIndex(nextTees.length - 1);
    setTeeDraft({ ...newTee });
  };

  const saveTeeDraft = () => {
    if (selectedTeeIndex === null || !teeDraft) return;
    const newTees = [...formData.teeBoxes];
    newTees[selectedTeeIndex] = {
      ...teeDraft,
      name: teeDraft.name.trim() || `${teeDraft.color} Tees`,
      yardage: Number.isFinite(Number(teeDraft.yardage)) ? Number(teeDraft.yardage) : 0,
      rating: teeDraft.rating !== undefined && !Number.isNaN(Number(teeDraft.rating)) ? Number(teeDraft.rating) : undefined,
      slope: teeDraft.slope !== undefined && !Number.isNaN(Number(teeDraft.slope)) ? Number(teeDraft.slope) : undefined,
    };
    set("teeBoxes", newTees);
    setTeeDraft({ ...newTees[selectedTeeIndex] });
    toast.success("Tee box saved");
  };

  const discardTeeDraft = () => {
    if (selectedTeeIndex === null) return;
    const orig = formData.teeBoxes[selectedTeeIndex];
    if (orig) setTeeDraft({ ...orig, gender: getTeeGender(orig) });
  };

  const removeTeeBox = (index: number) => {
    const nextTees = formData.teeBoxes.filter((_, i) => i !== index);
    set("teeBoxes", nextTees);
    if (nextTees.length === 0) {
      setSelectedTeeIndex(null);
      setTeeDraft(null);
    } else {
      const nextIdx = Math.min(index, nextTees.length - 1);
      setSelectedTeeIndex(nextIdx);
      setTeeDraft({ ...nextTees[nextIdx], gender: getTeeGender(nextTees[nextIdx]) });
    }
  };

  const updateHoleDetail = (index: number, field: keyof HoleDetail, value: any) => {
    const newHoles = [...formData.holeDetails];
    newHoles[index] = { ...newHoles[index], [field]: value };
    set("holeDetails", newHoles);
  };

  const toggleAmenity = (amenity: string) => {
    const current = formData.amenities;
    if (current.includes(amenity)) {
      set("amenities", current.filter((a) => a !== amenity));
    } else {
      set("amenities", [...current, amenity]);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, field: "coverImage") => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const file = files[0];
    if (file.size > 2 * 1024 * 1024) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
      setRuleModal({
        title: "Image File Too Large",
        subtitle: `General Information · ${formData.name.trim() || "Golf Course Setup"}`,
        iconType: "warning",
        heading: "Maximum file size exceeded",
        description: (
          <>
            The selected image is <strong className="font-semibold text-[#0F172A]">{sizeMb} MB</strong>, which exceeds the maximum allowed size of{" "}
            <strong className="font-semibold text-[#0F172A]">2 MB</strong>. Please choose a smaller or compressed image.
          </>
        ),
        metrics: [
          { label: "Selected File", value: `${sizeMb} MB` },
          { label: "Maximum Allowed", value: "2.0 MB", highlight: true },
        ],
        contextNote: {
          left: (
            <>
              Required: <strong className="font-semibold text-[#0F172A]">Upload an image under 2 MB</strong>
            </>
          ),
          right: "MAX 2 MB",
        },
        cancelLabel: "Choose Another Image",
        hideAction: true,
      });
      e.target.value = "";
      return;
    }
    try {
      const sanitized = await validateAndSanitizeImageFile(file, {
        maxBytes: 2 * 1024 * 1024,
        backgroundColor: "#FFFFFF",
      });
      set(field, sanitized);
    } catch (err: unknown) {
      setRuleModal({
        title: "Invalid Image File",
        subtitle: `General Information · ${formData.name.trim() || "Golf Course Setup"}`,
        iconType: "danger",
        heading: "Uploaded file is not a valid image",
        description: (
          <>
            {err instanceof Error
              ? err.message
              : "Only genuine JPEG, PNG, and WebP images are permitted. Renamed or corrupted files cannot be uploaded."}
          </>
        ),
        contextNote: {
          left: (
            <>
              Allowed: <strong className="font-semibold text-[#0F172A]">Genuine JPEG, PNG, or WebP</strong>
            </>
          ),
          right: "VERIFIED IMAGES",
        },
        cancelLabel: "Choose Another Image",
        hideAction: true,
      });
    }
    e.target.value = "";
  };

  const renderStep = () => {
    switch (step) {
      case 1: {
        const GENERAL_COURSE_TYPES = [
          { value: "Public", label: "Public", previewLabel: "Public course", desc: "Open to any registered golfer.", icon: Globe },
          { value: "Private club", label: "Private club", previewLabel: "Private club", desc: "Members and invited guests only.", icon: Lock },
          { value: "Resort", label: "Resort", previewLabel: "Resort course", desc: "Attached to a hotel or resort.", icon: Building2 },
        ];
        const fieldCls =
          "w-full h-11 px-3.5 rounded-xl border border-[#E1EFE5] bg-[#F8FAFC] text-[14px] font-semibold text-[#0F172A] placeholder:text-[#94A3B8] placeholder:font-normal focus:outline-none focus:bg-white focus:border-[#009A60] focus:ring-4 focus:ring-[#E8F5ED] transition-all";
        const previewTypeLabel =
          GENERAL_COURSE_TYPES.find((t) => t.value.toLowerCase() === (formData.type || "").toLowerCase())?.previewLabel ||
          (formData.type ? `${formData.type} course` : "Public course");
        const previewLocation =
          formData.city.trim() ||
          formData.state.trim() ||
          Country.getCountryByCode(formData.country)?.name ||
          "Lagos";

        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            {/* Step 1 Header */}
            <div className="flex items-center justify-between gap-4 px-6 md:px-8 py-6 border-b border-[#E1EFE5] bg-white">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#009A60] to-[#008754] flex items-center justify-center text-white shadow-lg shadow-[#009A60]/25 shrink-0">
                  <Info className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                    STEP 1 OF {STEPS.length}
                  </p>
                  <h4 className="text-[20px] font-semibold tracking-tight text-[#0F172A]">
                    General Information
                  </h4>
                  <p className="text-[14px] font-normal text-[#64748B]">
                    The name, identity and location details players will see.
                  </p>
                </div>
              </div>
              <span className="hidden md:inline-flex items-center gap-1.5 px-3 h-8 rounded-full bg-amber-50 text-amber-700 text-[12px] font-semibold shrink-0">
                <Pencil className="w-3 h-3" />
                {courseId ? (formData.status === "ACTIVE" ? "Active" : "Inactive") : "Draft"}
              </span>
            </div>

            {/* Step 1 2-Column Body */}
            <div className="p-6 md:p-8 grid grid-cols-1 xl:grid-cols-[1fr_300px] gap-8">
              {/* Left Column */}
              <div className="space-y-7">
                <div className="space-y-5">
                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                      COURSE NAME <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => set("name", e.target.value)}
                      placeholder="e.g. Pinehurst Links"
                      className={cn(
                        fieldCls,
                        showValidation && !formData.name.trim() && "!border-red-400 !bg-red-50/80"
                      )}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                      SHORT DESCRIPTION / ALSO KNOWN AS
                    </label>
                    <textarea
                      rows={4}
                      maxLength={240}
                      value={formData.alsoKnownAs}
                      onChange={(e) => set("alsoKnownAs", e.target.value)}
                      placeholder="A parkland course with generous fairways and fast greens."
                      className="w-full p-4 rounded-xl border border-[#E1EFE5] bg-[#F8FAFC] text-[14px] font-normal text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:bg-white focus:border-[#009A60] focus:ring-4 focus:ring-[#E8F5ED] resize-none transition-all"
                    />
                    <div className="flex justify-end mt-1">
                      <span className="text-[11px] font-medium text-[#64748B] tabular-nums">
                        {formData.alsoKnownAs.length} / 240
                      </span>
                    </div>
                  </div>
                </div>

                {/* Course Type Cards */}
                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2.5">
                    COURSE TYPE
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {GENERAL_COURSE_TYPES.map((item) => {
                      const Icon = item.icon;
                      const isSelected = formData.type.toLowerCase() === item.value.toLowerCase();
                      return (
                        <button
                          key={item.value}
                          type="button"
                          onClick={() => set("type", item.value)}
                          className={cn(
                            "relative text-left p-4 rounded-2xl border transition-all cursor-pointer",
                            isSelected
                              ? "border-[#009A60] bg-[#E8F5ED] ring-[3px] ring-[#E8F5ED]"
                              : "border-[#E1EFE5] bg-white hover:border-[#009A60]/50"
                          )}
                        >
                          {isSelected && (
                            <span className="absolute top-3.5 right-3.5 w-5 h-5 rounded-full bg-[#009A60] text-white flex items-center justify-center">
                              <Check className="w-3 h-3 stroke-[3]" />
                            </span>
                          )}
                          <div
                            className={cn(
                              "w-9 h-9 rounded-xl flex items-center justify-center mb-3",
                              isSelected
                                ? "bg-white text-[#009A60]"
                                : "bg-[#F1F5F9] text-[#5B6B7F]"
                            )}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <p className="text-[14px] font-semibold text-[#0F172A]">{item.label}</p>
                          <p className="text-[12px] font-normal text-[#64748B] mt-1 leading-snug">
                            {item.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Location */}
                <div>
                  <p className="text-[14px] font-semibold text-[#0F172A] mb-4">
                    Location
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    <Field label="Country" required>
                      <SearchableSelect
                        value={formData.country}
                        onValueChange={(v) => { set("country", v); set("state", ""); set("city", ""); }}
                        options={countryOptions}
                        className={req(formData.country)}
                      />
                    </Field>
                    <Field label="State / Province">
                      <SearchableSelect
                        value={formData.state}
                        onValueChange={(v) => { set("state", v); set("city", ""); }}
                        options={stateOptions}
                        disabled={!formData.country}
                      />
                    </Field>
                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                        {formData.country === "NG" ? "CITY / LGA" : "CITY"}
                      </label>
                      {formData.country === "NG" && lgaOptions.length > 0 ? (
                        <SearchableSelect
                          value={formData.city}
                          onValueChange={(v) => set("city", v)}
                          options={lgaOptions}
                          disabled={!formData.state}
                          placeholder="Select LGA"
                        />
                      ) : (
                        <input
                          type="text"
                          value={formData.city}
                          onChange={(e) => set("city", e.target.value)}
                          placeholder="e.g. Lagos"
                          className={fieldCls}
                        />
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Course Logo + Live Dark Preview */}
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                  COURSE LOGO
                </label>
                <div className="rounded-2xl border border-dashed border-[#009A60]/35 bg-[#F4FBF7] p-6 text-center">
                  {formData.coverImage ? (
                    <div className="space-y-3">
                      <div className="w-20 h-20 rounded-2xl overflow-hidden border border-[#E1EFE5] bg-white mx-auto shadow-xs">
                        <img
                          src={formData.coverImage}
                          alt="Course logo"
                          className="w-full h-full object-cover bg-white"
                        />
                      </div>
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => coverInputRef.current?.click()}
                          className="h-9 px-3.5 rounded-xl border border-[#E1EFE5] bg-white text-[12px] font-semibold text-[#0F172A] hover:border-[#009A60] transition-colors cursor-pointer"
                        >
                          Replace
                        </button>
                        <button
                          type="button"
                          onClick={() => set("coverImage", "")}
                          className="h-9 px-3 rounded-xl border border-rose-200 bg-white text-[12px] font-semibold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="w-12 h-12 rounded-xl bg-white border border-[#E1EFE5] shadow-xs flex items-center justify-center text-[#009A60] mx-auto">
                        <Upload className="w-5 h-5" />
                      </div>
                      <p className="text-[14px] font-semibold text-[#0F172A] mt-3">Upload logo</p>
                      <p className="text-[12px] font-normal text-[#64748B] mt-1">
                        PNG or SVG, at least 256 px square.
                      </p>
                      <button
                        type="button"
                        onClick={() => coverInputRef.current?.click()}
                        className="mt-4 h-9 px-4 rounded-xl border border-[#E1EFE5] bg-white text-[13px] font-semibold text-[#0F172A] hover:border-[#009A60] hover:text-[#009A60] shadow-xs transition-colors cursor-pointer"
                      >
                        Choose file
                      </button>
                    </>
                  )}
                  <input
                    ref={coverInputRef}
                    type="file"
                    className="hidden"
                    accept="image/*"
                    onChange={(e) => handleImageUpload(e, "coverImage")}
                  />
                </div>

                {/* Live Dark Preview Card */}
                <div className="bg-[#0F172A] rounded-2xl p-5 text-white mt-5">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-400">
                    PREVIEW
                  </p>
                  <div className="flex items-center gap-3.5 mt-3.5">
                    {formData.coverImage ? (
                      <img
                        src={formData.coverImage}
                        alt="Preview logo"
                        className="w-11 h-11 rounded-xl object-cover bg-white shrink-0 border border-white/10"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-xl bg-[#009A60] flex items-center justify-center text-white shrink-0">
                        <Flag className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-white truncate">
                        {formData.name.trim() || "Golf Course Name"}
                      </p>
                      <p className="text-[12px] font-normal text-slate-400 truncate">
                        {previewTypeLabel}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 mt-4 text-[12px] font-normal text-slate-300">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{previewLocation}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      }
      case 2: {
        const crTrim = formData.courseRating.trim();
        const crNum = parseFloat(crTrim);
        const crInvalid = Boolean(crTrim) && (Number.isNaN(crNum) || crNum < 60 || crNum > 80);

        const srTrim = formData.slopeRating.trim();
        const srNum = parseFloat(srTrim);
        const srInvalid = Boolean(srTrim) && (Number.isNaN(srNum) || srNum < 55 || srNum > 155);

        const hasCoords = Boolean(formData.latitude.trim() && formData.longitude.trim());
        const fieldCls =
          "w-full h-11 px-3.5 rounded-xl border border-[#E1EFE5] bg-[#F8FAFC] text-[14px] font-semibold text-[#0F172A] placeholder:text-[#94A3B8] placeholder:font-normal focus:outline-none focus:bg-white focus:border-[#009A60] focus:ring-4 focus:ring-[#E8F5ED] transition-all";

        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            {/* Step 2 Header */}
            <div className="flex items-center justify-between gap-4 px-6 md:px-8 py-6 border-b border-[#E1EFE5] bg-white">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#009A60] to-[#008754] flex items-center justify-center text-white shadow-lg shadow-[#009A60]/25 shrink-0">
                  <Target className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                    STEP 2 OF {STEPS.length}
                  </p>
                  <h4 className="text-[20px] font-semibold tracking-tight text-[#0F172A]">
                    Course Specifications
                  </h4>
                  <p className="text-[14px] font-normal text-[#64748B]">
                    Technical ratings and geographic location
                  </p>
                </div>
              </div>
              {formData.name.trim() && (
                <span className="hidden md:inline-flex items-center gap-1.5 px-3 h-8 rounded-full bg-[#E8F5ED] text-[#008754] text-[12px] font-semibold shrink-0 max-w-[260px] truncate">
                  <CheckCircleIcon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{formData.name.trim()}</span>
                </span>
              )}
            </div>

            {/* Step 2 Upper 2-Column Body */}
            <div className="p-6 md:p-8 space-y-7">
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
                {/* Left Column: Technical Specs */}
                <div className="space-y-6">
                  <div>
                    <p className="text-[14px] font-semibold text-[#0F172A]">Technical specs</p>
                    <p className="text-[12px] font-normal text-[#64748B] mt-0.5">
                      Course rating and slope come from your official scorecard.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                        COURSE RATING
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={formData.courseRating}
                        onChange={(e) => set("courseRating", e.target.value)}
                        placeholder="72.4"
                        className={cn(
                          fieldCls,
                          crInvalid && "!border-red-400 !bg-red-50/80 focus:!border-red-500 focus:!ring-red-100"
                        )}
                      />
                      {crInvalid ? (
                        <p className="text-[12px] font-medium text-red-600 mt-1.5">
                          Enter a rating between 60 and 80.
                        </p>
                      ) : (
                        <p className="text-[12px] font-normal text-[#64748B] mt-1.5">
                          Typically 67 to 76 for 18 holes.
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                        SLOPE RATING
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={formData.slopeRating}
                        onChange={(e) => set("slopeRating", e.target.value)}
                        placeholder="128"
                        className={cn(
                          fieldCls,
                          srInvalid && "!border-red-400 !bg-red-50/80 focus:!border-red-500 focus:!ring-red-100"
                        )}
                      />
                      {srInvalid ? (
                        <p className="text-[12px] font-medium text-red-600 mt-1.5">
                          Enter a slope between 55 and 155.
                        </p>
                      ) : (
                        <p className="text-[12px] font-normal text-[#64748B] mt-1.5">
                          Between 55 and 155.
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                      YEAR ESTABLISHED
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={formData.yearEstablished}
                      onChange={(e) => set("yearEstablished", e.target.value)}
                      placeholder="e.g. 1938"
                      className={fieldCls}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                        LATITUDE <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <Navigation className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                        <input
                          type="text"
                          inputMode="decimal"
                          value={formData.latitude}
                          onChange={(e) => set("latitude", e.target.value)}
                          placeholder="e.g. 6.4549"
                          className={cn(
                            fieldCls,
                            "pl-10",
                            showValidation && !formData.latitude && "!border-red-400 !bg-red-50/80"
                          )}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                        LONGITUDE <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <Navigation className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                        <input
                          type="text"
                          inputMode="decimal"
                          value={formData.longitude}
                          onChange={(e) => set("longitude", e.target.value)}
                          placeholder="e.g. 3.4346"
                          className={cn(
                            fieldCls,
                            "pl-10",
                            showValidation && !formData.longitude && "!border-red-400 !bg-red-50/80"
                          )}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column: Location Preview */}
                <div className="flex flex-col">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-[14px] font-semibold text-[#0F172A]">Location preview</p>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 px-2.5 h-7 rounded-full text-[11px] font-semibold",
                        hasCoords
                          ? "bg-[#E8F5ED] text-[#008754]"
                          : "bg-slate-100 text-[#64748B]"
                      )}
                    >
                      <span
                        className={cn(
                          "w-1.5 h-1.5 rounded-full",
                          hasCoords ? "bg-[#009A60]" : "bg-[#94A3B8]"
                        )}
                      />
                      {hasCoords ? "Position verified" : "Awaiting coordinates"}
                    </span>
                  </div>

                  <div className="relative flex-1 min-h-[340px] rounded-2xl border border-[#E1EFE5] bg-gradient-to-br from-[#F8FFFB] to-[#EEF7F2] overflow-hidden flex flex-col items-center justify-center p-6 pb-16">
                    {/* Subtle dot grid */}
                    <div
                      className="absolute inset-0 opacity-60 pointer-events-none"
                      style={{
                        backgroundImage: "radial-gradient(#CFE7DA 1px, transparent 1px)",
                        backgroundSize: "18px 18px",
                      }}
                    />
                    {/* Concentric dashed radar rings */}
                    <div className="absolute w-[78%] aspect-square rounded-full border border-dashed border-[#CFE7DA] pointer-events-none" />
                    <div className="absolute w-[52%] aspect-square rounded-full border border-dashed border-[#CFE7DA] pointer-events-none" />

                    {hasCoords ? (
                      <div className="relative z-10 flex flex-col items-center">
                        <div className="w-[236px] bg-white rounded-2xl border border-[#E1EFE5] shadow-xl shadow-emerald-900/10 p-4 text-center relative">
                          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#009A60] to-[#008754] flex items-center justify-center text-white shadow-md shadow-[#009A60]/25 mx-auto">
                            <Target className="w-5 h-5" />
                          </div>
                          <p className="text-[14px] font-semibold text-[#0F172A] mt-3 truncate">
                            {formData.name.trim() || "Course Location"}
                          </p>
                          <div className="flex items-center justify-center gap-1.5 mt-2 flex-wrap">
                            <span className="text-[10px] font-semibold px-2 py-1 rounded-md bg-[#E8F5ED] text-[#008754] tabular-nums">
                              LAT {formData.latitude}
                            </span>
                            <span className="text-[10px] font-semibold px-2 py-1 rounded-md bg-blue-50 text-blue-700 tabular-nums">
                              LNG {formData.longitude}
                            </span>
                          </div>
                          <div className="w-3.5 h-3.5 bg-white border-b border-r border-[#E1EFE5] rotate-45 absolute -bottom-[8px] left-1/2 -translate-x-1/2" />
                        </div>

                        <div className="mt-5 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#E1EFE5] shadow-xs">
                          <span className="flex items-center -space-x-1 text-[#009A60]">
                            <CheckCircleIcon className="w-3.5 h-3.5" />
                            <CheckCircleIcon className="w-3.5 h-3.5" />
                            <CheckCircleIcon className="w-3.5 h-3.5" />
                          </span>
                          <span className="text-[12px] font-semibold text-[#008754]">
                            Position verified
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="relative z-10 flex flex-col items-center gap-3 text-[#94A3B8]">
                        <div className="w-14 h-14 rounded-2xl bg-white/90 border border-dashed border-[#CFE7DA] flex items-center justify-center">
                          <MapIcon className="w-6 h-6 text-[#94A3B8]" />
                        </div>
                        <span className="text-[13px] font-normal">
                          Enter latitude &amp; longitude to preview
                        </span>
                      </div>
                    )}

                    {/* Bottom Live System bar */}
                    <div className="absolute bottom-3.5 left-3.5 right-3.5 z-10">
                      <div className="bg-white/90 backdrop-blur-sm px-3.5 py-2.5 rounded-xl border border-[#E1EFE5] shadow-xs flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-[#009A60]" />
                          <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                            LIVE SYSTEM
                          </span>
                        </div>
                        <Globe className="w-4 h-4 text-[#64748B]" />
                      </div>
                    </div>
                  </div>

                  <p className="text-[12px] font-normal text-[#64748B] text-center flex items-center justify-center gap-1.5 mt-3">
                    <Globe className="w-3.5 h-3.5 text-[#94A3B8]" />
                    Satellite confirmation pending coordinate validation.
                  </p>
                </div>
              </div>

              {/* Lower Full-Width URL Row */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                    WEBSITE
                  </label>
                  <input
                    type="url"
                    value={formData.website}
                    onChange={(e) => set("website", e.target.value)}
                    placeholder="https://..."
                    className={fieldCls}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                    BOOKING / RESERVATIONS URL
                  </label>
                  <input
                    type="url"
                    value={formData.bookingUrl}
                    onChange={(e) => set("bookingUrl", e.target.value)}
                    placeholder="https://..."
                    className={fieldCls}
                  />
                </div>
              </div>
            </div>
          </div>
        );
      }
      case 3: {
        const builtInNames = new Set(AMENITIES.map((a) => a.name.toLowerCase()));
        const customAmenities = formData.amenities
          .filter((name) => !builtInNames.has(name.toLowerCase()))
          .map((name) => ({ name, category: "Custom" as AmenityCategory, icon: Sparkles }));

        const allAmenityCards = [...AMENITIES, ...customAmenities];
        const query = amenitySearch.trim().toLowerCase();
        const visibleAmenities = allAmenityCards.filter((item) => {
          const matchesCat =
            amenityCategory === "All" || item.category === amenityCategory;
          const matchesQuery =
            !query ||
            item.name.toLowerCase().includes(query) ||
            item.category.toLowerCase().includes(query);
          return matchesCat && matchesQuery;
        });

        const addCustomAmenity = () => {
          const trimmed = customAmenityInput.trim();
          if (!trimmed) return;
          const alreadyExists = formData.amenities.some(
            (a) => a.toLowerCase() === trimmed.toLowerCase()
          );
          if (!alreadyExists) {
            setFormData((prev) => ({ ...prev, amenities: [...prev.amenities, trimmed] }));
          }
          setCustomAmenityInput("");
          setAmenityCategory("All");
          setAmenitySearch("");
        };

        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            {/* Step 3 Header */}
            <div className="flex items-center justify-between gap-4 px-6 md:px-8 py-6 border-b border-[#E1EFE5] bg-white">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#009A60] to-[#008754] flex items-center justify-center text-white shadow-lg shadow-[#009A60]/25 shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                    STEP 3 OF {STEPS.length}
                  </p>
                  <h4 className="text-[20px] font-semibold tracking-tight text-[#0F172A]">
                    Amenities
                  </h4>
                  <p className="text-[14px] font-normal text-[#64748B]">
                    Select what players can use at this course.
                  </p>
                </div>
              </div>
              <span className="hidden md:inline-flex items-center gap-1.5 px-3 h-8 rounded-full bg-[#E8F5ED] text-[#008754] text-[12px] font-semibold shrink-0 tabular-nums">
                <CheckCircleIcon className="w-3.5 h-3.5 shrink-0" />
                {formData.amenities.length} selected
              </span>
            </div>

            {/* Step 3 Body */}
            <div className="p-6 md:p-8 space-y-7">
              {/* Search & Category Tabs Toolbar */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="relative md:w-72">
                  <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={amenitySearch}
                    onChange={(e) => setAmenitySearch(e.target.value)}
                    placeholder="Search amenities"
                    className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[#E1EFE5] bg-[#F8FAFC] text-[14px] font-normal text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:bg-white focus:border-[#009A60] focus:ring-4 focus:ring-[#E8F5ED] transition-all"
                  />
                </div>

                {/* Consistent Create Tournament Wizard segmented tabs */}
                <div className="inline-flex items-center p-1.5 rounded-2xl bg-[#F5F7F6] border border-[#E8ECEA] gap-1 overflow-x-auto max-w-full">
                  {(["All", "Facilities", "Services", "Food & Drink"] as const).map((cat) => {
                    const active = amenityCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setAmenityCategory(cat)}
                        className={cn(
                          "px-4 py-2 rounded-xl text-[14px] transition-all cursor-pointer whitespace-nowrap",
                          active
                            ? "bg-[#009A60] text-white font-semibold shadow-xs"
                            : "bg-transparent text-[#475569] font-medium hover:text-[#0F172A]"
                        )}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selectable Amenity Grid */}
              {visibleAmenities.length === 0 ? (
                <div className="text-center py-10 rounded-2xl border border-dashed border-[#E1EFE5] bg-[#F8FAFC]">
                  <p className="text-[14px] font-normal text-[#64748B]">
                    No amenities match your search.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                  {visibleAmenities.map(({ name: amenityName, category, icon: Icon }) => {
                    const matchedValue = formData.amenities.find(
                      (a) => a.toLowerCase() === amenityName.toLowerCase()
                    );
                    const isSelected = Boolean(matchedValue);
                    return (
                      <button
                        key={amenityName}
                        type="button"
                        onClick={() => toggleAmenity(matchedValue || amenityName)}
                        className={cn(
                          "flex items-center justify-between gap-3 p-3.5 rounded-2xl border text-left transition-all cursor-pointer",
                          isSelected
                            ? "border-[#009A60] bg-[#E8F5ED]"
                            : "border-[#E1EFE5] bg-white hover:border-[#009A60]/40"
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={cn(
                              "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors",
                              isSelected
                                ? "bg-[#009A60] text-white"
                                : "bg-[#F1F5F9] text-[#5B6B7F]"
                            )}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[14px] font-semibold text-[#0F172A] truncate">
                              {amenityName}
                            </p>
                            <p className="text-[12px] font-normal text-[#64748B] truncate">
                              {category}
                            </p>
                          </div>
                        </div>

                        <span
                          className={cn(
                            "w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors",
                            isSelected
                              ? "bg-[#009A60] border-[#009A60] text-white"
                              : "bg-white border-[#CBD5E1]"
                          )}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Add a Custom Amenity Box */}
              <div className="rounded-2xl border border-dashed border-[#CFE7DA] bg-[#F8FFFB] p-5">
                <p className="text-[14px] font-semibold text-[#0F172A]">
                  Add a custom amenity
                </p>
                <div className="flex flex-col sm:flex-row gap-3 mt-3">
                  <input
                    type="text"
                    value={customAmenityInput}
                    onChange={(e) => setCustomAmenityInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addCustomAmenity();
                      }
                    }}
                    placeholder="e.g. Sauna, Simulator bay"
                    className="sm:flex-1 h-11 px-3.5 rounded-xl border border-[#E1EFE5] bg-[#F8FAFC] text-[14px] font-normal text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:bg-white focus:border-[#009A60] focus:ring-4 focus:ring-[#E8F5ED] transition-all"
                  />
                  <button
                    type="button"
                    onClick={addCustomAmenity}
                    className="inline-flex items-center justify-center gap-1.5 h-11 px-5 rounded-xl bg-white border border-[#E1EFE5] text-[14px] font-semibold text-[#008754] hover:bg-[#E8F5ED] hover:border-[#009A60]/40 transition-colors cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    Add amenity
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      }
      case 4: {
        const teeCount = formData.teeBoxes.length;
        const longestYardage = teeCount > 0 ? Math.max(...formData.teeBoxes.map((t) => Number(t.yardage) || 0)) : 0;
        const hardestSlope = teeCount > 0 ? Math.max(...formData.teeBoxes.map((t) => Number(t.slope) || 0)) : 0;
        const allTeesComplete =
          teeCount > 0 &&
          formData.teeBoxes.every((t) => t.name.trim() && t.color && Number(t.yardage) > 0);

        const visibleTees = formData.teeBoxes
          .map((tb, originalIndex) => ({ tb, originalIndex, gender: getTeeGender(tb) }))
          .filter(({ gender }) => {
            if (teeGenderFilter === "All") return true;
            return gender === teeGenderFilter || gender === "Mixed";
          });

        const activeDraft =
          selectedTeeIndex !== null && formData.teeBoxes[selectedTeeIndex]
            ? teeDraft || { ...formData.teeBoxes[selectedTeeIndex], gender: getTeeGender(formData.teeBoxes[selectedTeeIndex]) }
            : null;
        const activeColorMeta = activeDraft ? getTeeColorMeta(activeDraft.color) : null;

        const editorInputCls =
          "w-full h-11 px-3.5 rounded-xl border border-[#E1EFE5] bg-white text-[14px] font-semibold text-[#0F172A] placeholder:text-[#94A3B8] placeholder:font-normal focus:outline-none focus:border-[#009A60] focus:ring-4 focus:ring-[#E8F5ED] transition-all";

        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            {/* Step 4 Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 px-6 md:px-8 py-6 border-b border-[#E1EFE5] bg-white">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#009A60] to-[#008754] flex items-center justify-center text-white shadow-lg shadow-[#009A60]/25 shrink-0">
                  <Flag className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                    STEP 4 OF {STEPS.length}
                  </p>
                  <h4 className="text-[20px] font-semibold tracking-tight text-[#0F172A]">
                    Tee Boxes
                  </h4>
                  <p className="text-[14px] font-normal text-[#64748B]">
                    Define each set of tees, its yardage and its ratings.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={addTeeBox}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-semibold shadow-lg shadow-[#009A60]/20 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Tee Box
              </button>
            </div>

            {/* Step 4 Body */}
            <div className="p-6 md:p-8 space-y-7">
              {/* Summary Metrics Strip */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="rounded-2xl border border-[#E1EFE5] bg-white p-4">
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                    TEE SETS
                  </p>
                  <p className="text-2xl font-semibold text-[#0F172A] mt-1 tabular-nums">
                    {teeCount}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E1EFE5] bg-white p-4">
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                    LONGEST
                  </p>
                  <p className="text-2xl font-semibold text-[#0F172A] mt-1 tabular-nums">
                    {longestYardage > 0 ? (
                      <>
                        {longestYardage.toLocaleString()}
                        <span className="text-[14px] font-medium text-[#64748B] ml-1">yd</span>
                      </>
                    ) : (
                      "—"
                    )}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E1EFE5] bg-white p-4">
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                    HARDEST SLOPE
                  </p>
                  <p className="text-2xl font-semibold text-[#0F172A] mt-1 tabular-nums">
                    {hardestSlope > 0 ? hardestSlope : "—"}
                  </p>
                </div>
                <div
                  className={cn(
                    "rounded-2xl border p-4 transition-colors",
                    allTeesComplete
                      ? "bg-[#E8F5ED] border-[#E1EFE5]"
                      : "bg-[#F8FAFC] border-[#E1EFE5]"
                  )}
                >
                  <p
                    className={cn(
                      "text-[11px] font-medium uppercase tracking-[0.14em]",
                      allTeesComplete ? "text-[#008754]" : "text-[#64748B]"
                    )}
                  >
                    STATUS
                  </p>
                  <div
                    className={cn(
                      "text-[13px] font-semibold mt-2 flex items-center gap-1.5",
                      allTeesComplete ? "text-[#008754]" : "text-[#64748B]"
                    )}
                  >
                    {allTeesComplete ? (
                      <>
                        <CheckCircleIcon className="w-4 h-4 shrink-0" />
                        <span>All tees complete</span>
                      </>
                    ) : (
                      <span>{teeCount === 0 ? "No tees added yet" : "Incomplete tee info"}</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Gender Filter Bar (consistent with Create Tournament Wizard segmented tabs) */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center p-1.5 rounded-2xl bg-[#F5F7F6] border border-[#E8ECEA] gap-1">
                  {(["All", "Men", "Women"] as const).map((tab) => {
                    const active = teeGenderFilter === tab;
                    return (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setTeeGenderFilter(tab)}
                        className={cn(
                          "px-4 py-2 rounded-xl text-[14px] transition-all cursor-pointer whitespace-nowrap",
                          active
                            ? "bg-[#009A60] text-white font-semibold shadow-xs"
                            : "bg-transparent text-[#475569] font-medium hover:text-[#0F172A]"
                        )}
                      >
                        {tab}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[12px] font-normal text-[#64748B]">
                  Select a tee to edit its details
                </p>
              </div>

              {/* Selectable Tee List */}
              {teeCount === 0 ? (
                <div className="text-center py-12 bg-[#F8FAFC] rounded-2xl border border-dashed border-[#E1EFE5] space-y-3">
                  <p className="text-[#64748B] text-[14px] font-normal">
                    No tee boxes configured yet.
                  </p>
                  <button
                    type="button"
                    onClick={addTeeBox}
                    className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[13px] font-semibold transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Add Your First Tee Box
                  </button>
                </div>
              ) : visibleTees.length === 0 ? (
                <div className="text-center py-8 bg-[#F8FAFC] rounded-2xl border border-dashed border-[#E1EFE5]">
                  <p className="text-[#64748B] text-[14px] font-normal">
                    No tee boxes match the "{teeGenderFilter}" filter.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {visibleTees.map(({ tb, originalIndex, gender }) => {
                    const isSelected = selectedTeeIndex === originalIndex;
                    const colorMeta = getTeeColorMeta(tb.color);
                    return (
                      <button
                        key={originalIndex}
                        type="button"
                        onClick={() => selectTeeForEdit(originalIndex)}
                        className={cn(
                          "w-full text-left rounded-2xl border bg-white px-4 py-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 transition-all cursor-pointer",
                          isSelected
                            ? "border-[#009A60] ring-[3px] ring-[#E8F5ED]"
                            : "border-[#E1EFE5] hover:border-[#009A60]/40"
                        )}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div
                            className={cn(
                              "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                              colorMeta.light ? "border border-[#E1EFE5] text-[#0F172A]" : "text-white"
                            )}
                            style={{ backgroundColor: colorMeta.hex }}
                          >
                            <Flag className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[14px] font-semibold text-[#0F172A] truncate">
                              {tb.name || `${tb.color} Tees`}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                              <span className="text-[12px] font-normal text-[#64748B]">{gender}</span>
                              <span className="text-[#CBD5E1]">·</span>
                              <span
                                className={cn(
                                  "inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold",
                                  (tb.division || "AMATEUR") === "PRO"
                                    ? "bg-[#E8F5ED] text-[#008754]"
                                    : (tb.division || "AMATEUR") === "SENIOR"
                                      ? "bg-amber-50 text-amber-700"
                                      : (tb.division || "AMATEUR") === "JUNIOR"
                                        ? "bg-sky-50 text-sky-700"
                                        : "bg-[#F4F7F5] text-[#475569]"
                                )}
                              >
                                {getTeeDivisionLabel(tb.division)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-6 shrink-0">
                          <div className="text-right">
                            <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                              YARDAGE
                            </p>
                            <p className="text-[14px] font-semibold text-[#0F172A] tabular-nums">
                              {tb.yardage ? `${Number(tb.yardage).toLocaleString()} yd` : "—"}
                            </p>
                          </div>
                          <div className="text-right min-w-[44px]">
                            <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                              RATING
                            </p>
                            <p className="text-[14px] font-semibold text-[#0F172A] tabular-nums">
                              {tb.rating != null && tb.rating !== 0 ? tb.rating : "—"}
                            </p>
                          </div>
                          <div className="text-right min-w-[40px]">
                            <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                              SLOPE
                            </p>
                            <p className="text-[14px] font-semibold text-[#0F172A] tabular-nums">
                              {tb.slope != null && tb.slope !== 0 ? tb.slope : "—"}
                            </p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Inline Tee Editor Panel */}
              {activeDraft && selectedTeeIndex !== null && activeColorMeta && (
                <div className="rounded-2xl border border-[#E1EFE5] bg-[#F8FAFC] p-6">
                  <div className="flex items-center justify-between gap-3 mb-5">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={cn(
                          "w-4 h-4 rounded-full shrink-0",
                          activeColorMeta.light && "border border-[#CBD5E1]"
                        )}
                        style={{ backgroundColor: activeColorMeta.hex }}
                      />
                      <h5 className="text-[14px] font-semibold text-[#0F172A]">
                        {activeDraft.name || `${activeDraft.color} Tees`}
                      </h5>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeTeeBox(selectedTeeIndex)}
                      className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-red-600 hover:text-red-700 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                        TEE NAME
                      </label>
                      <input
                        type="text"
                        value={activeDraft.name}
                        onChange={(e) => setTeeDraft({ ...activeDraft, name: e.target.value })}
                        placeholder="e.g. White Tees"
                        className={editorInputCls}
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                        COLOUR
                      </label>
                      <select
                        value={activeDraft.color}
                        onChange={(e) => setTeeDraft({ ...activeDraft, color: e.target.value })}
                        className={editorInputCls}
                      >
                        {TEE_COLOR_OPTIONS.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                        GENDER
                      </label>
                      <select
                        value={activeDraft.gender || getTeeGender(activeDraft)}
                        onChange={(e) =>
                          setTeeDraft({
                            ...activeDraft,
                            gender: e.target.value as "Men" | "Women" | "Mixed",
                          })
                        }
                        className={editorInputCls}
                      >
                        <option value="Men">Men</option>
                        <option value="Women">Women</option>
                        <option value="Mixed">Mixed</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                        DIVISION / TIER
                      </label>
                      <select
                        value={activeDraft.division || "AMATEUR"}
                        onChange={(e) =>
                          setTeeDraft({
                            ...activeDraft,
                            division: e.target.value as "PRO" | "AMATEUR" | "SENIOR" | "JUNIOR",
                          })
                        }
                        className={editorInputCls}
                      >
                        {TEE_DIVISION_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                        TOTAL YARDAGE
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={activeDraft.yardage || ""}
                        onChange={(e) =>
                          setTeeDraft({
                            ...activeDraft,
                            yardage: e.target.value === "" ? 0 : parseInt(e.target.value, 10) || 0,
                          })
                        }
                        placeholder="6607"
                        className={editorInputCls}
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                        COURSE RATING
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={activeDraft.rating ?? ""}
                        onChange={(e) =>
                          setTeeDraft({
                            ...activeDraft,
                            rating: e.target.value === "" ? undefined : parseFloat(e.target.value),
                          })
                        }
                        placeholder="70.9"
                        className={editorInputCls}
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                        SLOPE
                      </label>
                      <input
                        type="number"
                        value={activeDraft.slope ?? ""}
                        onChange={(e) =>
                          setTeeDraft({
                            ...activeDraft,
                            slope: e.target.value === "" ? undefined : parseInt(e.target.value, 10),
                          })
                        }
                        placeholder="128"
                        className={editorInputCls}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-3 mt-6">
                    <button
                      type="button"
                      onClick={discardTeeDraft}
                      className="h-10 px-4 rounded-xl border border-[#E1EFE5] bg-white text-[13px] font-semibold text-[#5B6B7F] hover:bg-[#F8FAFC] hover:text-[#0F172A] transition-colors cursor-pointer"
                    >
                      Discard
                    </button>
                    <button
                      type="button"
                      onClick={saveTeeDraft}
                      className="h-10 px-5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[13px] font-semibold shadow-sm transition-colors cursor-pointer"
                    >
                      Save Tee
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      }
      case 5:
        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            {/* Step 5 Header */}
            <div className="flex items-center justify-between gap-4 px-6 md:px-8 py-6 border-b border-[#E1EFE5] bg-white">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#009A60] to-[#008754] flex items-center justify-center text-white shadow-lg shadow-[#009A60]/25 shrink-0">
                  <Flag className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                    STEP 5 OF {STEPS.length}
                  </p>
                  <h4 className="text-[20px] font-semibold tracking-tight text-[#0F172A]">
                    Hole-by-Hole Details
                  </h4>
                  <p className="text-[14px] font-normal text-[#64748B]">
                    Set par, handicap index and distance for every hole.
                  </p>
                </div>
              </div>
              <div className="hidden md:flex items-center gap-2 shrink-0">
                <span className="inline-flex items-center gap-1.5 px-3 h-8 rounded-full bg-[#E8F5ED] text-[#008754] text-[12px] font-semibold">
                  <CircleDot className="w-3.5 h-3.5" />
                  {formData.holes} Holes
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 h-8 rounded-full bg-blue-50 text-blue-700 text-[12px] font-semibold">
                  <Calculator className="w-3.5 h-3.5" />
                  Total Par {calculatedPar}
                </span>
              </div>
            </div>

            {/* Step 5 Body */}
            <div className="p-6 md:p-8 space-y-7">
              {/* Hole Count Selector Box */}
              <div className="rounded-2xl bg-[#F5FAF6] border border-[#E1EFE5] p-5">
                <p className="text-[14px] font-semibold text-[#0F172A] mb-3">
                  How many holes does this course have?
                </p>
                <div className="grid grid-cols-3 sm:grid-cols-6 p-1.5 rounded-2xl bg-white border border-[#E1EFE5] gap-1">
                  {[6, 9, 12, 18, 27, 36].map((count) => {
                    const isActive = formData.holes === count;
                    return (
                      <button
                        key={count}
                        type="button"
                        onClick={() => set("holes", count)}
                        className={cn(
                          "flex items-center justify-center py-2.5 px-3 rounded-xl text-[14px] transition-all cursor-pointer whitespace-nowrap",
                          isActive
                            ? "bg-[#009A60] text-white font-semibold shadow-xs"
                            : "bg-transparent text-[#475569] hover:text-[#0F172A] font-medium"
                        )}
                      >
                        {count} Holes
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Summary Metrics Strip */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="rounded-2xl border border-[#E1EFE5] bg-white p-4">
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                    HOLES
                  </p>
                  <p className="text-2xl font-semibold text-[#0F172A] mt-1 tabular-nums">
                    {formData.holes}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E1EFE5] bg-white p-4">
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                    TOTAL PAR
                  </p>
                  <p className="text-2xl font-semibold text-[#0F172A] mt-1 tabular-nums">
                    {calculatedPar}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E1EFE5] bg-white p-4">
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                    TOTAL DISTANCE
                  </p>
                  <p className="text-2xl font-semibold text-[#0F172A] mt-1 tabular-nums">
                    {totalDistance.toLocaleString()}
                    <span className="text-[14px] font-medium text-[#64748B] ml-1">m</span>
                  </p>
                </div>
                <div
                  className={cn(
                    "rounded-2xl border p-4 transition-colors",
                    holeIndexCheck.isValid
                      ? "bg-[#E8F5ED] border-[#E1EFE5]"
                      : "bg-rose-50 border-rose-200"
                  )}
                >
                  <p
                    className={cn(
                      "text-[11px] font-medium uppercase tracking-[0.14em]",
                      holeIndexCheck.isValid ? "text-[#008754]" : "text-rose-600"
                    )}
                  >
                    INDEX CHECK
                  </p>
                  <div
                    className={cn(
                      "text-[13px] font-semibold mt-2 flex items-center gap-1.5",
                      holeIndexCheck.isValid ? "text-[#008754]" : "text-rose-600"
                    )}
                  >
                    {holeIndexCheck.isValid ? (
                      <>
                        <CheckCircleIcon className="w-4 h-4 shrink-0" />
                        <span>Indexes 1 to {formData.holes} unique</span>
                      </>
                    ) : (
                      <>
                        <ExclamationTriangleIcon className="w-4 h-4 shrink-0" />
                        <span>Duplicate or out-of-range index</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Per-hole configuration */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <p className="text-[14px] font-semibold text-[#0F172A]">
                      Per-hole configuration
                    </p>
                    <p className="text-[12px] font-normal text-[#64748B] mt-0.5">
                      Index 1 is the hardest hole. Each index must be used once.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={resetHoleDefaults}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#E1EFE5] bg-white text-[12px] font-medium text-[#5B6B7F] hover:bg-[#F8FAFC] hover:text-[#0F172A] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset defaults
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 max-h-[560px] overflow-y-auto pr-1 custom-scrollbar">
                  {formData.holeDetails.map((h, i) => {
                    const hasInvalidIdx = holeIndexCheck.invalidHoleNumbers.has(h.number);
                    return (
                      <div
                        key={h.number}
                        className={cn(
                          "rounded-2xl border bg-white p-4 transition-colors",
                          hasInvalidIdx
                            ? "border-rose-300 bg-rose-50/20"
                            : "border-[#E1EFE5] hover:border-[#009A60]/40"
                        )}
                      >
                        <div className="flex items-center justify-between mb-3.5">
                          <span className="w-9 h-9 rounded-xl bg-[#009A60] text-white text-[14px] font-semibold flex items-center justify-center tabular-nums shadow-xs">
                            {h.number}
                          </span>
                          <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                            HOLE {h.number}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2.5">
                          {/* PAR Stepper */}
                          <div>
                            <label className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-1.5">
                              PAR
                            </label>
                            <div className="h-10 rounded-xl bg-[#F8FAFC] border border-[#E1EFE5] flex items-center justify-between px-1">
                              <button
                                type="button"
                                aria-label={`Decrease Hole ${h.number} Par`}
                                disabled={h.par <= 3}
                                onClick={() => updateHoleDetail(i, "par", Math.max(3, (h.par || 4) - 1))}
                                className="w-6 h-7 rounded-lg flex items-center justify-center text-[#5B6B7F] hover:bg-white hover:text-[#0F172A] disabled:opacity-35 transition-colors cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="text-[14px] font-semibold text-[#0F172A] tabular-nums">
                                {h.par}
                              </span>
                              <button
                                type="button"
                                aria-label={`Increase Hole ${h.number} Par`}
                                disabled={h.par >= 6}
                                onClick={() => updateHoleDetail(i, "par", Math.min(6, (h.par || 4) + 1))}
                                className="w-6 h-7 rounded-lg flex items-center justify-center text-[#5B6B7F] hover:bg-white hover:text-[#0F172A] disabled:opacity-35 transition-colors cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </div>

                          {/* INDEX Input */}
                          <div>
                            <label className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-1.5">
                              INDEX
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={formData.holes}
                              value={Number.isFinite(h.index) ? h.index : ""}
                              onChange={(e) => {
                                const val = e.target.value === "" ? 0 : parseInt(e.target.value, 10);
                                updateHoleDetail(i, "index", Number.isNaN(val) ? 0 : val);
                              }}
                              className={cn(
                                "w-full h-10 rounded-xl border px-2.5 text-[14px] font-semibold tabular-nums focus:outline-none focus:ring-2 transition-colors",
                                hasInvalidIdx
                                  ? "bg-rose-50/50 border-rose-400 text-rose-700 focus:border-rose-500 focus:ring-rose-500/15"
                                  : "bg-[#F8FAFC] border-[#E1EFE5] text-[#0F172A] focus:bg-white focus:border-[#009A60] focus:ring-[#009A60]/15"
                              )}
                            />
                          </div>

                          {/* DIST (M) Input */}
                          <div>
                            <label className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-1.5">
                              DIST (M)
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={Number.isFinite(h.distance) ? h.distance : ""}
                              onChange={(e) => {
                                const val = e.target.value === "" ? 0 : parseInt(e.target.value, 10);
                                updateHoleDetail(i, "distance", Number.isNaN(val) ? 0 : val);
                              }}
                              className="w-full h-10 rounded-xl bg-[#F8FAFC] border border-[#E1EFE5] px-2.5 text-[14px] font-semibold text-[#0F172A] tabular-nums focus:outline-none focus:bg-white focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/15 transition-colors"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        );
      default:
        return null;
    }
  };
  if (isPageMode) {
    return (
      <div className={cn("space-y-6 transition-all duration-150", isRedirecting ? "opacity-0 blur-sm pointer-events-none" : "opacity-100")}>
        {/* Page Header */}
        <div className="flex items-center justify-between bg-white border border-[#E1EFE5] rounded-3xl p-5 sm:p-6 shadow-xs">
          <div className="flex items-center gap-4">
            <button
              onClick={onClose}
              className="w-10 h-10 border border-[#E1EFE5] hover:border-[#009A60] hover:bg-[#E8F5ED] text-[#64748B] hover:text-[#009A60] rounded-xl flex items-center justify-center transition-all cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-[20px] font-semibold text-[#0F172A]">{courseId ? "Edit Golf Course" : "Add Golf Course"}</h1>
              <p className="text-[14px] font-normal text-[#64748B] mt-0.5">
                {courseId ? "Update and configure the course details step by step" : "Setup and configure a new golf course step by step"}
              </p>
            </div>
          </div>
        </div>

        {/* Main Content Layout */}
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Left Column - Steps Navigation */}
          <div className="w-full lg:w-[270px] shrink-0">
            <div className="bg-white border border-[#E1EFE5] rounded-3xl p-5 shadow-xs sticky top-6">
              {fetching ? (
                <div className="animate-pulse">
                  <div className="h-3 w-24 rounded bg-[#E8EFEA] mx-2 mb-4" />
                  <div className="space-y-2">
                    {STEPS.map((_, i) => (
                      <div key={i} className="flex items-center gap-3.5 px-3.5 py-3 rounded-2xl">
                        <div className="w-7 h-7 shrink-0 rounded-lg bg-[#E8F5ED]" />
                        <div className="h-3.5 rounded-md bg-[#EEF4F0] flex-1" />
                      </div>
                    ))}
                  </div>
                  <div className="border-t border-[#E1EFE5] mt-5 pt-4 px-1 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="h-3 w-16 rounded bg-[#E8EFEA]" />
                      <div className="h-3 w-12 rounded bg-[#E8F5ED]" />
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#E8F5ED]" />
                  </div>
                </div>
              ) : (
                <>
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] px-2 mb-3">
                    Setup Steps
                  </p>
                  <div className="space-y-1.5">
                    {STEPS.map((name, i) => {
                      const active = step === i + 1;
                      const past = step > i + 1;
                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={() => {
                            if (!loading) handleStepClick(i + 1);
                          }}
                          className={cn(
                            "w-full flex items-center gap-3.5 px-3.5 py-3 border rounded-2xl transition-all duration-200 cursor-pointer text-left",
                            active
                              ? "bg-[#EAF7EF] border-[#009A60] text-[#009A60]"
                              : "bg-transparent border-transparent text-[#64748B] hover:bg-[#F8FBF9]"
                          )}
                        >
                          <div
                            className={cn(
                              "w-7 h-7 shrink-0 rounded-lg flex items-center justify-center text-[12px] font-semibold transition-all duration-200",
                              active
                                ? "bg-[#009A60] text-white"
                                : past
                                  ? "bg-[#E8F5ED] text-[#009A60]"
                                  : "bg-[#F1F5F9] text-[#94A3B8]"
                            )}
                          >
                            {past ? <Check className="w-3.5 h-3.5 stroke-[2.5px]" /> : i + 1}
                          </div>
                          <span
                            className={cn(
                              "text-[15px] leading-tight truncate",
                              active
                                ? "font-semibold text-[#009A60]"
                                : past
                                  ? "font-medium text-[#475569]"
                                  : "font-normal text-[#64748B]"
                            )}
                          >
                            {name}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="border-t border-[#E1EFE5] mt-5 pt-4 px-1">
                    <div className="flex items-center justify-between text-[13px] mb-2.5">
                      <span className="font-medium text-[#64748B]">Progress</span>
                      <span className="font-semibold text-[#009A60]">
                        {step} of {STEPS.length}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#E8F5ED] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#009A60] transition-all duration-300"
                        style={{ width: `${(step / STEPS.length) * 100}%` }}
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Right Column - Active Step Content & Footer */}
          <div className="flex-1 min-w-0 bg-white border border-[#E1EFE5] rounded-3xl shadow-xs flex flex-col overflow-hidden">
            <div className="min-h-[400px] flex-1">
              {fetching ? (
                <div className="animate-pulse">
                  <div className="px-6 py-4 border-b border-[#E1EFE5] bg-[#FAFCFB] flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-[#E1EFE5]" />
                    <div className="space-y-2">
                      <div className="h-4 w-44 rounded-lg bg-[#E1EFE5]" />
                      <div className="h-3 w-64 rounded-md bg-[#EDF4EF]" />
                    </div>
                  </div>
                  <div className="p-6 space-y-6">
                    <div className="space-y-2">
                      <div className="h-3 w-32 rounded bg-[#E8EFEA]" />
                      <div className="h-11 w-full rounded-xl bg-[#EEF4F0]" />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div className="space-y-2">
                        <div className="h-3 w-24 rounded bg-[#E8EFEA]" />
                        <div className="h-11 w-full rounded-xl bg-[#EEF4F0]" />
                      </div>
                      <div className="space-y-2">
                        <div className="h-3 w-24 rounded bg-[#E8EFEA]" />
                        <div className="h-11 w-full rounded-xl bg-[#EEF4F0]" />
                      </div>
                    </div>
                    <div className="h-28 w-full rounded-xl bg-[#EEF4F0]" />
                  </div>
                </div>
              ) : (
                renderStep()
              )}
            </div>

            {/* Form Actions Footer */}
            <div className="border-t border-[#E1EFE5] bg-[#FAFCFB] p-5 sm:px-6 flex items-center justify-between mt-auto">
              <Button
                variant="outline"
                onClick={handleBack}
                disabled={step === 1 || loading}
                className="h-10 rounded-xl px-5 text-[14px] font-medium border-[#E1EFE5] text-[#334155] hover:bg-[#E8F5ED] hover:text-[#009A60] cursor-pointer"
              >
                ← Back
              </Button>
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  onClick={onClose}
                  disabled={loading}
                  className="h-10 rounded-xl px-5 text-[14px] font-medium border-[#E1EFE5] text-[#334155] hover:bg-[#E8F5ED] hover:text-[#009A60] cursor-pointer"
                >
                  Cancel
                </Button>
                {step < STEPS.length ? (
                  <Button
                    onClick={handleNext}
                    className="h-10 bg-[#009A60] hover:bg-[#008754] text-white rounded-xl px-6 text-[14px] font-medium shadow-md shadow-[#009A60]/20 cursor-pointer"
                  >
                    Next Step →
                  </Button>
                ) : (
                  <Button
                    onClick={handleSubmit}
                    disabled={loading}
                    className="h-10 bg-[#009A60] hover:bg-[#008754] text-white rounded-xl px-6 text-[14px] font-medium shadow-md shadow-[#009A60]/20 cursor-pointer"
                  >
                    {loading ? (courseId ? "Saving..." : "Creating...") : (courseId ? "Save Changes" : "Save Golf Course")}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>

        <ActionModal
          isOpen={Boolean(ruleModal)}
          onClose={() => setRuleModal(null)}
          title={ruleModal?.title || ""}
          subtitle={ruleModal?.subtitle}
          iconType={ruleModal?.iconType || "warning"}
          heading={ruleModal?.heading || ""}
          description={ruleModal?.description}
          metrics={ruleModal?.metrics}
          contextNote={ruleModal?.contextNote}
          cancelLabel={ruleModal?.cancelLabel || "Close"}
          actionLabel={ruleModal?.actionLabel}
          hideAction={ruleModal?.hideAction}
          showArrow
          onAction={ruleModal?.onAction}
        />
      </div>
    );
  }

  return (
    <Modal
      isOpen={!!isOpen}
      onClose={onClose}
      title={courseId ? "Edit Golf Course" : "Add Golf Course"}
      className="max-w-4xl"
      footer={
        <div className="flex justify-between w-full">
          <Button variant="outline" onClick={handleBack} disabled={step === 1 || loading}>Back</Button>
          <div className="flex gap-3">
            <Button variant="outline" onClick={onClose} disabled={loading}>Cancel</Button>
            {step < STEPS.length ? (
              <Button onClick={handleNext} className="bg-[#15803D] hover:bg-[#166534] text-white px-6">
                Next Step →
              </Button>
            ) : (
              <Button onClick={handleSubmit} disabled={loading} className="bg-[#15803D] hover:bg-[#166534] text-white px-6">
                {loading ? (courseId ? "Updating..." : "Creating...") : (courseId ? "Update Course" : "Save Golf Course")}
              </Button>
            )}
          </div>
        </div>
      }
    >
      {/* Step indicators */}
      <div className="flex gap-1 border-b border-[#e1efe5] pb-4 mb-6 overflow-x-auto no-scrollbar">
        {STEPS.map((name, i) => {
          const active = step === i + 1;
          const past = step > i + 1;
          return (
            <div key={i} className="flex flex-col items-center flex-1 gap-1 min-w-[70px]">
              <div className={cn(
                "w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-medium transition-all duration-300",
                active ? "bg-[#15803D] text-white shadow-sm ring-4 ring-emerald-50" :
                  past ? "bg-emerald-100 text-openclub-800" :
                    "bg-gray-100 text-gray-400"
              )}>
                {past ? "✓" : i + 1}
              </div>
              <span className={cn(
                "text-[12px] font-medium text-center leading-tight transition-colors",
                active ? "text-[#0F172A]" : "text-[#94A3B8]"
              )}>
                {name}
              </span>
            </div>
          );
        })}
      </div>

      <div className="min-h-[400px]">
        {fetching ? (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div className="rounded-2xl border border-[#e1efe5] bg-white p-6 space-y-6">
              <div className="space-y-2">
                <div className="h-4.5 w-32 bg-gray-100 rounded-lg animate-pulse" />
                <div className="h-12 w-full bg-background/50 rounded-xl border border-[#e1efe5] animate-pulse" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="h-4.5 w-24 bg-gray-100 rounded-lg animate-pulse" />
                  <div className="h-12 w-full bg-background/50 rounded-xl border border-[#e1efe5] animate-pulse" />
                </div>
                <div className="space-y-2">
                  <div className="h-4.5 w-24 bg-gray-100 rounded-lg animate-pulse" />
                  <div className="h-12 w-full bg-background/50 rounded-xl border border-[#e1efe5] animate-pulse" />
                </div>
              </div>
              <div className="space-y-2">
                <div className="h-4.5 w-28 bg-gray-100 rounded-lg animate-pulse" />
                <div className="h-32 w-full bg-background/50 rounded-xl border border-[#e1efe5] animate-pulse" />
              </div>
            </div>
          </div>
        ) : renderStep()}
      </div>
    </Modal>
  );
}
