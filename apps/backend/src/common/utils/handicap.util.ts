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

export interface AutoTeeBoxInput {
  name?: string | null;
  color?: string | null;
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
 * Silently select the gender-appropriate Tee Box rating/slope from a course,
 * falling back to Course-level rating/slope if tee boxes are unavailable.
 */
export function resolveAutoTeeBox(
  course?: AutoCourseRatingInput | null,
  gender?: string | null,
): { courseRating: number | null; slopeRating: number | null; par: number } {
  const par = course?.par && course.par > 0 ? course.par : 72;
  const teeBoxes = Array.isArray(course?.teeBoxes)
    ? course!.teeBoxes.filter((tb) => (tb.slope && tb.slope > 0) || (tb.rating && tb.rating > 0))
    : [];

  if (teeBoxes.length > 0) {
    const isFemale = String(gender || '').toUpperCase() === 'FEMALE';
    const matchesLadies = (tb: AutoTeeBoxInput) =>
      /red|lad(y|ies)|women|forward/i.test(`${tb.name || ''} ${tb.color || ''}`);
    const matchesMens = (tb: AutoTeeBoxInput) =>
      /white|blue|champ|men|back|gold/i.test(`${tb.name || ''} ${tb.color || ''}`);

    let chosen: AutoTeeBoxInput | undefined;
    if (isFemale) {
      chosen =
        teeBoxes.find(matchesLadies) ||
        [...teeBoxes].sort((a, b) => (a.yardage || 99999) - (b.yardage || 99999))[0];
    } else {
      chosen =
        teeBoxes.find(matchesMens) ||
        teeBoxes.find((tb) => !matchesLadies(tb)) ||
        [...teeBoxes].sort((a, b) => (b.yardage || 0) - (a.yardage || 0))[0];
    }

    if (chosen) {
      return {
        courseRating: chosen.rating ?? course?.courseRating ?? null,
        slopeRating: chosen.slope ?? course?.slopeRating ?? null,
        par,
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


