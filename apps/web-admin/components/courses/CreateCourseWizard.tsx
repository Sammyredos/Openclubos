"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { Modal } from "@/components/ui/modal";
import { ActionModal } from "@/components/ui/action-modal";
import { Button } from "@/components/ui/button";
import { Input, SearchableSelect } from "@/components/ui/input";
import { Country, State } from "country-state-city";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { InformationCircleIcon } from "@heroicons/react/24/solid";
import { ImageIcon, X, Plus, Trash2, Check, Globe, Phone, Mail, Link as LinkIcon, Info, Map as MapIcon, Navigation, Target, Mountain, Flag, Trophy, ArrowLeft, Building2, ShoppingBag, Coffee, Shirt, Users, Car, ChevronRight } from "lucide-react";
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

const STEPS = ["General", "Specifications", "Amenities", "Tee Boxes", "Hole Details", "Branding & Status"];

const COURSE_TYPES = [
  { value: "Parkland", label: "Parkland", desc: "Inland courses with lots of trees and lush fairways." },
  { value: "Links", label: "Links", desc: "Coastal courses with sandy soil, rolling dunes, and few trees." },
  { value: "Desert", label: "Desert", desc: "Courses built in arid regions with natural sand and manicured grass." },
  { value: "Heathland", label: "Heathland", desc: "Inland courses featuring heather, gorse, and sandy soil." },
  { value: "Sandbelt", label: "Sandbelt", desc: "Courses with sandy subsoil and distinctive, deep bunkering." },
];

const AMENITIES = [
  { name: "Driving Range", icon: Target },
  { name: "Practice Green", icon: Flag },
  { name: "Club House", icon: Building2 },
  { name: "Pro Shop", icon: ShoppingBag },
  { name: "Restaurant / Bar", icon: Coffee },
  { name: "Changing Room", icon: Shirt },
  { name: "Caddies Available", icon: Users },
  { name: "Golf Cart", icon: Car },
];

const DEFAULT_FORM = {
  name: "",
  alsoKnownAs: "",
  type: "Parkland",
  country: "NG",
  state: "",
  city: "",
  address: "",
  latitude: "",
  longitude: "",
  holes: 18,
  par: 72,
  yearEstablished: "",
  courseRating: "",
  slopeRating: "",
  phone: "",
  email: "",
  website: "",
  bookingUrl: "",
  amenities: [] as string[],
  coverImage: "",
  galleryImages: [] as string[],
  status: "ACTIVE" as "ACTIVE" | "INACTIVE",
  isFeatured: false,
  teeBoxes: [] as TeeBox[],
  holeDetails: [] as HoleDetail[],
};

type FormData = typeof DEFAULT_FORM;

