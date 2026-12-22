"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { Modal } from "@/components/ui/modal";
import { ActionModal } from "@/components/ui/action-modal";
import { Button } from "@/components/ui/button";
import { Input, SearchableSelect } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { InformationCircleIcon } from "@heroicons/react/24/solid";
import {
  Upload, Shield, Check, X, Trophy, Calendar, ChevronDown, ChevronRight, Phone, MapPin, Mail, User, ShieldCheck, AlertCircle, Building2, CheckCircle2, Settings, Target, Info, Eye, ArrowLeft
} from "lucide-react";
import { createMember, updateMember, getMember } from "@/lib/api/members";
import { toast } from "sonner";
import { getClubs, Club } from "@/lib/api/clubs";
import { DatePicker } from "@/components/ui/date-picker";
import { Country, State, City } from "country-state-city";
import { getNigerianStates, getNigerianLGAs } from "@/lib/nigerian-states-lgas";
import { validateAndSanitizeImageFile } from "@/lib/image-security";

interface WizardProps {
  isOpen?: boolean;
  onClose: () => void;
  onSuccess: () => void;
  editingUser?: any;
  userId?: string | null;
  isPageMode?: boolean;
}

const CREATE_STEPS = ["Basic Information", "Role & Permissions", "Organization", "Review & Confirm"];
const PLAYER_EDIT_STEPS = ["Personal Identity", "Demographics & Location", "Golf & Club Profile", "Review & Save"];
const ORGANIZER_EDIT_STEPS = ["Contact Person", "Organization Identity", "Location & Socials", "Review & Save"];

const AVAILABLE_ROLES = [
  { id: "PLAYER", label: "Player", desc: "Register for tournaments, view leaderboards.", icon: User, color: "text-openclub-800", bg: "bg-emerald-50" },
  { id: "CLUB_ADMIN", label: "Organizer Admin", desc: "Manage tournaments, registrations and event settings.", icon: Building2, color: "text-blue-600", bg: "bg-blue-50" },
  { id: "MARKER", label: "Marker", desc: "Enter scores, manage results and scorecards.", icon: Trophy, color: "text-amber-600", bg: "bg-amber-50" },
  { id: "VIEWER", label: "Viewer", desc: "Read-only access to tournaments and reports.", icon: Eye, color: "text-indigo-600", bg: "bg-indigo-50" },
  { id: "SUPER_ADMIN", label: "Super Admin", desc: "Unrestricted platform access and all admin rights.", icon: Shield, color: "text-rose-600", bg: "bg-rose-50" },
];

// Permission matrix per role: [view, create, edit, delete, export]
const ROLE_PERMISSIONS: Record<string, Record<string, boolean[]>> = {
  PLAYER: {
    "User Management": [false, false, false, false, false],
    "Tournament Management": [true, false, false, false, false],
    "Registration Mgmt": [true, true, false, false, false],
    "Scoring & Boards": [true, false, false, false, false],
    "Payments & Payouts": [false, false, false, false, false],
    "Reports & Analytics": [false, false, false, false, false],
    "Golf Courses": [true, false, false, false, false],
    "Platform Settings": [false, false, false, false, false],
  },
  MARKER: {
    "User Management": [false, false, false, false, false],
    "Tournament Management": [true, false, false, false, false],
    "Registration Mgmt": [true, false, false, false, false],
    "Scoring & Boards": [true, true, true, false, true],
    "Payments & Payouts": [false, false, false, false, false],
    "Reports & Analytics": [true, false, false, false, true],
    "Golf Courses": [true, false, false, false, false],
    "Platform Settings": [false, false, false, false, false],
  },
  VIEWER: {
    "User Management": [true, false, false, false, false],
    "Tournament Management": [true, false, false, false, false],
    "Registration Mgmt": [true, false, false, false, false],
    "Scoring & Boards": [true, false, false, false, false],
    "Payments & Payouts": [true, false, false, false, false],
    "Reports & Analytics": [true, false, false, false, true],
    "Golf Courses": [true, false, false, false, false],
    "Platform Settings": [true, false, false, false, false],
  },
  CLUB_ADMIN: {
    "User Management": [true, true, true, false, false],
    "Tournament Management": [true, true, true, true, true],
    "Registration Mgmt": [true, true, true, true, true],
    "Scoring & Boards": [true, true, true, false, true],
    "Payments & Payouts": [true, true, true, false, true],
    "Reports & Analytics": [true, false, false, false, true],
    "Golf Courses": [true, true, true, true, false],
    "Platform Settings": [false, false, false, false, false],
  },
  SUPER_ADMIN: {
    "User Management": [true, true, true, true, true],
    "Tournament Management": [true, true, true, true, true],
    "Registration Mgmt": [true, true, true, true, true],
    "Scoring & Boards": [true, true, true, true, true],
    "Payments & Payouts": [true, true, true, true, true],
    "Reports & Analytics": [true, true, true, true, true],
    "Golf Courses": [true, true, true, true, true],
    "Platform Settings": [true, true, true, true, true],
  },
};

const PERMISSIONS_LIST = [
  { id: "User Management", label: "User Management", desc: "Manage users, roles and access control.", icon: User },
  { id: "Tournament Management", label: "Tournament Mgmt", desc: "Create and manage tournaments and events.", icon: Trophy },
  { id: "Registration Mgmt", label: "Registration Mgmt", desc: "Manage registrations and participants.", icon: Calendar },
  { id: "Scoring & Boards", label: "Scoring & Boards", desc: "Enter scores and manage leaderboards.", icon: Target },
  { id: "Payments & Payouts", label: "Payments & Payouts", desc: "Manage payments and bank payouts.", icon: Building2 },
  { id: "Reports & Analytics", label: "Reports & Analytics", desc: "View and export platform reports.", icon: AlertCircle },
  { id: "Golf Courses", label: "Golf Courses", desc: "Manage golf courses and tee boxes.", icon: MapPin },
  { id: "Platform Settings", label: "Platform Settings", desc: "Configure platform settings and preferences.", icon: Settings },
];

const PERMISSION_ACTIONS = ["View", "Create", "Edit", "Delete", "Export"];

// Merge permissions from all active roles
function mergeRolePermissions(roles: string[]): Record<string, Record<string, boolean>> {
  const merged: Record<string, Record<string, boolean>> = {};
  PERMISSIONS_LIST.forEach(perm => {
    const actionMap: Record<string, boolean> = {};
    PERMISSION_ACTIONS.forEach((action, idx) => {
      // Grant if ANY selected role grants this permission
      actionMap[action.toLowerCase()] = roles.some(role => ROLE_PERMISSIONS[role]?.[perm.id]?.[idx] === true);
    });
    merged[perm.id] = actionMap;
  });
  return merged;
}

const DEFAULT_FORM = {
  firstName: "",
  middleName: "",
  surname: "",
  email: "",
  phone: "",
  dob: "",
  gender: "",
  country: "NG",
  state: "",
  city: "",
  address: "",
  roles: ["PLAYER"] as string[],
  permissions: mergeRolePermissions(["PLAYER"]),
  clubId: "",
  homeClubName: "",
  handicap: "20",
  classification: "AMATEUR" as "BEGINNER" | "AMATEUR" | "PROFESSIONAL",
  isVerifiedPro: false,
  proTourId: "",
  proBio: "",
  proExperienceYears: "",
  proSpecialties: [] as string[],
  profileImage: "",
  status: "ACTIVE" as "ACTIVE" | "SUSPENDED" | "EXPIRED",
};

type FormData = typeof DEFAULT_FORM;

async function compressImage(file: File, targetKB = 50): Promise<string> {
  return validateAndSanitizeImageFile(file, {
    maxBytes: 5 * 1024 * 1024,
    maxDimension: 400,
    targetKB,
  });
}

const Field = ({ label, required, children, error, optional }: { label: string; required?: boolean; children: React.ReactNode; error?: string; optional?: boolean }) => (
  <div className="space-y-1.5">
    <Label className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
      {label}
      {required && <span className="text-red-500 ml-0.5">*</span>}
      {optional && <span className="text-[#94A3B8] font-normal ml-1 normal-case tracking-normal">(Optional)</span>}
    </Label>
    {children}
    {error && <p className="text-[12px] text-rose-500 font-medium">{error}</p>}
  </div>
);

