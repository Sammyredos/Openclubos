"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Bookmark,
  Calendar,
  CalendarPlus,
  Check,
  ChevronDown,
  Clock,
  Copy,
  CreditCard,
  Download,
  FileText,
  Flag,
  Hash,
  Image as ImageIcon,
  Landmark,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  RotateCcw,
  Share2,
  ShieldCheck,
  Tag,
  X,
} from "lucide-react";
import {
  formatHandicap,
  formatRegistrationCode,
  getGolfCategory,
  getPlayerAge,
  normalizeTournamentDivisions,
} from "@/lib/utils";
import { nativeShare } from "../../_lib/helpers";
import { buildReceiptPdfBlob, buildReceiptPngBlob, ReceiptExportData } from "../receiptExport";

import { formatConvertedMoney, usePreferredCurrency } from "../../_lib/currency";

function formatCurrencyAmount(amount: number, currency?: string, showBillingNote = false) {
  return formatConvertedMoney(amount, currency || "NGN", undefined, {
    showBillingNote,
  }).display;
}

type PaymentMethodOption = {
  id: string;
  name: string;
  subtitle: string;
  group: "gateway" | "other";
  badge?: string;
  logoSrc?: string;
  icon?: "bank" | "card";
};

type PaymentDetailTab = "transfer" | "ussd" | "card";

const PAYMENT_METHODS: PaymentMethodOption[] = [
  {
    id: "paystack",
    name: "Paystack",
    subtitle: "Card, bank & USSD",
    group: "gateway",
    badge: "POPULAR",
    logoSrc: "/images/payments/paystack.png",
  },
  {
    id: "flutterwave",
    name: "Flutterwave",
    subtitle: "Card, bank & mobile money",
    group: "gateway",
    logoSrc: "/images/payments/flutterwave.png",
  },
  {
    id: "opay",
    name: "OPay",
    subtitle: "Pay from your OPay wallet",
    group: "gateway",
    logoSrc: "/images/payments/opay.png",
  },
  {
    id: "moniepoint",
    name: "Moniepoint",
    subtitle: "Pay with your Moniepoint account",
    group: "gateway",
    logoSrc: "/images/payments/moniepoint.png",
  },
  {
    id: "palmpay",
    name: "PalmPay",
    subtitle: "Pay from your PalmPay wallet",
    group: "gateway",
    logoSrc: "/images/payments/palmpay.png",
  },
  {
    id: "bank-transfer",
    name: "Bank Transfer",
    subtitle: "Transfer to a one-time account",
    group: "other",
    icon: "bank",
  },
  {
    id: "card",
    name: "Debit / Credit Card",
    subtitle: "Visa, Mastercard, Verve",
    group: "other",
    icon: "card",
  },
];

const USSD_BANKS = [
  { name: "GTBank", codePrefix: "*737*000*" },
  { name: "Access Bank", codePrefix: "*901*000*" },
  { name: "Zenith Bank", codePrefix: "*966*000*" },
  { name: "First Bank", codePrefix: "*894*000*" },
  { name: "UBA", codePrefix: "*919*000*" },
  { name: "Fidelity Bank", codePrefix: "*770*000*" },
];

