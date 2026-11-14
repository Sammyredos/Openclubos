import {
  calculateCourseHandicap,
  calculatePlayingHandicap,
  getStrokesReceivedOnHole,
  calculateNetDoubleBogey,
  calculateAdjustedGrossScore,
  calculateScoreDifferential,
  getWHSSelectionRule,
  calculateHandicapIndex,
  calculateExceptionalScoreReduction,
  calculatePlayingConditionsAdjustment,
} from './handicap.util';

describe('Handicap Utility (World Handicap System)', () => {
  describe('calculateCourseHandicap', () => {
    it('calculates course handicap with slope, course rating and par', () => {
      // HI: 14.2, Slope: 125, CR: 72.4, Par: 72
      // CH = 14.2 * (125 / 113) + (72.4 - 72) = 15.707 + 0.4 = 16.107 -> 16
      const ch = calculateCourseHandicap(14.2, 125, 72.4, 72);
      expect(ch).toBe(16);
    });

    it('handles standard neutral slope (113) and matching CR/Par', () => {
      const ch = calculateCourseHandicap(10.0, 113, 72.0, 72);
      expect(ch).toBe(10);
    });

    it('falls back cleanly if rating and par are omitted', () => {
      // 14.0 * (120 / 113) = 14.867 -> 15
      const ch = calculateCourseHandicap(14.0, 120);
      expect(ch).toBe(15);
    });

    it('returns rounded handicap index if slope rating is 0 or invalid', () => {
      expect(calculateCourseHandicap(12.4, 0)).toBe(12);
    });
  });

  describe('calculatePlayingHandicap', () => {
    it('applies standard 95% allowance for individual stroke play', () => {
      // 16 * 0.95 = 15.2 -> 15
      expect(calculatePlayingHandicap(16, 95)).toBe(15);
    });

    it('applies 100% allowance for match play', () => {
      expect(calculatePlayingHandicap(16, 100)).toBe(16);
    });

    it('applies 85% allowance for four-ball competitions', () => {
      // 16 * 0.85 = 13.6 -> 14
      expect(calculatePlayingHandicap(16, 85)).toBe(14);
    });
  });

  describe('getStrokesReceivedOnHole', () => {
    it('awards 1 stroke to holes where Stroke Index <= Handicap', () => {
      // Handicap 10: receives 1 stroke on holes with SI 1 through 10
      expect(getStrokesReceivedOnHole(10, 1)).toBe(1);
      expect(getStrokesReceivedOnHole(10, 10)).toBe(1);
      expect(getStrokesReceivedOnHole(10, 11)).toBe(0);
      expect(getStrokesReceivedOnHole(10, 18)).toBe(0);
    });

    it('awards 2 strokes on toughest holes when Handicap > 18', () => {
      // Handicap 22: base 1 stroke everywhere (22 / 18 = 1, rem 4), plus 1 extra on SI 1..4
      expect(getStrokesReceivedOnHole(22, 1)).toBe(2);
      expect(getStrokesReceivedOnHole(22, 4)).toBe(2);
      expect(getStrokesReceivedOnHole(22, 5)).toBe(1);
      expect(getStrokesReceivedOnHole(22, 18)).toBe(1);
    });

    it('returns 0 for scratch (0) or negative handicap or invalid SI', () => {
      expect(getStrokesReceivedOnHole(0, 5)).toBe(0);
      expect(getStrokesReceivedOnHole(10, 0)).toBe(0);
      expect(getStrokesReceivedOnHole(10, 19)).toBe(0);
    });
  });

  describe('calculateNetDoubleBogey & calculateAdjustedGrossScore', () => {
    it('caps hole score at Par + 2 + strokes received', () => {
      // Par 4, 1 stroke received -> Net Double Bogey is 4 + 2 + 1 = 7
      expect(calculateNetDoubleBogey(4, 1)).toBe(7);
      // Par 5, 0 strokes received -> Net Double Bogey is 5 + 2 + 0 = 7
      expect(calculateNetDoubleBogey(5, 0)).toBe(7);
    });

    it('caps disaster hole scores for handicap purposes', () => {
      const holeScores = [
        { holeNumber: 1, par: 4, strokeIndex: 1, strokes: 10 }, // gets 1 stroke, max 4+2+1=7 (capped at 7)
        { holeNumber: 2, par: 3, strokeIndex: 15, strokes: 3 }, // gets 0 strokes, shot 3 (remains 3)
        { holeNumber: 3, par: 5, strokeIndex: 5, strokes: 6 },  // gets 1 stroke, shot 6 (remains 6)
      ];
      // Course Handicap 10
      const { adjustedGrossScore, holeAdjustments } = calculateAdjustedGrossScore(holeScores, 10);
      expect(adjustedGrossScore).toBe(7 + 3 + 6); // 16 instead of 19
      expect(holeAdjustments[0].cappedStrokes).toBe(7);
    });
  });

  describe('calculateScoreDifferential', () => {
    it('calculates differential with Course Rating, Slope, and PCC', () => {
      // AGS: 85, CR: 71.5, Slope: 125, PCC: 0
      // Diff = (113 / 125) * (85 - 71.5) = 0.904 * 13.5 = 12.204 -> 12.2
      const diff = calculateScoreDifferential(85, 71.5, 125, 0);
      expect(diff).toBe(12.2);
    });

    it('factors in PCC weather conditions', () => {
      // With +1.0 PCC: (113 / 125) * (85 - 71.5 - 1.0) = 0.904 * 12.5 = 11.3
      const diff = calculateScoreDifferential(85, 71.5, 125, 1.0);
      expect(diff).toBe(11.3);
    });
  });

  describe('getWHSSelectionRule', () => {
    it('returns correct rule for sliding scale', () => {
      expect(getWHSSelectionRule(2)).toEqual({ countToUse: 0, adjustment: 0 });
      expect(getWHSSelectionRule(3)).toEqual({ countToUse: 1, adjustment: -2.0 });
      expect(getWHSSelectionRule(6)).toEqual({ countToUse: 2, adjustment: -1.0 });
      expect(getWHSSelectionRule(10)).toEqual({ countToUse: 3, adjustment: 0.0 });
      expect(getWHSSelectionRule(20)).toEqual({ countToUse: 8, adjustment: 0.0 });
    });
  });

  describe('calculateHandicapIndex', () => {
    it('returns 0 if fewer than 3 rounds have been played', () => {
      const res = calculateHandicapIndex([12.0, 14.5]);
      expect(res.handicapIndex).toBe(0.0);
      expect(res.countingDifferentialsCount).toBe(0);
    });

    it('calculates average of lowest 8 differentials for 20 rounds', () => {
      const diffs = [
        10.0, 11.0, 12.0, 13.0, 14.0, 15.0, 16.0, 17.0, // lowest 8: avg = 13.5
        18.0, 19.0, 20.0, 21.0, 22.0, 23.0, 24.0, 25.0,
        26.0, 27.0, 28.0, 29.0,
      ];
      const res = calculateHandicapIndex(diffs);
      expect(res.countingDifferentialsCount).toBe(8);
      expect(res.handicapIndex).toBe(13.5);
      expect(res.softCapApplied).toBe(false);
      expect(res.hardCapApplied).toBe(false);
    });

    it('applies Soft Cap when index rises > 3.0 above Low Handicap Index', () => {
      // 20 rounds with average 18.0, but LHI was 14.0.
      // Diff above LHI is 4.0 (> 3.0).
      // Excess is 1.0.
      // Soft Cap index = 14.0 + 3.0 + (1.0 * 0.5) = 17.5
      const diffs = Array(20).fill(18.0);
      const res = calculateHandicapIndex(diffs, 14.0);
      expect(res.unadjustedAverage).toBe(18.0);
      expect(res.softCapApplied).toBe(true);
      expect(res.handicapIndex).toBe(17.5);
    });

    it('applies Hard Cap when index attempts to exceed LHI + 5.0', () => {
      // 20 rounds with average 25.0, but LHI was 10.0.
      // Soft Cap formula would give 10 + 3 + (12 * 0.5) = 19.0.
      // But Hard Cap limits it to LHI + 5.0 = 15.0.
      const diffs = Array(20).fill(25.0);
      const res = calculateHandicapIndex(diffs, 10.0);
      expect(res.hardCapApplied).toBe(true);
      expect(res.handicapIndex).toBe(15.0);
    });

    it('clamps handicap index to maximum 54.0 and minimum 0.0', () => {
      const highDiffs = Array(20).fill(65.0);
      expect(calculateHandicapIndex(highDiffs).handicapIndex).toBe(54.0);

      const lowDiffs = Array(20).fill(-2.0);
      expect(calculateHandicapIndex(lowDiffs).handicapIndex).toBe(0.0);
    });
  });

  describe('calculateExceptionalScoreReduction (ESR)', () => {
    it('applies -1.0 deduction when score is 7.0 to 9.9 strokes below current HI', () => {
      // HI: 15.0, New Differential: 7.5 -> 7.5 strokes lower
      const res = calculateExceptionalScoreReduction(7.5, 15.0);
      expect(res.isExceptional).toBe(true);
      expect(res.esrAdjustment).toBe(-1.0);
      expect(res.strokesBelowIndex).toBe(7.5);
    });

    it('applies -2.0 deduction when score is 10.0+ strokes below current HI', () => {
      // HI: 18.0, New Differential: 7.0 -> 11.0 strokes lower
      const res = calculateExceptionalScoreReduction(7.0, 18.0);
      expect(res.isExceptional).toBe(true);
      expect(res.esrAdjustment).toBe(-2.0);
      expect(res.strokesBelowIndex).toBe(11.0);
    });

    it('applies no reduction (0.0) when score is normal (< 7.0 strokes below HI)', () => {
      // HI: 15.0, New Differential: 12.0 -> 3.0 strokes lower
      const res = calculateExceptionalScoreReduction(12.0, 15.0);
      expect(res.isExceptional).toBe(false);
      expect(res.esrAdjustment).toBe(0.0);
    });
  });

  describe('calculatePlayingConditionsAdjustment (PCC)', () => {
    it('returns +1.0 to +3.0 relief when field averages 3+ strokes above expected rating', () => {
      expect(calculatePlayingConditionsAdjustment([])).toBe(0);
      expect(calculatePlayingConditionsAdjustment([1.0, 2.0, 2.5])).toBe(0);
      expect(calculatePlayingConditionsAdjustment([3.2, 3.5, 3.8])).toBe(1.0);
      expect(calculatePlayingConditionsAdjustment([4.1, 4.5, 4.3])).toBe(2.0);
      expect(calculatePlayingConditionsAdjustment([5.2, 5.8, 5.5])).toBe(3.0);
    });
  });
});
