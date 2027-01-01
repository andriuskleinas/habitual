import type { ModerationTarget, ReportReason } from '@shared/moderation';
import { supabase } from './supabase';

const ids = (t: ModerationTarget) => ({
  p_reaction_id: t.reactionId,
  p_challenge_id: t.challengeId,
  p_token: t.token,
});

const FAILED = 'That didn’t go through. Check your connection and try again.';

/** Each returns an error message, or null when it worked. */
export async function report(target: ModerationTarget, reason: ReportReason): Promise<string | null> {
  const { data, error } = await supabase.rpc('report_content', { ...ids(target), p_reason: reason });
  return error || data !== 'reported' ? FAILED : null;
}

export async function block(target: ModerationTarget): Promise<string | null> {
  const { data, error } = await supabase.rpc('block_author', ids(target));
  return error || data !== 'blocked' ? FAILED : null;
}