export function CheckoutSummaryScreen({ ctx }: { ctx: any }) {
  usePreferredCurrency();
  const {
    targetScreen,
    selectedTournamentInfo,
    authenticatedPlayer,
    handicapProfile,
    isRegisteringTournament,
    submitTournamentRegistration,
    pendingCheckoutReceipt,
    setPendingCheckoutReceipt,
    switchScreen,
    goBack,
    showToast,
  } = ctx;

  const [checkoutStep, setCheckoutStep] = useState<
    "review" | "method" | "details" | "confirming" | "success" | "failed"
  >("review");
  const [confirmStage, setConfirmStage] = useState<1 | 2 | 3>(1);
  const [confirmedReceipt, setConfirmedReceipt] = useState<{
    reference: string;
    status: string;
    paidAt: string;
    isFree?: boolean;
    division?: string;
  } | null>(null);
  const [failureInfo, setFailureInfo] = useState<{
    title: string;
    message: string;
  } | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [promoOpen, setPromoOpen] = useState(false);
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; discount: number } | null>(null);
  const [showEditDivisionSheet, setShowEditDivisionSheet] = useState(false);
  const [divisionConfirmedForTourId, setDivisionConfirmedForTourId] = useState<string | null>(null);
  const [draftDivisionChoice, setDraftDivisionChoice] = useState<string | null>(null);
  const [pendingDivisionAction, setPendingDivisionAction] = useState<"free" | "paid" | null>(null);
  const autoPromptedTourIdRef = useRef<string | null>(null);
  const [showReceiptSheet, setShowReceiptSheet] = useState(false);
  const [receiptFormat, setReceiptFormat] = useState<"pdf" | "image">("pdf");
  const [isExportingReceipt, setIsExportingReceipt] = useState(false);
  const [selectedDivisionOverride, setSelectedDivisionOverride] = useState<string | null>(null);
  const [selectedMethodId, setSelectedMethodId] = useState<string | null>(null);

  // Step 3 (Payment Details) state — Transfer is first & default, Card is last
  const [detailTab, setDetailTab] = useState<PaymentDetailTab>("transfer");
  const [transferSecondsLeft, setTransferSecondsLeft] = useState(29 * 60 + 41);
  const [selectedUssdBank, setSelectedUssdBank] = useState(USSD_BANKS[0].name);
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [saveCard, setSaveCard] = useState(false);
  const [checkoutIdempotencyKey, setCheckoutIdempotencyKey] = useState<string>(() =>
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `chk-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  // Reset checkout step & generate a fresh idempotency key when entering checkout for a tournament
  // (or jump directly to the unified "You're In!" ticket when coming from a free tournament registration)
  useEffect(() => {
    if (targetScreen === "checkout-summary") {
      if (pendingCheckoutReceipt) {
        setConfirmedReceipt({
          reference: pendingCheckoutReceipt.reference,
          status: pendingCheckoutReceipt.status,
          paidAt: pendingCheckoutReceipt.paidAt,
          isFree: pendingCheckoutReceipt.isFree,
          division: pendingCheckoutReceipt.division,
        });
        setCheckoutStep("success");
        setPendingCheckoutReceipt?.(null);
        return;
      }
      setCheckoutStep("review");
      setSelectedMethodId(null);
      setDetailTab("transfer");
      setTransferSecondsLeft(29 * 60 + 41);
      setConfirmStage(1);
      setConfirmedReceipt(null);
      setCheckoutIdempotencyKey(
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `chk-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      );
    }
  }, [targetScreen, (selectedTournamentInfo as any)?.id, pendingCheckoutReceipt]);

  // Always scroll to top when entering checkout or switching checkout views
  useEffect(() => {
    if (targetScreen !== "checkout-summary") return;
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
    const raf = requestAnimationFrame(() => {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = 0;
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [targetScreen, checkoutStep, (selectedTournamentInfo as any)?.id]);

  // Live countdown timer while on Transfer tab in Step 3
  useEffect(() => {
    if (targetScreen !== "checkout-summary" || checkoutStep !== "details" || detailTab !== "transfer") {
      return;
    }
    const timer = setInterval(() => {
      setTransferSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [targetScreen, checkoutStep, detailTab]);

  const activeTournament = selectedTournamentInfo || {
    id: "openclub-masters",
    name: "Openclub Golf Masters Championship",
    club: "Ibadan Golf Club, Oyo State",
    dateFull: "Dec 1 – 4, 2026",
    formatType: "Stroke Play",
    rawFee: 50000,
    fee: "₦50,000",
    currency: "NGN",
    statusBadgeText: "JOINABLE",
    divisions: ["Amateur", "Seniors", "Pro"],
  };

  const isPlayerPro = useMemo(() => {
    const cls = String((authenticatedPlayer as any)?.classification || "").toUpperCase();
    return Boolean((authenticatedPlayer as any)?.isPro || cls === "PROFESSIONAL");
  }, [authenticatedPlayer]);

  const playerGender = useMemo(
    () => String((authenticatedPlayer as any)?.gender || "").toUpperCase(),
    [authenticatedPlayer]
  );

  const playerAge = useMemo(
    () => getPlayerAge((authenticatedPlayer as any)?.dob),
    [authenticatedPlayer]
  );

  const nullablePlayerHcp = useMemo(() => {
    const raw = handicapProfile?.handicapIndex ?? (authenticatedPlayer as any)?.handicap;
    if (raw === null || raw === undefined || raw === "") return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  }, [handicapProfile, authenticatedPlayer]);

  const numericPlayerHcp = nullablePlayerHcp ?? 18.0;

  const CHAMPIONSHIP_MAX_HANDICAP = 9.0;
  const CATEGORY_1_MAX_HANDICAP = 5.0;

  const { divisionOptions, proTourIneligibleReason } = useMemo(() => {
    const rawArr = Array.isArray((activeTournament as any).rawDivisions) && (activeTournament as any).rawDivisions.length > 0
      ? (activeTournament as any).rawDivisions
      : Array.isArray((activeTournament as any).divisions) && (activeTournament as any).divisions.length > 0
        ? (activeTournament as any).divisions
        : [(activeTournament as any).division || "Amateur"];
    const normalized = normalizeTournamentDivisions(rawArr);
    const all = normalized.length > 0 ? normalized : ["Amateur"];

    const seniorProRe = /^(senior\s*pro(fessional)?s?|senior\s*pro\s*tour)$/i;
    const anyProRe =
      /^(regular\s*pro(fessional)?s?|regular\s*pro\s*tour|senior\s*pro(fessional)?s?|senior\s*pro\s*tour|pro\s*tour|pro(fessional)?s?)$/i;
    const isProOnlyTour =
      all.length > 0 && all.every((d) => anyProRe.test(d));
    const isSeniorProOnlyTour =
      all.length > 0 && all.every((d) => seniorProRe.test(d));
    const isAmateurOnlyTour =
      all.length > 0 && !all.some((d) => anyProRe.test(d));
    const isSeniorsOnlyTour =
      all.length > 0 && all.every((d) => /^(seniors?|veterans?)$/i.test(d));
    const isJuniorsOnlyTour =
      all.length > 0 && all.every((d) => /^juniors?$/i.test(d));
    const isStrictProOnly = Boolean((activeTournament as any).strictProOnly);
    const tourMaxHcp =
      (activeTournament as any).hasHandicapRestriction && (activeTournament as any).maxHandicap != null
        ? Number((activeTournament as any).maxHandicap)
        : null;
    const effectiveProTourMaxHcp =
      tourMaxHcp !== null && Number.isFinite(tourMaxHcp)
        ? Math.min(CATEGORY_1_MAX_HANDICAP, tourMaxHcp)
        : CATEGORY_1_MAX_HANDICAP;

    let ineligibleReason: string | null = null;
    if (isAmateurOnlyTour && isPlayerPro) {
      ineligibleReason = "Professionals are not permitted to register for Amateur-only tournaments.";
    } else if (isSeniorProOnlyTour) {
      if (!isPlayerPro) {
        ineligibleReason = "This tournament is strictly for Verified Senior Professionals (age 50+) only.";
      } else if (playerAge === null) {
        ineligibleReason =
          "Add your Date of Birth in Profile to verify eligibility for this Senior Professional (50+) tournament.";
      } else if (playerAge < 50) {
        ineligibleReason = `This tournament is for Senior Professionals aged 50 and above (your age: ${playerAge}).`;
      }
    } else if (isSeniorsOnlyTour) {
      if (isPlayerPro) {
        ineligibleReason = "This tournament is for Senior Amateurs (age 55+) only.";
      } else if (playerAge === null) {
        ineligibleReason =
          "Add your Date of Birth in Profile to verify eligibility for this Seniors (55+) tournament.";
      } else if (playerAge < 55) {
        ineligibleReason = `This tournament is for Senior Amateurs aged 55 and above (your age: ${playerAge}).`;
      }
    } else if (isJuniorsOnlyTour) {
      if (isPlayerPro) {
        ineligibleReason = "This tournament is for Junior Amateurs (under 18) only.";
      } else if (playerAge === null) {
        ineligibleReason =
          "Add your Date of Birth in Profile to verify eligibility for this Juniors (under 18) tournament.";
      } else if (playerAge >= 18) {
        ineligibleReason = `This tournament is for Junior Amateurs under 18 years old (your age: ${playerAge}).`;
      }
    } else if (isProOnlyTour && !isPlayerPro) {
      if (isStrictProOnly) {
        ineligibleReason =
          "This tournament is strictly for Verified Professionals only. Amateur entries are not permitted.";
      } else if (nullablePlayerHcp === null) {
        ineligibleReason = `This Pro-Am Tour event is open to Verified Professionals and Category 1 Amateurs (HCP ≤ ${effectiveProTourMaxHcp.toFixed(1)}) only. A verified Handicap Index is required.`;
      } else if (nullablePlayerHcp > effectiveProTourMaxHcp) {
        ineligibleReason = `This Pro-Am Tour event is open to Verified Professionals and Category 1 Amateurs (HCP ≤ ${effectiveProTourMaxHcp.toFixed(1)}) only. Your Handicap Index is ${nullablePlayerHcp.toFixed(1)}.`;
      }
    }

    const amateurCategoryLabel = getGolfCategory(nullablePlayerHcp, authenticatedPlayer);

    const evaluated: Array<{
      name: string;
      eligible: boolean;
      lockReason?: string;
      subtitle?: string;
      recommended?: boolean;
    }> = all.map((div) => {
      const lower = div.toLowerCase();
      const isSeniorProDiv = seniorProRe.test(div);
      const isProDiv = !isSeniorProDiv && /\bpro\b|professional/.test(lower);
      const isAmateurDiv = /\bamateur\b/.test(lower);
      const isSeniorsDiv = /^(seniors?|veterans?)$/.test(lower);
      const isJuniorsDiv = /^juniors?$/.test(lower);
      const isChampionshipDiv = /\bchampionship\b/.test(lower);
      const isLadiesDiv = /lad(y|ies)|women|female/.test(lower);
      const isMenDiv = /\bmen'?s?\b|\bmale\b/.test(lower);

      if (isSeniorProDiv) {
        if (!isPlayerPro) {
          return { name: div, eligible: false, lockReason: "Verified Senior Professionals (50+) only" };
        }
        if (playerAge === null) {
          return { name: div, eligible: false, lockReason: "Add your Date of Birth in Profile to qualify (50+)" };
        }
        if (playerAge < 50) {
          return { name: div, eligible: false, lockReason: `Requires age 50 or older (Your age: ${playerAge})` };
        }
        return {
          name: div,
          eligible: true,
          subtitle: "Age 50+ Senior Pro Tour · Championship tees",
          recommended: true,
        };
      }
      if (isProDiv && !isPlayerPro) {
        return {
          name: div,
          eligible: false,
          lockReason: isProOnlyTour && !isStrictProOnly
            ? `Verified Pros only (Cat. 1 Amateurs HCP ≤ ${effectiveProTourMaxHcp.toFixed(1)} enter as Amateur)`
            : "Verified Professionals only",
        };
      }
      if (isAmateurDiv && isPlayerPro) {
        return { name: div, eligible: false, lockReason: "Amateur players only" };
      }
      if (isSeniorsDiv) {
        if (isPlayerPro) {
          return { name: div, eligible: false, lockReason: "Senior Amateurs (55+) only" };
        }
        if (playerAge === null) {
          return {
            name: div,
            eligible: false,
            lockReason: "Add your Date of Birth in Profile to qualify (55+)",
          };
        }
        if (playerAge < 55) {
          return {
            name: div,
            eligible: false,
            lockReason: `Requires age 55 or older (Your age: ${playerAge})`,
          };
        }
        return {
          name: div,
          eligible: true,
          subtitle: "Age 55+ division · Senior / Forward tees",
          recommended: true,
        };
      }
      if (isJuniorsDiv) {
        if (isPlayerPro) {
          return { name: div, eligible: false, lockReason: "Junior Amateurs (under 18) only" };
        }
        if (playerAge === null) {
          return {
            name: div,
            eligible: false,
            lockReason: "Add your Date of Birth in Profile to qualify (under 18)",
          };
        }
        if (playerAge >= 18) {
          return {
            name: div,
            eligible: false,
            lockReason: `Requires age under 18 (Your age: ${playerAge})`,
          };
        }
        return {
          name: div,
          eligible: true,
          subtitle: "Under 18 division · Junior / Forward tees",
          recommended: true,
        };
      }
      if (isChampionshipDiv && !isPlayerPro && numericPlayerHcp > CHAMPIONSHIP_MAX_HANDICAP) {
        return {
          name: div,
          eligible: false,
          lockReason: `Requires HCP ≤ ${CHAMPIONSHIP_MAX_HANDICAP.toFixed(1)} (Your HCP: ${numericPlayerHcp.toFixed(1)})`,
        };
      }
      if (isLadiesDiv && playerGender === "MALE") {
        return { name: div, eligible: false, lockReason: "Ladies division only" };
      }
      if (isMenDiv && playerGender === "FEMALE") {
        return { name: div, eligible: false, lockReason: "Men's division only" };
      }
      if (isAmateurDiv) {
        return {
          name: div,
          eligible: true,
          subtitle: `Open Amateur (${amateurCategoryLabel}) · Standard tees`,
        };
      }
      if (isProDiv) {
        return {
          name: div,
          eligible: true,
          subtitle: "Regular Pro Tour · Championship tees",
        };
      }
      return { name: div, eligible: true };
    });

    // If a Category 1 Amateur (HCP <= 5.0) is eligible for an Open Pro Tour, offer Amateur (Low Amateur honours)
    if (isProOnlyTour && !isSeniorProOnlyTour && !isPlayerPro && !ineligibleReason) {
      evaluated.unshift({
        name: "Amateur",
        eligible: true,
        subtitle: `Low Amateur honours (${amateurCategoryLabel})`,
      });
    } else if (!ineligibleReason && !evaluated.some((d) => d.eligible)) {
      const fallbackName = isPlayerPro ? "Regular Professional" : "Amateur";
      if (!evaluated.some((d) => d.name.toLowerCase() === fallbackName.toLowerCase())) {
        evaluated.unshift({ name: fallbackName, eligible: true });
      }
    }
    return { divisionOptions: evaluated, proTourIneligibleReason: ineligibleReason };
  }, [activeTournament, authenticatedPlayer, isPlayerPro, playerAge, playerGender, nullablePlayerHcp, numericPlayerHcp]);

  const availableDivisions = useMemo(
    () => divisionOptions.filter((d) => d.eligible).map((d) => d.name),
    [divisionOptions]
  );

  const defaultDivision = useMemo(() => {
    if (
      isPlayerPro &&
      playerAge !== null &&
      playerAge >= 50 &&
      availableDivisions.some((d) => /^(senior\s*pro(fessional)?s?|senior\s*pro\s*tour)$/i.test(d))
    ) {
      return (
        availableDivisions.find((d) => /^(senior\s*pro(fessional)?s?|senior\s*pro\s*tour)$/i.test(d)) ||
        availableDivisions[0]
      );
    }
    if (isPlayerPro && availableDivisions.some((d) => /\bpro\b|professional/i.test(d))) {
      return availableDivisions.find((d) => /\bpro\b|professional/i.test(d)) || availableDivisions[0];
    }
    if (
      !isPlayerPro &&
      playerAge !== null &&
      playerAge >= 55 &&
      availableDivisions.some((d) => /^(seniors?|veterans?)$/i.test(d))
    ) {
      return (
        availableDivisions.find((d) => /^(seniors?|veterans?)$/i.test(d)) || availableDivisions[0]
      );
    }
    if (
      !isPlayerPro &&
      playerAge !== null &&
      playerAge < 18 &&
      availableDivisions.some((d) => /^juniors?$/i.test(d))
    ) {
      return availableDivisions.find((d) => /^juniors?$/i.test(d)) || availableDivisions[0];
    }
    if (!isPlayerPro && availableDivisions.some((d) => /\bamateur\b/i.test(d))) {
      return availableDivisions.find((d) => /\bamateur\b/i.test(d)) || availableDivisions[0];
    }
    return availableDivisions[0] || (isPlayerPro ? "Professional" : "Amateur");
  }, [isPlayerPro, playerAge, availableDivisions]);

  // Auto-open the division confirmation bottom sheet when a player qualifies for 2+ divisions
  // (e.g. a 58-year-old Amateur eligible for both Seniors and Amateur, or <18 eligible for Juniors and Amateur)
  useEffect(() => {
    if (targetScreen !== "checkout-summary") return;
    if (checkoutStep !== "review") return;
    if (proTourIneligibleReason) return;
    const tourKey = String(activeTournament.id || "");
    if (!tourKey) return;
    if (availableDivisions.length > 1 && autoPromptedTourIdRef.current !== tourKey) {
      autoPromptedTourIdRef.current = tourKey;
      setDraftDivisionChoice(selectedDivisionOverride || defaultDivision);
      setPendingDivisionAction(null);
      setShowEditDivisionSheet(true);
    }
  }, [
    targetScreen,
    checkoutStep,
    proTourIneligibleReason,
    activeTournament.id,
    availableDivisions.length,
    defaultDivision,
    selectedDivisionOverride,
  ]);

  const activeDivision =
    selectedDivisionOverride && availableDivisions.includes(selectedDivisionOverride)
      ? selectedDivisionOverride
      : defaultDivision;

  if (targetScreen !== "checkout-summary") return null;

  const rawPlayerName =
    (authenticatedPlayer as any)?.name ||
    `${(authenticatedPlayer as any)?.firstName || ""} ${(authenticatedPlayer as any)?.lastName || ""}`.trim() ||
    "Chidi Okafor";
  const playerName = rawPlayerName
    .trim()
    .replace(/\s+/g, " ")
    .replace(/(^|[\s'-])([a-zA-Z])/g, (_: string, sep: string, ch: string) => `${sep}${ch.toUpperCase()}`);
  const playerEmail = (authenticatedPlayer as any)?.email || "player@openclubos.com";
  const hcpValue = formatHandicap(
    handicapProfile?.handicapIndex ?? (authenticatedPlayer as any)?.handicap,
    "18.0"
  );

  const currency = (activeTournament as any).currency || "NGN";
  const rawEntryFee = Number(
    (activeTournament as any).rawFee ??
    (activeTournament as any).feeAmount ??
    Number(String((activeTournament as any).fee || "0").replace(/[^0-9.]/g, "")) ??
    0
  );
  const entryFee = isNaN(rawEntryFee) || rawEntryFee < 0 ? 0 : rawEntryFee;
  const serviceCharge = entryFee > 0 ? Math.round(entryFee * 0.04) : 0;
  const discount = appliedPromo?.discount || 0;
  const totalAmount = Math.max(0, entryFee + serviceCharge - discount);
  const isFreeEntry = totalAmount <= 0;
  const formattedTotal = isFreeEntry ? "Free" : formatCurrencyAmount(totalAmount, currency);

  const badgeLabel = proTourIneligibleReason
    ? "NOT ELIGIBLE"
    : (activeTournament as any).statusBadgeText &&
        String((activeTournament as any).statusBadgeText).toUpperCase().includes("WAITLIST")
      ? "WAITLIST"
      : "JOINABLE";

  const dateDisplay =
    (activeTournament as any).dateFull ||
    (activeTournament as any).date ||
    "Date TBD";
  const formatDisplay =
    (activeTournament as any).formatType ||
    String((activeTournament as any).format || "Stroke Play").split("•")[0].trim();
  const venueDisplay =
    (activeTournament as any).club ||
    (activeTournament as any).courseName ||
    "Championship Golf Course";

  const selectedMethod = PAYMENT_METHODS.find((m) => m.id === selectedMethodId) || null;
  const gatewayOptions = PAYMENT_METHODS.filter((m) => m.group === "gateway");
  const otherOptions = PAYMENT_METHODS.filter((m) => m.group === "other");

  const activeProvider =
    selectedMethod && selectedMethod.group === "gateway"
      ? selectedMethod
      : PAYMENT_METHODS[0]; // Default to Paystack badge for direct Bank Transfer / Card

  const virtualAccountNumber = "9930482175";
  const countdownMin = String(Math.floor(transferSecondsLeft / 60)).padStart(2, "0");
  const countdownSec = String(transferSecondsLeft % 60).padStart(2, "0");

  const activeUssdBankObj =
    USSD_BANKS.find((b) => b.name === selectedUssdBank) || USSD_BANKS[0];
  const ussdDialCode = `${activeUssdBankObj.codePrefix}${Math.round(totalAmount)}#`;

  const isCardFormValid =
    cardNumber.replace(/\D/g, "").length === 16 &&
    cardExpiry.length === 5 &&
    cardCvv.replace(/\D/g, "").length === 3;

  const isStep3CtaEnabled =
    !isRegisteringTournament && (detailTab !== "card" || isCardFormValid);

  const step3CtaLabel = isRegisteringTournament
    ? "Verifying payment..."
    : detailTab === "transfer"
      ? "I've sent the money"
      : detailTab === "ussd"
        ? "I've completed the USSD"
        : `Pay ${formattedTotal}`;

  const handleCardNumberChange = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, 16);
    const formatted = digits.replace(/(\d{4})(?=\d)/g, "$1 ");
    setCardNumber(formatted);
  };

  const handleCardExpiryChange = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, 4);
    const formatted = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
    setCardExpiry(formatted);
  };

  const handleCardCvvChange = (raw: string) => {
    setCardCvv(raw.replace(/\D/g, "").slice(0, 3));
  };

  const handleCompletePayment = async () => {
    if (!isStep3CtaEnabled) return;
    const provisionalRef = formatRegistrationCode(
      activeTournament.id || checkoutIdempotencyKey,
      (activeTournament as any).startDate
    );
    setConfirmedReceipt({
      reference: provisionalRef,
      status: "APPROVED",
      paidAt: new Date().toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }),
    });
    setConfirmStage(1);
    setCheckoutStep("confirming");

    const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    const [result] = await Promise.all([
      submitTournamentRegistration(activeTournament, {
        division: activeDivision,
        idempotencyKey: checkoutIdempotencyKey,
        skipConfirmModal: true,
      }),
      sleep(900),
    ]);

    if (!result?.ok) {
      setFailureInfo({
        title: "Payment could not be completed",
        message:
          result?.errorMessage ||
          "Your bank declined the transaction. Try another card or payment method.",
      });
      setCheckoutStep("failed");
      return;
    }

    setConfirmStage(2);
    await sleep(750);
    setConfirmStage(3);
    await sleep(500);

    setConfirmedReceipt({
      reference: result.regCode || provisionalRef,
      status: result.status || "APPROVED",
      paidAt: new Date().toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }),
    });
    setCheckoutStep("success");
  };

  const handleFreeRegistration = async () => {
    if (!agreed || isRegisteringTournament) return;
    const provisionalRef = formatRegistrationCode(
      `${activeTournament.id || "tourn"}-${(authenticatedPlayer as any)?.id || "player"}`,
      new Date().toISOString()
    );
    const result = await submitTournamentRegistration(activeTournament, {
      division: activeDivision,
      idempotencyKey: checkoutIdempotencyKey,
      skipConfirmModal: true,
    });

    if (!result?.ok) {
      setFailureInfo({
        title: "Registration could not be completed",
        message:
          result?.errorMessage ||
          "We could not complete your tournament registration right now. Please try again.",
      });
      setCheckoutStep("failed");
      return;
    }

    setConfirmedReceipt({
      reference: result.regCode || provisionalRef,
      status: result.status || "APPROVED",
      isFree: true,
      paidAt: new Date().toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }),
    });
    setCheckoutStep("success");
  };

  const paidWithDisplay =
    detailTab === "card"
      ? `${activeProvider.name} · Card ${cardNumber.replace(/\s/g, "").slice(-4) || "4081"}`
      : detailTab === "ussd"
        ? `${activeProvider.name} · USSD (${activeUssdBankObj.name})`
        : `${activeProvider.name} · Bank Transfer`;

  const getReceiptExportData = (): ReceiptExportData => {
    const refCode = confirmedReceipt?.reference || "OCO-ENTRY";
    const isWaitlist = String(confirmedReceipt?.status || "").toUpperCase() === "WAITLISTED";
    const isFree = Boolean(confirmedReceipt?.isFree) || entryFee <= 0;
    return {
      reference: refCode,
      tournamentName: activeTournament.name || "Openclub Golf Tournament",
      dateDisplay,
      venueDisplay,
      playerName,
      playerEmail,
      division: confirmedReceipt?.division || activeDivision,
      handicap: hcpValue,
      amountDisplay: isFree ? "Free Entry" : formattedTotal,
      entryTypeDisplay: isWaitlist
        ? "Priority Waitlist"
        : isFree
          ? "Free Registration"
          : paidWithDisplay,
      timestamp:
        confirmedReceipt?.paidAt ||
        new Date().toLocaleString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
          hour: "numeric",
          minute: "2-digit",
        }),
      statusLabel: isWaitlist ? "WAITLISTED" : "REGISTERED",
      isWaitlist,
      isFree,
    };
  };

  const handleDownloadReceiptFile = async (format: "pdf" | "image") => {
    if (isExportingReceipt) return;
    setIsExportingReceipt(true);
    try {
      const data = getReceiptExportData();
      const blob =
        format === "pdf" ? await buildReceiptPdfBlob(data) : await buildReceiptPngBlob(data);
      const ext = format === "pdf" ? "pdf" : "png";
      const fileName = `OpenclubGolf-${data.isWaitlist ? "Waitlist" : "Receipt"}-${data.reference}.${ext}`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(
        `${format === "pdf" ? "PDF receipt" : "Receipt image"} (${data.reference}) saved.`,
        "success",
        format === "pdf" ? "PDF DOWNLOADED" : "IMAGE SAVED"
      );
      setShowReceiptSheet(false);
    } catch {
      showToast("Could not generate receipt file. Please try again.", "error", "EXPORT FAILED");
    } finally {
      setIsExportingReceipt(false);
    }
  };

  const handleShareReceiptFile = async (format: "pdf" | "image") => {
    if (isExportingReceipt) return;
    setIsExportingReceipt(true);
    try {
      const data = getReceiptExportData();
      const blob =
        format === "pdf" ? await buildReceiptPdfBlob(data) : await buildReceiptPngBlob(data);
      const ext = format === "pdf" ? "pdf" : "png";
      const mime = format === "pdf" ? "application/pdf" : "image/png";
      const fileName = `OpenclubGolf-${data.isWaitlist ? "Waitlist" : "Receipt"}-${data.reference}.${ext}`;
      const file = new File([blob], fileName, { type: mime });
      const shareTitle = `${data.tournamentName} — ${data.isWaitlist ? "Waitlist Slip" : "Entry Receipt"}`;
      const shareText = `${data.playerName} · ${data.tournamentName} (${data.reference}) · ${data.amountDisplay}`;

      const shareResult = await nativeShare({
        title: shareTitle,
        text: shareText,
        dialogTitle: "Share Entry Receipt",
        files: [file],
      });
      if (shareResult === "shared") {
        showToast("Receipt shared successfully.", "success", "SHARED");
        setShowReceiptSheet(false);
        return;
      }
      if (shareResult === "cancelled") {
        return;
      }

      // Fallback on desktop browsers without native/Web Share: download file too
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(
        `${format === "pdf" ? "PDF" : "Image"} saved & details copied to share.`,
        "success",
        "READY TO SHARE"
      );
      setShowReceiptSheet(false);
    } catch {
      showToast("Unable to share receipt right now.", "error", "SHARE FAILED");
    } finally {
      setIsExportingReceipt(false);
    }
  };

  const handleAddToCalendar = () => {
    const title = encodeURIComponent(activeTournament.name || "Golf Tournament");
    const location = encodeURIComponent(venueDisplay);
    const start = (activeTournament as any).startDate
      ? new Date((activeTournament as any).startDate)
      : new Date();
    const end = (activeTournament as any).endDate
      ? new Date((activeTournament as any).endDate)
      : new Date(start.getTime() + 4 * 60 * 60 * 1000);
    const fmt = (d: Date) =>
      isNaN(d.getTime())
        ? ""
        : d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
    window.open(
      `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${fmt(start)}/${fmt(end)}&location=${location}`,
      "_blank"
    );
  };

  const handleApplyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      showToast("Enter a promo code to apply.", "alert", "PROMO CODE");
      return;
    }
    if (code === "OPENCLUB10" || code === "MEMBER10" || code === "GOLF10") {
      const disc = Math.round(entryFee * 0.1);
      setAppliedPromo({ code, discount: disc });
      setPromoOpen(false);
      showToast(
        `Promo ${code} applied (-${formatCurrencyAmount(disc, currency)}).`,
        "success",
        "DISCOUNT APPLIED"
      );
    } else {
      showToast("Invalid or expired promo code.", "alert", "PROMO CODE");
    }
  };

  const renderMethodCard = (method: PaymentMethodOption) => {
    const isSelected = selectedMethodId === method.id;
    return (
      <button
        key={method.id}
        type="button"
        onClick={() => setSelectedMethodId(method.id)}
        className={`w-full text-left flex items-center gap-3.5 bg-[#fffdf7] rounded-[18px] border-2 p-3.5 shadow-sm transition-all cursor-pointer active:scale-[0.99] ${isSelected
            ? "border-[#0f3d2e] shadow-md shadow-[#0f3d2e]/10"
            : "border-transparent hover:border-[#0f3d2e]/15"
          }`}
      >
        {method.group === "gateway" && method.logoSrc ? (
          <div className="w-12 h-12 rounded-xl bg-white border border-[#0f3d2e]/10 p-2 flex items-center justify-center shrink-0 shadow-2xs overflow-hidden">
            <img
              src={method.logoSrc}
              alt={`${method.name} logo`}
              className="w-full h-full object-contain"
            />
          </div>
        ) : (
          <div className="w-12 h-12 rounded-xl bg-[#c9f26b] border border-[#0f3d2e]/10 text-[#0f3d2e] grid place-items-center shrink-0">
            {method.icon === "bank" ? (
              <Landmark className="w-5 h-5 stroke-[2.2]" />
            ) : (
              <CreditCard className="w-5 h-5 stroke-[2.2]" />
            )}
          </div>
        )}

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[14.5px] font-bold text-[#0f3d2e] leading-snug truncate">
              {method.name}
            </span>
            {method.badge && (
              <span className="text-[9.5px] font-bold tracking-wider uppercase bg-[#c9f26b]/45 text-[#0f3d2e] px-2 py-0.5 rounded-md shrink-0">
                {method.badge}
              </span>
            )}
          </div>
          <p className="text-[12.5px] text-[#0f3d2e]/60 leading-snug mt-0.5 truncate">
            {method.subtitle}
          </p>
        </div>

        <div
          className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all ${isSelected
              ? "bg-[#0f3d2e] border-2 border-[#0f3d2e]"
              : "border-2 border-[#0f3d2e]/25 bg-transparent"
            }`}
        >
          {isSelected && <Check className="w-3 h-3 text-[#c9f26b] stroke-[3]" />}
        </div>
      </button>
    );
  };

  return (
    <div className="relative h-full w-full flex flex-col bg-[#f5f1e6] text-[#0f3d2e] overflow-hidden">
      {/* Scrollable Content (block container so cards never flex-shrink) */}
      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto scrollbar-hide px-4 pt-4 pb-8">
        {/* Top Header (Hidden on Confirming, Success & Failed screens) */}
        {checkoutStep !== "confirming" &&
          checkoutStep !== "success" &&
          checkoutStep !== "failed" && (
            <header className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  if (checkoutStep === "details") {
                    setCheckoutStep("method");
                  } else if (checkoutStep === "method") {
                    setCheckoutStep("review");
                  } else if (typeof goBack === "function") {
                    goBack("tournament-details");
                  } else {
                    switchScreen("tournament-details", { skipHistory: true });
                  }
                }}
                className="w-11 h-11 shrink-0 aspect-square rounded-full bg-[#fffdf7] border border-[#0f3d2e]/15 shadow-2xs hover:bg-white hover:border-[#0f3d2e]/30 active:scale-95 grid place-items-center text-[#0f3d2e] transition-all cursor-pointer"
                aria-label="Go back"
              >
                <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
              </button>
              <span className="text-[12px] font-bold tracking-[0.2em] text-[#1f6b4f] uppercase">
                {isFreeEntry
                  ? "REGISTRATION"
                  : checkoutStep === "details"
                    ? "SECURE CHECKOUT"
                    : "CHECKOUT"}
              </span>
              <div className="w-10 shrink-0" />
            </header>
          )}

        {checkoutStep === "review" ? (
          <>
            {/* Heading & Subtitle */}
            <div className="mt-5 px-1">
              <h1
                className="font-serif text-[30px] font-bold text-[#0f3d2e] leading-tight"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                Review your entry
              </h1>
              <p className="text-[14px] text-[#0f3d2e]/60 mt-1">
                {isFreeEntry ? "Confirm details to register" : "Confirm details before paying"}
              </p>
            </div>

            {/* Dark Forest Tournament Summary Card */}
            <section className="mt-5 relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#0f3d2e] via-[#0d4a36] to-[#06241a] text-white p-5 border border-white/10 shadow-xl shadow-[#0f3d2e]/20">
              <span className="inline-block text-[10px] font-bold tracking-[0.14em] uppercase bg-white text-[#0f3d2e] px-2.5 py-1 rounded-md">
                {badgeLabel}
              </span>
              <h2
                className="font-serif text-[23px] font-bold text-white mt-4 leading-tight"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                {activeTournament.name}
              </h2>
              <div className="mt-3.5 space-y-2 text-[13.5px] text-white/80">
                <div className="flex items-center gap-3">
                  <Calendar className="w-4 h-4 text-[#c9f26b] shrink-0" />
                  <span className="truncate">
                    {dateDisplay} · {formatDisplay}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <MapPin className="w-4 h-4 text-[#c9f26b] shrink-0" />
                  <span className="truncate">{venueDisplay}</span>
                </div>
              </div>
            </section>

            {/* Player Details Card */}
            <section className="mt-4 bg-[#fffdf7] rounded-[20px] border border-[#0f3d2e]/8 shadow-sm p-5">
              <div className="flex items-center justify-between">
                <h3
                  className="font-serif text-[18px] font-bold text-[#0f3d2e]"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  Player details
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setDraftDivisionChoice(activeDivision);
                    setPendingDivisionAction(null);
                    setShowEditDivisionSheet(true);
                  }}
                  className="text-[13px] font-medium underline underline-offset-4 decoration-[#1f6b4f]/60 text-[#1f6b4f] hover:text-[#0f3d2e] cursor-pointer transition-colors"
                >
                  Edit
                </button>
              </div>

              <dl className="mt-3 divide-y divide-[#0f3d2e]/10 text-[14px]">
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-[#0f3d2e]/60">Name</dt>
                  <dd className="font-semibold text-[#0f3d2e] truncate text-right">{playerName}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-[#0f3d2e]/60">Email</dt>
                  <dd className="font-semibold text-[#0f3d2e] truncate text-right">{playerEmail}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-[#0f3d2e]/60">Division</dt>
                  <dd>
                    <span className="inline-block text-[11px] font-semibold bg-[#1f6b4f] text-white px-3 py-1 rounded-full">
                      {activeDivision}
                    </span>
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-[#0f3d2e]/60">Handicap Index</dt>
                  <dd className="font-semibold text-[#0f3d2e]">{hcpValue} HCP</dd>
                </div>
              </dl>
            </section>

            {/* Fee Breakdown Card */}
            <section className="mt-4 bg-[#fffdf7] rounded-[20px] border border-[#0f3d2e]/8 shadow-sm p-5">
              <h3
                className="font-serif text-[18px] font-bold text-[#0f3d2e]"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                Fee breakdown
              </h3>

              <div className="mt-3 space-y-2.5 text-[14px]">
                <div className="flex items-center justify-between">
                  <span className="text-[#0f3d2e]/65">Tournament entry fee</span>
                  <span className="font-semibold text-[#0f3d2e] tabular-nums">
                    {entryFee <= 0 ? "Free" : formatCurrencyAmount(entryFee, currency)}
                  </span>
                </div>

                {entryFee > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-[#0f3d2e]/65">Service charge</span>
                    <span className="font-semibold text-[#0f3d2e] tabular-nums">
                      {formatCurrencyAmount(serviceCharge, currency)}
                    </span>
                  </div>
                )}

                {appliedPromo && (
                  <div className="flex items-center justify-between text-[#1f6b4f]">
                    <span className="font-medium">Promo ({appliedPromo.code})</span>
                    <span className="font-semibold tabular-nums">
                      -{formatCurrencyAmount(appliedPromo.discount, currency)}
                    </span>
                  </div>
                )}

                {/* Promo Code Row (only for paid tournaments) */}
                {entryFee > 0 && (promoOpen ? (
                  <div className="flex items-center gap-3 rounded-xl bg-[#f5f1e6] border border-dashed border-[#0f3d2e]/25 px-3.5 py-2">
                    <Tag className="w-4 h-4 text-[#1f6b4f] shrink-0" />
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      placeholder="Enter code (e.g. OPENCLUB10)"
                      className="flex-1 min-w-0 bg-transparent text-[13px] font-medium text-[#0f3d2e] placeholder:text-[#0f3d2e]/45 focus:outline-none uppercase"
                    />
                    <button
                      type="button"
                      onClick={handleApplyPromo}
                      className="text-[12px] font-bold text-[#1f6b4f] hover:text-[#0f3d2e] cursor-pointer shrink-0 px-1"
                    >
                      Apply
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between rounded-xl bg-[#f5f1e6] border border-dashed border-[#0f3d2e]/20 px-3.5 py-2.5">
                    <div className="flex items-center gap-3 text-[12.5px] text-[#0f3d2e]/65">
                      <Tag className="w-4 h-4 text-[#1f6b4f] shrink-0" />
                      <span>{appliedPromo ? `Applied: ${appliedPromo.code}` : "Promo code"}</span>
                    </div>
                    {appliedPromo ? (
                      <button
                        type="button"
                        onClick={() => {
                          setAppliedPromo(null);
                          setPromoInput("");
                        }}
                        className="text-[12px] font-bold text-rose-600 cursor-pointer"
                      >
                        Remove
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPromoOpen(true)}
                        className="text-[12px] font-bold text-[#1f6b4f] hover:text-[#0f3d2e] cursor-pointer"
                      >
                        Apply
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Total Row */}
              <div className="mt-4 pt-4 border-t border-[#0f3d2e]/10 flex items-end justify-between">
                <span className="text-[14px] font-semibold text-[#0f3d2e]">Total</span>
                <span
                  className="font-serif text-[30px] font-bold text-[#0f3d2e] leading-none tabular-nums"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  {formattedTotal}
                </span>
              </div>
            </section>

            {/* Agreement Checkbox */}
            <label className="mt-4 flex gap-3 items-start px-1 text-[12.5px] text-[#0f3d2e]/75 leading-relaxed cursor-pointer select-none">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#0f3d2e] rounded cursor-pointer shrink-0"
              />
              <span>
                I agree to the tournament rules and entry terms.
              </span>
            </label>
          </>
        ) : checkoutStep === "method" ? (
          <>
            {/* Payment Method Heading & Subtitle */}
            <div className="mt-5 px-1">
              <h1
                className="font-serif text-[30px] font-bold text-[#0f3d2e] leading-tight"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                Payment method
              </h1>
              <p className="text-[14px] text-[#0f3d2e]/60 mt-1">
                Choose how you&apos;d like to pay
              </p>
            </div>

            {/* Amount Due Summary Card */}
            <section className="mt-5 rounded-[20px] bg-[#0f3d2e] text-white px-5 py-4 flex items-center justify-between gap-4 shadow-lg shadow-[#0f3d2e]/15">
              <div className="shrink-0">
                <span className="text-[10px] font-bold tracking-[0.16em] text-[#c9f26b] uppercase block">
                  AMOUNT DUE
                </span>
                <span
                  className="font-serif text-[26px] font-bold text-white leading-tight mt-0.5 block tabular-nums"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  {formattedTotal}
                </span>
              </div>
              <p className="text-right text-[12.5px] text-white/75 leading-snug line-clamp-2 max-w-[165px]">
                {activeTournament.name}
              </p>
            </section>

            {/* Section 1: Pay with a Gateway */}
            <section className="mt-6">
              <p
                className="px-1 font-sans text-[11px] font-bold tracking-[0.2em] text-[#1f6b4f] uppercase"
                style={{ fontFamily: "var(--font-inter), 'Inter Variable', 'Inter', sans-serif" }}
              >
                PAY WITH A GATEWAY
              </p>
              <div className="mt-2.5 space-y-2.5">
                {gatewayOptions.map(renderMethodCard)}
              </div>
            </section>

            {/* Section 2: Other Options */}
            <section className="mt-6">
              <p
                className="px-1 font-sans text-[11px] font-bold tracking-[0.2em] text-[#1f6b4f] uppercase"
                style={{ fontFamily: "var(--font-inter), 'Inter Variable', 'Inter', sans-serif" }}
              >
                OTHER OPTIONS
              </p>
              <div className="mt-2.5 space-y-2.5">
                {otherOptions.map(renderMethodCard)}
              </div>
            </section>

            {/* Security Note */}
            <p className="mt-5 text-[12.5px] text-[#0f3d2e]/60 flex items-center justify-center gap-2.5">
              <Lock className="w-3.5 h-3.5 text-[#1f6b4f] shrink-0" />
              <span>Payments are encrypted and secured</span>
            </p>
          </>
        ) : checkoutStep === "details" ? (
          <>
            {/* Step 3: Order Summary Hero Card */}
            <section className="mt-5 rounded-[22px] bg-gradient-to-br from-[#0f3d2e] via-[#0d4a36] to-[#06241a] text-white p-4 flex items-center gap-3.5 shadow-xl shadow-[#0f3d2e]/20 border border-white/10">
              <div className="w-12 h-12 shrink-0 rounded-2xl bg-white/10 border border-white/15 grid place-items-center text-[#c9f26b]">
                <Flag className="w-5 h-5 stroke-[2.2]" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] text-white/65 truncate">{activeTournament.name}</p>
                <p
                  className="font-serif text-[24px] font-bold text-white leading-tight mt-0.5 tabular-nums"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  {formattedTotal}
                </p>
              </div>
              <div className="text-right shrink-0">
                <span className="text-[10px] text-white/60 block">Pay with</span>
                <div className="mt-1 inline-flex items-center gap-1.5 bg-white rounded-lg px-2 py-1 text-[#0f3d2e] font-bold text-[11px]">
                  {activeProvider.logoSrc && (
                    <img
                      src={activeProvider.logoSrc}
                      alt={activeProvider.name}
                      className="w-4 h-4 object-contain shrink-0"
                    />
                  )}
                  <span>{activeProvider.name}</span>
                </div>
              </div>
            </section>

            {/* Step 3: Payment Method Tabs (Transfer FIRST, USSD second, Card LAST) */}
            <section className="mt-6">
              <p
                className="mb-2.5 px-1 font-sans text-[11px] font-bold tracking-[0.2em] text-[#1f6b4f] uppercase"
                style={{ fontFamily: "var(--font-inter), 'Inter Variable', 'Inter', sans-serif" }}
              >
                PAY WITH
              </p>
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { id: "transfer" as const, label: "Transfer", Icon: Landmark },
                  { id: "ussd" as const, label: "USSD", Icon: Hash },
                  { id: "card" as const, label: "Card", Icon: CreditCard },
                ].map(({ id, label, Icon }) => {
                  const active = detailTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setDetailTab(id)}
                      className={`rounded-2xl border-2 bg-[#fffdf7] py-3.5 px-2 flex flex-col items-center gap-2 transition-all cursor-pointer ${active
                          ? "border-[#0f3d2e] text-[#0f3d2e] shadow-sm"
                          : "border-transparent text-[#0f3d2e]/55 hover:border-[#0f3d2e]/15"
                        }`}
                    >
                      <Icon className="w-5 h-5 stroke-[2.1]" />
                      <span className="text-[12.5px] font-bold">{label}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Step 3: Active Payment Panel */}
            <section className="mt-4 bg-[#fffdf7] rounded-[24px] border border-[#0f3d2e]/8 shadow-sm p-5">
              {detailTab === "transfer" && (
                <div>
                  <p className="text-[14px] text-[#0f3d2e]/70 leading-relaxed normal-case">
                    Transfer exactly{" "}
                    <strong className="font-bold text-[#0f3d2e] mr-1">{formattedTotal}</strong>
                    to this account. It&apos;s valid for this payment only.
                  </p>

                  {/* Virtual Account Dark Card */}
                  <div className="mt-4 rounded-2xl bg-[#0f3d2e] text-white p-5">
                    <span className="text-[10px] font-bold tracking-[0.16em] text-[#c9f26b] uppercase block">
                      TITAN {activeProvider.name.toUpperCase()} MFB
                    </span>
                    <div className="flex items-center justify-between gap-3 mt-2">
                      <span
                        className="font-serif text-[24px] font-bold tracking-wide leading-none tabular-nums"
                        style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                      >
                        {virtualAccountNumber}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(virtualAccountNumber);
                          showToast(
                            `Account number ${virtualAccountNumber} copied`,
                            "success",
                            "COPIED"
                          );
                        }}
                        className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 grid place-items-center text-white cursor-pointer transition-colors shrink-0"
                        aria-label="Copy account number"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-[12px] text-white/65 mt-2">
                      Openclub Golf · Tournament Entry
                    </p>
                  </div>

                  {/* Countdown Banner */}
                  <div className="mt-4 flex items-center justify-between rounded-xl bg-[#f5f1e6] px-4 py-3 text-[13.5px]">
                    <span className="flex items-center gap-2.5 text-[#0f3d2e]/65">
                      <Clock className="w-4 h-4 text-[#1f6b4f] shrink-0" />
                      <span>Expires in</span>
                    </span>
                    <span className="font-bold text-orange-500 tabular-nums">
                      {countdownMin}:{countdownSec}
                    </span>
                  </div>
                </div>
              )}

              {detailTab === "ussd" && (
                <div className="space-y-3.5">
                  <p className="text-[14px] text-[#0f3d2e]/70 leading-relaxed">
                    Select your bank, then dial the code on your phone.
                  </p>

                  {/* Bank Selector */}
                  <div className="relative">
                    <select
                      value={selectedUssdBank}
                      onChange={(e) => setSelectedUssdBank(e.target.value)}
                      className="w-full h-12 appearance-none rounded-xl border border-[#0f3d2e]/15 bg-white px-4 pr-10 text-[14px] font-medium text-[#0f3d2e] focus:outline-none focus:border-[#0f3d2e] focus:ring-4 focus:ring-[#0f3d2e]/10 cursor-pointer"
                    >
                      {USSD_BANKS.map((bank) => (
                        <option key={bank.name} value={bank.name}>
                          {bank.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-[#0f3d2e]/45 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>

                  {/* USSD Code Dark Card (Matching Transfer Virtual Account Card Layout) */}
                  <div className="rounded-2xl bg-[#0f3d2e] text-white p-5">
                    <span className="text-[10px] font-bold tracking-[0.16em] text-[#c9f26b] uppercase block">
                      DIAL · {activeUssdBankObj.name.toUpperCase()}
                    </span>
                    <div className="flex items-center justify-between gap-3 mt-2.5">
                      <span
                        className="font-serif text-[20px] sm:text-[22px] font-bold tracking-normal leading-tight tabular-nums break-all min-w-0"
                        style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                      >
                        {ussdDialCode}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(ussdDialCode);
                          showToast(`USSD code ${ussdDialCode} copied`, "success", "COPIED");
                        }}
                        className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 grid place-items-center text-white cursor-pointer transition-colors shrink-0"
                        aria-label="Copy USSD code"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-[12px] text-white/65 mt-2">
                      Openclub Golf · Tournament Entry
                    </p>
                  </div>

                  <p className="text-[12.5px] text-[#0f3d2e]/60 text-center leading-relaxed">
                    We&apos;ll confirm automatically once you complete the prompt.
                  </p>
                </div>
              )}

              {detailTab === "card" && (
                <div className="space-y-4">
                  {/* Card Number */}
                  <label className="block">
                    <span className="text-[12.5px] font-semibold text-[#0f3d2e]/75 block">
                      Card number
                    </span>
                    <div className="relative mt-1.5">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={19}
                        value={cardNumber}
                        onChange={(e) => handleCardNumberChange(e.target.value)}
                        placeholder="0000 0000 0000 0000"
                        className="w-full h-12 py-3 pl-4 pr-11 rounded-xl border border-[#0f3d2e]/15 bg-white outline-none focus:border-[#0f3d2e] focus:ring-4 focus:ring-[#0f3d2e]/10 text-[14px] tracking-wider text-[#0f3d2e] placeholder:text-[#0f3d2e]/35"
                      />
                      <CreditCard className="w-4 h-4 text-[#0f3d2e]/35 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </label>

                  {/* Expiry & CVV */}
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <span className="text-[12.5px] font-semibold text-[#0f3d2e]/75 block">
                        Expiry date
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={5}
                        value={cardExpiry}
                        onChange={(e) => handleCardExpiryChange(e.target.value)}
                        placeholder="MM/YY"
                        className="mt-1.5 w-full h-12 py-3 px-4 rounded-xl border border-[#0f3d2e]/15 bg-white outline-none focus:border-[#0f3d2e] focus:ring-4 focus:ring-[#0f3d2e]/10 text-[14px] text-[#0f3d2e] placeholder:text-[#0f3d2e]/35"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[12.5px] font-semibold text-[#0f3d2e]/75 block">
                        CVV
                      </span>
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={3}
                        value={cardCvv}
                        onChange={(e) => handleCardCvvChange(e.target.value)}
                        placeholder="123"
                        className="mt-1.5 w-full h-12 py-3 px-4 rounded-xl border border-[#0f3d2e]/15 bg-white outline-none focus:border-[#0f3d2e] focus:ring-4 focus:ring-[#0f3d2e]/10 text-[14px] text-[#0f3d2e] placeholder:text-[#0f3d2e]/35"
                      />
                    </label>
                  </div>

                  {/* Save Card Row */}
                  <label className="flex items-center justify-between rounded-xl bg-[#f5f1e6] px-4 py-3 text-[12.5px] text-[#0f3d2e]/75 cursor-pointer select-none">
                    <span className="flex items-center gap-2.5">
                      <Bookmark className="w-4 h-4 text-[#1f6b4f] shrink-0" />
                      <span>Save card for future tournaments</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={saveCard}
                      onChange={(e) => setSaveCard(e.target.checked)}
                      className="w-4 h-4 accent-[#0f3d2e] cursor-pointer shrink-0"
                    />
                  </label>

                  {/* Card Scheme Badges */}
                  <div className="flex items-center justify-center gap-3.5 pt-1 text-[#0f3d2e]/45">
                    <span className="text-[11px] font-extrabold tracking-widest border border-[#0f3d2e]/25 rounded-md px-2 py-0.5">
                      VISA
                    </span>
                    <span className="text-[11px] font-extrabold tracking-wider border border-[#0f3d2e]/25 rounded-md px-2 py-0.5">
                      MASTERCARD
                    </span>
                    <span className="text-[11px] font-extrabold tracking-widest border border-[#0f3d2e]/25 rounded-md px-2 py-0.5">
                      VERVE
                    </span>
                  </div>
                </div>
              )}
            </section>
          </>
        ) : checkoutStep === "confirming" ? (
          <div className="min-h-full flex flex-col justify-between pt-6 pb-2">
            <main className="flex-1 flex flex-col items-center justify-center text-center">
              {/* Hero Spinner & Golf Flag Icon */}
              <div className="relative w-32 h-32">
                <div className="absolute inset-0 rounded-full border-[6px] border-[#0f3d2e]/10" />
                <div className="absolute inset-0 rounded-full border-[6px] border-transparent border-t-[#0f3d2e] animate-spin" />
                <div className="absolute inset-4 rounded-full bg-[#fffdf7] shadow-md grid place-items-center text-[#1f6b4f]">
                  <Flag className="w-8 h-8 stroke-[2.1]" />
                </div>
              </div>

              <h1
                className="font-serif text-[28px] font-bold text-[#0f3d2e] leading-tight mt-8"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                Confirming your payment
              </h1>
              <p className="text-[14px] text-[#0f3d2e]/60 mt-2 max-w-[300px] leading-relaxed">
                Please hold on while we verify your transaction. This usually takes a few seconds.
              </p>

              {/* Verification Checklist Card */}
              <div className="mt-8 w-full bg-[#fffdf7] rounded-[20px] border border-[#0f3d2e]/8 shadow-sm p-5 text-left space-y-4">
                {[
                  { stage: 1, label: `Payment sent to ${activeProvider.name}` },
                  { stage: 2, label: "Verifying with your bank" },
                  { stage: 3, label: "Confirming tournament entry" },
                ].map(({ stage, label }) => {
                  const isDone = confirmStage > stage;
                  const isCurrent = confirmStage === stage;
                  return (
                    <div
                      key={stage}
                      className={`flex items-center gap-3.5 transition-colors ${!isDone && !isCurrent ? "text-[#0f3d2e]/40" : "text-[#0f3d2e]"
                        }`}
                    >
                      {isDone ? (
                        <span className="w-7 h-7 rounded-full bg-[#c9f26b] text-[#0f3d2e] grid place-items-center shrink-0">
                          <Check className="w-4 h-4 stroke-[2.8]" />
                        </span>
                      ) : isCurrent ? (
                        <span className="w-7 h-7 rounded-full border-2 border-[#0f3d2e] border-t-transparent animate-spin shrink-0" />
                      ) : (
                        <span className="w-7 h-7 rounded-full border-2 border-[#0f3d2e]/20 shrink-0" />
                      )}
                      <span className="text-[14px] font-semibold">{label}</span>
                    </div>
                  );
                })}
              </div>

              {/* Warning Notice Banner */}
              <div className="mt-5 w-full text-[12.5px] text-orange-600 bg-orange-50 border border-orange-200 rounded-xl px-4 py-3 flex items-start gap-2.5 text-left leading-snug">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Don&apos;t close this screen or press back until confirmation is complete.
                </span>
              </div>
            </main>

            <div className="text-center text-[12px] text-[#0f3d2e]/50 mt-6">
              Reference · {confirmedReceipt?.reference || "OCO-ENTRY"}
            </div>
          </div>
        ) : checkoutStep === "failed" ? (
          /* Payment Failed Screen */
          <div className="pb-4">
            {/* Header: Close X + CHECKOUT */}
            <header className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => (typeof goBack === "function" ? goBack("tournament-details") : switchScreen("tournament-details"))}
                className="w-11 h-11 shrink-0 aspect-square rounded-full bg-[#fffdf7] border border-[#0f3d2e]/15 shadow-2xs hover:bg-white hover:border-[#0f3d2e]/30 active:scale-95 grid place-items-center text-[#0f3d2e] transition-all cursor-pointer"
                aria-label="Close checkout"
              >
                <X className="w-4 h-4 stroke-[2.2]" />
              </button>
              <span className="text-[12px] font-bold tracking-[0.2em] text-[#1f6b4f] uppercase">
                CHECKOUT
              </span>
              <div className="w-10 shrink-0" />
            </header>

            {/* Hero Error Badge */}
            <section className="text-center mt-6">
              <div className="w-24 h-24 mx-auto rounded-full bg-rose-500/12 flex items-center justify-center">
                <div className="w-16 h-16 rounded-full bg-[#EF4444] text-white grid place-items-center shadow-md shadow-rose-500/20">
                  <X className="w-7 h-7 stroke-[2.8]" />
                </div>
              </div>
              <h1
                className="font-serif text-[30px] font-bold text-[#0f3d2e] mt-6 leading-tight"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                Payment failed
              </h1>
              <p className="text-[14px] text-[#0f3d2e]/60 mt-2 max-w-[300px] mx-auto leading-relaxed">
                We couldn&apos;t complete your payment. You have not been charged and your spot is
                held for 15 minutes.
              </p>
            </section>

            {/* Failure Summary Card */}
            <section className="mt-6 bg-[#fffdf7] rounded-[24px] border border-rose-200/75 shadow-sm p-5 text-left">
              <div className="flex items-start gap-3 pb-4 border-b border-[#0f3d2e]/10">
                <span className="w-6 h-6 rounded-full bg-[#EF4444] text-white grid place-items-center shrink-0 mt-0.5">
                  <AlertCircle className="w-3.5 h-3.5 stroke-[2.5]" />
                </span>
                <div className="min-w-0">
                  <p className="text-[14.5px] font-bold text-[#0f3d2e] leading-snug">
                    {failureInfo?.title || "Insufficient funds"}
                  </p>
                  <p className="text-[13px] text-[#0f3d2e]/60 leading-relaxed mt-1">
                    {failureInfo?.message ||
                      "Your bank declined the transaction. Try another card or payment method."}
                  </p>
                </div>
              </div>

              <dl className="pt-3.5 space-y-2.5 text-[14px]">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#0f3d2e]/60">Amount</dt>
                  <dd className="font-bold text-[#0f3d2e] tabular-nums">{formattedTotal}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#0f3d2e]/60">Method</dt>
                  <dd className="font-semibold text-[#0f3d2e] truncate text-right">
                    {paidWithDisplay}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#0f3d2e]/60">Reference</dt>
                  <dd className="font-semibold text-[#0f3d2e] tabular-nums">
                    {confirmedReceipt?.reference || "OCO-ENTRY"}
                  </dd>
                </div>
              </dl>
            </section>

            {/* Retry & Change Method Buttons */}
            <div className="mt-6 space-y-3">
              <button
                type="button"
                onClick={() => void handleCompletePayment()}
                className="w-full h-14 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] active:scale-[0.99] text-white font-semibold text-[15px] shadow-xl shadow-[#0f3d2e]/20 flex items-center justify-center gap-2.5 cursor-pointer transition-all"
              >
                <RotateCcw className="w-4 h-4 text-[#c9f26b] stroke-[2.4]" />
                <span>Try again</span>
              </button>
              <button
                type="button"
                onClick={() => setCheckoutStep("method")}
                className="w-full h-13 rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/12 text-[14.5px] font-semibold text-[#0f3d2e] flex items-center justify-center cursor-pointer transition-colors"
              >
                Change payment method
              </button>
            </div>

            {/* Reassurance Notice Card */}
            <div className="mt-5 rounded-[20px] bg-[#FEFCE8] border border-amber-200/80 p-4 flex items-start gap-3 text-left">
              <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-[13.5px] font-bold text-[#78350F] leading-snug">
                  Money debited but no confirmation?
                </p>
                <p className="text-[12.5px] text-[#92400E]/85 leading-relaxed mt-1">
                  Some payments take up to 10 minutes to confirm. We&apos;ll update your
                  registration automatically and email you. If it&apos;s not resolved, contact
                  support with your reference so we can verify your entry.
                </p>
              </div>
            </div>

            {/* Contact Support */}
            <div className="mt-5 text-center">
              <button
                type="button"
                onClick={() =>
                  showToast(
                    `Support notified for reference ${confirmedReceipt?.reference || "OCO-ENTRY"}.`,
                    "success",
                    "SUPPORT"
                  )
                }
                className="inline-flex items-center justify-center gap-2 text-[13.5px] font-semibold text-[#1f6b4f] hover:text-[#0f3d2e] cursor-pointer py-1 transition-colors"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>Contact support</span>
              </button>
            </div>
          </div>
        ) : (() => {
          const isWaitlistSuccess = confirmedReceipt?.status === "WAITLISTED";
          const isFreeSuccess = Boolean(confirmedReceipt?.isFree) || entryFee <= 0;
          const displayDivision = confirmedReceipt?.division || activeDivision;
          return (
            /* Success / Waitlist Ticket Receipt Screen */
            <div className="pt-4 pb-4">
              {/* Hero Badge & Amount / Status */}
              <section className="text-center mt-2">
                <div className="relative w-24 h-24 mx-auto">
                  <div className="absolute inset-0 rounded-full bg-[#c9f26b]/35 animate-ping" />
                  <div className="absolute inset-0 rounded-full bg-[#c9f26b]/35" />
                  <div className="absolute inset-3 rounded-full bg-[#0f3d2e] text-[#c9f26b] grid place-items-center">
                    {isWaitlistSuccess ? (
                      <Clock className="w-8 h-8 stroke-[2.5]" />
                    ) : (
                      <Check className="w-8 h-8 stroke-[2.8]" />
                    )}
                  </div>
                </div>
                <h1
                  className="font-serif text-[30px] font-bold text-[#0f3d2e] mt-6 leading-tight"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  {isWaitlistSuccess ? "You're on the waitlist!" : "You're in!"}
                </h1>
                <p className="text-[14px] text-[#0f3d2e]/60 mt-2 max-w-[300px] mx-auto leading-relaxed">
                  {isWaitlistSuccess
                    ? "We've saved your place in line. You'll be notified immediately if a spot opens up."
                    : isFreeSuccess
                      ? "Registration successful. Your spot in the tournament is confirmed."
                      : "Payment successful. Your spot in the tournament is confirmed."}
                </p>
                {isWaitlistSuccess ? (
                  <div className="mt-4 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/12 text-[12.5px] font-semibold text-[#1f6b4f]">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>Priority Queue · Auto-Notify Enabled</span>
                  </div>
                ) : (
                  <div
                    className="font-serif text-[34px] font-bold text-[#0f3d2e] mt-4 leading-none tabular-nums"
                    style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                  >
                    {isFreeSuccess ? "Free Entry" : formattedTotal}
                  </div>
                )}
              </section>

              {/* Perforated Ticket Receipt / Waitlist Card */}
              <section className="mt-7 bg-[#fffdf7] rounded-[24px] border border-[#0f3d2e]/8 shadow-md shadow-[#0f3d2e]/5 overflow-hidden">
                <div className="p-5 bg-gradient-to-br from-[#0f3d2e] via-[#0d4a36] to-[#06241a] text-white">
                  <span
                    className={`inline-block text-[10px] font-bold tracking-[0.14em] uppercase px-2.5 py-1 rounded-md ${isWaitlistSuccess
                        ? "bg-[#c9f26b] text-[#0f3d2e]"
                        : "bg-white text-[#0f3d2e]"
                      }`}
                  >
                    {isWaitlistSuccess ? "WAITLISTED" : "REGISTERED"}
                  </span>
                  <h2
                    className="font-serif text-[20px] font-bold text-white mt-3 leading-tight"
                    style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                  >
                    {activeTournament.name}
                  </h2>
                  <p className="text-[12.5px] text-white/75 mt-2 flex items-center gap-2.5">
                    <Calendar className="w-3.5 h-3.5 text-[#c9f26b] shrink-0" />
                    <span className="truncate">
                      {dateDisplay} · {venueDisplay}
                    </span>
                  </p>
                </div>

                {/* Perforated Tear-Line + Ticket Notches */}
                <div className="relative border-t-2 border-dashed border-[#0f3d2e]/15">
                  <span className="absolute -left-3 -top-3 w-6 h-6 rounded-full bg-[#f5f1e6]" />
                  <span className="absolute -right-3 -top-3 w-6 h-6 rounded-full bg-[#f5f1e6]" />
                  <dl className="p-5 divide-y divide-[#0f3d2e]/10 text-[14px]">
                    <div className="flex items-center justify-between gap-3 py-2.5">
                      <dt className="text-[#0f3d2e]/60">Reference</dt>
                      <dd className="font-semibold text-[#0f3d2e] tabular-nums">
                        {confirmedReceipt?.reference || "OCO-ENTRY"}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3 py-2.5">
                      <dt className="text-[#0f3d2e]/60">Player</dt>
                      <dd className="font-semibold text-[#0f3d2e] truncate text-right">
                        {playerName}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3 py-2.5">
                      <dt className="text-[#0f3d2e]/60">Division</dt>
                      <dd className="font-semibold text-[#0f3d2e]">{displayDivision}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-3 py-2.5">
                      <dt className="text-[#0f3d2e]/60">
                        {isWaitlistSuccess
                          ? "Queue status"
                          : isFreeSuccess
                            ? "Entry type"
                            : "Paid with"}
                      </dt>
                      <dd className="font-semibold text-[#0f3d2e] truncate text-right">
                        {isWaitlistSuccess
                          ? "Priority Waitlist"
                          : isFreeSuccess
                            ? "Free Registration"
                            : paidWithDisplay}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3 py-2.5">
                      <dt className="text-[#0f3d2e]/60">Date</dt>
                      <dd className="font-semibold text-[#0f3d2e] text-right">
                        {confirmedReceipt?.paidAt || ""}
                      </dd>
                    </div>
                  </dl>
                </div>
              </section>

              {/* Email Confirmation Notice */}
              <div className="mt-4 px-2 text-center text-[12.5px] text-[#0f3d2e]/75 leading-relaxed">
                <div className="inline-flex items-center justify-center gap-1.5 font-medium">
                  <Mail className="w-3.5 h-3.5 text-[#1f6b4f] shrink-0" />
                  <span>
                    {isWaitlistSuccess
                      ? "Updates will be sent to"
                      : isFreeSuccess
                        ? "A confirmation has been sent to"
                        : "A receipt has been sent to"}
                  </span>
                </div>
                <p className="font-semibold text-[#0f3d2e] break-all mt-0.5">
                  {playerEmail}
                </p>
              </div>

              {/* Action Buttons */}
              <div className="mt-6 space-y-3">
                <button
                  type="button"
                  onClick={() => (typeof goBack === "function" ? goBack("tournament-details") : switchScreen("tournament-details"))}
                  className="w-full h-14 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] active:scale-[0.99] text-white font-semibold text-[15px] shadow-xl shadow-[#0f3d2e]/20 flex items-center justify-center gap-2.5 cursor-pointer transition-all"
                >
                  <span>
                    {isWaitlistSuccess ? "View waitlist status" : "View my registration"}
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#c9f26b] stroke-[2.5]" />
                </button>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setShowReceiptSheet(true)}
                    className="h-12 rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/15 text-[14px] font-semibold text-[#0f3d2e] flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <Download className="w-4 h-4 text-[#1f6b4f] shrink-0" />
                    <span>{isWaitlistSuccess ? "Waitlist slip" : "Receipt"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAddToCalendar}
                    className="h-12 rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/15 text-[14px] font-semibold text-[#0f3d2e] flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <CalendarPlus className="w-4 h-4 text-[#1f6b4f] shrink-0" />
                    <span>Add to calendar</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Sticky Bottom CTA Bar (Hidden on Confirming, Success & Failed screens) */}
      {checkoutStep !== "confirming" &&
        checkoutStep !== "success" &&
        checkoutStep !== "failed" && (
          <div className="shrink-0 px-4 pb-5 pt-4 bg-gradient-to-t from-[#f5f1e6] via-[#f5f1e6]/95 to-transparent">
            {checkoutStep === "review" ? (
              <div className="space-y-2.5">
                {proTourIneligibleReason && (
                  <div className="rounded-2xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700 leading-snug">
                    {proTourIneligibleReason}
                  </div>
                )}
                <button
                  type="button"
                  disabled={!agreed || isRegisteringTournament || Boolean(proTourIneligibleReason)}
                  onClick={() => {
                    if (!agreed || isRegisteringTournament || proTourIneligibleReason) return;
                    const tourKey = String(activeTournament.id || "");
                    if (
                      availableDivisions.length > 1 &&
                      divisionConfirmedForTourId !== tourKey
                    ) {
                      setDraftDivisionChoice(activeDivision);
                      setPendingDivisionAction(isFreeEntry ? "free" : "paid");
                      setShowEditDivisionSheet(true);
                      return;
                    }
                    if (isFreeEntry) {
                      void handleFreeRegistration();
                    } else {
                      setCheckoutStep("method");
                    }
                  }}
                  className={`w-full h-14 rounded-full font-semibold text-[15px] flex items-center justify-center gap-2.5 transition-all ${agreed && !isRegisteringTournament && !proTourIneligibleReason
                      ? "bg-[#0f3d2e] hover:bg-[#1f6b4f] active:scale-[0.99] text-white shadow-xl shadow-[#0f3d2e]/20 cursor-pointer"
                      : "bg-[#0f3d2e]/25 text-white/75 shadow-none cursor-not-allowed"
                    }`}
                >
                  <span>
                    {proTourIneligibleReason
                      ? "Not Eligible to Register"
                      : isFreeEntry
                        ? isRegisteringTournament
                          ? "Registering..."
                          : "Register"
                        : "Proceed to payment"}
                  </span>
                  {!proTourIneligibleReason && (
                    <ArrowRight className="w-4 h-4 text-[#c9f26b] stroke-[2.5]" />
                  )}
                </button>
              </div>
            ) : checkoutStep === "method" ? (
              <div>
                <p className="text-center text-[12.5px] text-[#0f3d2e]/60 mb-2">
                  {selectedMethod
                    ? `Ready to pay with ${selectedMethod.name}`
                    : "Select a payment method to continue"}
                </p>
                <button
                  type="button"
                  disabled={!selectedMethod}
                  onClick={() => {
                    if (!selectedMethod) return;
                    if (selectedMethod.id === "card") {
                      setDetailTab("card");
                    } else {
                      setDetailTab("transfer");
                    }
                    setTransferSecondsLeft(29 * 60 + 41);
                    setCheckoutStep("details");
                  }}
                  className={`w-full h-14 rounded-full font-semibold text-[15px] flex items-center justify-center gap-2.5 transition-all ${selectedMethod
                      ? "bg-[#0f3d2e] hover:bg-[#1f6b4f] active:scale-[0.99] text-white shadow-xl shadow-[#0f3d2e]/20 cursor-pointer"
                      : "bg-[#0f3d2e]/25 text-white/75 shadow-none cursor-not-allowed"
                    }`}
                >
                  <span>Pay {formattedTotal}</span>
                  <ArrowRight className="w-4 h-4 text-[#c9f26b] stroke-[2.5]" />
                </button>
              </div>
            ) : (
              <div>
                <button
                  type="button"
                  disabled={!isStep3CtaEnabled}
                  onClick={() => void handleCompletePayment()}
                  className={`w-full h-14 rounded-full font-semibold text-[15px] flex items-center justify-center gap-2.5 transition-all ${isStep3CtaEnabled
                      ? "bg-[#0f3d2e] hover:bg-[#1f6b4f] active:scale-[0.99] text-white shadow-xl shadow-[#0f3d2e]/20 cursor-pointer"
                      : "bg-[#0f3d2e]/25 text-white/75 shadow-none cursor-not-allowed"
                    }`}
                >
                  <Lock className="w-4 h-4 text-[#c9f26b] shrink-0" />
                  <span>{step3CtaLabel}</span>
                </button>
                <p className="mt-2.5 text-[11.5px] text-[#0f3d2e]/55 flex items-center justify-center gap-2">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#1f6b4f] shrink-0" />
                  <span>Secured by {activeProvider.name} · 256-bit encryption</span>
                </p>
              </div>
            )}
          </div>
        )}

      {/* Bottom Sheet: Download & Share Receipt (PDF / Image) */}
      {showReceiptSheet && (() => {
        const previewData = getReceiptExportData();
        return (
          <div
            className="absolute inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150"
            onClick={() => !isExportingReceipt && setShowReceiptSheet(false)}
          >
            <div
              className="w-full max-w-[560px] mx-auto rounded-t-[28px] bg-[#fffdf7] border-t border-[#0f3d2e]/12 shadow-2xl px-5 pt-3 pb-6 animate-in slide-in-from-bottom duration-200 max-h-[88%] overflow-y-auto scrollbar-hide"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 rounded-full bg-[#0f3d2e]/15 mx-auto mb-3" />

              {/* Header */}
              <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-[#0f3d2e]/10">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e] shrink-0">
                    {receiptFormat === "pdf" ? (
                      <FileText className="w-5 h-5 stroke-[2.2]" />
                    ) : (
                      <ImageIcon className="w-5 h-5 stroke-[2.2]" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h4
                      className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-snug truncate"
                      style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                    >
                      {previewData.isWaitlist ? "Waitlist Slip" : "Tournament Receipt"}
                    </h4>
                    <p className="text-[12.5px] text-[#0f3d2e]/60 truncate">
                      Download or share as PDF or Image
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isExportingReceipt}
                  onClick={() => setShowReceiptSheet(false)}
                  className="w-9 h-9 rounded-xl border border-[#0f3d2e]/12 bg-white hover:bg-[#f5f1e6] flex items-center justify-center text-[#0f3d2e]/60 cursor-pointer shrink-0"
                  aria-label="Close receipt options"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Consistent Segmented Tab Switcher: PDF | Image */}
              <div
                className="mt-4 grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#f5f1e6] border border-[#0f3d2e]/10"
                role="tablist"
                aria-label="Receipt format"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={receiptFormat === "pdf"}
                  onClick={() => setReceiptFormat("pdf")}
                  className={`py-2.5 rounded-xl text-[13px] font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    receiptFormat === "pdf"
                      ? "bg-[#0f3d2e] text-[#f5f1e6] shadow-xs"
                      : "text-[#0f3d2e]/65 hover:text-[#0f3d2e]"
                  }`}
                >
                  <FileText className="w-4 h-4 shrink-0" />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={receiptFormat === "image"}
                  onClick={() => setReceiptFormat("image")}
                  className={`py-2.5 rounded-xl text-[13px] font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    receiptFormat === "image"
                      ? "bg-[#0f3d2e] text-[#f5f1e6] shadow-xs"
                      : "text-[#0f3d2e]/65 hover:text-[#0f3d2e]"
                  }`}
                >
                  <ImageIcon className="w-4 h-4 shrink-0" />
                  <span>Image</span>
                </button>
              </div>

              {/* Branded Receipt Preview Card */}
              <div className="mt-4 rounded-[20px] border border-[#0f3d2e]/12 bg-white overflow-hidden shadow-xs">
                <div className="px-4 py-3.5 bg-gradient-to-br from-[#0f3d2e] via-[#0d4a36] to-[#06241a] text-white">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold tracking-[0.16em] uppercase text-[#c9f26b]">
                      OPENCLUB GOLF · {receiptFormat === "pdf" ? "A4 PDF" : "HD PNG"}
                    </span>
                    <span
                      className={`text-[9.5px] font-bold tracking-[0.12em] uppercase px-2 py-0.5 rounded-full ${
                        previewData.isWaitlist
                          ? "bg-[#c9f26b] text-[#0f3d2e]"
                          : "bg-white text-[#0f3d2e]"
                      }`}
                    >
                      {previewData.statusLabel}
                    </span>
                  </div>
                  <p
                    className="font-serif text-[16px] font-bold text-white mt-2 leading-snug truncate"
                    style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                  >
                    {previewData.tournamentName}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-[12px] text-white/80">
                    <span className="truncate">{previewData.playerName}</span>
                    <span className="font-serif text-[16px] font-bold text-[#c9f26b] shrink-0 ml-2">
                      {previewData.amountDisplay}
                    </span>
                  </div>
                </div>
                <div className="relative border-t-2 border-dashed border-[#0f3d2e]/15 px-4 py-3 bg-[#fffdf7] space-y-1.5 text-[12px]">
                  <span className="absolute -left-2.5 -top-2.5 w-5 h-5 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/10" />
                  <span className="absolute -right-2.5 -top-2.5 w-5 h-5 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/10" />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#0f3d2e]/55">Reference</span>
                    <span className="font-mono font-bold text-[#1f6b4f]">{previewData.reference}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#0f3d2e]/55">Division</span>
                    <span className="font-semibold text-[#0f3d2e]">{previewData.division}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#0f3d2e]/55">Format</span>
                    <span className="font-semibold text-[#0f3d2e]">
                      {receiptFormat === "pdf" ? "Printable PDF Document (.pdf)" : "High-Resolution Card (.png)"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Buttons under BOTH PDF & Image tabs: Download + Share */}
              <div className="mt-5 space-y-2.5">
                <button
                  type="button"
                  disabled={isExportingReceipt}
                  onClick={() => void handleDownloadReceiptFile(receiptFormat)}
                  className="w-full h-13 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] disabled:opacity-60 active:scale-[0.99] text-white font-semibold text-[14.5px] shadow-lg shadow-[#0f3d2e]/20 flex items-center justify-center gap-2 cursor-pointer transition-all"
                >
                  <Download className="w-4 h-4 text-[#c9f26b] stroke-[2.3] shrink-0" />
                  <span>
                    {isExportingReceipt
                      ? "Generating..."
                      : receiptFormat === "pdf"
                        ? "Download PDF"
                        : "Download Image"}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={isExportingReceipt}
                  onClick={() => void handleShareReceiptFile(receiptFormat)}
                  className="w-full h-12 rounded-full bg-white hover:bg-[#f5f1e6] disabled:opacity-60 border border-[#0f3d2e]/15 text-[#0f3d2e] font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Share2 className="w-4 h-4 text-[#1f6b4f] stroke-[2.2] shrink-0" />
                  <span>{receiptFormat === "pdf" ? "Share PDF" : "Share Image"}</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Bottom Sheet: Choose / Confirm Division (Consistent Editorial Sheet) */}
      {showEditDivisionSheet && (() => {
        const chosenDiv =
          draftDivisionChoice && availableDivisions.includes(draftDivisionChoice)
            ? draftDivisionChoice
            : activeDivision;
        const isMultiEligible = availableDivisions.length > 1;
        return (
          <div
            className="absolute inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150"
            onClick={() => {
              setPendingDivisionAction(null);
              setShowEditDivisionSheet(false);
            }}
          >
            <div
              className="w-full max-w-[560px] mx-auto rounded-t-[28px] bg-[#f5f1e6] border-t border-[#0f3d2e]/12 shadow-2xl px-5 pt-3 pb-6 animate-in slide-in-from-bottom duration-200 max-h-[85%] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 rounded-full bg-[#0f3d2e]/15 mx-auto mb-3 shrink-0" />
              <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-[#0f3d2e]/10 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#c9f26b] border border-[#0f3d2e]/15 flex items-center justify-center text-[#0f3d2e] shadow-xs shrink-0">
                    <Award className="w-5 h-5 text-[#0f3d2e]" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-snug truncate">
                      {isMultiEligible ? "Choose Your Division" : "Select Division"}
                    </h4>
                    <p className="text-[12.5px] text-[#0f3d2e]/65 mt-0.5 leading-snug">
                      {isMultiEligible && playerAge !== null
                        ? `Age ${playerAge} · You qualify for ${availableDivisions.join(" & ")}`
                        : "Choose the division you are competing in"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPendingDivisionAction(null);
                    setShowEditDivisionSheet(false);
                  }}
                  className="w-9 h-9 rounded-xl border border-[#0f3d2e]/12 bg-[#fffdf7] hover:bg-white flex items-center justify-center text-[#0f3d2e]/70 cursor-pointer shrink-0"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="py-4 space-y-2.5 overflow-y-auto flex-1">
                {isMultiEligible && (
                  <p className="text-[12.5px] text-[#0f3d2e]/70 leading-relaxed px-0.5 pb-1">
                    You are eligible for multiple divisions in this tournament. Pick which division
                    you want to compete in — your tee box and leaderboard standings will follow your
                    selection.
                  </p>
                )}

                {divisionOptions.map((opt) => {
                  const isSelected = opt.eligible && chosenDiv === opt.name;
                  return (
                    <button
                      key={opt.name}
                      type="button"
                      disabled={!opt.eligible}
                      onClick={() => {
                        if (!opt.eligible) return;
                        setDraftDivisionChoice(opt.name);
                      }}
                      className={`w-full px-4 py-3.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition-all ${
                        !opt.eligible
                          ? "bg-[#fffdf7]/55 border-[#0f3d2e]/8 text-[#0f3d2e]/40 cursor-not-allowed"
                          : isSelected
                            ? "bg-[#fffdf7] border-[#0f3d2e] ring-2 ring-[#0f3d2e]/12 text-[#0f3d2e] cursor-pointer shadow-2xs"
                            : "bg-[#fffdf7] border-[#0f3d2e]/12 text-[#0f3d2e]/85 hover:border-[#1f6b4f]/40 cursor-pointer"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[14.5px] font-bold block truncate">{opt.name}</span>
                          {opt.eligible && opt.recommended && (
                            <span className="px-2 py-0.5 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[9.5px] font-bold uppercase tracking-wider shrink-0">
                              Recommended
                            </span>
                          )}
                        </div>
                        {opt.eligible && opt.subtitle && (
                          <span className="text-[11.5px] font-normal text-[#1f6b4f] block mt-0.5">
                            {opt.subtitle}
                          </span>
                        )}
                        {!opt.eligible && opt.lockReason && (
                          <span className="text-[11.5px] font-normal text-[#0f3d2e]/50 block mt-0.5">
                            {opt.lockReason}
                          </span>
                        )}
                      </div>
                      {!opt.eligible ? (
                        <Lock className="w-4 h-4 text-[#0f3d2e]/35 shrink-0" />
                      ) : isSelected ? (
                        <span className="w-6 h-6 rounded-full bg-[#c9f26b] border border-[#0f3d2e]/15 text-[#0f3d2e] flex items-center justify-center shrink-0">
                          <Check className="w-3.5 h-3.5 stroke-[2.8]" />
                        </span>
                      ) : (
                        <span className="w-6 h-6 rounded-full border border-[#0f3d2e]/20 bg-white shrink-0" />
                      )}
                    </button>
                  );
                })}

                <p className="pt-1.5 px-1 text-[11.5px] text-[#0f3d2e]/55 leading-relaxed">
                  Under WHS rules, your Name, Date of Birth, and Handicap Index are locked to your
                  verified profile.
                </p>
              </div>

              <div className="pt-3 border-t border-[#0f3d2e]/10 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDivisionOverride(chosenDiv);
                    setDivisionConfirmedForTourId(String(activeTournament.id || ""));
                    const nextAction = pendingDivisionAction;
                    setPendingDivisionAction(null);
                    setShowEditDivisionSheet(false);
                    if (nextAction === "free") {
                      void handleFreeRegistration();
                    } else if (nextAction === "paid") {
                      setCheckoutStep("method");
                    }
                  }}
                  className="w-full h-12 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] active:scale-[0.99] text-white font-semibold text-[14.5px] flex items-center justify-center gap-2 shadow-lg shadow-[#0f3d2e]/15 cursor-pointer transition-all"
                >
                  <span>Continue as {chosenDiv}</span>
                  <ArrowRight className="w-4 h-4 text-[#c9f26b] stroke-[2.5]" />
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
