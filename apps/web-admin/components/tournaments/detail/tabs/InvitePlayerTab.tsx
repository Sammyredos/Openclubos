"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Papa from "papaparse";
import { Country } from "country-state-city";
import {
  Mail,
  Plus,
  UserPlus,
  Trash2,
  Upload,
  Download,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle2,
  Award,
  Ban,
  ChevronDown,
  Search,
} from "lucide-react";
import { LuxuryClubCrest } from "@/app/mobile-preview/_components/LuxuryClubCrest";
import {
  TrophyIcon as SolidTrophy,
  FlagIcon as SolidFlag,
  StarIcon as SolidStar,
  ShieldCheckIcon as SolidShieldCheck,
  SparklesIcon as SolidSparkles,
  UserPlusIcon as SolidUserPlus,
  UsersIcon as SolidUsers,
} from "@heroicons/react/24/solid";
import { Button } from "@/components/ui/button";
import { SearchableSelect } from "@/components/ui/input";
import {
  cn,
  getGolfCategory,
  GOLF_DIVISIONS,
  normalizeTournamentDivisions,
} from "@/lib/utils";
import type { InvitePlayerInput } from "@/lib/api/registrations";
import { getCourses, type Course } from "@/lib/api/courses";
import { toast } from "sonner";

type InviteSubTab = "mail" | "import" | "manual";

interface ParsedImportRow extends InvitePlayerInput {
  rowIndex: number;
  error?: string;
}

interface ManualFieldErrors {
  firstName?: string;
  surname?: string;
  email?: string;
  phone?: string;
  division?: string;
  handicap?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Exact TopNav "Search anything here..." control height (h-10), typography, and bg — no box shadow
const CONTROL_INPUT_CLASS =
  "w-full h-10 rounded-xl bg-[#F5F7F6] border border-[#E8ECEA] px-3.5 text-[15px] font-normal leading-normal text-[#334155] placeholder:text-[#94A3B8] transition-all focus:outline-none focus:bg-[#F5F7F6] focus:border-[#E8ECEA] focus:ring-[3px] focus:ring-[#12A862]/25 disabled:opacity-50 disabled:cursor-not-allowed";

const CONTROL_LABEL_CLASS =
  "block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B] mb-2";

function normalizePhoneDigits(phone?: string | null): string {
  return String(phone || "").replace(/\D+/g, "");
}

function normalizeFullName(first?: string | null, last?: string | null): string {
  return `${String(first || "").trim()} ${String(last || "").trim()}`
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function MaleIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="10" cy="14" r="5" />
      <path d="M19 5l-5.4 5.4" />
      <path d="M15 5h4v4" />
    </svg>
  );
}

function FemaleIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="12" cy="9" r="5" />
      <path d="M12 14v7" />
      <path d="M9 18h6" />
    </svg>
  );
}

function renderDivisionIcon(div: string) {
  switch (div) {
    case "Professional":
      return <SolidTrophy className="w-3.5 h-3.5 shrink-0" />;
    case "Amateur":
      return <SolidFlag className="w-3.5 h-3.5 shrink-0" />;
    case "Seniors":
      return <SolidStar className="w-3.5 h-3.5 shrink-0" />;
    case "Veteran":
      return <SolidShieldCheck className="w-3.5 h-3.5 shrink-0" />;
    case "Juniors":
      return <SolidSparkles className="w-3.5 h-3.5 shrink-0" />;
    case "Guest":
      return <SolidUserPlus className="w-3.5 h-3.5 shrink-0" />;
    default:
      return <SolidUsers className="w-3.5 h-3.5 shrink-0" />;
  }
}

function getClassificationBadgeMeta(
  handicapVal: number | null,
  isPro: boolean
): { label: string; className: string } {
  if (isPro) {
    return {
      label: "Professional",
      className: "bg-[#0F172A] text-white border-[#0F172A]",
    };
  }
  if (handicapVal === null || Number.isNaN(handicapVal)) {
    return {
      label: "Amateur",
      className: "bg-[#E8F5ED] text-[#009A60] border-[#E1EFE5]",
    };
  }
  const cat = getGolfCategory(handicapVal);
  if (handicapVal === 0) {
    return {
      label: "Scratch · Category 1",
      className: "bg-[#E8F5ED] text-[#009A60] border-emerald-200",
    };
  }
  if (cat === "Category 1") {
    return {
      label: "Category 1 (0–5)",
      className: "bg-[#E8F5ED] text-[#009A60] border-emerald-200",
    };
  }
  if (cat === "Category 2") {
    return {
      label: "Category 2 (6–12)",
      className: "bg-sky-50 text-sky-700 border-sky-200",
    };
  }
  if (cat === "Category 3") {
    return {
      label: "Category 3 (13–20)",
      className: "bg-amber-50 text-amber-700 border-amber-200",
    };
  }
  if (cat === "Category 4") {
    return {
      label: "Category 4 (21–28)",
      className: "bg-purple-50 text-purple-700 border-purple-200",
    };
  }
  return {
    label: "Category 5/6 (29+)",
    className: "bg-slate-100 text-slate-700 border-slate-200",
  };
}

function normalizeHeaderKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function pickColumn(row: Record<string, any>, aliases: string[]): string {
  for (const [rawKey, val] of Object.entries(row)) {
    const norm = normalizeHeaderKey(rawKey);
    if (aliases.includes(norm) && val !== undefined && val !== null) {
      return String(val).trim();
    }
  }
  return "";
}

