import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import {
  evaluateChallenge,
  todayISO,
  type AllowanceMode,
  type ChallengeRules,
} from '@shared/challenges';
import {
  classify,
  drain,
  enqueue,
  withQueued,
  type QueuedCheckIn,
  type SendResult,
} from './check-in-queue';
import { supabase } from './supabase';

/* ------------------------------------------------------------------ types -- */

export type CheckIn = { date: string; value: number; note: string | null };

export type Challenge = {
  id: string;
  title: string;
  cadence: string;
  cadence_weekday: number | null;
  daily_target: number;
  total_target: number | null;
  target_unit: string | null;
  start_date: string;
  end_date: string | null;
  allowance_mode: string | null;
  allowance_value: number | null;
  max_misses_in_row: number | null;
  stake_text: string | null;
  check_ins: CheckIn[];
};

export type Reaction = {
  id: string;
  type: string;
  message: string | null;
  from_name: string | null;
  is_mine: boolean;
  created_at: string;
};

/** What `challenge_by_invite` returns. */
export type InviteView = Challenge & {
  allowance_mode: AllowanceMode | null;
  owner_name: string | null;
  viewer_is_owner: boolean | null;
  viewer_is_buddy: boolean | null;
  reactions: Reaction[];
};

export const UUID_RE = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function rulesOf(c: Challenge): ChallengeRules {
  return {
    cadence: c.cadence,
    cadenceWeekday: c.cadence_weekday,
    startDate: c.start_date,
    endDate: c.end_date,
    allowanceMode: c.allowance_mode,
    allowanceValue: c.allowance_value,
    maxMissesInRow: c.max_misses_in_row,
    dailyTarget: c.daily_target,
    totalTarget: c.total_target,
  };
}

export const evaluate = (c: Challenge, today = todayISO()) =>
  evaluateChallenge(rulesOf(c), c.check_ins, today);

/* ---------------------------------------------------------------- queries -- */

const COLUMNS =
  'id, title, cadence, cadence_weekday, daily_target, total_target, target_unit, start_date, end_date, allowance_mode, allowance_value, max_misses_in_row, stake_text, check_ins(date, value, note)';

export async function fetchMine(userId: string): Promise<Challenge[]> {
  const { data, error } = await supabase
    .from('challenges')
    .select(COLUMNS)
    .eq('owner_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function fetchInvite(token: string): Promise<InviteView | null> {
  if (!UUID_RE.test(token)) return null;
  const { data, error } = await supabase.rpc('challenge_by_invite', { p_token: token });
  if (error) throw error;
  return data as unknown as InviteView | null;
}

/** Challenges you're a buddy on, each with the token that opens it. */
export async function fetchWatching(userId: string) {
  const { data, error } = await supabase
    .from('buddies')
    .select('invite_token')
    .eq('buddy_user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  const views = await Promise.all(
    data.map(async ({ invite_token }) => ({
      token: invite_token,
      view: await fetchInvite(invite_token),
    })),
  );
  return views.filter((v): v is { token: string; view: InviteView } => v.view !== null);
}

export async function fetchDetail(id: string) {
  const [challenge, reactions, invite] = await Promise.all([
    supabase.from('challenges').select(COLUMNS).eq('id', id).maybeSingle(),
    supabase.rpc('reactions_for_challenge', { p_challenge_id: id }),
    supabase
      .from('buddies')
      .select('invite_token')
      .eq('challenge_id', id)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle(),
  ]);
  const error = challenge.error ?? reactions.error ?? invite.error;
  if (error) throw error;
  if (!challenge.data) return null;
  return {
    challenge: challenge.data as Challenge,
    reactions: (reactions.data as unknown as Reaction[] | null) ?? [],
    token: invite.data?.invite_token ?? null,
  };
}

/** A challenge from the saved Today list, so it opens and logs offline unvisited. */
export async function savedDetail(userId: string, id: string) {
  const challenge = (await readJSON<Challenge[]>(`mine:${userId}`))?.find((c) => c.id === id);
  return challenge ? { challenge, reactions: [] as Reaction[], token: null } : null;
}

/* ------------------------------------------------------------------ cache -- */

const PREFIX = 'habitual:';
const QUEUE_KEY = `${PREFIX}queue`;

export async function readJSON<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function writeJSON(key: string, value: unknown) {
  try {
    await AsyncStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // A full disk only costs the offline copy.
  }
}

/** Everything this app stored outside the keychain. */
export async function clearLocalData() {
  const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIX));
  await AsyncStorage.multiRemove(keys);
}