export function CreateUserWizard({ isOpen, onClose, onSuccess, editingUser: propEditingUser, userId, isPageMode }: WizardProps) {
  const [step, setStep] = useState(1);
  const [editingUser, setEditingUser] = useState<any>(propEditingUser || null);
  const [fetching, setFetching] = useState(Boolean(userId && !propEditingUser));
  const [formData, setFormData] = useState<FormData>(DEFAULT_FORM);
  const [loading, setLoading] = useState(false);
  const [showValidation, setShowValidation] = useState(false);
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
  const [orgProfile, setOrgProfile] = useState({
    name: "",
    type: "Golf Club",
    customType: "",
    website: "",
    phone: "",
    countryCode: "234",
    logo: "",
    address: "",
    contactName: "",
    contactEmail: "",
    about: "",
    facebook: "",
    instagram: "",
    country: "NG",
    state: "",
    city: "",
  });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const orgLogoInputRef = useRef<HTMLInputElement>(null);
  const [playerClubOptions, setPlayerClubOptions] = useState<{ value: string; label: string }[]>([]);

  const normalizeDobToYmd = (raw?: string | null): string => {
    if (!raw) return "";
    const trimmed = String(raw).trim();
    if (!trimmed) return "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) return trimmed.slice(0, 10);
    const slashParts = trimmed.split("/").map((p) => p.trim());
    if (slashParts.length === 3) {
      const [a, b, c] = slashParts.map((n) => parseInt(n, 10));
      if (c > 1900 && a >= 1 && b >= 1) {
        const month = a > 12 ? b : a;
        const day = a > 12 ? a : b;
        if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
          return `${String(c).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        }
      }
    }
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
    return "";
  };

  useEffect(() => {
    if (!isOpen && !isPageMode) return;
    let active = true;
    const loadAllClubsAndCourses = async () => {
      try {
        const [clubsRes, coursesRes] = await Promise.all([
          getClubs().catch(() => [] as Club[]),
          fetch("/api/courses/public")
            .then((r) => (r.ok ? r.json() : []))
            .catch(() => []),
        ]);
        const nameSet = new Map<string, string>();
        const addName = (raw?: string | null) => {
          const clean = (raw || "").trim();
          if (!clean) return;
          const key = clean.toLowerCase();
          if (!nameSet.has(key)) nameSet.set(key, clean);
        };
        if (Array.isArray(clubsRes)) {
          clubsRes.forEach((c: any) => addName(c?.name));
        }
        const courseList = Array.isArray(coursesRes) ? coursesRes : coursesRes?.items || [];
        courseList.forEach((c: any) => addName(c?.name));

        const sorted = Array.from(nameSet.values())
          .sort((a, b) => a.localeCompare(b))
          .map((name) => ({ value: name, label: name }));

        if (active) {
          setPlayerClubOptions(sorted);
        }
      } catch {
        // Keep existing options
      }
    };
    loadAllClubsAndCourses();
    return () => {
      active = false;
    };
  }, [isOpen, isPageMode]);

  const initialEditSnapshotRef = useRef<Record<string, any> | null>(null);

  useEffect(() => {
    if (propEditingUser) {
      setEditingUser(propEditingUser);
    }
  }, [propEditingUser]);

  useEffect(() => {
    if (userId && (isOpen || isPageMode)) {
      const loadUser = async () => {
        setFetching(true);
        try {
          const u = await getMember(userId);
          setEditingUser(u);
        } catch (err: any) {
          toast.error(err.message || "Failed to load user details");
        } finally {
          setFetching(false);
        }
      };
      loadUser();
    } else if (!userId) {
      setEditingUser(propEditingUser || null);
    }
  }, [userId, isOpen, isPageMode, propEditingUser]);

  useEffect(() => {
    if (isOpen || isPageMode) {
      setStep(1);
      setShowValidation(false);
      if (editingUser) {
        let phoneStr = editingUser.phone || "";
        if (phoneStr.startsWith("+234")) {
          phoneStr = phoneStr.slice(4);
        } else if (phoneStr.startsWith("+")) {
          phoneStr = phoneStr.replace(/^\+\d+/, "");
        }

        const lastParts = (editingUser.lastName || "").split(/\s+/).filter(Boolean);
        const firstParts = (editingUser.firstName || "").split(/\s+/).filter(Boolean);

        let first = firstParts[0] || "";
        let mid = "";
        let sur = "";

        if (lastParts.length > 1) {
          mid = lastParts.slice(0, lastParts.length - 1).join(" ");
          sur = lastParts[lastParts.length - 1] || "";
        } else if (firstParts.length > 1) {
          first = firstParts[0] || "";
          mid = firstParts.slice(1).join(" ");
          sur = lastParts[0] || "";
        } else {
          first = firstParts[0] || "";
          sur = lastParts[0] || "";
        }

        const initialFormState = {
          firstName: first,
          middleName: mid,
          surname: sur,
          email: editingUser.email || "",
          phone: phoneStr,
          dob: normalizeDobToYmd(editingUser.dob),
          gender: editingUser.gender || "MALE",
          country: editingUser.country || "NG",
          state: editingUser.state || "",
          city: editingUser.city || "",
          address: editingUser.address || "",
          roles: [editingUser.role],
          permissions: editingUser.permissions || mergeRolePermissions([editingUser.role]),
          clubId: editingUser.clubId || "",
          homeClubName: editingUser.club?.name || "",
          handicap: editingUser.handicap !== undefined && editingUser.handicap !== null ? String(editingUser.handicap) : "20",
          classification: ((editingUser.isPro || editingUser.classification === "PROFESSIONAL")
            ? "PROFESSIONAL"
            : editingUser.classification === "BEGINNER"
              ? "BEGINNER"
              : "AMATEUR") as "PROFESSIONAL" | "AMATEUR" | "BEGINNER",
          proTourId: editingUser.proTourId || "",
          isVerifiedPro: Boolean((editingUser as any).isVerifiedPro),
          proBio: (editingUser as any).proBio || "",
          proExperienceYears:
            (editingUser as any).proExperienceYears != null
              ? String((editingUser as any).proExperienceYears)
              : "",
          proSpecialties: Array.isArray((editingUser as any).proSpecialties)
            ? (editingUser as any).proSpecialties
            : [],
          profileImage: editingUser.profilePhoto && !editingUser.profilePhoto.includes("ui-avatars.com") ? editingUser.profilePhoto : "",
          status: editingUser.status || "ACTIVE",
        };
        setFormData(initialFormState);

        const initialOrgState = {
          name: editingUser.club?.name || "",
          type: editingUser.club?.type || "Golf Club",
          customType: editingUser.club?.type === "Other" ? editingUser.club?.type : "",
          website: editingUser.club?.website || "",
          phone: editingUser.club?.phone || "",
          countryCode: "234",
          logo: editingUser.club?.logo || "",
          address: editingUser.club?.address || "",
          contactName: `${first} ${mid} ${sur}`.replace(/\s+/g, ' ').trim(),
          contactEmail: editingUser.email || "",
          about: editingUser.club?.about || "",
          facebook: editingUser.club?.facebook || "",
          instagram: editingUser.club?.instagram || "",
          country: editingUser.club?.country || "NG",
          state: editingUser.club?.state || "",
          city: editingUser.club?.city || "",
        };
        setOrgProfile(initialOrgState);

        // Snapshot initial normalized payload so PATCH sends ONLY fields the admin actually modified
        const initIsOrg = initialFormState.roles.includes("CLUB_ADMIN") || initialFormState.roles.includes("MARKER");
        const initIsPlayer = initialFormState.roles.includes("PLAYER");
        const initIsPro = initIsPlayer && initialFormState.classification === "PROFESSIONAL";
        initialEditSnapshotRef.current = {
          firstName: initialFormState.firstName.trim(),
          lastName: `${initialFormState.middleName.trim()} ${initialFormState.surname.trim()}`.replace(/\s+/g, " ").trim(),
          email: initialFormState.email.trim().toLowerCase(),
          phone: initialFormState.phone ? `+${countryCode}${initialFormState.phone.replace(/\D/g, "")}` : undefined,
          role: initialFormState.roles.includes("SUPER_ADMIN")
            ? "SUPER_ADMIN"
            : initialFormState.roles.includes("CLUB_ADMIN")
              ? "CLUB_ADMIN"
              : initialFormState.roles.includes("MARKER")
                ? "MARKER"
                : "PLAYER",
          status: initialFormState.status,
          profilePhoto: initialFormState.profileImage && !initialFormState.profileImage.includes("ui-avatars.com")
            ? initialFormState.profileImage
            : null,
          handicap: initIsPlayer ? parseFloat(initialFormState.handicap) : undefined,
          classification: initIsPlayer ? initialFormState.classification : undefined,
          isPro: initIsPlayer ? initIsPro : undefined,
          isVerifiedPro: initIsPro ? Boolean(initialFormState.isVerifiedPro) : false,
          proTourId: initIsPro ? (initialFormState.proTourId.trim() || null) : null,
          proBio: initIsPro ? (initialFormState.proBio.trim() || null) : null,
          proExperienceYears:
            initIsPro && initialFormState.proExperienceYears !== ""
              ? Number(initialFormState.proExperienceYears)
              : null,
          proSpecialties: initIsPro ? initialFormState.proSpecialties : [],
          dob: initialFormState.dob || undefined,
          gender: initialFormState.gender || undefined,
          state: initialFormState.state || undefined,
          city: initialFormState.city || undefined,
          address: initialFormState.address || undefined,
          clubName: initIsOrg
            ? initialOrgState.name.trim()
            : initIsPlayer
              ? initialFormState.homeClubName.trim()
              : undefined,
          clubAddress: initIsOrg ? initialOrgState.address.trim() : undefined,
          orgState: initIsOrg ? initialOrgState.state : undefined,
          orgCity: initIsOrg ? initialOrgState.city : undefined,
          clubLogo: initIsOrg ? initialOrgState.logo : undefined,
        };
      } else {
        initialEditSnapshotRef.current = null;
        setFormData(DEFAULT_FORM);
        setOrgProfile({
          name: "",
          type: "Golf Club",
          customType: "",
          website: "",
          phone: "",
          countryCode: "234",
          logo: "",
          address: "",
          contactName: "",
          contactEmail: "",
          about: "",
          facebook: "",
          instagram: "",
          country: "NG",
          state: "",
          city: "",
        });
      }
    }
  }, [isOpen, isPageMode, editingUser]);

  const countryOptions = useMemo(() => Country.getAllCountries().map(c => ({ value: c.isoCode, label: c.name })), []);
  const stateOptions = useMemo(() => {
    if (!formData.country) return [];
    if (formData.country === "NG") {
      return getNigerianStates();
    }
    return State.getStatesOfCountry(formData.country).map(s => ({ value: s.isoCode, label: s.name }));
  }, [formData.country]);

  const cityOptions = useMemo(() => {
    if (!formData.country || !formData.state) return [];
    if (formData.country === "NG") {
      return getNigerianLGAs(formData.state);
    }
    return City.getCitiesOfState(formData.country, formData.state).map(c => ({ value: c.name, label: c.name }));
  }, [formData.country, formData.state]);

  const orgStateOptions = useMemo(() => {
    if (!orgProfile.country) return [];
    if (orgProfile.country === "NG") {
      return getNigerianStates();
    }
    return State.getStatesOfCountry(orgProfile.country).map(s => ({ value: s.isoCode, label: s.name }));
  }, [orgProfile.country]);

  const orgCityOptions = useMemo(() => {
    if (!orgProfile.country || !orgProfile.state) return [];
    if (orgProfile.country === "NG") {
      return getNigerianLGAs(orgProfile.state);
    }
    return City.getCitiesOfState(orgProfile.country, orgProfile.state).map(c => ({ value: c.name, label: c.name }));
  }, [orgProfile.country, orgProfile.state]);

  const countryCode = useMemo(() => {
    const c = Country.getCountryByCode(formData.country || "NG");
    return (c?.phonecode || "234").replace(/^\+/, "");
  }, [formData.country]);

  const maxDobDate = useMemo(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 13);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const isEditingPlayer = Boolean(editingUser && String(editingUser.role || "").toUpperCase() === "PLAYER");
  const isEditingOrganizer = Boolean(editingUser && String(editingUser.role || "").toUpperCase() !== "PLAYER");
  const activeSteps = isEditingPlayer
    ? PLAYER_EDIT_STEPS
    : isEditingOrganizer
      ? ORGANIZER_EDIT_STEPS
      : CREATE_STEPS;

  const validateStep = (s: number): string | null => {
    if (isEditingPlayer) {
      if (s === 1) {
        if (!formData.firstName.trim()) return "First name is required";
        if (!formData.surname.trim()) return "Surname is required";
        if (!formData.email.trim()) return "Email is required";
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) return "Invalid email address";
        if (!formData.phone.trim()) return "Phone number is required";
      }
      if (s === 3) {
        if (!formData.status) return "Account status is required";
        if (!formData.handicap) return "Playing handicap is required";
        const h = parseFloat(formData.handicap);
        if (isNaN(h) || h < -10 || h > 54) return "Handicap must be between -10.0 and 54.0 (WHS standard)";
      }
      return null;
    }

    if (isEditingOrganizer) {
      if (s === 1) {
        if (!formData.firstName.trim()) return "First name is required";
        if (!formData.surname.trim()) return "Surname is required";
        if (!formData.email.trim()) return "Email is required";
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) return "Invalid email address";
        if (!formData.phone.trim()) return "Phone number is required";
        if (!formData.status) return "Account status is required";
      }
      if (s === 2 && (formData.roles.includes("CLUB_ADMIN") || formData.roles.includes("MARKER"))) {
        if (!orgProfile.name.trim()) return "Organization Name is required";
        if (!orgProfile.type.trim()) return "Organization Type is required";
        if (orgProfile.type === "Other" && !orgProfile.customType.trim()) return "Custom organization type is required";
      }
      if (s === 3 && (formData.roles.includes("CLUB_ADMIN") || formData.roles.includes("MARKER"))) {
        if (!orgProfile.address.trim()) return "Organization Address is required";
      }
      return null;
    }

    if (s === 1) {
      if (!formData.firstName.trim()) return "First name is required";
      if (!editingUser && !formData.middleName.trim()) return "Middle name is required";
      if (!formData.surname.trim()) return "Surname is required";
      if (!formData.email.trim()) return "Email is required";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) return "Invalid email address";
      if (!formData.phone.trim()) return "Phone number is required";
      if (!editingUser) {
        if (!formData.dob) {
          return "Date of birth is required";
        } else {
          const birthDate = new Date(formData.dob);
          const today = new Date();
          let age = today.getFullYear() - birthDate.getFullYear();
          const m = today.getMonth() - birthDate.getMonth();
          if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
            age--;
          }
          if (age < 13) {
            return "Minimum age for registration is 13 years.";
          }
        }
        if (!formData.gender) return "Gender is required";
        if (!formData.state) return "State/Province is required";
        if (!formData.city.trim()) return "City is required";
        if (!formData.address.trim()) return "Address is required";
        if (!formData.profileImage) return "Profile image is required";
      }
      if (!formData.status) return "Account status is required";
      if (formData.roles.includes("PLAYER")) {
        if (!formData.handicap) return "Playing handicap is required";
        const h = parseFloat(formData.handicap);
        if (h < -10 || h > 54) return "Handicap must be between -10.0 and 54.0 (WHS standard)";
      }
    }
    if (s === 2) {
      if (formData.roles.length === 0) return "Please select a role";
    }
    if (s === 3) {
      if (formData.roles.includes("CLUB_ADMIN") || formData.roles.includes("MARKER")) {
        if (!orgProfile.name.trim()) return "Organization Name is required";
        if (!orgProfile.type.trim()) return "Organization Type is required";
        if (orgProfile.type === "Other" && !orgProfile.customType.trim()) return "Custom organization type is required";
        if (!editingUser && !orgProfile.logo.trim()) return "Organization Logo is required";
        if (!orgProfile.address.trim()) return "Organization Address is required";
        if (!orgProfile.contactEmail.trim()) return "Contact Person Email is required";
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(orgProfile.contactEmail)) return "Invalid contact person email address";
        if (!orgProfile.phone.trim()) return "Contact Person Phone Number is required";
      }
    }
    return null;
  };

  const openStepRuleModal = (targetStep: number): boolean => {
    const checkHandicap = (isEditingPlayer && targetStep === 3) || (!editingUser && targetStep === 1);

    if (!editingUser && targetStep === 1 && formData.dob) {
      const birthDate = new Date(formData.dob);
      const today = new Date();
      let age = today.getFullYear() - birthDate.getFullYear();
      const m = today.getMonth() - birthDate.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
        age--;
      }
      if (age < 13) {
        setRuleModal({
          title: "Minimum Age Requirement",
          subtitle: "Basic Information · User Setup",
          iconType: "danger",
          heading: "User does not meet minimum age",
          description: (
            <>
              Users must be at least <strong className="font-semibold text-[#0F172A]">13 years old</strong> to register on Openclub Golf. The selected date of birth corresponds to an age of{" "}
              <strong className="font-semibold text-[#0F172A]">{Math.max(0, age)} {age === 1 ? "year" : "years"}</strong>.
            </>
          ),
          metrics: [
            { label: "Entered Age", value: `${Math.max(0, age)} yrs` },
            { label: "Minimum Age", value: "13 yrs", highlight: true },
          ],
          contextNote: {
            left: (
              <>
                Required: <strong className="font-semibold text-[#0F172A]">Date of birth 13+ years ago</strong>
              </>
            ),
            right: "AGE POLICY",
          },
          cancelLabel: "Adjust Date of Birth",
          hideAction: true,
        });
        return true;
      }
    }

    if (checkHandicap && formData.roles.includes("PLAYER") && formData.handicap) {
      const h = parseFloat(formData.handicap);
      if (h > 54 || h < -10) {
        const clamped = h > 54 ? "54" : "0";
        setRuleModal({
          title: "WHS Handicap Limit Exceeded",
          subtitle: isEditingPlayer ? "Golf & Club Profile · Edit Player" : "Basic Information · User Setup",
          iconType: "danger",
          heading: h > 54 ? "Playing handicap exceeds WHS maximum (54.0)" : "Playing handicap is below -10.0",
          description: (
            <>
              Under the World Handicap System (WHS), the maximum allowed handicap index is{" "}
              <strong className="font-semibold text-[#0F172A]">54.0</strong> (and plus handicaps go down to{" "}
              <strong className="font-semibold text-[#0F172A]">-10.0</strong>).{" "}
              <strong className="font-semibold text-[#0F172A]">{h.toFixed(1)}</strong> is outside the valid range.
            </>
          ),
          metrics: [
            { label: "Entered Handicap", value: h.toFixed(1) },
            { label: "WHS Maximum", value: "54.0", highlight: true },
          ],
          contextNote: {
            left: (
              <>
                Allowed: <strong className="font-semibold text-[#0F172A]">-10.0 to 54.0</strong>
              </>
            ),
            right: "WHS STANDARD",
          },
          cancelLabel: "Close",
          actionLabel: `Set to ${clamped}.0`,
          onAction: () => {
            setFormData((prev) => ({ ...prev, handicap: clamped }));
            setRuleModal(null);
          },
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

    let nextStep = step + 1;
    const needsOrg = formData.roles.includes("CLUB_ADMIN") || formData.roles.includes("MARKER");

    if (!editingUser && step === 2 && !needsOrg) {
      nextStep = 4; // Jump to Review & Confirm
    }

    if ((isEditingOrganizer && nextStep === 2) || (!editingUser && nextStep === 3)) {
      const fullName = `${formData.firstName} ${formData.middleName} ${formData.surname}`.replace(/\s+/g, ' ').trim();
      setOrgProfile(prev => ({
        ...prev,
        contactName: fullName,
        contactEmail: formData.email,
        phone: formData.phone,
        countryCode: countryCode
      }));
    }

    if (nextStep <= activeSteps.length) {
      setStep(nextStep);
      setShowValidation(false);
    } else {
      handleSubmit();
    }
  };

  const handleBack = () => {
    let prevStep = step - 1;
    const needsOrg = formData.roles.includes("CLUB_ADMIN") || formData.roles.includes("MARKER");

    if (!editingUser && step === 4 && !needsOrg) {
      prevStep = 2;
    }

    if (prevStep >= 1) setStep(prevStep);
  };

  const handleStepClick = (targetStep: number) => {
    if (targetStep < step) {
      setStep(targetStep);
      setShowValidation(false);
      return;
    }

    const needsOrg = formData.roles.includes("CLUB_ADMIN") || formData.roles.includes("MARKER");

    for (let s = 1; s < targetStep; s++) {
      if (!editingUser && s === 3 && !needsOrg) continue;
      const err = validateStep(s);
      if (err) {
        setShowValidation(true);
        setStep(s);
        if (openStepRuleModal(s)) return;
        toast.error(`Please complete Step ${s} before proceeding.`);
        return;
      }
    }

    if (!editingUser && targetStep === 3 && !needsOrg) {
      setRuleModal({
        title: "Organization Step Not Required",
        subtitle: "Role & Permissions · User Setup",
        iconType: "info",
        heading: "Organization profile skipped for this role",
        description: (
          <>
            The <strong className="font-semibold text-[#0F172A]">Organization</strong> step is only required for{" "}
            <strong className="font-semibold text-[#0F172A]">Organizer Admin</strong> and{" "}
            <strong className="font-semibold text-[#0F172A]">Marker</strong> roles. You can proceed straight to Review &amp; Confirm.
          </>
        ),
        contextNote: {
          left: (
            <>
              Next step: <strong className="font-semibold text-[#0F172A]">Review &amp; Confirm</strong>
            </>
          ),
          right: "AUTO-SKIPPED",
        },
        cancelLabel: "Stay Here",
        actionLabel: "Go to Review",
        onAction: () => {
          setRuleModal(null);
          setStep(4);
          setShowValidation(false);
        },
      });
      return;
    }

    setStep(targetStep);
    setShowValidation(false);
  };

  const handleSubmit = async () => {
    setLoading(true);
    const toastId = toast.loading(editingUser ? "Saving changes..." : "Creating user...");
    try {
      const generatedPassword = Math.random().toString(36).slice(-8) + "A1!";
      let isJunior = false;
      if (formData.dob) {
        const birthDate = new Date(formData.dob);
        const today = new Date();
        let age = today.getFullYear() - birthDate.getFullYear();
        const m = today.getMonth() - birthDate.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
          age--;
        }
        isJunior = age < 18;
      }

      const isOrg = formData.roles.includes("CLUB_ADMIN") || formData.roles.includes("MARKER");
      const payload: any = {
        firstName: formData.firstName.trim(),
        lastName: `${formData.middleName.trim()} ${formData.surname.trim()}`.replace(/\s+/g, ' ').trim(),
        email: formData.email.trim().toLowerCase(),
        phone: formData.phone ? `+${countryCode}${formData.phone.replace(/\D/g, "")}` : undefined,
        role: formData.roles.includes("SUPER_ADMIN") ? "SUPER_ADMIN" :
          formData.roles.includes("CLUB_ADMIN") ? "CLUB_ADMIN" :
            formData.roles.includes("MARKER") ? "MARKER" : "PLAYER",
        status: formData.status,
        profilePhoto: formData.profileImage && !formData.profileImage.includes("ui-avatars.com") ? formData.profileImage : null,
        handicap: formData.roles.includes("PLAYER") ? parseFloat(formData.handicap) : undefined,
        classification: formData.roles.includes("PLAYER") ? formData.classification : undefined,
        isPro: formData.roles.includes("PLAYER") ? formData.classification === "PROFESSIONAL" : undefined,
        isVerifiedPro:
          formData.roles.includes("PLAYER") && formData.classification === "PROFESSIONAL"
            ? Boolean(formData.isVerifiedPro)
            : false,
        proTourId: formData.roles.includes("PLAYER") && formData.classification === "PROFESSIONAL" ? (formData.proTourId.trim() || null) : null,
        proBio:
          formData.roles.includes("PLAYER") && formData.classification === "PROFESSIONAL"
            ? formData.proBio.trim() || null
            : null,
        proExperienceYears:
          formData.roles.includes("PLAYER") &&
          formData.classification === "PROFESSIONAL" &&
          formData.proExperienceYears !== ""
            ? Number(formData.proExperienceYears)
            : null,
        proSpecialties:
          formData.roles.includes("PLAYER") && formData.classification === "PROFESSIONAL"
            ? formData.proSpecialties
            : [],
        dob: formData.dob || undefined,
        gender: formData.gender || undefined,
        state: formData.state || undefined,
        city: formData.city || undefined,
        address: formData.address || undefined,
        clubName: isOrg
          ? orgProfile.name.trim()
          : formData.roles.includes("PLAYER")
            ? formData.homeClubName.trim()
            : undefined,
        clubAddress: isOrg ? orgProfile.address.trim() : undefined,
        orgState: isOrg ? orgProfile.state : undefined,
        orgCity: isOrg ? orgProfile.city : undefined,
        clubLogo: isOrg ? orgProfile.logo : undefined,
      };

      if (editingUser) {
        // Diff-only PATCH: send ONLY fields that were actually changed by the Super Admin / Organizer
        const snapshot = initialEditSnapshotRef.current;
        let patchPayload: Record<string, any> = payload;
        if (snapshot) {
          patchPayload = {};
          for (const key of Object.keys(payload)) {
            const nextVal = payload[key];
            const prevVal = snapshot[key];
            const changed =
              Array.isArray(nextVal) || Array.isArray(prevVal)
                ? JSON.stringify(nextVal ?? []) !== JSON.stringify(prevVal ?? [])
                : nextVal !== prevVal;
            if (changed) {
              // Never send blank clubName for a Player so their attached club can never be wiped
              if (key === "clubName" && !isOrg && !String(nextVal || "").trim()) {
                continue;
              }
              patchPayload[key] = nextVal;
            }
          }
          if (Object.keys(patchPayload).length === 0) {
            toast.info("No changes detected", { id: toastId });
            setLoading(false);
            return;
          }
        }
        await updateMember(editingUser.id, patchPayload);
        toast.success("User updated successfully", { id: toastId });
      } else {
        payload.password = generatedPassword;
        await createMember(payload);
        toast.success("User created successfully", { id: toastId });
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
    } catch (err: any) {
      toast.error(err.message || "Failed to submit user details", { id: toastId });
    } finally {
      setLoading(false);
    }
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImage(file);
      setFormData(prev => ({ ...prev, profileImage: compressed }));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to process image";
      toast.error(msg);
    }
  };

  const handleOrgLogoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImage(file);
      setOrgProfile(prev => ({ ...prev, logo: compressed }));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to process image";
      toast.error(msg);
    }
  };

  const renderStepHeader = (
    stepNum: number,
    icon: React.ReactNode,
    title: string,
    subtitle: string,
  ) => (
    <div className="px-6 py-5 border-b border-[#E1EFE5] bg-[#FAFCFB] flex items-center gap-4">
      <div className="w-11 h-11 rounded-2xl bg-[#E8F5ED] border border-[#009A60]/15 flex items-center justify-center text-[#009A60] shrink-0">
        {icon}
      </div>
      <div className="min-w-0">
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#009A60] block">
          Step {stepNum} of {activeSteps.length}
        </span>
        <h4 className="text-[18px] font-semibold text-[#0F172A] leading-tight mt-0.5">
          {title}
        </h4>
        <p className="text-[14px] font-normal text-[#64748B] mt-0.5">{subtitle}</p>
      </div>
    </div>
  );

  const renderPlayerEditStep = () => {
    const birthDate = formData.dob ? new Date(formData.dob) : null;
    let ageText = "";
    if (birthDate && !isNaN(birthDate.getTime())) {
      const today = new Date();
      let age = today.getFullYear() - birthDate.getFullYear();
      const m = today.getMonth() - birthDate.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
      ageText = `(${age} yrs)`;
    }

    switch (step) {
      case 1:
        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            {renderStepHeader(
              1,
              <User className="w-5 h-5" />,
              "Personal Identity",
              "Profile photo, full name, and primary contact details for this player."
            )}
            <div className="p-6 space-y-6">
              {/* Profile Photo */}
              <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB]">
                <div className="relative shrink-0">
                  {formData.profileImage ? (
                    <div className="relative rounded-2xl overflow-hidden border border-[#E1EFE5] bg-white h-24 w-24 shadow-xs">
                      <img src={formData.profileImage} alt="Profile" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, profileImage: "" })}
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-[#0F172A]/70 text-white flex items-center justify-center hover:bg-[#0F172A] transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      className="h-24 w-24 border-2 border-dashed border-[#E1EFE5] rounded-2xl flex flex-col items-center justify-center gap-1.5 cursor-pointer hover:border-[#009A60] hover:bg-[#E8F5ED]/40 transition-all group bg-white"
                    >
                      <Upload className="w-5 h-5 text-[#94A3B8] group-hover:text-[#009A60]" />
                      <span className="text-[11px] font-medium text-[#64748B]">Upload</span>
                    </div>
                  )}
                  <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
                </div>
                <div className="text-center sm:text-left">
                  <p className="text-[15px] font-semibold text-[#0F172A]">Player Profile Photo</p>
                  <p className="text-[13px] font-normal text-[#64748B] mt-0.5">
                    Displayed on tournament leaderboards, flights, and player cards. JPG, PNG or WebP.
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-2.5 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-[#E1EFE5] bg-white text-[13px] font-medium text-[#009A60] hover:bg-[#E8F5ED] transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {formData.profileImage ? "Change Photo" : "Upload Photo"}
                  </button>
                </div>
              </div>

              {/* Names */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <Field label="First Name" required>
                  <Input
                    placeholder="Enter first name"
                    value={formData.firstName}
                    onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                    className={cn(showValidation && !formData.firstName && "!border-red-500")}
                  />
                </Field>
                <Field label="Middle Name" optional>
                  <Input
                    placeholder="Optional"
                    value={formData.middleName}
                    onChange={(e) => setFormData({ ...formData, middleName: e.target.value })}
                  />
                </Field>
                <Field label="Surname" required>
                  <Input
                    placeholder="Enter surname"
                    value={formData.surname}
                    onChange={(e) => setFormData({ ...formData, surname: e.target.value })}
                    className={cn(showValidation && !formData.surname && "!border-red-500")}
                  />
                </Field>
              </div>

              {/* Contact */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-[#E1EFE5]/70">
                <Field label="Email Address" required>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94A3B8]" />
                    <Input
                      placeholder="Enter email address"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className={cn("pl-10", showValidation && !formData.email && "!border-red-500")}
                    />
                  </div>
                </Field>
                <Field label="Phone Number" required>
                  <div className="flex gap-2">
                    <div className="h-10 px-3 bg-[#F4F7F5] border border-[#E1EFE5] rounded-xl flex items-center justify-center text-[14px] font-medium text-[#64748B] shrink-0 min-w-[60px]">
                      +{countryCode}
                    </div>
                    <div className="relative flex-1">
                      <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94A3B8]" />
                      <Input
                        placeholder="Enter phone number"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value.replace(/\D/g, "") })}
                        className={cn("pl-10", showValidation && !formData.phone && "!border-red-500")}
                      />
                    </div>
                  </div>
                </Field>
              </div>
            </div>
          </div>
        );

      case 2:
        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            {renderStepHeader(
              2,
              <MapPin className="w-5 h-5" />,
              "Demographics & Location",
              "Date of birth, gender, and residential location details."
            )}
            <div className="p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <Field label="Date of Birth">
                  <DatePicker
                    value={formData.dob}
                    onValueChange={(v) => setFormData({ ...formData, dob: v })}
                    maxDate={maxDobDate}
                  />
                  <p className="text-[12px] font-normal text-[#94A3B8] mt-1">
                    Used for age category eligibility (Junior, Senior, Veterans).
                  </p>
                </Field>
                <Field label="Gender">
                  <SearchableSelect
                    value={formData.gender}
                    onValueChange={(v) => setFormData({ ...formData, gender: v })}
                    options={[
                      { value: "MALE", label: "Male" },
                      { value: "FEMALE", label: "Female" },
                      { value: "OTHER", label: "Other" },
                    ]}
                    placeholder="Select gender"
                  />
                </Field>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2 border-t border-[#E1EFE5]/70">
                <Field label="Country">
                  <SearchableSelect
                    value={formData.country}
                    onValueChange={(v) => setFormData({ ...formData, country: v, state: "", city: "" })}
                    options={countryOptions}
                    placeholder="Select country"
                  />
                </Field>
                <Field label="State / Province">
                  <SearchableSelect
                    value={formData.state}
                    onValueChange={(v) => setFormData({ ...formData, state: v, city: "" })}
                    options={stateOptions}
                    disabled={!formData.country}
                    placeholder="Select state / province"
                  />
                </Field>
                <Field label="LGA / City">
                  {cityOptions.length > 0 ? (
                    <SearchableSelect
                      value={formData.city}
                      onValueChange={(v) => setFormData({ ...formData, city: v })}
                      options={cityOptions}
                      disabled={!formData.state}
                      placeholder="Select LGA / City"
                    />
                  ) : (
                    <Input
                      placeholder="Enter LGA / city"
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      disabled={!formData.state}
                    />
                  )}
                </Field>
              </div>

              <Field label="Residential Address" optional>
                <textarea
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="Enter full residential address"
                  className="flex h-24 w-full rounded-xl border border-[#E1EFE5] shadow-xs bg-[#F5F7F6] px-3.5 py-2.5 text-[15px] font-normal text-[#334155] transition-all placeholder:text-[#94A3B8] focus:bg-white focus:border-[#009A60] focus:ring-[3px] focus:ring-[#009A60]/15 focus-visible:outline-none resize-none"
                />
              </Field>
            </div>
          </div>
        );

      case 3:
        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            {renderStepHeader(
              3,
              <Trophy className="w-5 h-5" />,
              "Golf & Club Profile",
              "Assign home golf club, WHS playing handicap, classification, and account status."
            )}
            <div className="p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <Field label="Home Golf Club">
                  <SearchableSelect
                    value={formData.homeClubName}
                    onValueChange={(v) => setFormData((prev) => ({ ...prev, homeClubName: v }))}
                    options={
                      formData.homeClubName &&
                      !playerClubOptions.some((o) => o.value === formData.homeClubName)
                        ? [
                            { value: formData.homeClubName, label: formData.homeClubName },
                            ...playerClubOptions,
                          ]
                        : playerClubOptions
                    }
                    placeholder="Select Home Golf Club"
                    searchPlaceholder="Search all clubs & courses..."
                    searchable={true}
                  />
                </Field>

                <Field label="Playing Handicap" required>
                  <div className="relative">
                    <Input
                      type="number"
                      min={-10}
                      max={54}
                      step="0.1"
                      placeholder="e.g. 15.4"
                      value={formData.handicap}
                      onChange={(e) => setFormData({ ...formData, handicap: e.target.value })}
                      className={cn("pr-16 font-normal text-[#0F172A]", showValidation && !formData.handicap && "!border-red-500")}
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-[#009A60] bg-[#E8F5ED] px-2 py-0.5 rounded-md">
                      MAX 54
                    </span>
                  </div>
                </Field>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-[#E1EFE5]/70">
                <Field label="Player Classification">
                  <SearchableSelect
                    value={formData.classification}
                    onValueChange={(v) =>
                      setFormData((prev) => ({
                        ...prev,
                        classification: v as "BEGINNER" | "AMATEUR" | "PROFESSIONAL",
                        handicap: v === "PROFESSIONAL" ? "0" : prev.handicap,
                      }))
                    }
                    options={[
                      { value: "AMATEUR", label: "Amateur" },
                      { value: "BEGINNER", label: "Beginner" },
                      { value: "PROFESSIONAL", label: "Professional (PRO.)" },
                    ]}
                    searchable={false}
                  />
                </Field>

                <Field label="Account Status" required>
                  <SearchableSelect
                    value={formData.status}
                    onValueChange={(v) => setFormData({ ...formData, status: v as any })}
                    options={[
                      { value: "ACTIVE", label: "Active" },
                      { value: "SUSPENDED", label: "Suspended" },
                    ]}
                    searchable={false}
                  />
                </Field>
              </div>

              {formData.classification === "PROFESSIONAL" && (
                <div className="space-y-5 pt-2 border-t border-[#E1EFE5]/70">
                  <Field label="Pro Tour / PGA ID (Optional)">
                    <Input
                      placeholder="e.g. PGA-NG-2026-042"
                      value={formData.proTourId}
                      onChange={(e) => setFormData({ ...formData, proTourId: e.target.value })}
                    />
                  </Field>

                  <div className="rounded-2xl border border-[#E1EFE5] bg-[#F5FAF6] p-5 space-y-4">
                    <div
                      className="flex items-center justify-between gap-4 cursor-pointer"
                      onClick={() =>
                        setFormData((prev) => ({ ...prev, isVerifiedPro: !prev.isVerifiedPro }))
                      }
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[14px] font-semibold text-[#0F172A]">
                            Verified Club Pro (Coaching Enabled)
                          </span>
                          {formData.isVerifiedPro && (
                            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#E8F5ED] text-[#009A60]">
                              VERIFIED PRO
                            </span>
                          )}
                        </div>
                        <p className="text-[13px] font-normal text-[#64748B] mt-0.5">
                          Approve this professional golfer to list paid coaching services and accept bookings at their home club.
                        </p>
                      </div>
                      <div
                        className={cn(
                          "relative w-11 h-6 rounded-full transition-colors shrink-0",
                          formData.isVerifiedPro ? "bg-[#009A60]" : "bg-[#D1DDD6]",
                        )}
                      >
                        <div
                          className={cn(
                            "absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all",
                            formData.isVerifiedPro ? "left-6" : "left-1",
                          )}
                        />
                      </div>
                    </div>

                    {formData.isVerifiedPro && (
                      <div className="pt-3 border-t border-[#E1EFE5] space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <Field label="Coaching Experience (Years)">
                            <Input
                              type="number"
                              min={0}
                              max={60}
                              placeholder="e.g. 10"
                              value={formData.proExperienceYears}
                              onChange={(e) =>
                                setFormData({ ...formData, proExperienceYears: e.target.value })
                              }
                            />
                          </Field>
                          <Field label="Coaching Bio (Optional)">
                            <Input
                              placeholder="e.g. PGA-certified coach focusing on swing & short game"
                              value={formData.proBio}
                              onChange={(e) => setFormData({ ...formData, proBio: e.target.value })}
                            />
                          </Field>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                            Coaching Specialties
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {["Full Swing", "Short Game", "Putting", "Playing Lesson", "Juniors"].map(
                              (spec) => {
                                const active = formData.proSpecialties.includes(spec);
                                return (
                                  <button
                                    key={spec}
                                    type="button"
                                    onClick={() =>
                                      setFormData((prev) => ({
                                        ...prev,
                                        proSpecialties: active
                                          ? prev.proSpecialties.filter((s) => s !== spec)
                                          : [...prev.proSpecialties, spec],
                                      }))
                                    }
                                    className={cn(
                                      "px-3.5 py-1.5 rounded-full text-[13px] font-medium border transition-all cursor-pointer",
                                      active
                                        ? "bg-[#009A60] border-[#009A60] text-white font-semibold"
                                        : "bg-white border-[#E1EFE5] text-[#475569] hover:border-[#009A60]/50",
                                    )}
                                  >
                                    {spec}
                                  </button>
                                );
                              },
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        );

      case 4: {
        const countryLabel = Country.getCountryByCode(formData.country)?.name || formData.country;
        const stateLabel = State.getStateByCodeAndCountry(formData.state, formData.country)?.name || formData.state;
        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            {renderStepHeader(
              4,
              <CheckCircle2 className="w-5 h-5" />,
              "Review & Save",
              "Confirm the updated player details before saving changes."
            )}
            <div className="p-6 space-y-5">
              {/* Hero Summary */}
              <div className="rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB] p-4 flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl border border-[#E1EFE5] bg-white overflow-hidden flex items-center justify-center shrink-0">
                  {formData.profileImage ? (
                    <img src={formData.profileImage} alt="Player" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-[16px] font-semibold text-[#009A60]">
                      {(formData.firstName?.[0] || "P").toUpperCase()}{(formData.surname?.[0] || "").toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#009A60] block">
                    Player Profile
                  </span>
                  <h4 className="text-[16px] font-semibold text-[#0F172A] mt-0.5 truncate">
                    {`${formData.firstName} ${formData.middleName} ${formData.surname}`.replace(/\s+/g, " ").trim()}
                  </h4>
                  <p className="text-[13px] font-normal text-[#64748B] truncate">{formData.email}</p>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wide bg-[#E8F5ED] text-[#009A60]">
                    {formData.classification}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#64748B]">
                    <span className={cn("w-2 h-2 rounded-full", formData.status === "ACTIVE" ? "bg-[#009A60]" : "bg-amber-500")} />
                    {formData.status}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Personal & Location */}
                <div className="rounded-2xl border border-[#E1EFE5] bg-white p-5 space-y-4">
                  <div className="flex items-center gap-2 border-b border-[#E1EFE5] pb-2.5">
                    <User className="w-4 h-4 text-[#009A60]" />
                    <h5 className="text-[11px] font-semibold text-[#94A3B8] uppercase tracking-[0.14em]">
                      Personal &amp; Location
                    </h5>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] block">Date of Birth</span>
                      <span className="text-[14px] text-[#0F172A] font-medium mt-0.5 block">
                        {formData.dob ? `${formData.dob} ${ageText}` : "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] block">Gender</span>
                      <span className="text-[14px] text-[#0F172A] font-medium mt-0.5 block">
                        {formData.gender === "MALE" ? "Male" : formData.gender === "FEMALE" ? "Female" : formData.gender || "—"}
                      </span>
                    </div>
                  </div>
                  <div>
                    <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] block">Phone Number</span>
                    <span className="text-[14px] text-[#0F172A] font-medium mt-0.5 block">
                      {formData.phone ? `+${countryCode} ${formData.phone}` : "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] block">Address</span>
                    <span className="text-[14px] text-[#0F172A] font-normal mt-0.5 block">{formData.address || "—"}</span>
                    <span className="text-[12px] text-[#94A3B8] mt-1 block">
                      {[formData.city, stateLabel, countryLabel].filter(Boolean).join(", ") || "—"}
                    </span>
                  </div>
                </div>

                {/* Golf & Club Profile */}
                <div className="rounded-2xl border border-[#E1EFE5] bg-white p-5 space-y-4">
                  <div className="flex items-center gap-2 border-b border-[#E1EFE5] pb-2.5">
                    <Trophy className="w-4 h-4 text-[#009A60]" />
                    <h5 className="text-[11px] font-semibold text-[#94A3B8] uppercase tracking-[0.14em]">
                      Golf &amp; Club Profile
                    </h5>
                  </div>
                  <div>
                    <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] block">Home Golf Club</span>
                    <span className="text-[14px] text-[#0F172A] font-semibold mt-0.5 block">
                      {formData.homeClubName || "No Club Selected"}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] block">Playing Handicap</span>
                      <span className="inline-block mt-1 px-2.5 py-0.5 rounded-lg bg-[#E8F5ED] text-[#009A60] text-[13px] font-semibold">
                        HCP {formData.handicap || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] block">Classification</span>
                      <span className="text-[14px] text-[#0F172A] font-medium mt-0.5 block">
                        {formData.classification}
                      </span>
                    </div>
                  </div>
                  {formData.classification === "PROFESSIONAL" && (
                    <div className="pt-2 border-t border-[#E1EFE5]">
                      <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] block">Club Pro Coaching</span>
                      <span className="text-[13px] font-semibold text-[#009A60] mt-0.5 block">
                        {formData.isVerifiedPro ? "Verified Club Pro (Enabled)" : "Standard Pro Profile"}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      }

      default:
        return null;
    }
  };

  const renderOrganizerEditStep = () => {
    const birthDate = formData.dob ? new Date(formData.dob) : null;
    let ageText = "";
    if (birthDate && !isNaN(birthDate.getTime())) {
      const today = new Date();
      let age = today.getFullYear() - birthDate.getFullYear();
      const m = today.getMonth() - birthDate.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
      ageText = `(${age} yrs)`;
    }

    switch (step) {
      case 1:
        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            {renderStepHeader(
              1,
              <User className="w-5 h-5" />,
              "Contact Person",
              "Primary organizer representative, contact details, and account status."
            )}
            <div className="p-6 space-y-6">
              {/* Profile Photo */}
              <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB]">
                <div className="relative shrink-0">
                  {formData.profileImage ? (
                    <div className="relative rounded-2xl overflow-hidden border border-[#E1EFE5] bg-white h-24 w-24 shadow-xs">
                      <img src={formData.profileImage} alt="Profile" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, profileImage: "" })}
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-[#0F172A]/70 text-white flex items-center justify-center hover:bg-[#0F172A] transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      className="h-24 w-24 border-2 border-dashed border-[#E1EFE5] rounded-2xl flex flex-col items-center justify-center gap-1.5 cursor-pointer hover:border-[#009A60] hover:bg-[#E8F5ED]/40 transition-all group bg-white"
                    >
                      <Upload className="w-5 h-5 text-[#94A3B8] group-hover:text-[#009A60]" />
                      <span className="text-[11px] font-medium text-[#64748B]">Upload</span>
                    </div>
                  )}
                  <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
                </div>
                <div className="text-center sm:text-left">
                  <p className="text-[15px] font-semibold text-[#0F172A]">Contact Person Photo</p>
                  <p className="text-[13px] font-normal text-[#64748B] mt-0.5">
                    Avatar shown in the organizer directory and admin sidebar. JPG, PNG or WebP.
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-2.5 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-[#E1EFE5] bg-white text-[13px] font-medium text-[#009A60] hover:bg-[#E8F5ED] transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {formData.profileImage ? "Change Photo" : "Upload Photo"}
                  </button>
                </div>
              </div>

              {/* Names */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <Field label="First Name" required>
                  <Input
                    placeholder="Enter first name"
                    value={formData.firstName}
                    onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                    className={cn(showValidation && !formData.firstName && "!border-red-500")}
                  />
                </Field>
                <Field label="Middle Name" optional>
                  <Input
                    placeholder="Optional"
                    value={formData.middleName}
                    onChange={(e) => setFormData({ ...formData, middleName: e.target.value })}
                  />
                </Field>
                <Field label="Surname" required>
                  <Input
                    placeholder="Enter surname"
                    value={formData.surname}
                    onChange={(e) => setFormData({ ...formData, surname: e.target.value })}
                    className={cn(showValidation && !formData.surname && "!border-red-500")}
                  />
                </Field>
              </div>

              {/* Contact */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-[#E1EFE5]/70">
                <Field label="Email Address" required>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94A3B8]" />
                    <Input
                      placeholder="Enter email address"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className={cn("pl-10", showValidation && !formData.email && "!border-red-500")}
                    />
                  </div>
                </Field>
                <Field label="Phone Number" required>
                  <div className="flex gap-2">
                    <div className="h-10 px-3 bg-[#F4F7F5] border border-[#E1EFE5] rounded-xl flex items-center justify-center text-[14px] font-medium text-[#64748B] shrink-0 min-w-[60px]">
                      +{countryCode}
                    </div>
                    <div className="relative flex-1">
                      <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94A3B8]" />
                      <Input
                        placeholder="Enter phone number"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value.replace(/\D/g, "") })}
                        className={cn("pl-10", showValidation && !formData.phone && "!border-red-500")}
                      />
                    </div>
                  </div>
                </Field>
              </div>

              {/* DOB & Gender (8 fields total on Step 1) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-[#E1EFE5]/70">
                <Field label="Date of Birth">
                  <DatePicker
                    value={formData.dob}
                    onValueChange={(v) => setFormData({ ...formData, dob: v })}
                    maxDate={maxDobDate}
                  />
                </Field>
                <Field label="Gender">
                  <SearchableSelect
                    value={formData.gender}
                    onValueChange={(v) => setFormData({ ...formData, gender: v })}
                    options={[
                      { value: "MALE", label: "Male" },
                      { value: "FEMALE", label: "Female" },
                      { value: "OTHER", label: "Other" },
                    ]}
                    placeholder="Select gender"
                  />
                </Field>
              </div>
            </div>
          </div>
        );

      case 2:
        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            {renderStepHeader(
              2,
              <Building2 className="w-5 h-5" />,
              "Organization Identity",
              "Organization name, classification, account status, logo, and overview."
            )}
            <div className="p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <Field label="Organization Name" required>
                  <Input
                    value={orgProfile.name}
                    onChange={(e) => setOrgProfile({ ...orgProfile, name: e.target.value })}
                    placeholder="e.g. Lakowe Golf Club"
                    className={cn(showValidation && !orgProfile.name.trim() && "!border-red-500")}
                  />
                </Field>
                <Field label="Organization Type" required>
                  <SearchableSelect
                    value={orgProfile.type}
                    onValueChange={(v) => setOrgProfile({ ...orgProfile, type: v })}
                    options={[
                      { value: "Golf Club", label: "Golf Club" },
                      { value: "Tournament Organizer", label: "Tournament Organizer" },
                      { value: "Sports Association", label: "Sports Association" },
                      { value: "Other", label: "Other" },
                    ]}
                    triggerClassName={cn(showValidation && !orgProfile.type.trim() && "!border-red-500")}
                  />
                </Field>
                <Field label="Account Status" required>
                  <SearchableSelect
                    value={formData.status}
                    onValueChange={(v) => setFormData({ ...formData, status: v as any })}
                    options={[
                      { value: "ACTIVE", label: "Active" },
                      { value: "SUSPENDED", label: "Suspended" },
                    ]}
                    searchable={false}
                  />
                </Field>
              </div>

              {orgProfile.type === "Other" && (
                <Field label="Specify Organization Type" required>
                  <Input
                    value={orgProfile.customType}
                    onChange={(e) => setOrgProfile({ ...orgProfile, customType: e.target.value })}
                    placeholder="Enter organization type"
                    className={cn(showValidation && !orgProfile.customType.trim() && "!border-red-500")}
                  />
                </Field>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-[#E1EFE5]/70">
                <Field label="Organization Logo" optional>
                  <div className="relative h-[104px]">
                    {orgProfile.logo ? (
                      <div className="relative rounded-2xl overflow-hidden border border-[#E1EFE5] bg-[#FAFCFB] h-[104px] w-[104px]">
                        <img src={orgProfile.logo} alt="Logo" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setOrgProfile({ ...orgProfile, logo: "" })}
                          className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-[#0F172A]/70 text-white flex items-center justify-center hover:bg-[#0F172A] transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div
                        onClick={() => orgLogoInputRef.current?.click()}
                        className="h-[104px] w-full border-2 border-dashed border-[#E1EFE5] rounded-2xl flex flex-col items-center justify-center gap-1.5 cursor-pointer hover:border-[#009A60] hover:bg-[#E8F5ED]/30 transition-all group bg-[#FAFCFB]"
                      >
                        <Upload className="w-4 h-4 text-[#94A3B8] group-hover:text-[#009A60]" />
                        <p className="text-[12px] font-medium text-[#475569]">Upload Logo</p>
                        <p className="text-[11px] font-normal text-[#94A3B8]">JPG, PNG or WebP</p>
                      </div>
                    )}
                    <input ref={orgLogoInputRef} type="file" accept="image/*" className="hidden" onChange={handleOrgLogoChange} />
                  </div>
                </Field>
                <Field label="Website" optional>
                  <Input
                    value={orgProfile.website}
                    onChange={(e) => setOrgProfile({ ...orgProfile, website: e.target.value })}
                    placeholder="e.g. https://lakowegolfclub.com"
                  />
                  <p className="text-[12px] font-normal text-[#94A3B8] mt-1.5">
                    Public club or organizer website link.
                  </p>
                </Field>
              </div>

              <Field label="About the Organization" optional>
                <div className="relative">
                  <textarea
                    value={orgProfile.about}
                    onChange={(e) => setOrgProfile({ ...orgProfile, about: e.target.value.slice(0, 500) })}
                    placeholder="Brief description of the club or organizing committee..."
                    className="w-full h-24 rounded-xl border border-[#E1EFE5] shadow-xs bg-[#F5F7F6] px-3.5 py-2.5 text-[15px] font-normal transition-all focus:bg-white focus:border-[#009A60] focus:ring-[3px] focus:ring-[#009A60]/15 focus-visible:outline-none resize-none pr-14 text-[#334155] placeholder:text-[#94A3B8]"
                  />
                  <span className="absolute bottom-2.5 right-3 text-[12px] text-[#94A3B8] font-normal">
                    {orgProfile.about.length}/500
                  </span>
                </div>
              </Field>
            </div>
          </div>
        );

      case 3:
        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            {renderStepHeader(
              3,
              <MapPin className="w-5 h-5" />,
              "Location & Socials",
              "Physical club address and optional social media handles."
            )}
            <div className="p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <Field label="Country" required>
                  <SearchableSelect
                    value={orgProfile.country}
                    onValueChange={(v) => setOrgProfile({ ...orgProfile, country: v, state: "", city: "" })}
                    options={countryOptions}
                    triggerClassName={cn(showValidation && !orgProfile.country && "!border-red-500")}
                    placeholder="Select country"
                  />
                </Field>
                <Field label="State / Province" required>
                  <SearchableSelect
                    value={orgProfile.state}
                    onValueChange={(v) => setOrgProfile({ ...orgProfile, state: v, city: "" })}
                    options={orgStateOptions}
                    disabled={!orgProfile.country}
                    triggerClassName={cn(showValidation && !orgProfile.state && "!border-red-500")}
                    placeholder="Select state / province"
                  />
                </Field>
                <Field label="LGA / City" required>
                  {orgCityOptions.length > 0 ? (
                    <SearchableSelect
                      value={orgProfile.city}
                      onValueChange={(v) => setOrgProfile({ ...orgProfile, city: v })}
                      options={orgCityOptions}
                      disabled={!orgProfile.state}
                      triggerClassName={cn(showValidation && !orgProfile.city && "!border-red-500")}
                      placeholder="Select LGA / City"
                    />
                  ) : (
                    <Input
                      placeholder="Enter LGA / city"
                      value={orgProfile.city}
                      onChange={(e) => setOrgProfile({ ...orgProfile, city: e.target.value })}
                      className={cn(showValidation && !orgProfile.city && "!border-red-500")}
                      disabled={!orgProfile.state}
                    />
                  )}
                </Field>
              </div>

              <Field label="Organization Address" required>
                <div className="relative">
                  <textarea
                    value={orgProfile.address}
                    onChange={(e) => setOrgProfile({ ...orgProfile, address: e.target.value.slice(0, 200) })}
                    placeholder="KM 42, Lekki-Epe Expressway, Lakowe, Lagos State, Nigeria."
                    className={cn(
                      "w-full h-24 rounded-xl border shadow-xs bg-[#F5F7F6] px-3.5 py-2.5 text-[15px] font-normal transition-all focus:bg-white focus:border-[#009A60] focus:ring-[3px] focus:ring-[#009A60]/15 focus-visible:outline-none resize-none pr-14 text-[#334155] placeholder:text-[#94A3B8]",
                      showValidation && !orgProfile.address.trim() ? "!border-red-500" : "border-[#E1EFE5]"
                    )}
                  />
                  <span className="absolute bottom-2.5 right-3 text-[12px] text-[#94A3B8] font-normal">
                    {orgProfile.address.length}/200
                  </span>
                </div>
              </Field>

              <div className="pt-2 border-t border-[#E1EFE5]/70 space-y-3">
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#94A3B8] block">
                  Social Media (Optional)
                </span>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex gap-2.5 items-center border border-[#E1EFE5] rounded-xl px-3.5 py-2.5 bg-[#F5F7F6] focus-within:bg-white focus-within:border-[#009A60]">
                    <span className="text-[#94A3B8] text-[12px] font-semibold w-4 text-center">f</span>
                    <input
                      value={orgProfile.facebook}
                      onChange={(e) => setOrgProfile({ ...orgProfile, facebook: e.target.value })}
                      placeholder="facebook.com/handle"
                      className="bg-transparent border-none text-[14px] font-normal focus:ring-0 w-full focus:outline-none text-[#0F172A] placeholder:text-[#94A3B8] p-0"
                    />
                  </div>
                  <div className="flex gap-2.5 items-center border border-[#E1EFE5] rounded-xl px-3.5 py-2.5 bg-[#F5F7F6] focus-within:bg-white focus-within:border-[#009A60]">
                    <span className="text-[#94A3B8] text-[12px] font-semibold w-4 text-center">in</span>
                    <input
                      value={orgProfile.instagram}
                      onChange={(e) => setOrgProfile({ ...orgProfile, instagram: e.target.value })}
                      placeholder="instagram.com/handle"
                      className="bg-transparent border-none text-[14px] font-normal focus:ring-0 w-full focus:outline-none text-[#0F172A] placeholder:text-[#94A3B8] p-0"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      case 4: {
        const orgCountryLabel = Country.getCountryByCode(orgProfile.country)?.name || orgProfile.country;
        const orgStateLabel = State.getStateByCodeAndCountry(orgProfile.state, orgProfile.country)?.name || orgProfile.state;
        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            {renderStepHeader(
              4,
              <CheckCircle2 className="w-5 h-5" />,
              "Review & Save",
              "Confirm the updated organizer and organization details before saving."
            )}
            <div className="p-6 space-y-5">
              {/* Hero Summary */}
              <div className="rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB] p-4 flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl border border-[#E1EFE5] bg-white overflow-hidden flex items-center justify-center shrink-0">
                  {orgProfile.logo || formData.profileImage ? (
                    <img src={orgProfile.logo || formData.profileImage} alt="Organizer" className="w-full h-full object-cover" />
                  ) : (
                    <Building2 className="w-6 h-6 text-[#009A60]" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#009A60] block">
                    Organizer Account
                  </span>
                  <h4 className="text-[16px] font-semibold text-[#0F172A] mt-0.5 truncate">
                    {orgProfile.name || `${formData.firstName} ${formData.surname}`.trim()}
                  </h4>
                  <p className="text-[13px] font-normal text-[#64748B] truncate">{formData.email}</p>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wide bg-sky-50 text-sky-700">
                    {(editingUser?.role || "CLUB_ADMIN").replace("_", " ")}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#64748B]">
                    <span className={cn("w-2 h-2 rounded-full", formData.status === "ACTIVE" ? "bg-[#009A60]" : "bg-amber-500")} />
                    {formData.status}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Contact Person */}
                <div className="rounded-2xl border border-[#E1EFE5] bg-white p-5 space-y-4">
                  <div className="flex items-center gap-2 border-b border-[#E1EFE5] pb-2.5">
                    <User className="w-4 h-4 text-[#009A60]" />
                    <h5 className="text-[11px] font-semibold text-[#94A3B8] uppercase tracking-[0.14em]">
                      Contact Person
                    </h5>
                  </div>
                  <div>
                    <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] block">Full Name</span>
                    <span className="text-[14px] text-[#0F172A] font-semibold mt-0.5 block">
                      {`${formData.firstName} ${formData.middleName} ${formData.surname}`.replace(/\s+/g, " ").trim()}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] block">Phone</span>
                      <span className="text-[14px] text-[#0F172A] font-medium mt-0.5 block">
                        {formData.phone ? `+${countryCode} ${formData.phone}` : "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] block">Date of Birth</span>
                      <span className="text-[14px] text-[#0F172A] font-medium mt-0.5 block">
                        {formData.dob ? `${formData.dob} ${ageText}` : "—"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Organization Details */}
                <div className="rounded-2xl border border-[#E1EFE5] bg-white p-5 space-y-4">
                  <div className="flex items-center gap-2 border-b border-[#E1EFE5] pb-2.5">
                    <Building2 className="w-4 h-4 text-[#009A60]" />
                    <h5 className="text-[11px] font-semibold text-[#94A3B8] uppercase tracking-[0.14em]">
                      Organization Details
                    </h5>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] block">Name</span>
                      <span className="text-[14px] text-[#0F172A] font-semibold mt-0.5 block truncate">
                        {orgProfile.name || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] block">Type</span>
                      <span className="inline-block mt-1 px-2.5 py-0.5 rounded-lg bg-[#E8F5ED] text-[#009A60] text-[12px] font-semibold">
                        {orgProfile.type === "Other" ? orgProfile.customType : orgProfile.type || "—"}
                      </span>
                    </div>
                  </div>
                  <div>
                    <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] block">Location</span>
                    <span className="text-[14px] text-[#0F172A] font-normal mt-0.5 block">{orgProfile.address || "—"}</span>
                    <span className="text-[12px] text-[#94A3B8] mt-1 block">
                      {[orgProfile.city, orgStateLabel, orgCountryLabel].filter(Boolean).join(", ") || "—"}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      }

      default:
        return null;
    }
  };

  const renderStep = () => {
    if (isEditingPlayer) return renderPlayerEditStep();
    if (isEditingOrganizer) return renderOrganizerEditStep();
    switch (step) {
      case 1:
        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            <div className="px-6 py-4 border-b border-[#E1EFE5] bg-[#FAFCFB] flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] flex items-center justify-center text-[#009A60] shrink-0">
                <User className="w-4.5 h-4.5" />
              </div>
              <div>
                <h4 className="text-[16px] font-semibold text-[#0F172A]">Basic Details</h4>
                <p className="text-[14px] font-normal text-[#64748B]">Essential information about the user</p>
              </div>
            </div>

            <div className="p-5 space-y-5">
              <Field label="Profile Photo" required>
                <div className="relative">
                  {formData.profileImage ? (
                    <div className="relative rounded-full overflow-hidden border border-[#e1efe5] bg-background h-32 w-32 mx-auto">
                      <img src={formData.profileImage} alt="Profile" className="w-full h-full object-cover" />
                      <button onClick={() => setFormData({ ...formData, profileImage: "" })}
                        className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 transition-colors">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div onClick={() => fileInputRef.current?.click()}
                      className={cn("h-32 w-32 mx-auto border-2 border-dashed rounded-full flex flex-col items-center justify-center gap-2 cursor-pointer hover:border-emerald-400 hover:bg-emerald-50/30 transition-all group", showValidation && !formData.profileImage ? "!border-red-500" : "border-[#e1efe5]")}>
                      <div className="w-10 h-10 rounded-full bg-gray-100 group-hover:bg-emerald-100 flex items-center justify-center transition-colors">
                        <Upload className="w-5 h-5 text-gray-400 group-hover:text-openclub-700" />
                      </div>
                      <div className="text-center">
                        <p className="text-[12px] font-medium text-[#475569] group-hover:text-openclub-800">Upload Image</p>
                        <p className="text-[11px] font-normal text-[#94A3B8] mt-0.5">JPG, PNG or WebP</p>
                      </div>
                    </div>
                  )}
                  <input ref={fileInputRef} type="file" accept="image/*" className="hidden"
                    onChange={handleImageChange} />
                </div>
              </Field>

              <div className="grid grid-cols-2 gap-4">
                <Field label="First Name" required>
                  <Input
                    placeholder="Enter first name"
                    value={formData.firstName}
                    onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                    className={cn(showValidation && !formData.firstName && "!border-red-500")}
                  />
                </Field>
                <Field label="Middle Name" required>
                  <Input
                    placeholder="Enter middle name"
                    value={formData.middleName}
                    onChange={(e) => setFormData({ ...formData, middleName: e.target.value })}
                    className={cn(showValidation && !formData.middleName && "!border-red-500")}
                  />
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Field label="Surname" required>
                  <Input
                    placeholder="Enter surname"
                    value={formData.surname}
                    onChange={(e) => setFormData({ ...formData, surname: e.target.value })}
                    className={cn(showValidation && !formData.surname && "!border-red-500")}
                  />
                </Field>
                <Field label="Date of Birth" required>
                  <DatePicker
                    value={formData.dob}
                    onValueChange={(v) => setFormData({ ...formData, dob: v })}
                    buttonClassName={cn(showValidation && !formData.dob && "!border-red-500")}
                    maxDate={maxDobDate}
                  />
                  <p className="text-[12px] font-normal text-[#94A3B8] mt-1 leading-snug">
                    Minimum age: 13. Accounts under 18 require parental/guardian consent.
                  </p>
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Field label="Gender" required>
                  <SearchableSelect
                    value={formData.gender}
                    onValueChange={v => setFormData({ ...formData, gender: v })}
                    options={[
                      { value: "MALE", label: "Male" },
                      { value: "FEMALE", label: "Female" },
                      { value: "OTHER", label: "Other" },
                    ]}
                    triggerClassName={cn(showValidation && !formData.gender && "!border-red-500")}
                    placeholder="Select gender"
                  />
                </Field>
                <Field label="Email Address" required>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <Input
                      placeholder="Enter email address"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className={cn("pl-10", showValidation && !formData.email && "!border-red-500")}
                    />
                  </div>
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Field label="Country" required>
                  <SearchableSelect
                    value={formData.country}
                    onValueChange={v => setFormData({ ...formData, country: v, state: "", city: "" })}
                    options={countryOptions}
                    triggerClassName={cn(showValidation && !formData.country && "!border-red-500")}
                    placeholder="Select country"
                  />
                </Field>
                <Field label="State / Province" required>
                  <SearchableSelect
                    value={formData.state}
                    onValueChange={v => setFormData({ ...formData, state: v, city: "" })}
                    options={stateOptions}
                    disabled={!formData.country}
                    triggerClassName={cn(showValidation && !formData.state && "!border-red-500")}
                    placeholder="Select state / province"
                  />
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Field label="LGA / City" required>
                  {cityOptions.length > 0 ? (
                    <SearchableSelect
                      value={formData.city}
                      onValueChange={v => setFormData({ ...formData, city: v })}
                      options={cityOptions}
                      disabled={!formData.state}
                      triggerClassName={cn(showValidation && !formData.city && "!border-red-500")}
                      placeholder="Select LGA / City"
                    />
                  ) : (
                    <Input
                      placeholder="Enter LGA / city"
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      className={cn(showValidation && !formData.city && "!border-red-500")}
                      disabled={!formData.state}
                    />
                  )}
                </Field>
                <Field label="Phone Number" required>
                  <div className="flex gap-2">
                    <div className="h-10 px-3 bg-background border border-[#e1efe5] rounded-lg flex items-center justify-center text-[14px] font-normal text-[#64748B] shrink-0 min-w-[60px]">
                      +{countryCode}
                    </div>
                    <div className="relative flex-1">
                      <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <Input
                        placeholder="Enter phone number"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value.replace(/\D/g, "") })}
                        className={cn("pl-10", showValidation && !formData.phone && "!border-red-500")}
                      />
                    </div>
                  </div>
                </Field>
              </div>

              <Field label="Address" required>
                <textarea
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="Enter full address"
                  className={cn("flex h-24 w-full rounded-xl border border-[#E8ECEA] shadow-xs bg-[#F5F7F6] px-3 py-2 text-[15px] font-normal text-[#334155] transition-all placeholder:text-[#94A3B8] focus:bg-white focus:border-[#12A862] focus:ring-[3px] focus:ring-[#12A862]/25 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 resize-none", showValidation && !formData.address.trim() && "!border-red-500")}
                />
              </Field>

              <div className="grid grid-cols-2 gap-4 items-start">
                {formData.roles.includes("PLAYER") ? (
                  <Field label="Playing Handicap" required>
                    <div className="relative">
                      <Input
                        type="number"
                        min={-10}
                        max={54}
                        step="0.1"
                        placeholder="e.g. 15.4"
                        value={formData.handicap}
                        onChange={(e) => setFormData({ ...formData, handicap: e.target.value })}
                        className={cn("pr-16 font-normal text-openclub-800", showValidation && !formData.handicap && "!border-red-500")}
                      />
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-openclub-700 bg-emerald-50 px-1.5 py-0.5 rounded">MAX 54</span>
                    </div>
                  </Field>
                ) : <div />}

                <Field label="Account Status" required>
                  <SearchableSelect
                    value={formData.status}
                    onValueChange={v => setFormData({ ...formData, status: v as any })}
                    options={[
                      { value: "ACTIVE", label: "Active" },
                      { value: "SUSPENDED", label: "Suspended" },
                    ]}
                    triggerClassName=""
                  />
                </Field>
              </div>

              {formData.roles.includes("PLAYER") && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                  <Field label="Player Classification">
                    <SearchableSelect
                      value={formData.classification}
                      onValueChange={(v) =>
                        setFormData((prev) => ({
                          ...prev,
                          classification: v as "BEGINNER" | "AMATEUR" | "PROFESSIONAL",
                          handicap: v === "PROFESSIONAL" ? "0" : prev.handicap,
                        }))
                      }
                      options={[
                        { value: "AMATEUR", label: "Amateur" },
                        { value: "BEGINNER", label: "Beginner" },
                        { value: "PROFESSIONAL", label: "Professional (PRO.)" },
                      ]}
                      searchable={false}
                    />
                  </Field>

                  <Field label="Home Golf Club">
                    <SearchableSelect
                      value={formData.homeClubName}
                      onValueChange={(v) =>
                        setFormData((prev) => ({
                          ...prev,
                          homeClubName: v,
                        }))
                      }
                      options={
                        formData.homeClubName &&
                        !playerClubOptions.some((o) => o.value === formData.homeClubName)
                          ? [
                              { value: formData.homeClubName, label: formData.homeClubName },
                              ...playerClubOptions,
                            ]
                          : playerClubOptions
                      }
                      placeholder="Select Home Golf Club"
                      searchPlaceholder="Search all clubs & courses..."
                      searchable={true}
                    />
                  </Field>

                  {formData.classification === "PROFESSIONAL" && (
                    <Field label="Pro Tour / PGA ID (Optional)">
                      <Input
                        placeholder="e.g. PGA-NG-2026-042"
                        value={formData.proTourId}
                        onChange={(e) => setFormData({ ...formData, proTourId: e.target.value })}
                      />
                    </Field>
                  )}
                </div>
              )}

              {formData.roles.includes("PLAYER") && formData.classification === "PROFESSIONAL" && (
                <div className="rounded-2xl border border-[#E1EFE5] bg-[#F5FAF6] p-4 sm:p-5 space-y-4">
                  <div
                    className="flex items-center justify-between gap-4 cursor-pointer"
                    onClick={() =>
                      setFormData((prev) => ({ ...prev, isVerifiedPro: !prev.isVerifiedPro }))
                    }
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[14px] font-semibold text-[#0F172A]">
                          Verified Club Pro (Coaching Enabled)
                        </span>
                        {formData.isVerifiedPro && (
                          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#E8F5ED] text-[#009A60]">
                            VERIFIED PRO
                          </span>
                        )}
                      </div>
                      <p className="text-[13px] font-normal text-[#64748B] mt-0.5">
                        Approve this professional golfer to list paid coaching services and accept bookings at their home club.
                      </p>
                    </div>
                    <div
                      className={cn(
                        "relative w-11 h-6 rounded-full transition-colors shrink-0",
                        formData.isVerifiedPro ? "bg-[#009A60]" : "bg-[#D1DDD6]",
                      )}
                    >
                      <div
                        className={cn(
                          "absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all",
                          formData.isVerifiedPro ? "left-6" : "left-1",
                        )}
                      />
                    </div>
                  </div>

                  {formData.isVerifiedPro && (
                    <div className="pt-3 border-t border-[#E1EFE5] space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Field label="Coaching Experience (Years)">
                          <Input
                            type="number"
                            min={0}
                            max={60}
                            placeholder="e.g. 10"
                            value={formData.proExperienceYears}
                            onChange={(e) =>
                              setFormData({ ...formData, proExperienceYears: e.target.value })
                            }
                          />
                        </Field>
                        <Field label="Coaching Bio (Optional)">
                          <Input
                            placeholder="e.g. PGA-certified coach focusing on swing & short game"
                            value={formData.proBio}
                            onChange={(e) => setFormData({ ...formData, proBio: e.target.value })}
                          />
                        </Field>
                      </div>
                      <div>
                        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2">
                          Coaching Specialties
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {["Full Swing", "Short Game", "Putting", "Playing Lesson", "Juniors"].map(
                            (spec) => {
                              const active = formData.proSpecialties.includes(spec);
                              return (
                                <button
                                  key={spec}
                                  type="button"
                                  onClick={() =>
                                    setFormData((prev) => ({
                                      ...prev,
                                      proSpecialties: active
                                        ? prev.proSpecialties.filter((s) => s !== spec)
                                        : [...prev.proSpecialties, spec],
                                    }))
                                  }
                                  className={cn(
                                    "px-3.5 py-1.5 rounded-full text-[13px] font-medium border transition-all cursor-pointer",
                                    active
                                      ? "bg-[#009A60] border-[#009A60] text-white font-semibold"
                                      : "bg-white border-[#E1EFE5] text-[#475569] hover:border-[#009A60]/50",
                                  )}
                                >
                                  {spec}
                                </button>
                              );
                            },
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

            </div>
          </div>
        );
      case 2:
        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300 flex flex-col h-full">
            {/* Header */}
            <div className="px-6 py-4 border-b border-[#E1EFE5] bg-[#FAFCFB] flex items-center gap-3.5 shrink-0">
              <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] flex items-center justify-center text-[#009A60] shrink-0">
                <ShieldCheck className="w-4.5 h-4.5" />
              </div>
              <div>
                <h4 className="text-[16px] font-semibold text-[#0F172A]">Role & Permissions</h4>
                <p className="text-[14px] font-normal text-[#64748B]">Select a role — permissions will auto-apply and can be customised.</p>
              </div>
            </div>

            <div className="flex flex-1" style={{ minHeight: 0 }}>

              {/* Left — Roles */}
              <div className="w-[240px] border-r border-[#e1efe5] bg-background/30 shrink-0 p-3 flex flex-col gap-2">
                {AVAILABLE_ROLES.map(role => {
                  const active = formData.roles.includes(role.id);
                  return (
                    <div
                      key={role.id}
                      onClick={() => {
                        const newRoles = [role.id];
                        setFormData({
                          ...formData,
                          roles: newRoles,
                          permissions: mergeRolePermissions(newRoles),
                          handicap: role.id === "PLAYER" ? "20" : ""
                        });
                      }}
                      className={cn(
                        "flex items-start gap-2.5 p-3 rounded-2xl border cursor-pointer transition-all",
                        active ? "border-[#009A60] bg-[#F4FDF8] ring-1 ring-[#009A60]/15" : "bg-white border-[#E1EFE5] hover:border-emerald-200 hover:bg-[#F8FBF9]"
                      )}
                    >
                      <div className={cn("w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 transition-all duration-200", active ? "border-[#009A60] bg-white" : "border-[#E1EFE5] bg-white")}>
                        {active && <div className="w-2 h-2 rounded-full bg-[#009A60] animate-in zoom-in-50 duration-200" />}
                      </div>
                      <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center shrink-0", role.bg)}>
                        <role.icon className={cn("w-3.5 h-3.5", role.color)} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[14px] font-semibold text-[#0F172A] leading-tight">{role.label}</p>
                        <p className="text-[12px] font-normal text-[#64748B] mt-0.5 leading-snug">{role.desc}</p>
                      </div>
                    </div>
                  );
                })}

                {/* Info note */}
                <div className="mt-1 rounded-2xl bg-[#F4FBF7] border border-[#E1EFE5] px-4 py-3.5 flex items-center gap-2.5">
                  <InformationCircleIcon className="w-4 h-4 text-[#009A60] shrink-0" />
                  <p className="text-[13px] font-medium text-[#009A60]">
                    Select a single role. Permissions will auto-apply and can be customised below.
                  </p>
                </div>
              </div>

              {/* Right — Permissions Table */}
              <div className="flex-1 min-w-0">
                {/* Column headers */}
                <div className="grid border-b border-[#e1efe5] bg-background/60" style={{ gridTemplateColumns: "1fr repeat(5, 52px)" }}>
                  <div className="px-4 py-2 text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em]">Module</div>
                  {PERMISSION_ACTIONS.map(a => (
                    <div key={a} className="py-2 text-center text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em]">{a}</div>
                  ))}
                </div>

                {/* Rows */}
                {PERMISSIONS_LIST.map((perm, rowIdx) => (
                  <div
                    key={perm.id}
                    className={cn(
                      "grid items-center transition-colors hover:bg-emerald-50/20",
                      rowIdx < PERMISSIONS_LIST.length - 1 && "border-b border-gray-50"
                    )}
                    style={{ gridTemplateColumns: "1fr repeat(5, 52px)" }}
                  >
                    {/* Module label */}
                    <div className="flex items-center gap-2.5 px-4 py-2.5">
                      <div className="w-7 h-7 rounded-lg bg-emerald-50 text-openclub-800 flex items-center justify-center shrink-0">
                        <perm.icon className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <p className="text-[14px] font-medium text-[#0F172A] leading-tight">{perm.label}</p>
                        <p className="text-[12px] font-normal text-[#94A3B8] leading-tight mt-0.5">{perm.desc}</p>
                      </div>
                    </div>

                    {/* Checkboxes */}
                    {PERMISSION_ACTIONS.map(action => {
                      const key = action.toLowerCase();
                      const checked = formData.permissions[perm.id]?.[key] || false;
                      return (
                        <div key={action} className="flex justify-center">
                          <button
                            type="button"
                            onClick={() => {
                              const current = formData.permissions[perm.id] || {};
                              setFormData({
                                ...formData,
                                permissions: { ...formData.permissions, [perm.id]: { ...current, [key]: !checked } }
                              });
                            }}
                            className={cn(
                              "w-4 h-4 rounded border-2 flex items-center justify-center transition-all",
                              checked
                                ? "bg-openclub-700 border-openclub-700"
                                : "bg-white border-gray-300 hover:border-emerald-400"
                            )}
                          >
                            {checked && <Check className="w-2.5 h-2.5 text-white" />}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ))}

                {/* Role summary badge row */}
                {formData.roles.length > 0 && (
                  <div className="px-4 py-2 border-t border-[#e1efe5] bg-background/40 flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] mr-1">Active roles:</span>
                    {formData.roles.map(r => {
                      const rMeta = AVAILABLE_ROLES.find(x => x.id === r);
                      return (
                        <span key={r} className={cn("px-2 py-0.5 rounded-full text-[12px] font-semibold border", rMeta?.bg, rMeta?.color, "border-current border-opacity-30")}>
                          {rMeta?.label}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      case 3: {
        const fullNameStr = `${formData.firstName} ${formData.middleName} ${formData.surname}`.replace(/\s+/g, ' ').trim();
        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            {/* Premium Replica of Organizer Profile from screenshot */}
            <div className="p-5 space-y-4 animate-in fade-in slide-in-from-bottom-3 duration-300">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-[#e1efe5] pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-[16px] font-semibold text-[#0F172A]">Organizer Profile</h4>
                    <span className="px-2 py-0.5 text-[12px] font-semibold bg-[#8b5cf6]/10 text-[#8b5cf6] rounded-full uppercase">Selected</span>
                  </div>
                  <p className="text-[14px] font-normal text-[#64748B] mt-0.5">Details about the organizer or organization.</p>
                </div>
              </div>

              {/* Name & Type */}
              <div className="grid grid-cols-2 gap-4">
                <Field label="Organization Name" required>
                  <Input
                    value={orgProfile.name}
                    onChange={(e) => setOrgProfile({ ...orgProfile, name: e.target.value })}
                    placeholder="e.g. Lakowe Golf Club"
                    className={cn("", showValidation && !orgProfile.name.trim() && "!border-red-500")}
                  />
                </Field>
                <Field label="Organization Type" required>
                  <SearchableSelect
                    value={orgProfile.type}
                    onValueChange={(v) => setOrgProfile({ ...orgProfile, type: v })}
                    options={[
                      { value: "Golf Club", label: "Golf Club" },
                      { value: "Tournament Organizer", label: "Tournament Organizer" },
                      { value: "Sports Association", label: "Sports Association" },
                      { value: "Other", label: "Other" }
                    ]}
                    triggerClassName={cn("", showValidation && !orgProfile.type.trim() && "!border-red-500")}
                  />
                </Field>
              </div>

              {orgProfile.type === "Other" && (
                <div className="animate-in fade-in slide-in-from-top-2 duration-200">
                  <Field label="Specify Organization Type" required>
                    <Input
                      value={orgProfile.customType}
                      onChange={(e) => setOrgProfile({ ...orgProfile, customType: e.target.value })}
                      placeholder="Enter organization type"
                      className={cn("", showValidation && !orgProfile.customType.trim() && "!border-red-500")}
                    />
                  </Field>
                </div>
              )}

              {/* Logo & Website */}
              <div className="grid grid-cols-2 gap-4">
                <Field label="Organization Logo" required>
                  <div className="relative h-[100px]">
                    {orgProfile.logo ? (
                      <div className="relative rounded-xl overflow-hidden border border-[#e1efe5] bg-background h-[100px] w-[100px] mx-auto">
                        <img src={orgProfile.logo} alt="Logo" className="w-full h-full object-cover" />
                        <button type="button" onClick={() => setOrgProfile({ ...orgProfile, logo: "" })}
                          className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 transition-colors">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div onClick={() => orgLogoInputRef.current?.click()}
                        className={cn("h-[100px] w-full border-2 border-dashed rounded-xl flex flex-col items-center justify-center gap-1.5 cursor-pointer hover:border-emerald-400 hover:bg-emerald-50/30 transition-all group", showValidation && !orgProfile.logo ? "!border-red-500" : "border-[#e1efe5]")}>
                        <div className="w-8 h-8 rounded-full bg-gray-100 group-hover:bg-emerald-100 flex items-center justify-center transition-colors">
                          <Upload className="w-4 h-4 text-gray-400 group-hover:text-openclub-700" />
                        </div>
                        <div className="text-center">
                          <p className="text-[12px] font-medium text-[#475569] group-hover:text-openclub-800">Upload Logo</p>
                          <p className="text-[11px] font-normal text-[#94A3B8] mt-0.5">JPG, PNG or WebP</p>
                        </div>
                      </div>
                    )}
                    <input ref={orgLogoInputRef} type="file" accept="image/*" className="hidden"
                      onChange={handleOrgLogoChange} />
                  </div>
                </Field>
                <Field label="Website" optional>
                  <div className="relative flex flex-col gap-1">
                    <Input
                      value={orgProfile.website}
                      onChange={(e) => setOrgProfile({ ...orgProfile, website: e.target.value })}
                      placeholder="e.g. https://lakowegolfclub.com"
                      className=""
                    />
                    <p className="text-[12px] font-normal text-[#94A3B8]">Optional website or social link</p>
                  </div>
                </Field>
              </div>

              {/* Country & State / Province */}
              <div className="grid grid-cols-2 gap-4">
                <Field label="Country" required>
                  <SearchableSelect
                    value={orgProfile.country}
                    onValueChange={v => setOrgProfile({ ...orgProfile, country: v, state: "", city: "" })}
                    options={countryOptions}
                    triggerClassName={cn(showValidation && !orgProfile.country && "!border-red-500")}
                    placeholder="Select country"
                  />
                </Field>
                <Field label="State / Province" required>
                  <SearchableSelect
                    value={orgProfile.state}
                    onValueChange={v => setOrgProfile({ ...orgProfile, state: v, city: "" })}
                    options={orgStateOptions}
                    disabled={!orgProfile.country}
                    triggerClassName={cn(showValidation && !orgProfile.state && "!border-red-500")}
                    placeholder="Select state / province"
                  />
                </Field>
              </div>

              {/* LGA / City */}
              <div>
                <Field label="LGA / City" required>
                  {orgCityOptions.length > 0 ? (
                    <SearchableSelect
                      value={orgProfile.city}
                      onValueChange={v => setOrgProfile({ ...orgProfile, city: v })}
                      options={orgCityOptions}
                      disabled={!orgProfile.state}
                      triggerClassName={cn(showValidation && !orgProfile.city && "!border-red-500")}
                      placeholder="Select LGA / City"
                    />
                  ) : (
                    <Input
                      placeholder="Enter LGA / city"
                      value={orgProfile.city}
                      onChange={(e) => setOrgProfile({ ...orgProfile, city: e.target.value })}
                      className={cn(showValidation && !orgProfile.city && "!border-red-500")}
                      disabled={!orgProfile.state}
                    />
                  )}
                </Field>
              </div>

              {/* Organization Address (Relocated under Country, State, LGA!) */}
              <Field label="Organization Address" required>
                <div className="relative">
                  <textarea
                    value={orgProfile.address}
                    onChange={(e) => setOrgProfile({ ...orgProfile, address: e.target.value.slice(0, 200) })}
                    placeholder="KM 42, Lekki-Epe Expressway, Lakowe, Ibeju-Lekki, Lagos State, Nigeria."
                    className={cn("w-full h-[70px] rounded-xl border shadow-xs bg-[#F5F7F6] px-3 py-2 text-[15px] font-normal transition-all focus:bg-white focus:border-[#12A862] focus:ring-[3px] focus:ring-[#12A862]/25 focus-visible:outline-none resize-none pr-12 text-[#334155] placeholder:text-[#94A3B8]", showValidation && !orgProfile.address.trim() ? "!border-red-500" : "border-[#E8ECEA]")}
                  />
                  <span className="absolute bottom-2 right-2 text-[12px] text-[#94A3B8] font-normal">
                    {orgProfile.address.length}/200
                  </span>
                </div>
              </Field>

              {/* Contact Person Details */}
              <div className="border-t border-[#e1efe5] pt-4 mt-2">
                <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] block mb-3">Contact Person Details</span>

                {/* Contact Person Name & Email */}
                <div className="grid grid-cols-2 gap-4">
                  <Field label="Contact Person Name" required>
                    <div className="relative">
                      <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <Input
                        value={fullNameStr}
                        disabled
                        className="pl-10 bg-background border-[#e1efe5] text-gray-500 font-normal cursor-not-allowed select-none"
                      />
                    </div>
                  </Field>
                  <Field label="Contact Person Email" required>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <Input
                        value={formData.email}
                        disabled
                        className="pl-10 bg-background border-[#e1efe5] text-gray-500 font-normal cursor-not-allowed select-none"
                      />
                    </div>
                  </Field>
                </div>

                {/* Contact Person Phone Number */}
                <div className="mt-4">
                  <Field label="Contact Person Phone Number" required>
                    <div className="flex gap-2">
                      <div className="h-10 px-3 bg-background border border-[#e1efe5] rounded-lg flex items-center justify-center text-[14px] font-normal text-[#64748B] shrink-0 min-w-[60px] select-none">
                        +{countryCode}
                      </div>
                      <div className="relative flex-1">
                        <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <Input
                          value={formData.phone}
                          disabled
                          className="pl-10 bg-background border-[#e1efe5] text-gray-500 font-normal cursor-not-allowed select-none"
                        />
                      </div>
                    </div>
                  </Field>
                </div>
              </div>

              {/* About the Organization */}
              <Field label="About the Organization" optional>
                <div className="relative">
                  <textarea
                    value={orgProfile.about}
                    onChange={(e) => setOrgProfile({ ...orgProfile, about: e.target.value.slice(0, 500) })}
                    placeholder="Lakowe Golf Club is a premier golf destination offering world-class facilities..."
                    className="w-full h-20 rounded-xl border border-[#E8ECEA] shadow-xs bg-[#F5F7F6] px-3 py-2 text-[15px] font-normal transition-all focus:bg-white focus:border-[#12A862] focus:ring-[3px] focus:ring-[#12A862]/25 focus-visible:outline-none resize-none pr-12 text-[#334155] placeholder:text-[#94A3B8]"
                  />
                  <span className="absolute bottom-2 right-2 text-[12px] text-[#94A3B8] font-normal">
                    {orgProfile.about.length}/500
                  </span>
                </div>
              </Field>

              {/* Social Media Links */}
              <div>
                <span className="text-[14px] font-medium text-[#334155] block mb-1.5">Social Media (Optional)</span>
                <div className="flex gap-3 items-center">
                  <div className="flex-1 flex gap-2.5 items-center border border-[#e1efe5] rounded-xl px-3 py-2 bg-background/30">
                    <span className="text-[#94A3B8] text-[12px] font-medium w-4 text-center">f</span>
                    <input
                      value={orgProfile.facebook}
                      onChange={(e) => setOrgProfile({ ...orgProfile, facebook: e.target.value })}
                      placeholder="facebook.com/handle"
                      className="bg-transparent border-none text-[15px] font-normal focus:ring-0 w-full focus:outline-none text-[#0F172A] placeholder:text-[#94A3B8] p-0"
                    />
                  </div>
                  <div className="flex-1 flex gap-2.5 items-center border border-[#e1efe5] rounded-xl px-3 py-2 bg-background/30">
                    <span className="text-[#94A3B8] text-[12px] font-medium w-4 text-center">in</span>
                    <input
                      value={orgProfile.instagram}
                      onChange={(e) => setOrgProfile({ ...orgProfile, instagram: e.target.value })}
                      placeholder="instagram.com/handle"
                      className="bg-transparent border-none text-[15px] font-normal focus:ring-0 w-full focus:outline-none text-[#0F172A] placeholder:text-[#94A3B8] p-0"
                    />
                  </div>
                  <Button type="button" variant="outline" className="rounded-xl border-[#e1efe5] text-[#334155] text-[14px] py-2 h-9 px-4 shrink-0 hover:bg-background font-medium">
                    + Add more
                  </Button>
                </div>
              </div>

            </div>
          </div>
        );
      }
      case 4: {
        const birthDate = formData.dob ? new Date(formData.dob) : null;
        let isJunior = false;
        let ageText = "";

        if (birthDate) {
          const today = new Date();
          let age = today.getFullYear() - birthDate.getFullYear();
          const m = today.getMonth() - birthDate.getMonth();
          if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
            age--;
          }
          isJunior = age < 18;
          ageText = `(${age} years old)`;
        }

        const countryObj = Country.getCountryByCode(formData.country);
        const countryLabel = countryObj?.name || formData.country;
        const stateObj = State.getStateByCodeAndCountry(formData.state, formData.country);
        const stateLabel = stateObj?.name || formData.state;
        const cityLabel = formData.city;

        // Get modules with at least one custom permission enabled
        const activeModules = PERMISSIONS_LIST.filter(perm => {
          const acts = formData.permissions[perm.id] || {};
          return Object.values(acts).some(v => v === true);
        });

        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300 p-5 space-y-4">
            {/* Friendly Hero Card */}
            <div className="rounded-2xl border border-emerald-100 bg-white p-4 flex items-center gap-4">
              <div className="w-14 h-14 rounded-full border-2 border-white shadow-sm overflow-hidden flex items-center justify-center shrink-0">
                {formData.profileImage ? (
                  <img src={formData.profileImage} className="w-full h-full object-cover" />
                ) : (
                  <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(formData.email || formData.firstName || "user")}`} className="w-full h-full object-cover" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#009A60] block">New User Account</span>
                <h4 className="text-[16px] font-semibold text-[#0F172A] flex items-center gap-2 mt-1 leading-tight">
                  {formData.firstName} {formData.middleName} {formData.surname}
                </h4>
                <p className="text-[12px] font-normal text-[#94A3B8] truncate leading-tight">{formData.email}</p>
              </div>
              <div className="flex flex-col gap-1 items-end shrink-0">
                <div className="flex gap-1 flex-wrap justify-end">
                  {formData.roles.map(r => (
                    <span key={r} className={cn(
                      "px-2 py-0.5 rounded-md text-[12px] font-semibold uppercase border",
                      r === "SUPER_ADMIN" ? "bg-rose-50 text-rose-600 border-rose-100" :
                        r === "CLUB_ADMIN" ? "bg-blue-50 text-blue-600 border-blue-100" :
                          "bg-emerald-50 text-openclub-800 border-emerald-100"
                    )}>
                      {r.replace("_", " ")}
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-1.5 text-[12px] font-normal text-[#64748B] mt-0.5">
                  <span className={cn("w-2 h-2 rounded-full", formData.status === "ACTIVE" ? "bg-openclub-700" : "bg-amber-500")} />
                  <span>{formData.status} Status</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {/* Left Column — Personal details */}
              <div className="rounded-2xl border border-[#e1efe5] bg-white p-4 space-y-3.5 shadow-sm">
                <div className="flex items-center gap-2 border-b border-[#e1efe5] pb-2">
                  <User className="w-3.5 h-3.5 text-gray-400" />
                  <h5 className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em]">Personal & Contact Info</h5>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] block">Gender</span>
                    <span className="text-[14px] text-[#0F172A] font-normal">{formData.gender === "MALE" ? "Male" : formData.gender === "FEMALE" ? "Female" : formData.gender === "OTHER" ? "Other" : formData.gender}</span>
                  </div>
                  <div>
                    <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] block">Date of Birth</span>
                    <span className="text-[14px] text-[#0F172A] font-normal">{formData.dob ? `${formData.dob} ${ageText}` : "—"}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] block">Phone Number</span>
                    <span className="text-[14px] text-[#0F172A] font-normal">{formData.phone ? `+${countryCode} ${formData.phone}` : "—"}</span>
                  </div>
                  <div>
                    <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] block">Email Address</span>
                    <span className="text-[14px] text-[#0F172A] font-normal truncate block">{formData.email}</span>
                  </div>
                </div>

                <div>
                  <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] block">Address Details</span>
                  <span className="text-[14px] text-[#0F172A] font-normal block leading-tight mt-0.5">{formData.address}</span>
                  <span className="text-[12px] text-[#94A3B8] font-normal block mt-1.5 leading-snug">{cityLabel}, {stateLabel}, {countryLabel}</span>
                </div>
              </div>

              {/* Right Column — Role, Organization and Permissions */}
              <div className="rounded-2xl border border-[#e1efe5] bg-white p-4 space-y-3.5 shadow-sm flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 border-b border-[#e1efe5] pb-2 mb-3">
                    <ShieldCheck className="w-3.5 h-3.5 text-gray-400" />
                    <h5 className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em]">Access & Permissions</h5>
                  </div>

                  <div className="grid grid-cols-2 gap-3.5">
                    {formData.roles.includes("PLAYER") && (
                      <div>
                        <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] block">Playing Handicap</span>
                        <span className="text-[12px] text-openclub-800 font-semibold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100 inline-block mt-0.5">{formData.handicap}</span>
                      </div>
                    )}
                    {(formData.roles.includes("CLUB_ADMIN") || formData.roles.includes("MARKER")) && (
                      <div className="col-span-2 space-y-2 border-t border-[#e1efe5] pt-2.5 mt-1">
                        <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] block">Organization Details</span>
                        <div className="grid grid-cols-2 gap-3.5">
                          <div>
                            <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] block">Name</span>
                            <span className="text-[14px] text-[#0F172A] font-normal truncate block mt-0.5">{orgProfile.name || "—"}</span>
                          </div>
                          <div>
                            <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] block">Type</span>
                            <span className="text-[12px] text-openclub-800 font-semibold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100 inline-block mt-1">
                              {orgProfile.type === "Other" ? orgProfile.customType : orgProfile.type || "—"}
                            </span>
                          </div>
                        </div>
                        <div>
                          <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] block">Address</span>
                          <span className="text-[14px] text-[#64748B] font-normal block leading-tight mt-1">{orgProfile.address || "—"}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-2">
                  <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] block mb-1.5">Authorized Modules ({activeModules.length})</span>
                  <div className="flex gap-1.5 flex-wrap">
                    {activeModules.length > 0 ? (
                      activeModules.map(perm => (
                        <div key={perm.id} className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-background border border-[#e1efe5] text-[12px] text-[#475569] font-normal">
                          <perm.icon className="w-3 h-3 text-openclub-700 shrink-0" />
                          <span className="truncate max-w-[100px]">{perm.label}</span>
                        </div>
                      ))
                    ) : (
                      <span className="text-[12px] text-[#94A3B8] font-normal italic">No modules authorized</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      }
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
              <h1 className="text-[20px] font-semibold text-[#0F172A]">
                {isEditingPlayer ? "Edit Player" : isEditingOrganizer ? "Edit Organizer" : "Add User"}
              </h1>
              <p className="text-[14px] font-normal text-[#64748B] mt-0.5">
                {isEditingPlayer
                  ? "Update player identity, demographics, and club handicap step by step"
                  : isEditingOrganizer
                    ? "Update contact person, organization identity, and location step by step"
                    : "Setup and configure a new platform user step by step"}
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
                    {activeSteps.map((_, i) => (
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
                    {activeSteps.map((name, i) => {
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
                        {step} of {activeSteps.length}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#E8F5ED] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#009A60] transition-all duration-300"
                        style={{ width: `${(step / activeSteps.length) * 100}%` }}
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
                      <div className="h-4 w-40 rounded-lg bg-[#E1EFE5]" />
                      <div className="h-3 w-64 rounded-md bg-[#EDF4EF]" />
                    </div>
                  </div>
                  <div className="p-6 space-y-6">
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
                    <div className="space-y-2">
                      <div className="h-3 w-32 rounded bg-[#E8EFEA]" />
                      <div className="h-11 w-full rounded-xl bg-[#EEF4F0]" />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div className="space-y-2">
                        <div className="h-3 w-28 rounded bg-[#E8EFEA]" />
                        <div className="h-11 w-full rounded-xl bg-[#EEF4F0]" />
                      </div>
                      <div className="space-y-2">
                        <div className="h-3 w-28 rounded bg-[#E8EFEA]" />
                        <div className="h-11 w-full rounded-xl bg-[#EEF4F0]" />
                      </div>
                    </div>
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
                {step < activeSteps.length ? (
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
                    {loading ? (editingUser ? "Saving Changes..." : "Creating User...") : (editingUser ? "Save Changes" : "Save User")}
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
      title={editingUser ? "Edit User Details" : "Add New User"}
      size="xl"
      footer={
        <div className="flex justify-between w-full">
          <Button variant="outline" onClick={handleBack} disabled={step === 1 || loading}>Back</Button>
          <div className="flex gap-3">
            <Button variant="outline" onClick={onClose} disabled={loading}>Cancel</Button>
            {step < activeSteps.length ? (
              <Button onClick={handleNext} className="bg-[#15803D] hover:bg-[#166534] text-white px-6">
                Next Step →
              </Button>
            ) : (
              <Button onClick={handleSubmit} disabled={loading} className="bg-[#15803D] hover:bg-[#166534] text-white px-6">
                {loading ? (editingUser ? "Saving Changes..." : "Creating User...") : (editingUser ? "Save Changes" : "Save User")}
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-8 h-full flex flex-col">
        {/* Step Indicators - Consistent Multistep UI Style */}
        <div className="flex gap-1 border-b border-[#e1efe5] pb-4 shrink-0 overflow-x-auto no-scrollbar">
          {activeSteps.map((name, i) => {
            const active = step === i + 1;
            const past = step > i + 1;
            return (
              <div key={i} className="flex flex-col items-center flex-1 gap-1 min-w-[70px]">
                <div className={cn(
                  "w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-normal transition-all duration-300",
                  active ? "bg-[#15803D] text-white shadow-sm ring-4 ring-emerald-50" :
                    past ? "bg-emerald-100 text-openclub-800" :
                      "bg-gray-100 text-gray-400"
                )}>
                  {past ? <Check className="w-4 h-4 stroke-[3px]" /> : i + 1}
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

        {/* Content Area */}
        <div className="w-full flex-1 min-h-0">
          {renderStep()}
        </div>
      </div>
    </Modal>
  );
}
