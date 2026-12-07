/**
 * World Handicap System (WHS) Core Calculation Engine
 * Compliant with USGA & R&A Rules of Handicapping.
 */

export interface HoleScoreInput {
  holeNumber: number;
  par: number;
  strokeIndex: number; // 1 (hardest) to 18 (easiest)
  strokes: number;
}

export interface HandicapCalculationResult {
  handicapIndex: number;
  countingDifferentialsCount: number;
  countingDifferentials: number[];
  countingRoundIndices: number[];
  softCapApplied: boolean;
  hardCapApplied: boolean;
  unadjustedAverage: number;
}

/**
 * 1. Convert Handicap Index to Course Handicap for a specific Course & Tee Box.
 * Formula: CH = Round(Handicap Index * (Slope Rating / 113) + (Course Rating - Par))
 */
export function calculateCourseHandicap(
  handicapIndex: number,
  slopeRating: number,
  courseRating?: number | null,
  par?: number | null,
): number {
  if (slopeRating <= 0) return Math.round(handicapIndex);
  
  const slopeFactor = slopeRating / 113.0;
  let ch = handicapIndex * slopeFactor;

  if (
    courseRating !== null &&
    courseRating !== undefined &&
    par !== null &&
    par !== undefined &&
    par > 0
  ) {
    ch += courseRating - par;
  }

  return Math.round(ch);
}

/**
 * 2. Calculate Playing Handicap based on tournament format allowance.
 * Formula: PH = Round(Course Handicap * (Allowance % / 100))
 * Standard allowances: Individual Stroke Play (95%), Match Play (100%), Four-Ball (85%).
 */
export function calculatePlayingHandicap(
  courseHandicap: number,
  allowancePercent = 100,
): number {
  return Math.round(courseHandicap * (allowancePercent / 100.0));
}

export type TeeDivisionTier = 'PRO' | 'AMATEUR' | 'SENIOR' | 'JUNIOR';

export interface AutoTeeBoxInput {
  id?: string | null;
  name?: string | null;
  color?: string | null;
  gender?: string | null;
  division?: string | null;
  yardage?: number | null;
  rating?: number | null;
  slope?: number | null;
}

export interface AutoCourseRatingInput {
  par?: number | null;
  courseRating?: number | null;
  slopeRating?: number | null;
  teeBoxes?: AutoTeeBoxInput[] | null;
}

const VALID_TEE_DIVISIONS = new Set<string>(['PRO', 'AMATEUR', 'SENIOR', 'JUNIOR']);

