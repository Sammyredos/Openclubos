"use client";

import React from "react";
import { normalizeTournamentDivisions } from "@/lib/utils";
import type { RuleModalState, TournamentFormData } from "./tournamentFormTypes";

export function buildStepRuleModal(
  targetStep: number,
  f: TournamentFormData,
  actions: {
    setFormData: React.Dispatch<React.SetStateAction<TournamentFormData>>;
    setField: (field: string, value: any) => void;
    closeModal: () => void;
  },
): RuleModalState | null {
  const { setFormData, setField, closeModal } = actions;

  if (targetStep === 4) {
    if (
      f.hasHandicapRestriction &&
      f.maxHandicap !== "" &&
      (Number(f.maxHandicap) > 54 || Number(f.maxHandicap) < -10)
    ) {
      const enteredMax = Number(f.maxHandicap);
      const clampedVal = enteredMax > 54 ? "54" : "-10";
      return {
        title: "WHS Handicap Limit Exceeded",
        subtitle: `Eligibility & Capacity · ${f.name.trim() || "Tournament Setup"}`,
        iconType: "danger",
        heading:
          enteredMax > 54
            ? "Maximum handicap exceeds 54.0"
            : "Maximum handicap is below -10.0",
        description: (
          <>
            Under the World Handicap System (WHS), the maximum allowed handicap index is{" "}
            <strong className="font-semibold text-[#0F172A]">54.0</strong> (and plus handicaps go down to{" "}
            <strong className="font-semibold text-[#0F172A]">-10.0</strong>).{" "}
            <strong className="font-semibold text-[#0F172A]">{f.maxHandicap}</strong> is not a valid golf handicap.
          </>
        ),
        metrics: [
          { label: "Entered Maximum", value: String(f.maxHandicap) },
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
        actionLabel: `Set to ${clampedVal}.0`,
        onAction: () => {
          setFormData((prev) => ({ ...prev, maxHandicap: clampedVal }));
          closeModal();
        },
      };
    }

    if (
      f.hasHandicapRestriction &&
      f.minHandicap !== "" &&
      (Number(f.minHandicap) > 54 || Number(f.minHandicap) < -10)
    ) {
      const enteredMin = Number(f.minHandicap);
      const clampedVal = enteredMin > 54 ? "54" : "0";
      return {
        title: "WHS Handicap Limit Exceeded",
        subtitle: `Eligibility & Capacity · ${f.name.trim() || "Tournament Setup"}`,
        iconType: "danger",
        heading: "Minimum handicap is outside WHS range",
        description: (
          <>
            Under the World Handicap System (WHS), valid handicap indexes must be between{" "}
            <strong className="font-semibold text-[#0F172A]">-10.0</strong> and{" "}
            <strong className="font-semibold text-[#0F172A]">54.0</strong>.{" "}
            <strong className="font-semibold text-[#0F172A]">{f.minHandicap}</strong> is outside the valid range.
          </>
        ),
        metrics: [
          { label: "Entered Minimum", value: String(f.minHandicap) },
          { label: "WHS Range", value: "-10 to 54", highlight: true },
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
        actionLabel: `Set to ${clampedVal}.0`,
        onAction: () => {
          setFormData((prev) => ({ ...prev, minHandicap: clampedVal }));
          closeModal();
        },
      };
    }

    if (
      f.hasHandicapRestriction &&
      f.minHandicap !== "" &&
      f.maxHandicap !== "" &&
      Number(f.minHandicap) > Number(f.maxHandicap)
    ) {
      const minVal = f.minHandicap;
      const maxVal = f.maxHandicap;
      return {
        title: "Invalid Handicap Range",
        subtitle: `Eligibility & Capacity · ${f.name.trim() || "Tournament Setup"}`,
        iconType: "danger",
        heading: "Minimum handicap exceeds maximum",
        description: (
          <>
            Minimum handicap (<strong className="font-semibold text-[#0F172A]">{minVal}</strong>) cannot exceed maximum handicap (
            <strong className="font-semibold text-[#0F172A]">{maxVal}</strong>). Adjust the range so eligible players can register.
          </>
        ),
        metrics: [
          { label: "Minimum Handicap", value: minVal },
          { label: "Maximum Handicap", value: maxVal, highlight: true },
        ],
        contextNote: {
          left: (
            <>
              Required: <strong className="font-semibold text-[#0F172A]">Min handicap ≤ Max handicap</strong>
            </>
          ),
          right: "VALID RANGE",
        },
        cancelLabel: "Close",
        actionLabel: "Swap Values",
        onAction: () => {
          setFormData((prev) => ({
            ...prev,
            minHandicap: maxVal,
            maxHandicap: minVal,
          }));
          closeModal();
        },
      };
    }

    if (
      f.enableCut &&
      f.cutMethod === "DIVISION" &&
      f.maxPlayers &&
      Number(f.maxPlayers) > 0
    ) {
      const selectedDivs = normalizeTournamentDivisions(f.divisions);
      const activeDivs: string[] = [];
      for (const d of selectedDivs) {
        if (d === "Amateur" && f.splitAmateurCategories) {
          activeDivs.push("Category 1", "Category 2", "Category 3", "Category 4");
        } else {
          activeDivs.push(d);
        }
      }
      const activeGenders =
        f.genderRestriction === "MALE_ONLY"
          ? ["MALE"]
          : f.genderRestriction === "FEMALE_ONLY"
            ? ["FEMALE"]
            : ["MALE", "FEMALE"];
      let totalAdvancing = 0;
      for (const d of activeDivs) {
        for (const g of activeGenders) {
          const val = Math.floor(Number(f.divisionCutLines?.[`${d}:${g}`] || 0));
          if (Number.isFinite(val) && val > 0) totalAdvancing += val;
        }
      }
      const maxPlayersNum = Number(f.maxPlayers);
      const isExceeding =
        totalAdvancing > 0 &&
        (maxPlayersNum > 1
          ? totalAdvancing >= maxPlayersNum
          : totalAdvancing > maxPlayersNum);
      if (isExceeding) {
        const suggestedMax = totalAdvancing + 1;
        return {
          title: "Division Cut Exceeds Max Players",
          subtitle: `Eligibility & Capacity · ${f.name.trim() || "Tournament Setup"}`,
          iconType: "warning",
          heading: "Total advancing players exceed tournament capacity",
          description: (
            <>
              Your combined division cut lines advance{" "}
              <strong className="font-semibold text-[#0F172A]">{totalAdvancing} players</strong>, which cannot equal or exceed your Max Total Players (
              <strong className="font-semibold text-[#0F172A]">{maxPlayersNum}</strong>). Lower your division cut numbers or increase Max Total Players.
            </>
          ),
          metrics: [
            { label: "Total Advancing", value: String(totalAdvancing) },
            { label: "Max Total Players", value: String(maxPlayersNum) },
            {
              label: "Max Allowed Cut",
              value: String(Math.max(1, maxPlayersNum - 1)),
              highlight: true,
            },
          ],
          contextNote: {
            left: (
              <>
                Required: <strong className="font-semibold text-[#0F172A]">Total advancing &lt; {maxPlayersNum}</strong>
              </>
            ),
            right: "DIVISION CUT LIMIT",
          },
          cancelLabel: "Adjust Cut Lines",
          actionLabel: `Set Max Players to ${suggestedMax}`,
          onAction: () => {
            setField("maxPlayers", String(suggestedMax));
            closeModal();
          },
        };
      }
    }

    if (
      f.enableCut &&
      f.cutMethod === "OVERALL" &&
      f.maxPlayers &&
      Number(f.maxPlayers) > 0 &&
      f.cutLine &&
      Number(f.cutLine) > 0
    ) {
      const maxPlayersNum = Number(f.maxPlayers);
      const enteredCutPlayers = Number(f.cutLine);
      const maxAllowedToAdvance = Math.max(1, maxPlayersNum - 1);
      const isInvalidCutLimit =
        maxPlayersNum > 1
          ? enteredCutPlayers >= maxPlayersNum
          : enteredCutPlayers > maxPlayersNum;

      if (isInvalidCutLimit) {
        const tournamentName = f.name.trim();
        return {
          title: "Invalid Make Cut Limit",
          subtitle: `Eligibility & Capacity · ${tournamentName || "Tournament Setup"}`,
          iconType: "danger",
          heading: "Advancing players cannot exceed max capacity",
          description: (
            <>
              Max Total Players is set to{" "}
              <strong className="font-semibold text-[#0F172A]">
                {maxPlayersNum.toLocaleString()}
              </strong>
              , so the number of players to advance (
              <strong className="font-semibold text-[#0F172A]">
                {enteredCutPlayers.toLocaleString()}
              </strong>
              ) must be{" "}
              <strong className="font-semibold text-[#0F172A]">
                less than {maxPlayersNum.toLocaleString()}
              </strong>{" "}
              for a cut to take effect.
            </>
          ),
          metrics: [
            { label: "Max Total Players", value: maxPlayersNum.toLocaleString() },
            {
              label: "Max Allowed to Advance",
              value: maxAllowedToAdvance.toLocaleString(),
              highlight: true,
            },
            {
              label: "Entered to Advance",
              value: enteredCutPlayers.toLocaleString(),
            },
          ],
          contextNote: {
            left: (
              <>
                Required:{" "}
                <strong className="font-semibold text-[#0F172A]">
                  Set advancing players to {maxAllowedToAdvance.toLocaleString()} or fewer
                </strong>
              </>
            ),
            right: "CAPACITY LIMIT",
          },
          cancelLabel: "Close",
          actionLabel: `Set to ${maxAllowedToAdvance.toLocaleString()}`,
          onAction: () => {
            setField("cutLine", String(maxAllowedToAdvance));
            closeModal();
          },
        };
      }
    }

    if (
      f.enableCut &&
      f.cutAfterRound &&
      Number(f.cutAfterRound) > 0 &&
      f.startDate
    ) {
      const start = new Date(f.startDate);
      const end = f.endDate ? new Date(f.endDate) : start;
      const days =
        Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
      if (Number(f.cutAfterRound) >= days) {
        const maxCutDay = Math.max(1, days - 1);
        const enteredCutDay = Number(f.cutAfterRound);
        const tournamentName = f.name.trim();
        return {
          title: "Invalid Make Cut Day",
          subtitle: `Eligibility & Capacity · ${tournamentName || "Tournament Setup"}`,
          iconType: "danger",
          heading: "Cut day must be before final day",
          description: (
            <>
              Tournament{" "}
              <strong className="font-semibold text-[#0F172A]">
                {tournamentName || "this event"}
              </strong>{" "}
              is scheduled for{" "}
              <strong className="font-semibold text-[#0F172A]">
                {days} {days === 1 ? "day" : "days"}
              </strong>{" "}
              so players make Cut must be set to{" "}
              <strong className="font-semibold text-[#0F172A]">
                at least one day before tournament ends
              </strong>
              .
            </>
          ),
          metrics: [
            { label: "Scheduled Days", value: days },
            { label: "Max Cut Day", value: `Day ${maxCutDay}`, highlight: true },
            { label: "Entered Cut Day", value: `Day ${enteredCutDay}` },
          ],
          contextNote: {
            left: (
              <>
                Required:{" "}
                <strong className="font-semibold text-[#0F172A]">
                  Set cut after Day {maxCutDay} or earlier
                </strong>
              </>
            ),
            right: "BEFORE FINAL DAY",
          },
          cancelLabel: "Close",
          actionLabel: `Set to Day ${maxCutDay}`,
          onAction: () => {
            setField("cutAfterRound", String(maxCutDay));
            closeModal();
          },
        };
      }
    }
  }

  return null;
}
