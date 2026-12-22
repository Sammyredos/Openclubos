import type { LucideIcon } from "lucide-react";
import {
  Trophy,
  Award,
  Zap,
  Flame,
  Star,
  Flag,
  Target,
  CheckCircle2,
  TrendingDown,
  MapPin,
  Users,
  Home,
} from "lucide-react";

export type HonourCategory =
  | "all"
  | "scoring"
  | "holes"
  | "streaks"
  | "milestones"
  | "courses"
  | "competition";

export interface HonourItem {
  id: string;
  category: Exclude<HonourCategory, "all">;
  icon: LucideIcon;
  title: string;
  subtitle: string;
  unlocked: boolean;
}

export interface HonourInputRound {
  id: string;
  clubName: string;
  gross: number;
  par: number;
  toPar: number;
  points?: number | null;
  putts?: number | null;
  fairwaysHit?: number | null;
  holes?: Array<{ hole: number; par: number; strokes: number }>;
}

export interface ComputeHonoursInput {
  roundsList: HonourInputRound[];
  totalRoundsCount: number;
  winsCount: number;
  bestGross: number | null;
  sub70Count: number;
  sub80Count: number;
  uniqueCoursesCount: number;
  homeClub: string;
  hcpDisplay: string;
  rawHandicap: number | null;
  hcpDelta: number | null;
  isPro: boolean;
}

export const HONOUR_CATEGORIES: Array<{ id: HonourCategory; label: string }> = [
  { id: "all", label: "All" },
  { id: "scoring", label: "Scoring" },
  { id: "holes", label: "Hole Feats" },
  { id: "streaks", label: "Streaks" },
  { id: "milestones", label: "Milestones" },
  { id: "courses", label: "Courses" },
  { id: "competition", label: "Club & WHS" },
];