export function InvitePlayerTab({ ctx }: { ctx: any }) {
  const {
    activeTab,
    isSuperAdmin,
    router,
    pathname,
    searchParams,
    selectedTournament,
    registrationsAll,
    inviteEmails,
    emailInput,
    setEmailInput,
    isSubmittingInvite,
    handleEmailKeyDown,
    handleEmailPaste,
    addEmails,
    removeEmail,
    handleOpenInviteConfirm,
  } = ctx;

  const subParam = searchParams?.get("sub");
  const subTab: InviteSubTab =
    subParam === "mail" || subParam === "import" || subParam === "manual"
      ? subParam
      : "manual";

  const setSubTab = (nextSub: InviteSubTab) => {
    if (router && pathname) {
      router.replace(`${pathname}?tab=invite&sub=${nextSub}`, { scroll: false });
    }
  };

  // Available divisions for this tournament
  const availableDivisions = useMemo(() => {
    const normalized = normalizeTournamentDivisions(selectedTournament?.divisions);
    const knownOrder = GOLF_DIVISIONS as readonly string[];
    const list = normalized.length > 0 ? [...normalized] : [...GOLF_DIVISIONS];
    list.sort((a, b) => {
      const ia = knownOrder.indexOf(a);
      const ib = knownOrder.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });
    return list;
  }, [selectedTournament?.divisions]);

  // Golf courses list for Home Club dropdown
  const [coursesList, setCoursesList] = useState<Course[]>([]);
  useEffect(() => {
    let active = true;
    getCourses()
      .then((list) => {
        if (active && Array.isArray(list)) setCoursesList(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const courseOptions = useMemo(() => {
    const byName = new Map<string, Course>();
    for (const c of coursesList) {
      const name = String(c.name || "").trim();
      if (name && !byName.has(name.toLowerCase())) {
        byName.set(name.toLowerCase(), c);
      }
    }
    const sortedCourses = Array.from(byName.values()).sort((a, b) =>
      String(a.name || "").localeCompare(String(b.name || ""))
    );
    return [
      {
        value: "__NONE__",
        label: "None",
        sublabel: "No home golf club",
        icon: Ban,
      },
      ...sortedCourses.map((c) => {
        const logo = (c as any).coverImage || (c as any).club?.logo || undefined;
        const loc = [c.city, c.state].filter(Boolean).join(", ");
        return {
          value: c.name.trim(),
          label: c.name.trim(),
          ...(loc ? { sublabel: loc } : {}),
          ...(logo ? { image: logo } : { icon: LuxuryClubCrest }),
        };
      }),
    ];
  }, [coursesList]);

  // Existing tournament registrations lookup sets (Email, Phone, Full Name)
  const existingRosterSets = useMemo(() => {
    const emails = new Set<string>();
    const phones = new Set<string>();
    const names = new Set<string>();
    const list = Array.isArray(registrationsAll) ? registrationsAll : [];
    for (const r of list) {
      if (r?.status === "REJECTED") continue;
      const u = r?.user;
      if (!u) continue;
      if (u.email) emails.add(String(u.email).trim().toLowerCase());
      const digits = normalizePhoneDigits(u.phone);
      if (digits.length >= 7) phones.add(digits);
      const full = normalizeFullName(u.firstName, u.lastName);
      if (full && u.firstName && u.lastName) names.add(full);
    }
    return { emails, phones, names };
  }, [registrationsAll]);

  // Tab 2: CSV / Excel Import state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importFileName, setImportFileName] = useState<string | null>(null);
  const [importedRows, setImportedRows] = useState<ParsedImportRow[]>([]);

  // Tab 3: Manual Player Entry state
  const [firstName, setFirstName] = useState("");
  const [surname, setSurname] = useState("");
  const [manualEmail, setManualEmail] = useState("");
  const [phoneCountryIso, setPhoneCountryIso] = useState("NG");
  const [phoneCountryOpen, setPhoneCountryOpen] = useState(false);
  const [phoneCountrySearch, setPhoneCountrySearch] = useState("");
  const phoneCountryRef = useRef<HTMLDivElement | null>(null);
  const [phone, setPhone] = useState("");
  const [selectedDivision, setSelectedDivision] = useState<string>("");
  const [handicapInput, setHandicapInput] = useState("");
  const [homeClub, setHomeClub] = useState("");
  const [gender, setGender] = useState<"MALE" | "FEMALE">("MALE");
  const [manualErrors, setManualErrors] = useState<ManualFieldErrors>({});

  const phoneCountries = useMemo(() => {
    return Country.getAllCountries()
      .map((c) => ({
        iso: c.isoCode,
        name: c.name,
        dial: c.phonecode.startsWith("+") ? c.phonecode : `+${c.phonecode}`,
      }))
      .sort((a, b) => {
        if (a.iso === "NG") return -1;
        if (b.iso === "NG") return 1;
        return a.name.localeCompare(b.name);
      });
  }, []);

  const selectedPhoneCountry = useMemo(
    () =>
      phoneCountries.find((c) => c.iso === phoneCountryIso) || {
        iso: "NG",
        name: "Nigeria",
        dial: "+234",
      },
    [phoneCountries, phoneCountryIso]
  );

  const filteredPhoneCountries = useMemo(() => {
    const q = phoneCountrySearch.trim().toLowerCase();
    if (!q) return phoneCountries;
    return phoneCountries.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.iso.toLowerCase().includes(q) ||
        c.dial.includes(q)
    );
  }, [phoneCountries, phoneCountrySearch]);

  useEffect(() => {
    if (!phoneCountryOpen) return;
    const handleOutsideClick = (ev: MouseEvent) => {
      if (
        phoneCountryRef.current &&
        !phoneCountryRef.current.contains(ev.target as Node)
      ) {
        setPhoneCountryOpen(false);
        setPhoneCountrySearch("");
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [phoneCountryOpen]);

  // Default selectedDivision to the first available tournament division
  useEffect(() => {
    if (
      availableDivisions.length > 0 &&
      (!selectedDivision || !availableDivisions.includes(selectedDivision))
    ) {
      setSelectedDivision(availableDivisions[0]);
    }
  }, [availableDivisions, selectedDivision]);

  const isProDivision = selectedDivision === "Professional";

  const parsedManualHandicap = useMemo(() => {
    if (handicapInput.trim() === "") return null;
    const n = Number(handicapInput);
    return Number.isFinite(n) && n >= 0 && n <= 54 ? n : null;
  }, [handicapInput]);

  const manualClassificationBadge = useMemo(
    () => getClassificationBadgeMeta(parsedManualHandicap, isProDivision),
    [parsedManualHandicap, isProDivision]
  );

  const validImportRows = useMemo(
    () => importedRows.filter((r) => !r.error),
    [importedRows]
  );

  if (activeTab !== "invite" || !selectedTournament) return null;

  const isCancelled =
    selectedTournament.statusKey === "CANCELLED" ||
    (selectedTournament as any).status === "CANCELLED";
  const isCompleted =
    selectedTournament.statusKey === "COMPLETED" ||
    (selectedTournament as any).status === "COMPLETED";
  const isConcluded = isCancelled || (isCompleted && !isSuperAdmin);

  const handleDownloadTemplate = () => {
    const sampleDiv1 = availableDivisions.includes("Amateur")
      ? "Amateur"
      : availableDivisions[0] || "Amateur";
    const sampleDiv2 = availableDivisions.includes("Professional")
      ? "Professional"
      : availableDivisions[1] || sampleDiv1;
    const allowedDivsText = availableDivisions.join(" | ");
    const csvContent = [
      "First Name,Surname,Email,Phone Number,Player Division,Gender,Handicap,Home Golf Club",
      `"# KEY: Required -> First Name, Surname, Email OR Phone Number, Player Division, Handicap (leave blank for Professional)",,,,,,,`,
      `"# KEY: Allowed Player Divisions for this tournament -> ${allowedDivsText}",,,,,,,`,
      `"# KEY: Phone Number -> Include spaces (e.g. +234 801 234 5678) or format column as Text so Excel doesn't show 2.35E+12",,,,,,,`,
      `"# KEY: Gender -> Male or Female  |  Home Golf Club -> Club name or None  |  Rows starting with # are auto-ignored on upload",,,,,,,`,
      `Chidi,Okafor,chidi.okafor@example.com,"+234 801 234 5678",${sampleDiv1},Male,10.4,Ikoyi Club 1938`,
      `Amina,Bello,," +234 809 876 5432",${sampleDiv2},Female,${sampleDiv2 === "Professional" ? "" : "16.2"},None`,
    ].join("\n");
    const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "openclubos_player_import_template.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("CSV template downloaded with formatting keys");
  };

  const resolveCsvDivision = (raw: string): string | undefined => {
    const trimmed = raw.trim();
    if (!trimmed) return undefined;
    const lower = trimmed.toLowerCase();
    const direct = availableDivisions.find((d) => d.toLowerCase() === lower);
    if (direct) return direct;
    let canonical: string | undefined;
    if (/^(pro\s*tour|pro(fessional)?s?)$/i.test(trimmed)) canonical = "Professional";
    else if (/^amateurs?$/i.test(trimmed)) canonical = "Amateur";
    else if (/^seniors?$/i.test(trimmed)) canonical = "Seniors";
    else if (/^veterans?$/i.test(trimmed)) canonical = "Veteran";
    else if (/^juniors?$/i.test(trimmed)) canonical = "Juniors";
    else if (/^guests?$/i.test(trimmed)) canonical = "Guest";
    if (canonical && availableDivisions.includes(canonical)) return canonical;
    return undefined;
  };

  const handleCsvFileSelected = (file: File | undefined) => {
    if (!file) return;
    if (!/\.(csv|tsv|txt)$/i.test(file.name)) {
      toast.error("Please upload a .csv file (in Excel, use Save As → CSV UTF-8).");
      return;
    }
    setImportFileName(file.name);
    Papa.parse<Record<string, any>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const seenEmails = new Set<string>();
        const seenPhones = new Set<string>();
        const seenNames = new Set<string>();

        const rawRows = (results.data || []).filter((rawRow) => {
          const vals = Object.values(rawRow || {}).map((v) => String(v ?? "").trim());
          const firstNonEmpty = vals.find((v) => v.length > 0) || "";
          if (!firstNonEmpty) return false;
          if (firstNonEmpty.startsWith("#")) return false;
          return true;
        });

        const parsed: ParsedImportRow[] = rawRows.map((rawRow, idx) => {
          const fn = pickColumn(rawRow, ["firstname", "first", "givenname"]);
          const ln = pickColumn(rawRow, ["surname", "lastname", "last", "familyname"]);
          const em = pickColumn(rawRow, ["email", "emailaddress", "mail"]).toLowerCase();
          const phRaw = pickColumn(rawRow, ["phonenumber", "phone", "mobile", "tel"]);
          const ph = phRaw.replace(/^'+/, "").trim();
          const isScientificPhone = /^\d+(\.\d+)?[eE][+-]?\d+$/.test(ph);
          const divRaw = pickColumn(rawRow, ["playerdivision", "division", "playertype", "rankingdivision", "category"]);
          const hcpStr = pickColumn(rawRow, ["handicap", "hcp", "handicapindex"]);
          const clubRaw = pickColumn(rawRow, ["homegolfclub", "homeclub", "club", "clubname", "golfclub"]);
          const genRaw = pickColumn(rawRow, ["gender", "sex"]);

          const resolvedDiv = resolveCsvDivision(divRaw);
          const isProRow = resolvedDiv === "Professional";
          const hcpNum = isProRow
            ? 0
            : hcpStr !== "" && !Number.isNaN(Number(hcpStr))
              ? Number(hcpStr)
              : undefined;
          const club = clubRaw && clubRaw.toLowerCase() !== "none" ? clubRaw : undefined;
          const genNorm: "MALE" | "FEMALE" | undefined = /^f/i.test(genRaw)
            ? "FEMALE"
            : /^m/i.test(genRaw)
              ? "MALE"
              : undefined;
          const phDigits = normalizePhoneDigits(ph);
          const fullNorm = normalizeFullName(fn, ln);

          let error: string | undefined;
          if (!fn) {
            error = "First name required";
          } else if (!ln) {
            error = "Surname required";
          } else if (!em && !ph) {
            error = "Email or phone required";
          } else if (isScientificPhone) {
            error = "Phone in scientific notation — format as Text or add spaces (e.g. +234 801 234 5678)";
          } else if (em && !EMAIL_REGEX.test(em)) {
            error = "Invalid email format";
          } else if (em && existingRosterSets.emails.has(em)) {
            error = "Email already registered";
          } else if (em && seenEmails.has(em)) {
            error = "Duplicate email in file";
          } else if (fullNorm && fn && ln && existingRosterSets.names.has(fullNorm)) {
            error = "Name already registered";
          } else if (fullNorm && fn && ln && seenNames.has(fullNorm)) {
            error = "Duplicate name in file";
          } else if (phDigits.length >= 7 && existingRosterSets.phones.has(phDigits)) {
            error = "Phone already registered";
          } else if (phDigits.length >= 7 && seenPhones.has(phDigits)) {
            error = "Duplicate phone in file";
          } else if (!divRaw) {
            error = "Player division required";
          } else if (!resolvedDiv) {
            error = `Invalid division (${divRaw})`;
          } else if (!isProRow && hcpNum === undefined) {
            error = "Handicap required";
          } else if (hcpNum !== undefined && (hcpNum < 0 || hcpNum > 54)) {
            error = "Handicap must be 0–54";
          }

          if (em) seenEmails.add(em);
          if (phDigits.length >= 7) seenPhones.add(phDigits);
          if (fullNorm && fn && ln) seenNames.add(fullNorm);

          return {
            rowIndex: idx + 2,
            firstName: fn || undefined,
            lastName: ln || undefined,
            email: em || undefined,
            phone: ph || undefined,
            handicap: hcpNum,
            homeClub: club,
            gender: genNorm,
            classification: isProRow ? "PROFESSIONAL" : "AMATEUR",
            playerType: resolvedDiv,
            error,
          };
        });

        setImportedRows(parsed);
        const validCount = parsed.filter((r) => !r.error).length;
        if (parsed.length === 0) {
          toast.error("No player rows found in that file.");
        } else {
          toast.success(`Parsed ${parsed.length} row(s): ${validCount} ready to invite`);
        }
      },
      error: () => {
        toast.error("Failed to parse CSV file. Please check the file format.");
      },
    });
  };

  const clearFieldError = (field: keyof ManualFieldErrors) => {
    setManualErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const resetManualForm = () => {
    setFirstName("");
    setSurname("");
    setManualEmail("");
    setPhoneCountryIso("NG");
    setPhoneCountryOpen(false);
    setPhoneCountrySearch("");
    setPhone("");
    setSelectedDivision(availableDivisions[0] || "");
    setHandicapInput("");
    setHomeClub("");
    setGender("MALE");
    setManualErrors({});
  };

  const handleSubmitManualEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const fn = firstName.trim();
    const ln = surname.trim();
    const em = manualEmail.trim().toLowerCase();
    const rawPh = phone.trim();
    const ph = rawPh
      ? rawPh.startsWith("+")
        ? rawPh
        : `${selectedPhoneCountry.dial} ${rawPh.replace(/^0+/, "")}`
      : "";
    const phDigits = normalizePhoneDigits(ph);
    const fullNorm = normalizeFullName(fn, ln);
    const errs: ManualFieldErrors = {};

    if (!fn) errs.firstName = "First name is required.";
    if (!ln) errs.surname = "Surname is required.";

    if (!em && !ph) {
      errs.email = "Enter an email address or phone number.";
      errs.phone = "Enter an email address or phone number.";
    } else {
      if (em) {
        if (!EMAIL_REGEX.test(em)) {
          errs.email = "Please enter a valid email address.";
        } else if (existingRosterSets.emails.has(em)) {
          errs.email = "This email is already registered in this tournament.";
        }
      }
      if (ph && phDigits.length >= 7 && existingRosterSets.phones.has(phDigits)) {
        errs.phone = "This phone number is already registered in this tournament.";
      }
    }

    if (fn && ln && existingRosterSets.names.has(fullNorm)) {
      errs.surname = "A player with this full name is already registered in this tournament.";
    }

    if (!selectedDivision) {
      errs.division = "Player division is required.";
    }

    if (!isProDivision) {
      if (handicapInput.trim() === "") {
        errs.handicap = "Handicap is required.";
      } else if (parsedManualHandicap === null) {
        errs.handicap = "Handicap must be between 0 and 54.";
      }
    }

    setManualErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const player: InvitePlayerInput = {
      firstName: fn,
      lastName: ln,
      ...(em ? { email: em } : {}),
      ...(ph ? { phone: ph } : {}),
      handicap: isProDivision ? 0 : (parsedManualHandicap as number),
      homeClub:
        homeClub && homeClub !== "__NONE__" ? homeClub.trim() : undefined,
      gender,
      classification: isProDivision ? "PROFESSIONAL" : "AMATEUR",
      playerType: selectedDivision,
    };

    handleOpenInviteConfirm([player], () => {
      resetManualForm();
    });
  };

  return (
    <div className="bg-white rounded-3xl border border-[#E1EFE5] overflow-hidden">
      {/* Header */}
      <div className="p-5 sm:p-6 border-b border-[#E1EFE5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-semibold text-[#0F172A]">Add &amp; Invite</h2>
          <p className="text-[14px] font-normal text-[#64748B] mt-0.5">
            Invite via email, bulk import from Excel/CSV, or enter player details manually.
          </p>
        </div>
      </div>

      {/* Sub-Tabs Strip — full-width tinted bar with white active tab */}
      <div className="px-5 sm:px-6 py-3 bg-[#F4F7F5] border-b border-[#E1EFE5] flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1.5 overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => setSubTab("manual")}
            className={cn(
              "px-3.5 py-2 rounded-xl text-[14px] transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5",
              subTab === "manual"
                ? "bg-white text-[#009A60] font-semibold shadow-xs border border-[#E1EFE5]"
                : "text-[#475569] font-medium hover:text-[#0F172A] hover:bg-white/60 border border-transparent"
            )}
          >
            <span>Manual Player Entry</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab("mail")}
            className={cn(
              "px-3.5 py-2 rounded-xl text-[14px] transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5",
              subTab === "mail"
                ? "bg-white text-[#009A60] font-semibold shadow-xs border border-[#E1EFE5]"
                : "text-[#475569] font-medium hover:text-[#0F172A] hover:bg-white/60 border border-transparent"
            )}
          >
            <span>Invite via Mail</span>
            <span
              className={cn(
                "text-[11px] px-1.5 py-0.5 rounded-full font-medium",
                subTab === "mail" ? "bg-[#E8F5ED] text-[#009A60]" : "bg-black/5 text-[#64748B]"
              )}
            >
              {inviteEmails.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab("import")}
            className={cn(
              "px-3.5 py-2 rounded-xl text-[14px] transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5",
              subTab === "import"
                ? "bg-white text-[#009A60] font-semibold shadow-xs border border-[#E1EFE5]"
                : "text-[#475569] font-medium hover:text-[#0F172A] hover:bg-white/60 border border-transparent"
            )}
          >
            <span>Import Excel / CSV</span>
            <span
              className={cn(
                "text-[11px] px-1.5 py-0.5 rounded-full font-medium",
                subTab === "import" ? "bg-[#E8F5ED] text-[#009A60]" : "bg-black/5 text-[#64748B]"
              )}
            >
              {validImportRows.length}
            </span>
          </button>
        </div>
      </div>

      {/* TAB 1: INVITE VIA MAIL */}
      {subTab === "mail" && (
        <>
          <div className="p-4 sm:p-5 bg-white border-b border-[#E1EFE5]">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative flex-1">
                <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  placeholder={
                    isConcluded
                      ? "Invitations closed for concluded tournament"
                      : "Enter player email and press Enter or comma..."
                  }
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  onKeyDown={handleEmailKeyDown}
                  onPaste={handleEmailPaste}
                  disabled={isSubmittingInvite || isConcluded}
                  className="w-full pl-10 pr-4 h-10 rounded-xl bg-[#F5F7F6] border border-[#E8ECEA] text-[15px] font-normal text-[#334155] placeholder:text-[#94A3B8] focus:outline-none focus:bg-[#F5F7F6] focus:border-[#E8ECEA] focus:ring-[3px] focus:ring-[#12A862]/25 transition-all disabled:cursor-not-allowed"
                />
              </div>
              <Button
                type="button"
                onClick={() => {
                  if (emailInput.trim()) addEmails(emailInput);
                }}
                disabled={!emailInput.trim() || isSubmittingInvite || isConcluded}
                className="h-10 px-4 rounded-xl bg-[#F5F7F6] border border-[#E8ECEA] text-[#334155] hover:bg-[#EDF2EF] text-[14px] font-medium transition-colors cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4 mr-1.5" />
                Add Email
              </Button>
              <Button
                type="button"
                onClick={() => handleOpenInviteConfirm()}
                disabled={
                  isSubmittingInvite ||
                  isConcluded ||
                  (inviteEmails.length === 0 && !emailInput.trim())
                }
                className="h-10 px-5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shrink-0"
              >
                <UserPlus className="w-4 h-4" />
                {isSubmittingInvite ? "Sending..." : "Send Invitations"}
              </Button>
            </div>
          </div>

          <div className="bg-white min-h-[280px]">
            {inviteEmails.length > 0 ? (
              <div className="overflow-x-auto relative bg-white">
                <table className="w-full text-left border-collapse min-w-[640px]">
                  <thead>
                    <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5] text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em]">
                      <th className="px-6 py-4 font-medium">RECIPIENT</th>
                      <th className="px-6 py-4 font-medium">STATUS</th>
                      <th className="px-6 py-4 font-medium text-right">ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E1EFE5]/60 bg-white">
                    {inviteEmails.map((email: string) => (
                      <tr key={email} className="transition-all hover:bg-[#F8FBF9]">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full overflow-hidden flex-shrink-0 border border-[#E1EFE5] bg-slate-50">
                              <img
                                src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(email)}`}
                                alt=""
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div>
                              <p className="text-[15px] font-medium text-[#0F172A]">{email}</p>
                              <p className="text-[12px] font-normal text-[#94A3B8] mt-0.5">
                                Tournament Invite Recipient
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[12px] font-semibold uppercase border bg-amber-50 text-amber-700 border-amber-200/70">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                            Queued
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => removeEmail(email)}
                            disabled={isSubmittingInvite}
                            className="inline-flex items-center justify-center p-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors cursor-pointer disabled:opacity-50"
                            title="Remove email"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-16 px-4 text-center">
                <div className="w-12 h-12 rounded-2xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center mx-auto mb-3 border border-[#E1EFE5]">
                  <Mail className="w-5 h-5" />
                </div>
                <p className="text-[15px] font-semibold text-[#0F172A]">No emails queued yet</p>
                <p className="text-[13px] font-normal text-[#64748B] mt-1">
                  Enter one or more player email addresses above (comma or space separated) to send direct invites.
                </p>
              </div>
            )}
          </div>
        </>
      )}

      {/* TAB 2: IMPORT VIA EXCEL / CSV */}
      {subTab === "import" && (
        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-2xl bg-[#F5F7F6] border border-[#E8ECEA]">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[14px] font-semibold text-[#0F172A]">
                  Bulk Import Players from Excel / CSV
                </p>
                <p className="text-[13px] text-[#64748B] mt-0.5">
                  Required columns: <strong className="font-medium text-[#0F172A]">First Name, Surname, Email or Phone Number, Player Division, Handicap</strong> (auto-0 for Professional). Optional: Home Golf Club, Gender.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="h-10 px-4 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#009A60] text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer shrink-0"
            >
              <Download className="w-4 h-4" />
              Download CSV Template
            </button>
          </div>

          {/* Dropzone */}
          <div
            onClick={() => {
              if (!isConcluded && !isSubmittingInvite) fileInputRef.current?.click();
            }}
            className={cn(
              "rounded-2xl border-2 border-dashed border-[#E8ECEA] hover:border-[#009A60] bg-[#F5F7F6] hover:bg-[#F0F7F3] transition-all p-8 text-center cursor-pointer",
              (isConcluded || isSubmittingInvite) && "opacity-50 pointer-events-none"
            )}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.tsv,.txt"
              className="hidden"
              onChange={(e) => {
                handleCsvFileSelected(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <div className="w-12 h-12 rounded-2xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center mx-auto mb-3">
              <Upload className="w-5 h-5" />
            </div>
            <p className="text-[15px] font-semibold text-[#0F172A]">
              {importFileName ? `Selected: ${importFileName}` : "Click to upload CSV file"}
            </p>
            <p className="text-[13px] text-[#64748B] mt-1">
              Export your Excel sheet as <strong>CSV (UTF-8)</strong> and upload it here to validate duplicates before inviting.
            </p>
          </div>

          {/* Parsed Preview Table */}
          {importedRows.length > 0 && (
            <div className="rounded-2xl border border-[#E1EFE5] overflow-hidden">
              <div className="px-5 py-3.5 bg-[#FAFCFB] border-b border-[#E1EFE5] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 text-[13px]">
                  <span className="font-semibold text-[#0F172A]">
                    Preview ({importedRows.length} rows)
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#E8F5ED] text-[#009A60] font-semibold text-[12px]">
                    {validImportRows.length} Ready
                  </span>
                  {importedRows.length - validImportRows.length > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-600 font-semibold text-[12px]">
                      {importedRows.length - validImportRows.length} Issues
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setImportedRows([]);
                      setImportFileName(null);
                    }}
                    className="h-9 px-3.5 rounded-xl border border-[#E8ECEA] bg-[#F5F7F6] hover:bg-[#EDF2EF] text-[13px] font-medium text-[#475569] cursor-pointer"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    disabled={validImportRows.length === 0 || isSubmittingInvite || isConcluded}
                    onClick={() => {
                      const cleanPayload: InvitePlayerInput[] = validImportRows.map(
                        ({ rowIndex: _r, error: _e, ...rest }) => rest
                      );
                      handleOpenInviteConfirm(cleanPayload, () => {
                        setImportedRows([]);
                        setImportFileName(null);
                      });
                    }}
                    className="h-9 px-4 rounded-xl bg-[#009A60] hover:bg-[#008754] disabled:opacity-50 text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    Import &amp; Invite {validImportRows.length} Player{validImportRows.length === 1 ? "" : "s"}
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[760px]">
                  <thead>
                    <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5] text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em]">
                      <th className="px-4 py-3">Player</th>
                      <th className="px-4 py-3">Phone</th>
                      <th className="px-4 py-3">Player Division</th>
                      <th className="px-4 py-3">Handicap</th>
                      <th className="px-4 py-3">Home Golf Club</th>
                      <th className="px-4 py-3">Gender</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E1EFE5]/60">
                    {importedRows.map((row, idx) => {
                      const badge = getClassificationBadgeMeta(
                        row.handicap !== undefined ? row.handicap : null,
                        row.classification === "PROFESSIONAL"
                      );
                      return (
                        <tr
                          key={`${row.rowIndex}-${row.email}-${idx}`}
                          className={cn("hover:bg-[#F8FBF9]", row.error && "bg-rose-50/40")}
                        >
                          <td className="px-4 py-3">
                            <p className="text-[14px] font-medium text-[#0F172A]">
                              {`${row.firstName || ""} ${row.lastName || ""}`.trim() || "—"}
                            </p>
                            <p className="text-[12px] text-[#94A3B8]">{row.email || "No email provided"}</p>
                          </td>
                          <td className="px-4 py-3 text-[13px] text-[#475569]">
                            {row.phone || "—"}
                          </td>
                          <td className="px-4 py-3">
                            {row.playerType ? (
                              <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold px-2.5 py-0.5 rounded-full bg-[#E8F5ED] text-[#009A60] border border-[#E1EFE5] whitespace-nowrap">
                                {renderDivisionIcon(row.playerType)}
                                {row.playerType}
                              </span>
                            ) : (
                              <span className="text-[12px] text-rose-500 font-medium">Missing</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <span className="text-[14px] font-semibold text-[#0F172A]">
                                {row.handicap !== undefined ? row.handicap.toFixed(1) : "—"}
                              </span>
                              <span
                                className={cn(
                                  "text-[11px] font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap",
                                  badge.className
                                )}
                              >
                                {badge.label}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-[13px] text-[#475569]">
                            {row.homeClub || "None"}
                          </td>
                          <td className="px-4 py-3 text-[13px] text-[#475569]">
                            {row.gender === "FEMALE" ? "Female" : row.gender === "MALE" ? "Male" : "—"}
                          </td>
                          <td className="px-4 py-3">
                            {row.error ? (
                              <span className="inline-flex items-center gap-1 text-[12px] font-medium text-rose-600">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                {row.error}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#009A60]">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                Ready
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setImportedRows((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: MANUAL PLAYER ENTRY (Exact TopNav h-10 control styling, full-bleed #FAFCFB footer) */}
      {subTab === "manual" && (
        <form onSubmit={handleSubmitManualEntry}>
          <div className="p-5 sm:p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* First Name */}
            <div>
              <label htmlFor="manual-first-name" className={CONTROL_LABEL_CLASS}>
                First Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="manual-first-name"
                type="text"
                value={firstName}
                onChange={(e) => {
                  setFirstName(e.target.value);
                  clearFieldError("firstName");
                  clearFieldError("surname");
                }}
                disabled={isConcluded || isSubmittingInvite}
                placeholder="e.g., Chidi"
                className={CONTROL_INPUT_CLASS}
              />
              {manualErrors.firstName && (
                <p className="text-[12px] text-rose-500 font-medium mt-1.5">
                  {manualErrors.firstName}
                </p>
              )}
            </div>

            {/* Surname */}
            <div>
              <label htmlFor="manual-surname" className={CONTROL_LABEL_CLASS}>
                Surname <span className="text-rose-500">*</span>
              </label>
              <input
                id="manual-surname"
                type="text"
                value={surname}
                onChange={(e) => {
                  setSurname(e.target.value);
                  clearFieldError("surname");
                }}
                disabled={isConcluded || isSubmittingInvite}
                placeholder="e.g., Okafor"
                className={CONTROL_INPUT_CLASS}
              />
              {manualErrors.surname && (
                <p className="text-[12px] text-rose-500 font-medium mt-1.5">
                  {manualErrors.surname}
                </p>
              )}
            </div>

            {/* Email */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label
                  htmlFor="manual-email"
                  className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]"
                >
                  Email Address
                </label>
                <span className="text-[11px] font-normal text-[#94A3B8]">
                  Email or phone required
                </span>
              </div>
              <input
                id="manual-email"
                type="email"
                value={manualEmail}
                onChange={(e) => {
                  setManualEmail(e.target.value);
                  clearFieldError("email");
                  clearFieldError("phone");
                }}
                disabled={isConcluded || isSubmittingInvite}
                placeholder="golfer@example.com"
                className={CONTROL_INPUT_CLASS}
              />
              {manualErrors.email && (
                <p className="text-[12px] text-rose-500 font-medium mt-1.5">
                  {manualErrors.email}
                </p>
              )}
            </div>

            {/* Phone Number */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label
                  htmlFor="manual-phone"
                  className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]"
                >
                  Phone Number
                </label>
                <span className="text-[11px] font-normal text-[#94A3B8]">
                  Email or phone required
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div ref={phoneCountryRef} className="relative shrink-0">
                  <button
                    type="button"
                    disabled={isConcluded || isSubmittingInvite}
                    onClick={() => setPhoneCountryOpen((o) => !o)}
                    className="h-10 px-3 rounded-xl bg-[#F5F7F6] border border-[#E8ECEA] hover:bg-[#EDF2EF] text-[14px] text-[#0F172A] inline-flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-[3px] focus:ring-[#12A862]/25"
                    title={selectedPhoneCountry.name}
                  >
                    <span className="font-semibold text-[#0F172A]">{selectedPhoneCountry.iso}</span>
                    <span className="font-normal text-[#334155]">{selectedPhoneCountry.dial}</span>
                    <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8]" />
                  </button>
                  {phoneCountryOpen && (
                    <div className="absolute left-0 top-full mt-1.5 z-40 w-64 rounded-2xl bg-white border border-[#E1EFE5] shadow-2xl overflow-hidden">
                      <div className="p-2 border-b border-[#E1EFE5]">
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={phoneCountrySearch}
                            onChange={(e) => setPhoneCountrySearch(e.target.value)}
                            placeholder="Search country or code..."
                            autoFocus
                            className="w-full h-9 pl-8 pr-3 rounded-xl bg-[#F5F7F6] border border-[#E8ECEA] text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#12A862]/25"
                          />
                        </div>
                      </div>
                      <div className="max-h-56 overflow-y-auto p-1">
                        {filteredPhoneCountries.length > 0 ? (
                          filteredPhoneCountries.map((c) => {
                            const active = c.iso === phoneCountryIso;
                            return (
                              <button
                                key={c.iso}
                                type="button"
                                onClick={() => {
                                  setPhoneCountryIso(c.iso);
                                  setPhoneCountryOpen(false);
                                  setPhoneCountrySearch("");
                                }}
                                className={cn(
                                  "w-full px-2.5 py-2 rounded-xl text-left text-[13px] flex items-center justify-between gap-2 transition-colors cursor-pointer",
                                  active
                                    ? "bg-[#E8F5ED] text-[#009A60] font-semibold"
                                    : "text-[#334155] hover:bg-[#F8FBF9]"
                                )}
                              >
                                <span className="truncate">
                                  <span className="font-semibold mr-1.5">{c.iso}</span>
                                  {c.name}
                                </span>
                                <span className="text-[12px] text-[#64748B] shrink-0">{c.dial}</span>
                              </button>
                            );
                          })
                        ) : (
                          <p className="py-4 text-center text-[12px] text-[#94A3B8]">
                            No matching country
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                <input
                  id="manual-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    clearFieldError("phone");
                    clearFieldError("email");
                  }}
                  disabled={isConcluded || isSubmittingInvite}
                  placeholder="801 234 5678"
                  className={CONTROL_INPUT_CLASS}
                />
              </div>
              {manualErrors.phone && (
                <p className="text-[12px] text-rose-500 font-medium mt-1.5">
                  {manualErrors.phone}
                </p>
              )}
            </div>

            {/* Player Division Selector (Left) + Gender (Right) side by side */}
            <div>
              <label className={CONTROL_LABEL_CLASS}>
                Player Division <span className="text-rose-500">*</span>
              </label>
              <div className="inline-flex flex-wrap p-1 bg-[#E8F1EC]/60 rounded-xl gap-1 border border-[#E1EFE5] max-w-full">
                {availableDivisions.map((div) => {
                  const active = selectedDivision === div;
                  return (
                    <button
                      key={div}
                      type="button"
                      disabled={isConcluded || isSubmittingInvite}
                      onClick={() => {
                        setSelectedDivision(div);
                        clearFieldError("division");
                        if (div === "Professional") {
                          setHandicapInput("");
                          clearFieldError("handicap");
                        }
                      }}
                      className={cn(
                        "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed",
                        active
                          ? "bg-white text-[#009A60] font-semibold shadow-xs"
                          : "text-[#475569] font-medium hover:text-[#0F172A]"
                      )}
                    >
                      {renderDivisionIcon(div)}
                      <span>{div}</span>
                    </button>
                  );
                })}
              </div>
              {manualErrors.division && (
                <p className="text-[12px] text-rose-500 font-medium mt-1.5">
                  {manualErrors.division}
                </p>
              )}
            </div>

            {/* Gender with Icons — right beside Player Division */}
            <div>
              <label className={CONTROL_LABEL_CLASS}>Gender</label>
              <div className="inline-flex p-1 bg-[#E8F1EC]/60 rounded-xl gap-1 border border-[#E1EFE5]">
                <button
                  type="button"
                  disabled={isConcluded || isSubmittingInvite}
                  onClick={() => setGender("MALE")}
                  className={cn(
                    "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed",
                    gender === "MALE"
                      ? "bg-white text-[#009A60] font-semibold shadow-xs"
                      : "text-[#475569] font-medium hover:text-[#0F172A]"
                  )}
                >
                  <MaleIcon className="w-4 h-4 shrink-0" />
                  <span>Male</span>
                </button>
                <button
                  type="button"
                  disabled={isConcluded || isSubmittingInvite}
                  onClick={() => setGender("FEMALE")}
                  className={cn(
                    "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed",
                    gender === "FEMALE"
                      ? "bg-white text-[#009A60] font-semibold shadow-xs"
                      : "text-[#475569] font-medium hover:text-[#0F172A]"
                  )}
                >
                  <FemaleIcon className="w-4 h-4 shrink-0" />
                  <span>Female</span>
                </button>
              </div>
            </div>

            {/* Handicap + Live Classification Badge (hidden when Professional is selected since Pros are automatically Scratch 0.0) */}
            {!isProDivision && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label
                    htmlFor="manual-handicap"
                    className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]"
                  >
                    Handicap (0.0 – 54.0) <span className="text-rose-500">*</span>
                  </label>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border",
                      manualClassificationBadge.className
                    )}
                  >
                    <Award className="w-3 h-3" />
                    {manualClassificationBadge.label}
                  </span>
                </div>
                <input
                  id="manual-handicap"
                  type="number"
                  step="0.1"
                  min="0"
                  max="54"
                  value={handicapInput}
                  onChange={(e) => {
                    setHandicapInput(e.target.value);
                    clearFieldError("handicap");
                  }}
                  disabled={isConcluded || isSubmittingInvite}
                  placeholder="12.4"
                  className={CONTROL_INPUT_CLASS}
                />
                {manualErrors.handicap && (
                  <p className="text-[12px] text-rose-500 font-medium mt-1.5">
                    {manualErrors.handicap}
                  </p>
                )}
              </div>
            )}

            {/* Home Golf Club — Dropdown List of Golf Courses with Logos + None Option */}
            <div>
              <label className={CONTROL_LABEL_CLASS}>Home Golf Club</label>
              <SearchableSelect
                value={homeClub}
                onValueChange={(v) => setHomeClub(v)}
                options={courseOptions}
                placeholder="Select home golf club..."
                disabled={isConcluded || isSubmittingInvite}
                className="w-full"
                triggerClassName="w-full h-10 rounded-xl bg-[#F5F7F6] border border-[#E8ECEA] px-3.5 text-[15px] font-normal text-[#334155] focus:ring-[3px] focus:ring-[#12A862]/25"
              />
            </div>
            </div>
          </div>

          {/* Full-Bleed Footer Bar (consistent with Registered Players tab) */}
          <div className="px-6 py-4 border-t border-[#E1EFE5] bg-[#FAFCFB] flex items-center justify-end gap-4 font-sans">
            <button
              type="submit"
              disabled={isConcluded || isSubmittingInvite}
              className="h-10 px-5 rounded-xl bg-[#009A60] hover:bg-[#008754] active:scale-[0.98] text-white text-[14px] font-medium transition-all cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
            >
              <UserPlus className="w-4 h-4" />
              <span>Add Player</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
