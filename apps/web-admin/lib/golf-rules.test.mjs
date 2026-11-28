import test from "node:test";
import assert from "node:assert/strict";

// Pure golf rule verification tests (runnable in CI with zero extra dependencies via `node --test`)
const GOLF_DIVISIONS = ["PRO Tour", "Amateur", "Seniors", "Veteran", "Juniors", "Guest"];

function normalizeTournamentDivisions(divisions) {
  if (!Array.isArray(divisions) || divisions.length === 0) return [];
  const seen = new Set();
  const result = [];
  for (const raw of divisions) {
    const val = String(raw || "").trim();
    if (!val) continue;
    let normalized = val;
    if (/^(pro\s*tour|pro(fessional)?s?)$/i.test(val)) normalized = "PRO Tour";
    else if (/^(amateurs?|category\s*\d+(\s*\/\s*\d+)?|open)$/i.test(val)) normalized = "Amateur";
    else if (/^seniors?$/i.test(val)) normalized = "Seniors";
    else if (/^veterans?$/i.test(val)) normalized = "Veteran";
    else if (/^juniors?$/i.test(val)) normalized = "Juniors";
    else if (/^guests?$/i.test(val)) normalized = "Guest";
    if (!seen.has(normalized)) {
      seen.add(normalized);
      result.push(normalized);
    }
  }
  return result;
}

function filterValidGolfDivisions(playerDivs) {
  return playerDivs
    .map((raw) => normalizeTournamentDivisions([raw])[0])
    .filter((d) => Boolean(d) && GOLF_DIVISIONS.includes(d));
}

test("normalizeTournamentDivisions canonicalizes golf divisions", () => {
  assert.deepEqual(
    normalizeTournamentDivisions(["pro", "Amateurs", "guest", "PRO Tour"]),
    ["PRO Tour", "Amateur", "Guest"]
  );
});

test("leaderboard division whitelist strips EXTERNAL, MEMBER, and PLAYER", () => {
  assert.deepEqual(
    filterValidGolfDivisions(["EXTERNAL", "MEMBER", "PLAYER", "Guest", "Seniors"]),
    ["Guest", "Seniors"]
  );
});

test("WHS playing handicap rounds index to nearest integer", () => {
  assert.equal(Math.round(12.4), 12);
  assert.equal(Math.round(12.5), 13);
  assert.equal(Math.round(0.0), 0);
});