/**
 * Load on focus and whenever the app comes back to the front, showing the last
 * saved copy straight away. `stale` means what's on screen is that copy because
 * the network failed. `fallback` supplies a first copy when none was saved.
 */
export function useData<T>(
  key: string,
  load: () => Promise<T>,
  fallback?: () => Promise<T | null>,
) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [stale, setStale] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loads, setLoads] = useState(0);
  const loader = useRef(load);
  const backup = useRef(fallback);
  const fresh = useRef(false);

  useEffect(() => {
    loader.current = load;
    backup.current = fallback;
  });

  useEffect(() => {
    let live = true;
    fresh.current = false;
    (async () => (await readJSON<T>(key)) ?? (await backup.current?.()) ?? null)().then((saved) => {
      if (live && saved !== null && !fresh.current) setData(saved);
    });
    return () => {
      live = false;
    };
  }, [key]);

  const reload = useCallback(async () => {
    try {
      const next = await loader.current();
      fresh.current = true;
      setData(next);
      setStale(false);
      await writeJSON(key, next);
    } catch {
      setStale(true);
    }
    setLoads((n) => n + 1);
  }, [key]);

  useFocusEffect(
    useCallback(() => {
      reload();
      const sub = AppState.addEventListener('change', (s) => {
        if (s === 'active') reload();
      });
      return () => sub.remove();
    }, [reload]),
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }, [reload]);

  /** `loads` counts attempts, so callers can react to one that changed nothing. */
  return { data, stale, loads, refreshing, refresh, reload };
}

/* -------------------------------------------------------------- check-ins -- */

const readQueue = async () => (await readJSON<QueuedCheckIn[]>('queue')) ?? [];

async function insertCheckIn(item: QueuedCheckIn): Promise<SendResult> {
  const res = await supabase.from('check_ins').insert({
    challenge_id: item.challengeId,
    user_id: item.userId,
    date: item.date,
    value: item.value,
    note: item.note,
  });
  return classify(res);
}

export type LogResult = SendResult;

/** Log today. Without a connection it's kept and sent later. */
export async function logCheckIn(item: QueuedCheckIn): Promise<LogResult> {
  const result = await insertCheckIn(item);
  if (result === 'offline') await writeJSON('queue', enqueue(await readQueue(), item));
  return result;
}

let flushing: Promise<number> | null = null;

/**
 * Send queued check-ins. Returns how many the server refused, which happens
 * when a day closed before the phone got back online.
 */
export function flushQueue(userId: string): Promise<number> {
  flushing ??= (async () => {
    const queue = (await readQueue()).filter((q) => q.userId === userId);
    if (queue.length === 0) return 0;
    const { done, rejected } = await drain(queue, insertCheckIn);
    // Re-read: another check-in may have been queued while these were sending.
    const left = (await readQueue()).filter(
      (q) => !done.some((d) => d.challengeId === q.challengeId && d.date === q.date),
    );
    if (left.length === 0) await AsyncStorage.removeItem(QUEUE_KEY);
    else await writeJSON('queue', left);
    return rejected.length;
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

/**
 * Challenges with anything still waiting to send already counted. Re-reads the
 * queue when the screen comes back and after every load attempt, failed or not.
 */
export function useQueued(challenges: Challenge[] | undefined, loads: number) {
  const [queue, setQueue] = useState<QueuedCheckIn[]>([]);
  useEffect(() => {
    readQueue().then(setQueue);
  }, [loads]);
  useFocusEffect(
    useCallback(() => {
      readQueue().then(setQueue);
    }, []),
  );
  return useMemo(
    () => ({
      challenges: challenges && withQueued(challenges, queue),
      waiting: queue.length,
    }),
    [challenges, queue],
  );
}
