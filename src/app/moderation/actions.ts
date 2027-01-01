"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { UUID_RE } from "@/lib/invite";
import { isReportReason, type ModerationTarget } from "@/lib/moderation";

export type ModerationResult = { ok?: boolean; error?: string };

const ERRORS: Record<string, string> = {
  unauthenticated: "Sign in first.",
  not_found: "That's no longer available.",
  self: "That's your own.",
};

/** Ids arrive from the client; anything that isn't a uuid would make the RPC throw. */
function ids(target: ModerationTarget) {
  const clean = (v?: string) => (v && UUID_RE.test(v) ? v : undefined);
  return {
    p_reaction_id: clean(target.reactionId),
    p_challenge_id: clean(target.challengeId),
    p_token: clean(target.token),
  };
}

export async function reportContent(
  target: ModerationTarget,
  reason: string,
  details: string,
): Promise<ModerationResult> {
  if (!isReportReason(reason)) return { error: "Pick a reason." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("report_content", {
    ...ids(target),
    p_reason: reason,
    p_details: details.trim().slice(0, 1000),
  });
  if (error) return { error: error.message };
  if (data !== "reported") return { error: ERRORS[data] ?? "Couldn't send that." };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function blockAuthor(
  target: ModerationTarget,
): Promise<ModerationResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("block_author", ids(target));
  if (error) return { error: error.message };
  if (data !== "blocked") return { error: ERRORS[data] ?? "Couldn't block them." };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function unblockUser(formData: FormData): Promise<void> {
  const id = String(formData.get("user_id") ?? "");
  if (!UUID_RE.test(id)) return;
  const supabase = await createClient();
  await supabase.rpc("unblock_user", { p_user_id: id });
  revalidatePath("/account");
}