const Toggle = ({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) => (
  <label className="flex items-center gap-3 cursor-pointer select-none group">
    <div
      onClick={() => onChange(!checked)}
      className={cn("relative w-11 h-6 rounded-full transition-colors flex-shrink-0", checked ? "bg-[#009A60]" : "bg-[#D1DDD6]")}
    >
      <div className={cn("absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all", checked ? "left-6" : "left-1")} />
    </div>
    <span className="text-[14px] font-normal text-[#334155] group-hover:text-[#0F172A]">{label}</span>
  </label>
);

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
  const coverInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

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

  // Auto-calculate Par
  const calculatedPar = useMemo(() => {
    if (!formData.holeDetails.length) return 0;
    return formData.holeDetails.reduce((sum, hole) => sum + (hole.par || 0), 0);
  }, [formData.holeDetails]);

  const countryCode = useMemo(() => {
    const c = Country.getCountryByCode(formData.country);
    return (c?.phonecode || "234").replace(/^\+/, "");
  }, [formData.country]);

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
        type: c.type || "Parkland",
        country: loadedCountry,
        state: loadedState,
        city: loadedCity,
        address: c.address || "",
        latitude: c.latitude?.toString() || "",
        longitude: c.longitude?.toString() || "",
        holes: c.holes || 18,
        par: c.par || 72,
        yearEstablished: c.yearEstablished?.toString() || "",
        courseRating: c.courseRating?.toString() || "",
        slopeRating: c.slopeRating?.toString() || "",
        phone: c.phone || "",
        email: c.email || "",
        website: c.website || "",
        bookingUrl: c.bookingUrl || "",
        amenities: c.amenities || [],
        coverImage: c.coverImage || "",
        galleryImages: c.galleryImages || [],
        status: c.status || "ACTIVE",
        isFeatured: c.isFeatured || false,
        teeBoxes: c.teeBoxes || [],
        holeDetails: (c as any).holeDetails || [],
      });

      // Strip country code from phone if it exists
      if (c.phone) {
        const phoneStr = c.phone;
        const code = Country.getCountryByCode(c.country || "NG")?.phonecode;
        if (code && phoneStr.startsWith(`+${code}`)) {
          setFormData(prev => ({ ...prev, phone: phoneStr.replace(`+${code}`, "") }));
        }
      }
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
      if (!formData.state) return "State is required";
      if (!formData.city.trim()) return formData.country === "NG" ? "LGA is required" : "City is required";
      if (!formData.address.trim()) return "Street address is required";
      
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!formData.email) return "Email is required";
      if (!emailRegex.test(formData.email.trim())) return "Please enter a valid email address";
      
      const phoneRegex = /^\+?[\d\s-]{8,}$/;
      if (!formData.phone) return "Phone number is required";
      if (!phoneRegex.test(formData.phone)) return "Please enter a valid phone number";
    }
    if (s === 2) {
      if (!formData.courseRating) return "Course rating is required";
      if (!formData.slopeRating) return "Slope rating is required";
      if (!formData.latitude) return "Latitude is required";
      if (!formData.longitude) return "Longitude is required";
    }
    if (s === 3) {
      // No validation needed for amenities
    }
    if (s === 4) {
      const colors = formData.teeBoxes.map(t => t.color);
      const uniqueColors = new Set(colors);
      if (colors.length !== uniqueColors.size) {
        return "Tee box colors must be unique. You cannot use the same color for multiple tee boxes.";
      }
      for (const tb of formData.teeBoxes) {
        if (!tb.name.trim()) return "All tee boxes must have a name";
        if (!tb.color) return "All tee boxes must have a color";
      }
    }
    if (s === 6) {
      if (!formData.coverImage.trim()) return "Club Logo is required";
    }
    return null;
  };

  const openStepRuleModal = (targetStep: number): boolean => {
    if (targetStep === 4) {
      const seen = new Set<string>();
      let duplicateColor: string | null = null;
      for (const tb of formData.teeBoxes) {
        if (seen.has(tb.color)) {
          duplicateColor = tb.color;
          break;
        }
        seen.add(tb.color);
      }
      if (duplicateColor) {
        setRuleModal({
          title: "Duplicate Tee Box Color",
          subtitle: `Tee Boxes · ${formData.name.trim() || "Golf Course Setup"}`,
          iconType: "danger",
          heading: "Tee box colors must be unique",
          description: (
            <>
              Multiple tee boxes are currently assigned the{" "}
              <strong className="font-semibold text-[#0F172A]">{duplicateColor}</strong> tee color. Each tee box on a course must use a distinct color.
            </>
          ),
          metrics: [
            { label: "Total Tee Boxes", value: formData.teeBoxes.length },
            { label: "Duplicate Color", value: duplicateColor, highlight: true },
          ],
          contextNote: {
            left: (
              <>
                Required: <strong className="font-semibold text-[#0F172A]">Assign unique colors to all tee boxes</strong>
              </>
            ),
            right: "UNIQUE COLORS",
          },
          cancelLabel: "Fix Tee Colors",
          hideAction: true,
        });
        return true;
      }
    }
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
        phone: formData.phone ? `+${countryCode}${formData.phone.replace(/^\+/, "")}` : "",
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

  const addTeeBox = () => {
    set("teeBoxes", [...formData.teeBoxes, { name: "", color: "White", yardage: 0, rating: 72, slope: 113 }]);
  };

  const updateTeeBox = (index: number, field: keyof TeeBox, value: any) => {
    const newTees = [...formData.teeBoxes];
    newTees[index] = { ...newTees[index], [field]: value };
    set("teeBoxes", newTees);
  };

  const removeTeeBox = (index: number) => {
    set("teeBoxes", formData.teeBoxes.filter((_, i) => i !== index));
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

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, field: "coverImage" | "galleryImages") => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    
    if (field === "coverImage") {
      const file = files[0];
      if (file.size > 2 * 1024 * 1024) {
        const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
        setRuleModal({
          title: "Image File Too Large",
          subtitle: `Branding & Status · ${formData.name.trim() || "Golf Course Setup"}`,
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
        return;
      }
      try {
        const sanitized = await validateAndSanitizeImageFile(file, { maxBytes: 2 * 1024 * 1024 });
        set(field, sanitized);
      } catch (err: unknown) {
        setRuleModal({
          title: "Invalid Image File",
          subtitle: `Branding & Status · ${formData.name.trim() || "Golf Course Setup"}`,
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
    } else {
      let currentImages = [...formData.galleryImages];
      for (const file of files) {
        if (currentImages.length >= 4) break;
        if (file.size > 2 * 1024 * 1024) {
          const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
          setRuleModal({
            title: "Image File Too Large",
            subtitle: `Branding & Status · ${formData.name.trim() || "Golf Course Setup"}`,
            iconType: "warning",
            heading: "Maximum file size exceeded",
            description: (
              <>
                One or more selected gallery images (<strong className="font-semibold text-[#0F172A]">{sizeMb} MB</strong>) exceed the maximum allowed size of{" "}
                <strong className="font-semibold text-[#0F172A]">2 MB</strong> and were skipped.
              </>
            ),
            metrics: [
              { label: "Selected File", value: `${sizeMb} MB` },
              { label: "Maximum Allowed", value: "2.0 MB", highlight: true },
            ],
            contextNote: {
              left: (
                <>
                  Required: <strong className="font-semibold text-[#0F172A]">Each gallery image must be under 2 MB</strong>
                </>
              ),
              right: "MAX 2 MB",
            },
            cancelLabel: "Close",
            hideAction: true,
          });
          continue;
        }
        try {
          const sanitized = await validateAndSanitizeImageFile(file, { maxBytes: 2 * 1024 * 1024 });
          currentImages.push(sanitized);
        } catch (err: unknown) {
          setRuleModal({
            title: "Invalid Image File",
            subtitle: `Branding & Status · ${formData.name.trim() || "Golf Course Setup"}`,
            iconType: "danger",
            heading: "Uploaded file is not a valid image",
            description: (
              <>
                {err instanceof Error
                  ? err.message
                  : "Only genuine JPEG, PNG, and WebP images are permitted. Renamed or corrupted files were skipped."}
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
            cancelLabel: "Close",
            hideAction: true,
          });
        }
      }
      set(field, currentImages);
    }
    e.target.value = "";
  };

  const renderStep = () => {
    switch (step) {
      case 1:
        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            <div className="px-6 py-4 border-b border-[#E1EFE5] bg-[#FAFCFB] flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] flex items-center justify-center text-[#009A60] shrink-0">
                <Globe className="w-4.5 h-4.5" />
              </div>
              <div>
                <h4 className="text-[16px] font-semibold text-[#0F172A]">General Information</h4>
                <p className="text-[14px] font-normal text-[#64748B]">Basic location and contact details</p>
              </div>
            </div>
            <div className="p-5 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <Field label="Course Name" required>
                    <Input value={formData.name} onChange={(e) => set("name", e.target.value)} placeholder="Enter course name" className={req(formData.name)} />
                  </Field>
                  <Field label="Also Known As">
                    <Input value={formData.alsoKnownAs} onChange={(e) => set("alsoKnownAs", e.target.value)} placeholder="e.g. Ikoyi Club 1938" />
                  </Field>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <Field label="Course Type" required>
                    <SearchableSelect value={formData.type} onValueChange={(v) => set("type", v)} options={COURSE_TYPES} />
                    <div className="rounded-xl bg-[#F4FBF7] border border-[#E1EFE5] px-3.5 py-2.5 flex items-center gap-2 mt-2">
                      <InformationCircleIcon className="w-4 h-4 text-[#009A60] shrink-0" />
                      <p className="text-[12px] font-medium text-[#009A60]">
                        {COURSE_TYPES.find(t => t.value === formData.type)?.desc}
                      </p>
                    </div>
                  </Field>
                  <div className="grid grid-cols-2 gap-5">
                    <Field label="Country" required>
                      <SearchableSelect 
                        value={formData.country} 
                        onValueChange={(v) => { set("country", v); set("state", ""); set("city", ""); }} 
                        options={countryOptions} 
                        className={req(formData.country)}
                      />
                    </Field>
                    <Field label="State / Province" required>
                      <SearchableSelect 
                        value={formData.state} 
                        onValueChange={(v) => { set("state", v); set("city", ""); }} 
                        options={stateOptions} 
                        disabled={!formData.country} 
                        className={req(formData.state)}
                      />
                    </Field>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <Field label={formData.country === "NG" ? "LGA" : "City"} required>
                    {formData.country === "NG" ? (
                      <SearchableSelect
                        value={formData.city}
                        onValueChange={(v) => set("city", v)}
                        options={lgaOptions}
                        disabled={!formData.state}
                        placeholder="Select LGA"
                        className={req(formData.city)}
                      />
                    ) : (
                      <Input value={formData.city} onChange={(e) => set("city", e.target.value)} placeholder="Enter city" className={req(formData.city)} />
                    )}
                  </Field>
                  <Field label="Street Address" required>
                    <Input value={formData.address} onChange={(e) => set("address", e.target.value)} placeholder="Enter street address" className={req(formData.address)} />
                  </Field>
                </div>
                <div className="grid grid-cols-2 gap-5">
                  <Field label="Phone Number" required>
                    <div className="flex gap-2">
                      <div className="h-11 px-3 bg-background border border-[#e1efe5] rounded-lg flex items-center justify-center text-[14px] font-normal text-[#64748B] shrink-0 min-w-[60px]">
                        +{countryCode}
                      </div>
                      <div className="relative flex-1">
                        <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <Input 
                          className={cn("pl-10 h-11", req(formData.phone && /^\+?[\d\s-]{8,}$/.test(formData.phone)))} 
                          value={formData.phone} 
                          onChange={(e) => set("phone", e.target.value.replace(/\D/g, ""))} 
                          placeholder="812 345 6789" 
                        />
                      </div>
                    </div>
                  </Field>
                  <Field label="Email" required>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <Input className={cn("pl-10 h-11", req(formData.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)))} value={formData.email} onChange={(e) => set("email", e.target.value.trim())} placeholder="info@club.com" />
                    </div>
                  </Field>
                </div>
              </div>
            </div>
        );
      case 2:
        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            <div className="px-6 py-4 border-b border-[#E1EFE5] bg-[#FAFCFB] flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] flex items-center justify-center text-[#009A60] shrink-0">
                <Target className="w-4.5 h-4.5" />
              </div>
              <div>
                <h4 className="text-[16px] font-semibold text-[#0F172A]">Course Specifications</h4>
                <p className="text-[14px] font-normal text-[#64748B]">Technical ratings and geographic location</p>
              </div>
            </div>
            <div className="p-5 space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="space-y-5">
                    <p className="text-[14px] font-medium text-[#334155]">Technical Specs</p>
                    <div className="grid grid-cols-2 gap-5">
                      <Field label="Course Rating" required>
                        <Input value={formData.courseRating} onChange={(e) => set("courseRating", e.target.value)} placeholder="72.4" className={req(formData.courseRating)} />
                      </Field>
                      <Field label="Slope Rating" required>
                        <Input value={formData.slopeRating} onChange={(e) => set("slopeRating", e.target.value)} placeholder="128" className={req(formData.slopeRating)} />
                      </Field>
                    </div>
                    <Field label="Year Established">
                      <Input type="number" value={formData.yearEstablished} onChange={(e) => set("yearEstablished", e.target.value)} placeholder="e.g. 1938" />
                    </Field>
                    <div className="grid grid-cols-2 gap-5">
                      <Field label="Latitude" required>
                        <div className="relative">
                          <Navigation className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                          <Input className={cn("pl-10", req(formData.latitude))} value={formData.latitude} onChange={(e) => set("latitude", e.target.value)} placeholder="e.g. 7.397° N" />
                        </div>
                      </Field>
                      <Field label="Longitude" required>
                        <div className="relative">
                          <Navigation className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                          <Input className={cn("pl-10", req(formData.longitude))} value={formData.longitude} onChange={(e) => set("longitude", e.target.value)} placeholder="e.g. 3.873° E" />
                        </div>
                      </Field>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <p className="text-[14px] font-medium text-[#334155]">Location Preview</p>
                    <div className="aspect-[4/3] bg-background rounded-2xl border border-[#e1efe5] overflow-hidden relative group shadow-sm">
                      <div className="absolute inset-0 bg-[#f8fafc] flex items-center justify-center">
                        <div className="absolute inset-0 opacity-[0.03] bg-[radial-gradient(#15803D_1px,transparent_1px)] [background-size:20px_20px]" />
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className="w-[80%] h-[80%] border border-emerald-100/50 rounded-full animate-pulse flex items-center justify-center">
                            <div className="w-[60%] h-[60%] border border-emerald-100/30 rounded-full flex items-center justify-center">
                              <div className="w-[40%] h-[40%] border border-emerald-100/20 rounded-full" />
                            </div>
                          </div>
                        </div>
                        
                        {formData.latitude && formData.longitude ? (
                          <div className="relative z-10 flex flex-col items-center animate-in zoom-in duration-500">
                            <div className="bg-white/90 backdrop-blur-md px-5 py-3 rounded-2xl shadow-2xl border border-emerald-100 flex flex-col items-center gap-2">
                              <div className="w-10 h-10 rounded-full bg-openclub-700 flex items-center justify-center text-white shadow-lg shadow-emerald-200">
                                <Target className="w-6 h-6" />
                              </div>
                              <div className="text-center">
                                <p className="text-[14px] font-medium text-[#0F172A] leading-tight">{formData.name || "Course Location"}</p>
                                <div className="flex items-center justify-center gap-2 mt-1">
                                  <span className="text-[10px] font-semibold text-openclub-800 px-1.5 py-0.5 bg-emerald-50 rounded-md">LAT: {formData.latitude}</span>
                                  <span className="text-[10px] font-semibold text-blue-600 px-1.5 py-0.5 bg-blue-50 rounded-md">LNG: {formData.longitude}</span>
                                </div>
                              </div>
                            </div>
                            <div className="w-4 h-4 bg-white/90 rotate-45 -mt-2 shadow-lg border-b border-r border-emerald-100" />
                            
                            <div className="mt-8 flex items-center gap-3">
                              <div className="flex -space-x-2">
                                {[1,2,3].map(i => (
                                  <div key={i} className="w-6 h-6 rounded-full bg-emerald-100 border-2 border-white flex items-center justify-center">
                                    <Mountain className="w-3 h-3 text-openclub-800" />
                                  </div>
                                ))}
                              </div>
                              <span className="text-[12px] font-normal text-[#94A3B8]">Position Verified</span>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center gap-3 text-[#94A3B8] animate-pulse">
                            <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center border-2 border-dashed border-[#e1efe5]">
                              <MapIcon className="w-8 h-8 opacity-20" />
                            </div>
                            <span className="text-[12px] font-normal">Waiting for coordinates...</span>
                          </div>
                        )}
                      </div>
                      
                      <div className="absolute bottom-4 left-4 right-4">
                        <div className="bg-white/80 backdrop-blur px-3 py-2 rounded-xl border border-white/50 shadow-sm flex items-center justify-between">
                           <div className="flex items-center gap-2">
                              <div className="w-2 h-2 rounded-full bg-openclub-700 animate-ping" />
                              <span className="text-[11px] font-medium text-[#64748B] uppercase tracking-[0.14em]">Live System</span>
                           </div>
                           <Globe className="w-3.5 h-3.5 text-gray-400" />
                        </div>
                      </div>
                    </div>
                    <p className="text-[12px] font-normal text-[#94A3B8] text-center flex items-center justify-center gap-2">
                      <Globe className="w-3.5 h-3.5 text-gray-400" />
                      Satellite confirmation pending coordinate validation.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-5">
                  <Field label="Website">
                    <Input value={formData.website} onChange={(e) => set("website", e.target.value)} placeholder="https://..." />
                  </Field>
                  <Field label="Booking / Reservations URL">
                    <Input value={formData.bookingUrl} onChange={(e) => set("bookingUrl", e.target.value)} placeholder="https://..." />
                  </Field>
                </div>
              </div>
            </div>
        );
      case 3:
        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            <div className="px-6 py-4 border-b border-[#E1EFE5] bg-[#FAFCFB] flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] flex items-center justify-center text-[#009A60] shrink-0">
                <Mountain className="w-4.5 h-4.5" />
              </div>
              <div>
                <h4 className="text-[16px] font-semibold text-[#0F172A]">Facilities & Amenities</h4>
                <p className="text-[14px] font-normal text-[#64748B]">What services are available at the course</p>
              </div>
            </div>
            <div className="p-5">
              <p className="text-[14px] font-medium text-[#334155] mb-4">Select Available Amenities</p>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {AMENITIES.map(({ name: a, icon: Icon }) => (
                    <div 
                      key={a}
                      onClick={() => toggleAmenity(a)}
                      className={cn(
                        "flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer",
                        formData.amenities.includes(a) 
                          ? "border-emerald-400 bg-emerald-50 text-emerald-700 shadow-sm" 
                          : "border-[#e1efe5] hover:border-gray-300 text-gray-600 bg-background/50"
                      )}
                    >
                      <div className={cn(
                        "w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors",
                        formData.amenities.includes(a) ? "bg-openclub-700 text-white shadow-sm" : "bg-white border border-[#e1efe5] text-gray-400 group-hover:text-gray-600"
                      )}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-[14px] font-normal flex-1">{a}</span>
                      <div className={cn(
                        "w-5 h-5 rounded-full border flex items-center justify-center flex-shrink-0 transition-colors",
                        formData.amenities.includes(a) ? "bg-openclub-700 border-openclub-700 text-white" : "border-gray-300 bg-white"
                      )}>
                        {formData.amenities.includes(a) && <Check className="w-3.5 h-3.5" />}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-8 border-t border-[#e1efe5] pt-6">
                  <p className="text-[16px] font-semibold text-[#0F172A] mb-1">Additional Amenities</p>
                  <p className="text-[14px] font-normal text-[#64748B] mb-4">Add any other amenities not listed above (e.g. Swimming Pool, Tennis Court)</p>
                  <div className="flex items-center gap-2 mb-4">
                    <Input 
                      placeholder="Type custom amenity and press Enter..." 
                      value={customAmenityInput}
                      onChange={(e) => setCustomAmenityInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          const trimmed = customAmenityInput.trim();
                          if (trimmed && !formData.amenities.includes(trimmed)) {
                            setFormData(prev => ({ ...prev, amenities: [...prev.amenities, trimmed] }));
                            setCustomAmenityInput("");
                          }
                        }
                      }}
                    />
                    <Button 
                      type="button" 
                      onClick={() => {
                        const trimmed = customAmenityInput.trim();
                        if (trimmed && !formData.amenities.includes(trimmed)) {
                          setFormData(prev => ({ ...prev, amenities: [...prev.amenities, trimmed] }));
                          setCustomAmenityInput("");
                        }
                      }} 
                      className="bg-gray-900 hover:bg-black text-white px-5 h-11 rounded-xl shadow-sm text-[14px] font-medium"
                    >
                      Add
                    </Button>
                  </div>
                  
                  {formData.amenities.filter(a => !AMENITIES.some(am => am.name === a)).length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {formData.amenities.filter(a => !AMENITIES.some(am => am.name === a)).map(a => (
                        <div key={a} className="flex items-center gap-2 bg-gray-100 border border-gray-200 text-gray-700 px-3 py-1.5 rounded-full text-[12px] font-medium shadow-sm transition-all hover:bg-gray-200">
                          {a}
                          <button type="button" onClick={() => toggleAmenity(a)} className="text-gray-400 hover:text-red-500 transition-colors focus:outline-none">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
        );
      case 4:
        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            <div className="px-6 py-4 border-b border-[#E1EFE5] bg-[#FAFCFB] flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] flex items-center justify-center text-[#009A60] shrink-0">
                <Flag className="w-4.5 h-4.5" />
              </div>
              <div>
                <h4 className="text-[16px] font-semibold text-[#0F172A]">Tee Boxes</h4>
                <p className="text-[14px] font-normal text-[#64748B]">Configure different tee color levels</p>
              </div>
            </div>
            <div className="p-5 space-y-5">
              <div className="flex items-center justify-between mb-2">
                  <p className="text-[14px] font-medium text-[#334155]">Course Tee Boxes</p>
                  <Button type="button" variant="outline" size="sm" onClick={addTeeBox} className="h-8 text-[14px] font-medium text-openclub-800 border-emerald-200 hover:bg-emerald-50 px-3">
                    <Plus className="w-3.5 h-3.5 mr-1.5" /> Add Tee
                  </Button>
                </div>
                
                {formData.teeBoxes.length === 0 ? (
                  <div className="text-center py-10 bg-background/50 rounded-xl border border-dashed border-[#e1efe5]">
                    <p className="text-[#94A3B8] text-[14px] font-normal">No tee boxes added yet.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {formData.teeBoxes.map((tb, i) => (
                      <div key={i} className="p-4 rounded-xl border border-[#e1efe5] bg-white shadow-sm space-y-4 relative">
                        <button onClick={() => removeTeeBox(i)} className="absolute top-4 right-4 text-gray-300 hover:text-red-500 transition-colors">
                          <Trash2 className="w-4 h-4" />
                        </button>
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 pr-8">
                          <Field label="Tee Name">
                            <Input className="h-9" value={tb.name} onChange={(e) => updateTeeBox(i, "name", e.target.value)} placeholder="e.g. Pro" />
                          </Field>
                          <Field label="Color">
                            <SearchableSelect value={tb.color} onValueChange={(v) => updateTeeBox(i, "color", v)} options={[
                              {value: "Black", label: "⚫ Black"}, {value: "Blue", label: "🔵 Blue"}, {value: "White", label: "⚪ White"},
                              {value: "Red", label: "🔴 Red"}, {value: "Yellow", label: "🟡 Yellow"}, {value: "Gold", label: "🟡 Gold"},
                            ]} />
                          </Field>
                          <Field label="Yardage">
                            <Input type="number" className="h-9" value={tb.yardage} onChange={(e) => updateTeeBox(i, "yardage", parseInt(e.target.value))} />
                          </Field>
                          <Field label="Rating">
                            <Input type="number" className="h-9" value={tb.rating} onChange={(e) => updateTeeBox(i, "rating", parseFloat(e.target.value))} />
                          </Field>
                          <Field label="Slope">
                            <Input type="number" className="h-9" value={tb.slope} onChange={(e) => updateTeeBox(i, "slope", parseInt(e.target.value))} />
                          </Field>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
        );
      case 5:
        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            <div className="px-6 py-4 border-b border-[#E1EFE5] bg-[#FAFCFB] flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] flex items-center justify-center text-[#009A60] shrink-0">
                <Trophy className="w-4.5 h-4.5" />
              </div>
              <div>
                <h4 className="text-[16px] font-semibold text-[#0F172A]">Hole-by-Hole Details</h4>
                <p className="text-[14px] font-normal text-[#64748B]">Configure par and handicap index for each hole</p>
              </div>
            </div>
            <div className="p-5 space-y-6">
              <div className="bg-[#f4fdf8] p-6 rounded-2xl border border-[#e1efe5] space-y-4">
                  <p className="text-[14px] font-medium text-[#0F172A] text-center">How many holes does this course have?</p>
                  <div className="flex flex-wrap justify-center gap-3">
                    {[6, 9, 12, 18, 27, 36].map((count) => (
                      <button
                        key={count}
                        onClick={() => set("holes", count)}
                        className={cn(
                          "px-6 py-2.5 rounded-xl border text-[14px] transition-all",
                          formData.holes === count 
                            ? "border-openclub-700 border-2 bg-white text-openclub-700 font-semibold" 
                            : "border-[#e1efe5] bg-white text-[#64748B] hover:border-gray-300 font-normal"
                        )}
                      >
                        {count} Holes
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between mb-2">
                  <p className="text-[14px] font-medium text-[#334155]">Per-Hole Configuration</p>
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-1.5 text-[12px] font-semibold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100">
                      <Target className="w-3.5 h-3.5" />
                      {formData.holes} Holes
                    </div>
                    <div className="flex items-center gap-1.5 text-[12px] font-semibold text-blue-600 bg-blue-50 px-3 py-1 rounded-full border border-blue-100">
                      <InformationCircleIcon className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      Total Par: {calculatedPar}
                    </div>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                  {formData.holeDetails.map((h, i) => (
                    <div key={i} className="p-3 rounded-xl border border-[#efefef] bg-white shadow-sm space-y-3 relative group hover:border-emerald-200 transition-colors">
                      <div className="flex items-center justify-between">
                        <span className="text-[12px] font-semibold text-white bg-slate-800 w-6 h-6 rounded-full flex items-center justify-center">
                          {h.number}
                        </span>
                      </div>
                      <div className="space-y-2">
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em]">Par</label>
                          <Input 
                            type="number" 
                            className="h-8 text-[14px] px-2" 
                            value={h.par} 
                            min={3} max={5}
                            onChange={(e) => updateHoleDetail(i, "par", parseInt(e.target.value))} 
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em]">INDEX</label>
                          <Input 
                            type="number" 
                            className="h-8 text-[14px] px-2" 
                            value={h.index} 
                            onChange={(e) => updateHoleDetail(i, "index", parseInt(e.target.value))} 
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em]">DIST (M)</label>
                          <Input 
                            type="number" 
                            className="h-8 text-[14px] px-2" 
                            value={h.distance} 
                            onChange={(e) => updateHoleDetail(i, "distance", parseInt(e.target.value))} 
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
        );
      case 6:
        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            <div className="px-6 py-4 border-b border-[#E1EFE5] bg-[#FAFCFB] flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] flex items-center justify-center text-[#009A60] shrink-0">
                <ImageIcon className="w-4.5 h-4.5" />
              </div>
              <div>
                <h4 className="text-[16px] font-semibold text-[#0F172A]">Branding & Status</h4>
                <p className="text-[14px] font-normal text-[#64748B]">Upload images and set course visibility</p>
              </div>
            </div>
            <div className="p-5 space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <p className="text-[14px] font-medium text-[#334155]">Course Branding</p>
                    <Field label="Club Logo" required error={showValidation && !formData.coverImage.trim() ? "Club Logo is required" : undefined}>
                      <div 
                        className={cn(
                          "aspect-square w-40 mx-auto border-2 border-dashed rounded-full flex flex-col items-center justify-center gap-2 cursor-pointer transition-all hover:bg-emerald-50/30 overflow-hidden relative group",
                          formData.coverImage ? "border-emerald-200" : (showValidation ? "!border-red-500" : "border-[#e1efe5] hover:border-emerald-400")
                        )}
                      >
                        {formData.coverImage ? (
                          <>
                            <img src={formData.coverImage} className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                               <button onClick={() => coverInputRef.current?.click()} className="p-2 bg-white rounded-full text-openclub-800 shadow-lg hover:scale-110 transition-transform">
                                  <ImageIcon className="w-5 h-5" />
                               </button>
                               <button onClick={() => set("coverImage", "")} className="p-2 bg-white rounded-full text-red-500 shadow-lg hover:scale-110 transition-transform">
                                  <Trash2 className="w-5 h-5" />
                               </button>
                            </div>
                          </>
                        ) : (
                          <div onClick={() => coverInputRef.current?.click()} className="flex flex-col items-center gap-2 w-full h-full justify-center">
                            <div className="w-12 h-12 rounded-full bg-background flex items-center justify-center group-hover:bg-emerald-50 transition-colors">
                              <ImageIcon className="w-6 h-6 text-gray-300 group-hover:text-openclub-700 transition-colors" />
                            </div>
                            <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em]">Upload Logo</span>
                          </div>
                        )}
                        <input ref={coverInputRef} type="file" className="hidden" accept="image/*" onChange={(e) => handleImageUpload(e, "coverImage")} />
                      </div>
                    </Field>

                    <div className="space-y-2">
                      <Label className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">Gallery (Max 4)</Label>
                      <div className="grid grid-cols-4 gap-2">
                        {Array.from({ length: 4 }).map((_, i) => {
                          const img = formData.galleryImages[i];
                          if (img) {
                            return (
                              <div key={i} className="aspect-square rounded-lg overflow-hidden relative group border border-[#e1efe5]">
                                <img src={img} className="w-full h-full object-cover" />
                                <button 
                                  onClick={() => set("galleryImages", formData.galleryImages.filter((_, idx) => idx !== i))}
                                  className="absolute top-1 right-1 p-1 bg-white/90 backdrop-blur rounded-full opacity-0 group-hover:opacity-100 transition-opacity text-red-500"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            );
                          }
                          return (
                            <div 
                              key={i}
                              onClick={() => galleryInputRef.current?.click()}
                              className="aspect-square border border-dashed border-gray-300 rounded-lg flex items-center justify-center cursor-pointer hover:bg-background transition-colors"
                            >
                              <Plus className="w-4 h-4 text-gray-400" />
                            </div>
                          );
                        })}
                      </div>
                      <input ref={galleryInputRef} type="file" className="hidden" accept="image/*" multiple onChange={(e) => handleImageUpload(e, "galleryImages")} />
                    </div>
                  </div>

                  <div className="space-y-4">
                    <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">Course Status</p>
                    <div className="space-y-3">
                      <div
                        className={cn(
                          "rounded-2xl border px-5 py-4 cursor-pointer transition-all bg-white flex items-center justify-between gap-4",
                          formData.status === "ACTIVE"
                            ? "border-[#009A60] bg-[#F4FDF8]"
                            : "border-[#E1EFE5] hover:border-[#D1E5D8]"
                        )}
                        onClick={() => set("status", formData.status === "ACTIVE" ? "INACTIVE" : "ACTIVE")}
                      >
                        <div>
                          <p className="text-[14px] font-semibold text-[#0F172A]">Course is active</p>
                          <p className="text-[13px] font-normal text-[#64748B] leading-snug mt-0.5">
                            Allow organizers to select this course for new tournaments.
                          </p>
                        </div>
                        <div
                          className={cn(
                            "relative w-11 h-6 rounded-full transition-colors flex-shrink-0",
                            formData.status === "ACTIVE" ? "bg-[#009A60]" : "bg-[#D1DDD6]"
                          )}
                        >
                          <div
                            className={cn(
                              "absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all",
                              formData.status === "ACTIVE" ? "left-6" : "left-1"
                            )}
                          />
                        </div>
                      </div>

                      <div
                        className={cn(
                          "rounded-2xl border px-5 py-4 cursor-pointer transition-all bg-white flex items-center justify-between gap-4",
                          formData.isFeatured
                            ? "border-[#009A60] bg-[#F4FDF8]"
                            : "border-[#E1EFE5] hover:border-[#D1E5D8]"
                        )}
                        onClick={() => set("isFeatured", !formData.isFeatured)}
                      >
                        <div>
                          <p className="text-[14px] font-semibold text-[#0F172A]">Feature this course</p>
                          <p className="text-[13px] font-normal text-[#64748B] leading-snug mt-0.5">
                            Highlight this golf course in featured course listings.
                          </p>
                        </div>
                        <div
                          className={cn(
                            "relative w-11 h-6 rounded-full transition-colors flex-shrink-0",
                            formData.isFeatured ? "bg-[#009A60]" : "bg-[#D1DDD6]"
                          )}
                        >
                          <div
                            className={cn(
                              "absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all",
                              formData.isFeatured ? "left-6" : "left-1"
                            )}
                          />
                        </div>
                      </div>
                    </div>
                    <div className="mt-6 p-4 rounded-xl bg-blue-50 border border-blue-100 text-[14px] font-normal text-blue-700">
                      <strong className="font-semibold">Status Info:</strong> Inactive courses will not be available for new tournaments but existing tournaments will be preserved.
                    </div>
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
