"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/challenges";
import { buildChallenge } from "@/lib/new-challenge";

export type CreateChallengeState = { error?: string };

export async function createChallenge(
  _prev: CreateChallengeState,
  formData: FormData,
): Promise<CreateChallengeState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { row, error: invalid } = buildChallenge(
    {
      title: formData.get("title"),
      cadence: formData.get("cadence"),
      cadenceWeekday: formData.get("cadence_weekday"),
      goalMode: formData.get("goal_mode"),
      dailyTarget: formData.get("daily_target"),
      totalTarget: formData.get("total_target"),
      targetUnit: formData.get("target_unit"),
      startWhen: formData.get("start_when"),
      duration: formData.get("duration"),
      allowanceMode: formData.get("allowance_mode"),
      allowanceValue: formData.get("allowance_value"),
      maxMissesInRow: formData.get("max_misses_in_row"),
      stakeText: formData.get("stake_text"),
    },
    todayISO(),
  );
  if (!row) return { error: invalid };

  const { data, error } = await supabase
    .from("challenges")
    .insert({ owner_id: user.id, ...row })
    .select("id")
    .single();

  if (error || !data) {
    return { error: error?.message ?? "Couldn't create the challenge. Try again." };
  }

  // Every challenge ships with a shareable invite from birth: one pending
  // buddies row whose invite_token (auto-generated) is the sharable link.
  // A failure here shouldn't block the create — the detail page can heal a
  // missing invite later — so we don't surface the error.
  await supabase.from("buddies").insert({ challenge_id: data.id, status: "pending" });

  revalidatePath("/dashboard");
  redirect(`/challenges/${data.id}`);
}

export type LogCheckInState = {
  error?: string;
  ok?: boolean;
  /** Set when the day was already logged — the UI says so rather than erroring. */
  alreadyLogged?: boolean;
};

export async function logCheckIn(
  _prev: LogCheckInState,
  formData: FormData,
): Promise<LogCheckInState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const challengeId = String(formData.get("challenge_id") ?? "");
  const value = Number(formData.get("value") ?? 1);
  const note = String(formData.get("note") ?? "").trim();

  if (!challengeId) {
    return { error: "Missing challenge." };
  }
  if (!Number.isFinite(value) || value < 0 || value > 100000) {
    return { error: "Enter a valid amount." };
  }

  const date = todayISO();

  // Today counts once. A plain INSERT (not an upsert) leans on the existing
  // unique(challenge_id, date) constraint, so a double submit — or two tabs
  // racing — is rejected by the database rather than quietly rewriting a day
  // that's already in the books. That's the whole point of a streak: you don't
  // get to go back and edit it.
  const { error } = await supabase.from("check_ins").insert({
    challenge_id: challengeId,
    user_id: user.id,
    date,
    value: Math.round(value),
    note: note || null,
  });

  if (error) {
    if (error.code === "23505") {
      revalidatePath(`/challenges/${challengeId}`);
      return { alreadyLogged: true };
    }
    return { error: error.message };
  }

  revalidatePath(`/challenges/${challengeId}`);
  revalidatePath("/dashboard");
  return { ok: true };
}
