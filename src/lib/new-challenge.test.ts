import assert from "node:assert/strict";
import { test } from "node:test";
import { buildChallenge, type NewChallengeInput } from "./new-challenge.ts";

const TODAY = "2026-10-07"; // a Wednesday
const ok: NewChallengeInput = { title: " Read ", stakeText: "Lunch", duration: 7 };
const build = (over: NewChallengeInput = {}) => buildChallenge({ ...ok, ...over }, TODAY);

test("a minimal form becomes a tidy row", () => {
  const { row } = build({ allowanceValue: "2" });
  assert.equal(row?.title, "Read");
  assert.equal(row?.start_date, "2026-10-07");
  assert.equal(row?.end_date, "2026-10-13");
  assert.deepEqual([row?.allowance_mode, row?.allowance_value], ["count", 2]);
  assert.deepEqual([row?.daily_target, row?.total_target, row?.target_unit], [1, null, null]);
});

test("a weekday and a unit are dropped where they don't apply", () => {
  const { row } = build({ cadenceWeekday: 3, targetUnit: "pages" });
  assert.equal(row?.cadence_weekday, null);
  assert.equal(row?.target_unit, null);
  assert.equal(build({ cadence: "weekly_on", cadenceWeekday: 3 }).row?.cadence_weekday, 3);
});

test("no skip limit is stored as nulls", () => {
  const { row } = build({ allowanceMode: "none", allowanceValue: 9 });
  assert.deepEqual([row?.allowance_mode, row?.allowance_value], [null, null]);
});

test("bad input is explained rather than stored", () => {
  for (const bad of [
    { title: "ab" },
    { title: "x".repeat(81) },
    { stakeText: "" },
    { cadence: "hourly" },
    { duration: 8 },
    { goalMode: "each", dailyTarget: "abc" },
    { goalMode: "total", totalTarget: 0 },
    { allowanceMode: "percent", allowanceValue: 51 },
    { maxMissesInRow: "1.5" },
    { cadence: "monthly", duration: 7 },
  ] satisfies NewChallengeInput[]) {
    assert.ok(build(bad).error, JSON.stringify(bad));
  }
});