export function computePlayerHonours(input: ComputeHonoursInput): HonourItem[] {
  const {
    roundsList,
    totalRoundsCount,
    winsCount,
    bestGross,
    sub70Count,
    sub80Count,
    uniqueCoursesCount,
    homeClub,
    hcpDisplay,
    rawHandicap,
    hcpDelta,
    isPro,
  } = input;

  // Aggregate real hole-by-hole & round statistics
  let totalHolesPlayed = 0;
  let totalPars = 0;
  let totalBirdies = 0;
  let totalEagles = 0;
  let totalAlbatross = 0;
  let hasHoleInOne = false;

  let maxParsInRound = 0;
  let maxBirdiesInRound = 0;
  let hasBogeyFreeFront9 = false;
  let hasBogeyFreeBack9 = false;
  let hasBogeyFree18 = false;
  let hasNoDoubleBogeyRound = false;
  let hasPar3Sweep = false;
  let hasPar5Hunter = false;
  let hasStrongFinish = false;
  let hasFastStart = false;
  let hasComebackBack9 = false;

  let bestPutts: number | null = null;
  let bestFir: number | null = null;
  let bestStableford: number | null = null;

  for (const r of roundsList) {
    if (typeof r.putts === "number" && r.putts > 0) {
      bestPutts = bestPutts === null ? r.putts : Math.min(bestPutts, r.putts);
    }
    if (typeof r.fairwaysHit === "number" && r.fairwaysHit > 0) {
      bestFir = bestFir === null ? r.fairwaysHit : Math.max(bestFir, r.fairwaysHit);
    }
    if (typeof r.points === "number" && r.points > 0) {
      bestStableford = bestStableford === null ? r.points : Math.max(bestStableford, r.points);
    }

    const holes = Array.isArray(r.holes) ? r.holes : [];
    totalHolesPlayed += holes.length > 0 ? holes.length : 18;
    if (holes.length === 0) continue;

    let roundPars = 0;
    let roundBirdies = 0;
    let hasDoublePlus = false;

    for (const h of holes) {
      const diff = h.strokes - h.par;
      if (h.strokes === 1) hasHoleInOne = true;
      if (diff <= -3) totalAlbatross += 1;
      if (diff <= -2) totalEagles += 1;
      if (diff === -1) {
        totalBirdies += 1;
        roundBirdies += 1;
      }
      if (diff === 0) {
        totalPars += 1;
        roundPars += 1;
      }
      if (diff >= 2) hasDoublePlus = true;
    }

    maxParsInRound = Math.max(maxParsInRound, roundPars);
    maxBirdiesInRound = Math.max(maxBirdiesInRound, roundBirdies);

    if (holes.length >= 18 && !hasDoublePlus) hasNoDoubleBogeyRound = true;
    if (holes.length >= 18 && holes.every((h) => h.strokes <= h.par)) hasBogeyFree18 = true;

    const front9 = holes.filter((h) => h.hole >= 1 && h.hole <= 9);
    const back9 = holes.filter((h) => h.hole >= 10 && h.hole <= 18);
    if (front9.length === 9 && front9.every((h) => h.strokes <= h.par)) {
      hasBogeyFreeFront9 = true;
    }
    if (back9.length === 9 && back9.every((h) => h.strokes <= h.par)) {
      hasBogeyFreeBack9 = true;
    }
    if (front9.length === 9 && back9.length === 9) {
      const fSum = front9.reduce((s, h) => s + h.strokes, 0);
      const bSum = back9.reduce((s, h) => s + h.strokes, 0);
      if (fSum - bSum >= 3) hasComebackBack9 = true;
    }

    const par3s = holes.filter((h) => h.par === 3);
    if (par3s.length >= 3 && par3s.every((h) => h.strokes <= h.par)) {
      hasPar3Sweep = true;
    }
    const par5s = holes.filter((h) => h.par === 5);
    if (par5s.length >= 2) {
      const p5Diff = par5s.reduce((s, h) => s + (h.strokes - h.par), 0);
      if (p5Diff < 0) hasPar5Hunter = true;
    }

    const first3 = holes.filter((h) => h.hole >= 1 && h.hole <= 3);
    if (first3.length === 3 && first3.every((h) => h.strokes <= h.par)) {
      hasFastStart = true;
    }
    const last3 = holes.filter((h) => h.hole >= 16 && h.hole <= 18);
    if (last3.length === 3 && last3.every((h) => h.strokes <= h.par)) {
      hasStrongFinish = true;
    }
  }

  const sub100Count = roundsList.filter((r) => r.gross < 100).length;
  const sub95Count = roundsList.filter((r) => r.gross < 95).length;
  const sub90Count = roundsList.filter((r) => r.gross < 90).length;
  const sub85Count = roundsList.filter((r) => r.gross < 85).length;
  const sub75Count = roundsList.filter((r) => r.gross < 75).length;
  const sub66Count = roundsList.filter((r) => r.gross <= 65).length;
  const evenOrBetterCount = roundsList.filter((r) => r.toPar <= 0).length;
  const underParCount = roundsList.filter((r) => r.toPar < 0).length;

  const hasValidHcp =
    hcpDisplay !== "—" &&
    hcpDisplay !== "Private" &&
    rawHandicap !== null &&
    rawHandicap !== undefined &&
    !Number.isNaN(Number(rawHandicap));
  const numericHcp = hasValidHcp ? Number(rawHandicap) : null;

  const isClubMember = Boolean(homeClub && homeClub !== "No Club Attached" && homeClub !== "Select Home Club");

  const items: HonourItem[] = [
    // ── 1. SCORING MASTERY (10) ──
    {
      id: "break100",
      category: "scoring",
      icon: CheckCircle2,
      title: "Break 100 Club",
      subtitle: sub100Count > 0 ? `${sub100Count} ${sub100Count === 1 ? "round" : "rounds"} under 100` : "Shoot under 100 gross",
      unlocked: sub100Count > 0,
    },
    {
      id: "break95",
      category: "scoring",
      icon: CheckCircle2,
      title: "Break 95 Club",
      subtitle: sub95Count > 0 ? `${sub95Count} ${sub95Count === 1 ? "round" : "rounds"} under 95` : "Shoot under 95 gross",
      unlocked: sub95Count > 0,
    },
    {
      id: "break90",
      category: "scoring",
      icon: Target,
      title: "Break 90 Club",
      subtitle: sub90Count > 0 ? `${sub90Count} ${sub90Count === 1 ? "round" : "rounds"} under 90` : "Shoot under 90 gross",
      unlocked: sub90Count > 0,
    },
    {
      id: "break85",
      category: "scoring",
      icon: Target,
      title: "Break 85 Club",
      subtitle: sub85Count > 0 ? `${sub85Count} ${sub85Count === 1 ? "round" : "rounds"} under 85` : "Shoot under 85 gross",
      unlocked: sub85Count > 0,
    },
    {
      id: "break80",
      category: "scoring",
      icon: Flame,
      title: "Break 80 Club",
      subtitle: sub80Count > 0 ? `${sub80Count} ${sub80Count === 1 ? "round" : "rounds"} under 80` : "Shoot under 80 gross",
      unlocked: sub80Count > 0,
    },
    {
      id: "break75",
      category: "scoring",
      icon: Flame,
      title: "Mid-70s Precision",
      subtitle: sub75Count > 0 ? `${sub75Count} ${sub75Count === 1 ? "round" : "rounds"} under 75` : "Shoot under 75 gross",
      unlocked: sub75Count > 0,
    },
    {
      id: "even_par",
      category: "scoring",
      icon: TrendingDown,
      title: "Even Par or Better",
      subtitle: evenOrBetterCount > 0 && bestGross ? `Best ${bestGross} gross` : "Finish E or under par",
      unlocked: evenOrBetterCount > 0,
    },
    {
      id: "under_par",
      category: "scoring",
      icon: Award,
      title: "In the Red",
      subtitle: underParCount > 0 ? `${underParCount} under-par ${underParCount === 1 ? "round" : "rounds"}` : "Finish under par",
      unlocked: underParCount > 0,
    },
    {
      id: "sub70",
      category: "scoring",
      icon: Zap,
      title: "Sub-70 Round",
      subtitle: sub70Count > 0 && bestGross ? `${homeClub} · ${bestGross}` : "Shoot under 70 gross",
      unlocked: sub70Count > 0,
    },
    {
      id: "course_crusher",
      category: "scoring",
      icon: Trophy,
      title: "Course Crusher",
      subtitle: sub66Count > 0 && bestGross ? `Career low ${bestGross}` : "Shoot 65 or better",
      unlocked: sub66Count > 0,
    },

    // ── 2. HOLE-BY-HOLE FEATS (12) ──
    {
      id: "first_par",
      category: "holes",
      icon: Flag,
      title: "First Par",
      subtitle: totalPars > 0 ? `${totalPars} career pars` : "Make your first par",
      unlocked: totalPars >= 1,
    },
    {
      id: "pars_50",
      category: "holes",
      icon: Flag,
      title: "Par Collector",
      subtitle: totalPars >= 50 ? `${totalPars} career pars` : `${totalPars} / 50 career pars`,
      unlocked: totalPars >= 50,
    },
    {
      id: "pars_100",
      category: "holes",
      icon: Award,
      title: "Par Centurion",
      subtitle: totalPars >= 100 ? `${totalPars} career pars` : `${totalPars} / 100 career pars`,
      unlocked: totalPars >= 100,
    },
    {
      id: "par_machine",
      category: "holes",
      icon: Target,
      title: "Par Machine",
      subtitle: maxParsInRound >= 9 ? `Best ${maxParsInRound} pars in a round` : "9+ pars in one round",
      unlocked: maxParsInRound >= 9,
    },
    {
      id: "par_perfection",
      category: "holes",
      icon: Flame,
      title: "Par Perfection",
      subtitle: maxParsInRound >= 12 ? `Best ${maxParsInRound} pars in a round` : "12+ pars in one round",
      unlocked: maxParsInRound >= 12,
    },
    {
      id: "birdie_first",
      category: "holes",
      icon: Star,
      title: "Birdie Maker",
      subtitle: totalBirdies > 0 ? `${totalBirdies} career ${totalBirdies === 1 ? "birdie" : "birdies"}` : "Score your first birdie",
      unlocked: totalBirdies >= 1,
    },
    {
      id: "birdie_brace",
      category: "holes",
      icon: Star,
      title: "Birdie Brace",
      subtitle: maxBirdiesInRound >= 2 ? `Best ${maxBirdiesInRound} birdies in a round` : "2+ birdies in one round",
      unlocked: maxBirdiesInRound >= 2,
    },
    {
      id: "birdie_blitz",
      category: "holes",
      icon: Zap,
      title: "Birdie Blitz",
      subtitle: maxBirdiesInRound >= 4 ? `Best ${maxBirdiesInRound} birdies in a round` : "4+ birdies in one round",
      unlocked: maxBirdiesInRound >= 4,
    },
    {
      id: "birdies_10",
      category: "holes",
      icon: Flame,
      title: "Flock of Ten",
      subtitle: totalBirdies >= 10 ? `${totalBirdies} career birdies` : `${totalBirdies} / 10 birdies`,
      unlocked: totalBirdies >= 10,
    },
    {
      id: "birdies_25",
      category: "holes",
      icon: Flame,
      title: "Birdie Hunter",
      subtitle: totalBirdies >= 25 ? `${totalBirdies} career birdies` : `${totalBirdies} / 25 birdies`,
      unlocked: totalBirdies >= 25,
    },
    {
      id: "eagle_eye",
      category: "holes",
      icon: Award,
      title: "Eagle Eye",
      subtitle: totalEagles > 0 ? `${totalEagles} career ${totalEagles === 1 ? "eagle" : "eagles"}` : "Score an eagle",
      unlocked: totalEagles >= 1,
    },
    {
      id: "albatross",
      category: "holes",
      icon: Trophy,
      title: "Rare Albatross",
      subtitle: totalAlbatross > 0 ? "Double eagle recorded!" : "3 under par on one hole",
      unlocked: totalAlbatross >= 1,
    },
    {
      id: "hio",
      category: "holes",
      icon: Star,
      title: "Hole-in-One",
      subtitle: hasHoleInOne ? "Recorded on Openclub Golf" : "Ace any par 3",
      unlocked: hasHoleInOne,
    },

    // ── 3. STREAKS, PUTTING & BALL-STRIKING (13) ──
    {
      id: "fast_start",
      category: "streaks",
      icon: Zap,
      title: "Fast Starter",
      subtitle: hasFastStart ? "Par or better on Holes 1–3" : "No bogeys on Holes 1–3",
      unlocked: hasFastStart,
    },
    {
      id: "strong_finish",
      category: "streaks",
      icon: Flame,
      title: "Clutch Finisher",
      subtitle: hasStrongFinish ? "Par or better on Holes 16–18" : "No bogeys on Holes 16–18",
      unlocked: hasStrongFinish,
    },
    {
      id: "bogey_free_f9",
      category: "streaks",
      icon: CheckCircle2,
      title: "Bogey-Free Front 9",
      subtitle: hasBogeyFreeFront9 ? "Clean outward nine" : "Play Holes 1–9 bogey-free",
      unlocked: hasBogeyFreeFront9,
    },
    {
      id: "bogey_free_b9",
      category: "streaks",
      icon: CheckCircle2,
      title: "Bogey-Free Back 9",
      subtitle: hasBogeyFreeBack9 ? "Clean inward nine" : "Play Holes 10–18 bogey-free",
      unlocked: hasBogeyFreeBack9,
    },
    {
      id: "bogey_free_18",
      category: "streaks",
      icon: Trophy,
      title: "Flawless 18",
      subtitle: hasBogeyFree18 ? "Bogey-free full round!" : "Complete 18 holes bogey-free",
      unlocked: hasBogeyFree18,
    },
    {
      id: "clean_sheet",
      category: "streaks",
      icon: Award,
      title: "Damage Control",
      subtitle: hasNoDoubleBogeyRound ? "Zero double bogeys in 18" : "18 holes with no double bogey",
      unlocked: hasNoDoubleBogeyRound,
    },
    {
      id: "par3_sweep",
      category: "streaks",
      icon: Target,
      title: "Par-3 Specialist",
      subtitle: hasPar3Sweep ? "Par or better on all Par 3s" : "No bogeys on Par 3s in a round",
      unlocked: hasPar3Sweep,
    },
    {
      id: "par5_hunter",
      category: "streaks",
      icon: Flame,
      title: "Par-5 Hunter",
      subtitle: hasPar5Hunter ? "Under par on Par 5s" : "Finish Par 5s under par",
      unlocked: hasPar5Hunter,
    },
    {
      id: "comeback_kid",
      category: "streaks",
      icon: TrendingDown,
      title: "Back-9 Comeback",
      subtitle: hasComebackBack9 ? "Back 9 beat Front 9 by 3+" : "Beat Front 9 by 3+ on Back 9",
      unlocked: hasComebackBack9,
    },
    {
      id: "putts_34",
      category: "streaks",
      icon: Target,
      title: "Smooth Roll",
      subtitle: bestPutts !== null && bestPutts <= 34 ? `Best ${bestPutts} putts` : "34 or fewer putts in a round",
      unlocked: bestPutts !== null && bestPutts <= 34,
    },
    {
      id: "putts_30",
      category: "streaks",
      icon: Zap,
      title: "Flatstick Wizard",
      subtitle: bestPutts !== null && bestPutts <= 30 ? `Best ${bestPutts} putts` : "30 or fewer putts in a round",
      unlocked: bestPutts !== null && bestPutts <= 30,
    },
    {
      id: "fairway_finder",
      category: "streaks",
      icon: Flag,
      title: "Fairway Finder",
      subtitle: bestFir !== null && bestFir >= 50 ? `Best ${Math.round(bestFir)}% FIR` : "Hit 50%+ fairways in a round",
      unlocked: bestFir !== null && bestFir >= 50,
    },
    {
      id: "stableford_36",
      category: "streaks",
      icon: Star,
      title: "36-Point Club",
      subtitle: bestStableford !== null && bestStableford >= 36 ? `Best ${bestStableford} pts` : "Score 36+ Stableford pts",
      unlocked: bestStableford !== null && bestStableford >= 36,
    },
    {
      id: "stableford_40",
      category: "streaks",
      icon: Trophy,
      title: "Stableford Surge",
      subtitle: bestStableford !== null && bestStableford >= 40 ? `Best ${bestStableford} pts` : "Score 40+ Stableford pts",
      unlocked: bestStableford !== null && bestStableford >= 40,
    },

    // ── 4. VOLUME & DEDICATION MILESTONES (9) ──
    {
      id: "first_tee",
      category: "milestones",
      icon: Flag,
      title: "First Tee",
      subtitle: totalRoundsCount >= 1 ? `${totalRoundsCount} ${totalRoundsCount === 1 ? "round" : "rounds"} posted` : "Post your first round",
      unlocked: totalRoundsCount >= 1,
    },
    {
      id: "rounds_3",
      category: "milestones",
      icon: CheckCircle2,
      title: "Getting Warm",
      subtitle: totalRoundsCount >= 3 ? `${totalRoundsCount} rounds posted` : `${totalRoundsCount} / 3 rounds`,
      unlocked: totalRoundsCount >= 3,
    },
    {
      id: "rounds_5",
      category: "milestones",
      icon: CheckCircle2,
      title: "High Five",
      subtitle: totalRoundsCount >= 5 ? `${totalRoundsCount} rounds posted` : `${totalRoundsCount} / 5 rounds`,
      unlocked: totalRoundsCount >= 5,
    },
    {
      id: "rounds_10",
      category: "milestones",
      icon: Users,
      title: "Steady Ten",
      subtitle: totalRoundsCount >= 10 ? `${totalRoundsCount} rounds played` : `${totalRoundsCount} / 10 rounds`,
      unlocked: totalRoundsCount >= 10,
    },
    {
      id: "rounds_25",
      category: "milestones",
      icon: Award,
      title: "Quarter Century",
      subtitle: totalRoundsCount >= 25 ? `${totalRoundsCount} rounds played` : `${totalRoundsCount} / 25 rounds`,
      unlocked: totalRoundsCount >= 25,
    },
    {
      id: "rounds_50",
      category: "milestones",
      icon: Flame,
      title: "Half Century",
      subtitle: totalRoundsCount >= 50 ? `${totalRoundsCount} rounds played` : `${totalRoundsCount} / 50 rounds`,
      unlocked: totalRoundsCount >= 50,
    },
    {
      id: "rounds_100",
      category: "milestones",
      icon: Trophy,
      title: "Century Golfer",
      subtitle: totalRoundsCount >= 100 ? `${totalRoundsCount} rounds played` : `${totalRoundsCount} / 100 rounds`,
      unlocked: totalRoundsCount >= 100,
    },
    {
      id: "holes_100",
      category: "milestones",
      icon: Flag,
      title: "100 Holes Logged",
      subtitle: totalHolesPlayed >= 100 ? `${totalHolesPlayed} holes played` : `${totalHolesPlayed} / 100 holes`,
      unlocked: totalHolesPlayed >= 100,
    },
    {
      id: "holes_500",
      category: "milestones",
      icon: Zap,
      title: "500 Holes Logged",
      subtitle: totalHolesPlayed >= 500 ? `${totalHolesPlayed} holes played` : `${totalHolesPlayed} / 500 holes`,
      unlocked: totalHolesPlayed >= 500,
    },

    // ── 5. COURSES & TRAVEL (5) ──
    {
      id: "home_club",
      category: "courses",
      icon: Home,
      title: "Club Member",
      subtitle: isClubMember ? homeClub : "Link your home golf club",
      unlocked: isClubMember,
    },
    {
      id: "courses_2",
      category: "courses",
      icon: MapPin,
      title: "Road Tripper",
      subtitle: uniqueCoursesCount >= 2 ? `${uniqueCoursesCount} courses played` : `${uniqueCoursesCount} / 2 courses`,
      unlocked: uniqueCoursesCount >= 2,
    },
    {
      id: "courses_3",
      category: "courses",
      icon: MapPin,
      title: "Course Explorer",
      subtitle: uniqueCoursesCount >= 3 ? `${uniqueCoursesCount} courses played` : `${uniqueCoursesCount} / 3 courses`,
      unlocked: uniqueCoursesCount >= 3,
    },
    {
      id: "courses_5",
      category: "courses",
      icon: MapPin,
      title: "Golf Nomad",
      subtitle: uniqueCoursesCount >= 5 ? `${uniqueCoursesCount} courses played` : `${uniqueCoursesCount} / 5 courses`,
      unlocked: uniqueCoursesCount >= 5,
    },
    {
      id: "courses_10",
      category: "courses",
      icon: Trophy,
      title: "Touring Golfer",
      subtitle: uniqueCoursesCount >= 10 ? `${uniqueCoursesCount} courses played` : `${uniqueCoursesCount} / 10 courses`,
      unlocked: uniqueCoursesCount >= 10,
    },

    // ── 6. COMPETITION & WHS HANDICAP (8) ──
    {
      id: "verified_hcp",
      category: "competition",
      icon: Award,
      title: "Verified Handicap",
      subtitle: hasValidHcp ? `WHS Index ${hcpDisplay}` : "Complete official rounds",
      unlocked: hasValidHcp,
    },
    {
      id: "hcp_sub20",
      category: "competition",
      icon: Target,
      title: "Sub-20 Index",
      subtitle: isPro || (numericHcp !== null && numericHcp < 20) ? `Index ${hcpDisplay}` : "Reach index under 20.0",
      unlocked: isPro || (numericHcp !== null && numericHcp < 20),
    },
    {
      id: "hcp_sub15",
      category: "competition",
      icon: Target,
      title: "Sub-15 Index",
      subtitle: isPro || (numericHcp !== null && numericHcp < 15) ? `Index ${hcpDisplay}` : "Reach index under 15.0",
      unlocked: isPro || (numericHcp !== null && numericHcp < 15),
    },
    {
      id: "single_digit",
      category: "competition",
      icon: Flame,
      title: "Single-Digit Golfer",
      subtitle: isPro || (numericHcp !== null && numericHcp < 10) ? (isPro ? "Verified Club Pro" : `Index ${hcpDisplay}`) : "Reach index under 10.0",
      unlocked: isPro || (numericHcp !== null && numericHcp < 10),
    },
    {
      id: "scratch_tier",
      category: "competition",
      icon: Zap,
      title: "Low Single Digit",
      subtitle: isPro || (numericHcp !== null && numericHcp < 5) ? (isPro ? "Verified Club Pro" : `Index ${hcpDisplay}`) : "Reach index under 5.0",
      unlocked: isPro || (numericHcp !== null && numericHcp < 5),
    },
    {
      id: "improving_form",
      category: "competition",
      icon: TrendingDown,
      title: "Trending Down",
      subtitle: hcpDelta !== null && hcpDelta < 0 ? `${Math.abs(hcpDelta).toFixed(1)} improved in 3M` : "Lower your index over 3M",
      unlocked: hcpDelta !== null && hcpDelta < 0,
    },
    {
      id: "winner",
      category: "competition",
      icon: Trophy,
      title: "Tournament Winner",
      subtitle: winsCount > 0 ? `${winsCount} official ${winsCount === 1 ? "win" : "wins"}` : "Win an official event",
      unlocked: winsCount > 0,
    },
    {
      id: "multi_champ",
      category: "competition",
      icon: Trophy,
      title: "Multi-Time Champion",
      subtitle: winsCount >= 3 ? `${winsCount} official titles` : `${winsCount} / 3 wins`,
      unlocked: winsCount >= 3,
    },
  ];

  // Always show unlocked honours first, preserving logical tier order within each group
  return items.sort((a, b) => Number(b.unlocked) - Number(a.unlocked));
}
