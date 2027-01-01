import {
  addDays,
  cadenceNeedsWeekday,
  resolveStartDate,
  schedulePeriods,
  CADENCES,
  DURATIONS,
  START_OPTIONS,
  type AllowanceMode,
  type Cadence,
} from "./challenges.ts";

/**
 * Turning the "new challenge" form into a row, for the website's server action
 * and the phone app alike. The database backs the important limits with CHECK
 * constraints; this is where people get told about them in plain words.
 */

export const TITLE_MAX = 80;
export const STAKE_MAX = 200;
export const UNIT_MAX = 24;

/** Raw form values. Everything is untrusted, so everything is `unknown`. */
export type NewChallengeInput = {
  title?: unknown;
  cadence?: unknown;
  cadenceWeekday?: unknown;
  goalMode?: unknown;
  dailyTarget?: unknown;
  totalTarget?: unknown;
  targetUnit?: unknown;
  startWhen?: unknown;
  duration?: unknown;
  allowanceMode?: unknown;
  allowanceValue?: unknown;
  maxMissesInRow?: unknown;
  stakeText?: unknown;
};

/** Columns for `public.challenges`, minus the owner. */
export type NewChallengeRow = {
  title: string;
  cadence: Cadence;
  cadence_weekday: number | null;
  daily_target: number;
  total_target: number | null;
  target_unit: string | null;
  start_date: string;
  end_date: string;
  allowance_mode: AllowanceMode | null;
  allowance_value: number | null;
  max_misses_in_row: number | null;
  stake_text: string;
};

const VALID_CADENCES = new Set<string>(CADENCES.map((c) => c.value));
const VALID_DURATIONS = new Set<number>(DURATIONS.map((d) => d.days));
const VALID_STARTS = new Set<string>(START_OPTIONS.map((s) => s.value));

const text = (v: unknown, fallback = "") => String(v ?? fallback).trim();

export function buildChallenge(
  input: NewChallengeInput,
  today: string,
): { row: NewChallengeRow; error?: undefined } | { error: string; row?: undefined } {
  const title = text(input.title);
  const cadence = text(input.cadence, "daily") as Cadence;
  const mode = text(input.goalMode, "tick");
  const targetUnit = text(input.targetUnit);
  const startWhen = text(input.startWhen, "today");
  const duration = Number(input.duration ?? 28);
  const stakeText = text(input.stakeText);

  if (title.length < 3) {
    return { error: "Give your challenge a title (at least 3 characters)." };
  }
  if (title.length > TITLE_MAX) {
    return { error: `Keep the title to ${TITLE_MAX} characters.` };
  }
  if (!VALID_CADENCES.has(cadence)) return { error: "Pick a valid cadence." };

  // Goal shape: a plain tick, a per-check-in number, or a cumulative total.
  let dailyTarget = 1;
  let totalTarget: number | null = null;
  if (mode === "each") {
    dailyTarget = Number(input.dailyTarget ?? 1);
    if (!Number.isFinite(dailyTarget) || dailyTarget < 1 || dailyTarget > 100000) {
      return { error: "The per-check-in target must be a number of at least 1." };
    }
    dailyTarget = Math.round(dailyTarget);
  } else if (mode === "total") {
    totalTarget = Number(input.totalTarget ?? 0);
    if (!Number.isFinite(totalTarget) || totalTarget < 1 || totalTarget > 10_000_000) {
      return { error: "The total to reach must be a number of at least 1." };
    }
    totalTarget = Math.round(totalTarget);
  } else if (mode !== "tick") {
    return { error: "Pick how you'll measure it." };
  }

  if (targetUnit.length > UNIT_MAX) {
    return { error: `Keep the unit short — ${UNIT_MAX} characters or less.` };
  }
  if (stakeText.length < 3) {
    return { error: "Put something on the line — that's what makes this work." };
  }
  if (stakeText.length > STAKE_MAX) {
    return { error: `Keep the stake to ${STAKE_MAX} characters.` };
  }
  if (!VALID_STARTS.has(startWhen)) return { error: "Pick a valid start day." };
  if (!VALID_DURATIONS.has(duration)) return { error: "Pick a valid duration." };

  // A weekday only travels with the "every <weekday>" cadence; the column has a
  // CHECK constraint saying as much, so drop it for every other cadence.
  let cadenceWeekday: number | null = null;
  if (cadenceNeedsWeekday(cadence)) {
    cadenceWeekday = Number(input.cadenceWeekday ?? 1);
    if (!Number.isInteger(cadenceWeekday) || cadenceWeekday < 0 || cadenceWeekday > 6) {
      return { error: "Pick which day of the week." };
    }
  }

  // Wiggle room: "none" means unlimited skips, stored as a null mode + value.
  const rawMode = text(input.allowanceMode, "count");
  let allowanceMode: AllowanceMode | null = null;
  let allowanceValue: number | null = null;
  if (rawMode === "count" || rawMode === "percent") {
    allowanceMode = rawMode;
    allowanceValue = Number(input.allowanceValue ?? 0);
    const max = rawMode === "percent" ? 50 : 365;
    if (!Number.isFinite(allowanceValue) || allowanceValue < 0 || allowanceValue > max) {
      return {
        error:
          rawMode === "percent"
            ? "Skips have to be between 0% and 50%."
            : "Skips have to be between 0 and 365.",
      };
    }
    allowanceValue = Math.round(allowanceValue);
  } else if (rawMode !== "none") {
    return { error: "Pick how skips are counted." };
  }

  const rawInARow = text(input.maxMissesInRow);
  let maxMissesInRow: number | null = null;
  if (rawInARow !== "") {
    maxMissesInRow = Number(rawInARow);
    if (!Number.isInteger(maxMissesInRow) || maxMissesInRow < 1 || maxMissesInRow > 10) {
      return { error: "Pick a valid back-to-back rule." };
    }
  }

  const startDate = resolveStartDate(startWhen, today);
  const endDate = addDays(startDate, duration - 1);

  // Guard the combination the individual fields can't catch: e.g. "once a
  // month" over a single week never comes round to a first check-in.
  if (schedulePeriods({ cadence, cadenceWeekday, startDate, endDate, today }).length === 0) {
    return {
      error:
        "That window is too short for a single check-in. Make it longer, or check in more often.",
    };
  }

  return {
    row: {
      title,
      cadence,
      cadence_weekday: cadenceWeekday,
      daily_target: dailyTarget,
      total_target: totalTarget,
      target_unit: mode !== "tick" && targetUnit ? targetUnit : null,
      start_date: startDate,
      end_date: endDate,
      allowance_mode: allowanceMode,
      allowance_value: allowanceValue,
      max_misses_in_row: maxMissesInRow,
      stake_text: stakeText,
    },
  };
}