export function normalizeTeeGender(gender?: string | null, name?: string | null, color?: string | null): 'Men' | 'Women' | 'Mixed' {
  const g = String(gender || '').trim().toLowerCase();
  if (g === 'women' || g === 'female' || g === 'ladies') return 'Women';
  if (g === 'men' || g === 'male') return 'Men';
  if (g === 'mixed') return 'Mixed';
  const combined = `${name || ''} ${color || ''}`;
  if (/lad(y|ies)|women|female/i.test(combined)) return 'Women';
  if (/\bmen\b|\bmen's\b|male/i.test(combined)) return 'Men';
  return 'Mixed';
}

export function inferTeeBoxDivision(
  tee: AutoTeeBoxInput,
  allTeesInCourse: AutoTeeBoxInput[] = [],
): TeeDivisionTier {
  const explicit = String(tee.division || '').trim().toUpperCase();
  if (VALID_TEE_DIVISIONS.has(explicit)) {
    return explicit as TeeDivisionTier;
  }

  const name = String(tee.name || '');
  if (/champ|pro\b|tour|tips/i.test(name)) return 'PRO';
  if (/junior|acad|beginner/i.test(name)) return 'JUNIOR';
  if (/senior|vet|forward/i.test(name)) return 'SENIOR';

  const gender = normalizeTeeGender(tee.gender, tee.name, tee.color);
  const peers = allTeesInCourse
    .filter((t) => normalizeTeeGender(t.gender, t.name, t.color) === gender)
    .sort((a, b) => (Number(b.yardage) || 0) - (Number(a.yardage) || 0));

  if (peers.length <= 1) {
    return 'AMATEUR';
  }

  const idx = peers.findIndex(
    (p) =>
      (tee.id && p.id && p.id === tee.id) ||
      (p.name === tee.name && Number(p.yardage || 0) === Number(tee.yardage || 0)),
  );
  if (idx === 0) return 'PRO';
  if (peers.length >= 3 && idx === peers.length - 1) return 'SENIOR';
  if (peers.length === 2 && gender === 'Men' && /red/i.test(`${tee.name || ''} ${tee.color || ''}`)) {
    return 'SENIOR';
  }
  return 'AMATEUR';
}

export function mapTournamentDivisionToTier(division?: string | null, classification?: string | null): TeeDivisionTier {
  const d = String(division || '').trim().toLowerCase();
  if (/pro|champ|tour/.test(d)) return 'PRO';
  if (/junior|beginner|youth/.test(d)) return 'JUNIOR';
  if (/senior|veteran|forward/.test(d)) return 'SENIOR';
  if (d) return 'AMATEUR';

  const c = String(classification || '').trim().toUpperCase();
  if (c === 'PROFESSIONAL') return 'PRO';
  if (c === 'BEGINNER') return 'SENIOR';
  return 'AMATEUR';
}

/**
 * Automatically maps each tournament division name to the best matching TeeBox.id on a course.
 * For mixed tournaments/divisions, populates both `${div}::MALE` and `${div}::FEMALE` (plus `div` fallback).
 */
export function buildAutoDivisionTeeMap(
  divisions: string[] = [],
  teeBoxes: AutoTeeBoxInput[] = [],
  genderRestriction?: string | null,
  existingMap?: Record<string, string> | null,
): Record<string, string> {
  const validTees = (teeBoxes || []).filter((tb) => Boolean(tb.id));
  if (!divisions.length || !validTees.length) return {};

  const validTeeIds = new Set(validTees.map((tb) => String(tb.id)));
  const restriction = String(genderRestriction || 'ALL').toUpperCase();
  const result: Record<string, string> = {};

  const pickBestTee = (div: string, wantsWomen: boolean): AutoTeeBoxInput | undefined => {
    const targetTier = mapTournamentDivisionToTier(div);
    const exactPool = validTees.filter((tb) => {
      const g = normalizeTeeGender(tb.gender, tb.name, tb.color);
      return wantsWomen ? g === 'Women' : g === 'Men';
    });
    const genderPool = validTees.filter((tb) => {
      const g = normalizeTeeGender(tb.gender, tb.name, tb.color);
      return wantsWomen ? g === 'Women' || g === 'Mixed' : g === 'Men' || g === 'Mixed';
    });
    const pool =
      exactPool.length > 0
        ? exactPool
        : genderPool.length > 0
          ? genderPool
          : validTees;

    const byTier = (tier: TeeDivisionTier) =>
      pool.find((tb) => inferTeeBoxDivision(tb, validTees) === tier);

    let chosen: AutoTeeBoxInput | undefined = byTier(targetTier);
    if (!chosen && targetTier === 'JUNIOR') chosen = byTier('SENIOR');
    if (!chosen && targetTier === 'SENIOR') chosen = [...pool].sort((a, b) => (a.yardage || 99999) - (b.yardage || 99999))[0];
    if (!chosen && targetTier === 'PRO') chosen = [...pool].sort((a, b) => (b.yardage || 0) - (a.yardage || 0))[0];
    if (!chosen) chosen = byTier('AMATEUR') || pool[0];
    return chosen;
  };

  for (const div of divisions) {
    const divLower = div.toLowerCase();
    const isFemaleOnlyDiv =
      restriction === 'FEMALE_ONLY' || /lad(y|ies)|women|female/.test(divLower);
    const isMaleOnlyDiv =
      restriction === 'MALE_ONLY' || /\bmen'?s?\b|\bmale\b/.test(divLower);

    if (!isFemaleOnlyDiv && !isMaleOnlyDiv) {
      const maleKey = `${div}::MALE`;
      const femaleKey = `${div}::FEMALE`;

      const existingMale = existingMap?.[maleKey] || existingMap?.[div];
      if (existingMale && validTeeIds.has(existingMale)) {
        result[maleKey] = existingMale;
        result[div] = existingMale;
      } else {
        const chosenMale = pickBestTee(div, false);
        if (chosenMale?.id) {
          result[maleKey] = String(chosenMale.id);
          result[div] = String(chosenMale.id);
        }
      }

      const existingFemale = existingMap?.[femaleKey];
      if (existingFemale && validTeeIds.has(existingFemale)) {
        result[femaleKey] = existingFemale;
      } else {
        const chosenFemale = pickBestTee(div, true);
        if (chosenFemale?.id) {
          result[femaleKey] = String(chosenFemale.id);
        }
      }
      continue;
    }

    const slotSuffix = isFemaleOnlyDiv ? 'FEMALE' : 'MALE';
    const existingId = existingMap?.[div] || existingMap?.[`${div}::${slotSuffix}`];
    if (existingId && validTeeIds.has(existingId)) {
      result[div] = existingId;
      continue;
    }

    const chosen = pickBestTee(div, isFemaleOnlyDiv);
    if (chosen?.id) {
      result[div] = String(chosen.id);
    }
  }

  return result;
}

/**
 * Official WHS Handicap Allowance % auto-mapped from tournament format.
 */
export function getWHSFormatAllowance(format?: string | null): number {
  switch (String(format || '').toUpperCase()) {
    case 'STROKE_PLAY':
    case 'STABLEFORD':
      return 95;
    case 'MATCH_PLAY':
      return 100;
    case 'BEST_BALL':
      return 85;
    case 'SCRAMBLE':
      return 100;
    default:
      return 95;
  }
}

/**
 * Auto-detect whether a tournament format qualifies for individual WHS Handicap Index tracking.
 * Team/social formats (SCRAMBLE, BEST_BALL) are automatically excluded.
 */
export function isQualifyingWHSFormat(format?: string | null): boolean {
  if (!format) return true; // Casual / non-tournament rounds qualify by default
  const upper = String(format).toUpperCase();
  return upper !== 'SCRAMBLE' && upper !== 'BEST_BALL';
}

/**
 * Silently select the division- & gender-appropriate Tee Box rating/slope from a course,
 * honoring explicit tournament divisionTeeMap overrides first, then matching gender + division/tier,
 * and falling back to Course-level rating/slope if tee boxes are unavailable.
 */
export function resolveAutoTeeBox(
  course?: AutoCourseRatingInput | null,
  gender?: string | null,
  options?: {
    division?: string | null;
    classification?: string | null;
    divisionTeeMap?: Record<string, string> | null;
  },
): {
  courseRating: number | null;
  slopeRating: number | null;
  par: number;
  teeBoxId?: string | null;
  teeBoxName?: string | null;
  teeBoxDivision?: TeeDivisionTier | null;
} {
  const par = course?.par && course.par > 0 ? course.par : 72;
  const allTeeBoxes = Array.isArray(course?.teeBoxes) ? course!.teeBoxes : [];
  const teeBoxes = allTeeBoxes.filter(
    (tb) => (tb.slope && tb.slope > 0) || (tb.rating && tb.rating > 0),
  );

  if (teeBoxes.length > 0) {
    // 1. Honor explicit tournament division (+ gender) -> teeBoxId mapping when present
    if (options?.division && options?.divisionTeeMap) {
      const upperGender = String(gender || '').toUpperCase();
      const genderKey =
        upperGender === 'FEMALE' || upperGender === 'MALE'
          ? `${options.division}::${upperGender}`
          : null;
      const mappedId =
        (genderKey ? options.divisionTeeMap[genderKey] : undefined) ??
        options.divisionTeeMap[options.division];
      if (mappedId) {
        const exact = teeBoxes.find((tb) => tb.id === mappedId);
        if (exact) {
          return {
            courseRating: exact.rating ?? course?.courseRating ?? null,
            slopeRating: exact.slope ?? course?.slopeRating ?? null,
            par,
            teeBoxId: exact.id ?? null,
            teeBoxName: exact.name ?? null,
            teeBoxDivision: inferTeeBoxDivision(exact, allTeeBoxes),
          };
        }
      }
    }

    const isFemale = String(gender || '').toUpperCase() === 'FEMALE';
    const targetTier = mapTournamentDivisionToTier(
      options?.division,
      options?.classification,
    );

    const genderMatched = teeBoxes.filter((tb) => {
      const g = normalizeTeeGender(tb.gender, tb.name, tb.color);
      return isFemale ? g === 'Women' : g === 'Men';
    });
    const mixedMatched = teeBoxes.filter(
      (tb) => normalizeTeeGender(tb.gender, tb.name, tb.color) === 'Mixed',
    );
    const pool =
      genderMatched.length > 0
        ? genderMatched
        : mixedMatched.length > 0
          ? mixedMatched
          : teeBoxes;

    const findByTier = (tier: TeeDivisionTier) =>
      pool.find((tb) => inferTeeBoxDivision(tb, allTeeBoxes) === tier);

    let chosen: AutoTeeBoxInput | undefined = findByTier(targetTier);
    if (!chosen && targetTier === 'JUNIOR') chosen = findByTier('SENIOR');
    if (!chosen && targetTier === 'PRO') {
      chosen = [...pool].sort((a, b) => (b.yardage || 0) - (a.yardage || 0))[0];
    }
    if (!chosen && targetTier === 'SENIOR') {
      chosen = [...pool].sort((a, b) => (a.yardage || 99999) - (b.yardage || 99999))[0];
    }
    if (!chosen) {
      chosen =
        findByTier('AMATEUR') ||
        (isFemale
          ? [...pool].sort((a, b) => (a.yardage || 99999) - (b.yardage || 99999))[0]
          : [...pool].sort((a, b) => (b.yardage || 0) - (a.yardage || 0))[0]);
    }

    if (chosen) {
      return {
        courseRating: chosen.rating ?? course?.courseRating ?? null,
        slopeRating: chosen.slope ?? course?.slopeRating ?? null,
        par,
        teeBoxId: chosen.id ?? null,
        teeBoxName: chosen.name ?? null,
        teeBoxDivision: inferTeeBoxDivision(chosen, allTeeBoxes),
      };
    }
  }

  return {
    courseRating: course?.courseRating ?? null,
    slopeRating: course?.slopeRating ?? null,
    par,
  };
}

/**
 * Silently compute a player's WHS Playing Handicap for a tournament using
 * gender-matched Tee Box rating/slope and format-based WHS allowance %.
 * Gracefully falls back to rounded raw handicap when course rating/slope is missing.
 */
export function resolveSilentPlayingHandicap(
  handicapIndex: number,
  course?: AutoCourseRatingInput | null,
  format?: string | null,
  gender?: string | null,
): number {
  const idx = Number(handicapIndex || 0);
  if (!Number.isFinite(idx) || idx === 0) return 0;

  const { courseRating, slopeRating, par } = resolveAutoTeeBox(course, gender);
  if (!slopeRating || slopeRating <= 0) {
    return Math.round(idx);
  }

  const courseHandicap = calculateCourseHandicap(idx, slopeRating, courseRating, par);
  const allowance = getWHSFormatAllowance(format);
  return calculatePlayingHandicap(courseHandicap, allowance);
}

/**
 * 3. Determine handicap strokes received on a specific hole.
 * Holes are ranked by Stroke Index (1 to 18).
 */
export function getStrokesReceivedOnHole(
  courseOrPlayingHandicap: number,
  strokeIndex: number,
): number {
  if (strokeIndex < 1 || strokeIndex > 18) return 0;
  if (courseOrPlayingHandicap <= 0) return 0;

  const baseStrokes = Math.floor(courseOrPlayingHandicap / 18);
  const remainingStrokes = courseOrPlayingHandicap % 18;

  return strokeIndex <= remainingStrokes ? baseStrokes + 1 : baseStrokes;
}

/**
 * 4. Net Double Bogey (Hole score cap for handicap purposes).
 * Formula: Par + 2 + Handicap Strokes received on that hole.
 */
export function calculateNetDoubleBogey(
  par: number,
  strokesReceived: number,
): number {
  return par + 2 + strokesReceived;
}

/**
 * 5. Calculate Adjusted Gross Score (AGS) by capping each hole score at Net Double Bogey.
 */
export function calculateAdjustedGrossScore(
  holeScores: HoleScoreInput[],
  courseHandicap: number,
): { adjustedGrossScore: number; holeAdjustments: { holeNumber: number; rawStrokes: number; cappedStrokes: number }[] } {
  let adjustedGrossScore = 0;
  const holeAdjustments: { holeNumber: number; rawStrokes: number; cappedStrokes: number }[] = [];

  for (const hole of holeScores) {
    const strokesReceived = getStrokesReceivedOnHole(courseHandicap, hole.strokeIndex);
    const netDoubleBogey = calculateNetDoubleBogey(hole.par, strokesReceived);
    const cappedStrokes = Math.min(hole.strokes, netDoubleBogey);

    adjustedGrossScore += cappedStrokes;
    holeAdjustments.push({
      holeNumber: hole.holeNumber,
      rawStrokes: hole.strokes,
      cappedStrokes,
    });
  }

  return { adjustedGrossScore, holeAdjustments };
}

/**
 * 6. Calculate 18-hole Score Differential.
 * Formula: (113 / Slope Rating) * (Adjusted Gross Score - Course Rating - PCC)
 * Rounded to nearest tenth (0.1).
 */
export function calculateScoreDifferential(
  adjustedGrossScore: number,
  courseRating: number,
  slopeRating: number,
  pccAdjustment = 0,
): number {
  if (slopeRating <= 0) return 0;
  const rawDiff = (113.0 / slopeRating) * (adjustedGrossScore - courseRating - pccAdjustment);
  return Math.round(rawDiff * 10) / 10;
}

/**
 * 7. World Handicap System (WHS) Sliding Scale Table
 * Determines how many differentials to average and if an adjustment applies when < 20 rounds.
 */
export function getWHSSelectionRule(roundsCount: number): {
  countToUse: number;
  adjustment: number;
} {
  if (roundsCount < 3) return { countToUse: 0, adjustment: 0 };
  if (roundsCount === 3) return { countToUse: 1, adjustment: -2.0 };
  if (roundsCount === 4) return { countToUse: 1, adjustment: -1.0 };
  if (roundsCount === 5) return { countToUse: 1, adjustment: 0.0 };
  if (roundsCount === 6) return { countToUse: 2, adjustment: -1.0 };
  if (roundsCount >= 7 && roundsCount <= 8) return { countToUse: 2, adjustment: 0.0 };
  if (roundsCount >= 9 && roundsCount <= 11) return { countToUse: 3, adjustment: 0.0 };
  if (roundsCount >= 12 && roundsCount <= 14) return { countToUse: 4, adjustment: 0.0 };
  if (roundsCount >= 15 && roundsCount <= 16) return { countToUse: 5, adjustment: 0.0 };
  if (roundsCount >= 17 && roundsCount <= 18) return { countToUse: 6, adjustment: 0.0 };
  if (roundsCount === 19) return { countToUse: 7, adjustment: 0.0 };
  return { countToUse: 8, adjustment: 0.0 }; // 20 or more rounds: lowest 8 of last 20
}

/**
 * 8. Calculate official Handicap Index from rolling Score Differentials.
 * Applies:
 * - WHS Best 8 of 20 (or sliding scale)
 * - Low Handicap Index (LHI) tracking
 * - Soft Cap: 50% dampening on increases > 3.0 above LHI
 * - Hard Cap: Strict ceiling at LHI + 5.0
 * - Universal boundaries: 0.0 to 54.0
 */
export function calculateHandicapIndex(
  recentDifferentials: number[], // chronological order (newest to oldest or oldest to newest, up to 20)
  lowHandicapIndex?: number | null,
): HandicapCalculationResult {
  const eligibleDiffs = recentDifferentials.slice(0, 20);
  const roundsCount = eligibleDiffs.length;

  if (roundsCount < 3) {
    return {
      handicapIndex: 0.0,
      countingDifferentialsCount: 0,
      countingDifferentials: [],
      countingRoundIndices: [],
      softCapApplied: false,
      hardCapApplied: false,
      unadjustedAverage: 0.0,
    };
  }

  const { countToUse, adjustment } = getWHSSelectionRule(roundsCount);

  // Map with original indices so the UI can highlight which rounds counted (⭐)
  const mapped = eligibleDiffs.map((diff, index) => ({ diff, index }));
  mapped.sort((a, b) => a.diff - b.diff);

  const selected = mapped.slice(0, countToUse);
  const sum = selected.reduce((acc, curr) => acc + curr.diff, 0);
  const rawAverage = sum / countToUse + adjustment;
  const unadjustedAverage = Math.round(rawAverage * 10) / 10;

  let calculatedIndex = unadjustedAverage;
  let softCapApplied = false;
  let hardCapApplied = false;

  // Apply Soft & Hard Caps if a valid Low Handicap Index (within last 365 days) exists
  if (
    lowHandicapIndex !== null &&
    lowHandicapIndex !== undefined &&
    roundsCount >= 3
  ) {
    const diffAboveLHI = calculatedIndex - lowHandicapIndex;

    if (diffAboveLHI > 3.0) {
      // Soft Cap: 50% reduction of the excess above 3.0 strokes
      const excess = diffAboveLHI - 3.0;
      calculatedIndex = lowHandicapIndex + 3.0 + excess * 0.5;
      softCapApplied = true;

      // Hard Cap: max 5.0 strokes above LHI
      if (calculatedIndex > lowHandicapIndex + 5.0) {
        calculatedIndex = lowHandicapIndex + 5.0;
        hardCapApplied = true;
      }
    }
  }

  // WHS Boundary Clamps: min 0.0, max 54.0
  const finalIndex = Math.min(Math.max(Math.round(calculatedIndex * 10) / 10, 0.0), 54.0);

  return {
    handicapIndex: finalIndex,
    countingDifferentialsCount: countToUse,
    countingDifferentials: selected.map((s) => s.diff),
    countingRoundIndices: selected.map((s) => s.index),
    softCapApplied,
    hardCapApplied,
    unadjustedAverage,
  };
}

/**
 * 9. Exceptional Score Reduction (ESR)
 * Automatically removes handicap points across the player's 20-round scoring record
 * when an extraordinary round is posted:
 * - 7.0 to 9.9 strokes below current HI: -1.0 point adjustment across the board
 * - 10.0+ strokes below current HI: -2.0 points adjustment across the board
 */
export function calculateExceptionalScoreReduction(
  newScoreDifferential: number,
  currentHandicapIndex: number,
): { esrAdjustment: number; isExceptional: boolean; strokesBelowIndex: number } {
  const strokesBelow = Math.round((currentHandicapIndex - newScoreDifferential) * 10) / 10;
  if (strokesBelow >= 10.0) {
    return { esrAdjustment: -2.0, isExceptional: true, strokesBelowIndex: strokesBelow };
  }
  if (strokesBelow >= 7.0) {
    return { esrAdjustment: -1.0, isExceptional: true, strokesBelowIndex: strokesBelow };
  }
  return { esrAdjustment: 0.0, isExceptional: false, strokesBelowIndex: Math.max(0, strokesBelow) };
}

/**
 * 10. Playing Conditions Calculation (PCC — Weather & Tough Course Setup Relief)
 * Evaluates field scores on a course for a given day relative to expected target score
 * (Course Rating + average field Course Handicap).
 * If tough conditions cause the field to average >= 3.0 strokes worse than expected,
 * applies a +1.0 to +3.0 relief factor to differentials on that course/day.
 */
export function calculatePlayingConditionsAdjustment(
  dailySurplusStrokes: number[],
): number {
  if (!Array.isArray(dailySurplusStrokes) || dailySurplusStrokes.length === 0) {
    return 0;
  }
  const avgSurplus =
    dailySurplusStrokes.reduce((acc, val) => acc + val, 0) /
    dailySurplusStrokes.length;

  if (avgSurplus >= 5.0) return 3.0;
  if (avgSurplus >= 4.0) return 2.0;
  if (avgSurplus >= 3.0) return 1.0;
  return 0.0;
}


