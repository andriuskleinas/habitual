/**
 * Check-ins made without a connection. Pure functions over a plain array, so
 * the rules are testable without a phone; `data.ts` does the storing.
 */
export type QueuedCheckIn = {
  challengeId: string;
  userId: string;
  /** UTC day it was tapped on, not the day it gets sent. */
  date: string;
  value: number;
  note: string | null;
};

/** One per challenge per day, like the database: the first tap wins. */
export function enqueue(queue: QueuedCheckIn[], item: QueuedCheckIn): QueuedCheckIn[] {
  const dup = queue.some((q) => q.challengeId === item.challengeId && q.date === item.date);
  return dup ? queue : [...queue, item];
}

export type SendResult = 'sent' | 'offline' | 'rejected';

/** What a Supabase insert outcome means for the queue. */
export function classify(res: { status: number; error: { code?: string } | null }): SendResult {
  if (!res.error) return 'sent';
  // Already logged, from here or the website: the day is in the books.
  if (res.error.code === '23505') return 'sent';
  // No response, an expired session or a server hiccup: worth trying again.
  if (res.status === 0 || res.status === 401 || res.status >= 500) return 'offline';
  return 'rejected';
}

/** Send everything in order; stop at the first sign of no connection. */
export async function drain(
  queue: QueuedCheckIn[],
  send: (item: QueuedCheckIn) => Promise<SendResult>,
): Promise<{ done: QueuedCheckIn[]; rejected: QueuedCheckIn[] }> {
  const done: QueuedCheckIn[] = [];
  const rejected: QueuedCheckIn[] = [];
  for (const item of queue) {
    const result = await send(item);
    if (result === 'offline') break;
    done.push(item);
    if (result === 'rejected') rejected.push(item);
  }
  return { done, rejected };
}

/** Show queued check-ins as if they'd landed. */
export function withQueued<T extends { id: string; check_ins: { date: string; value: number; note: string | null }[] }>(
  challenges: T[],
  queue: QueuedCheckIn[],
): T[] {
  if (queue.length === 0) return challenges;
  return challenges.map((c) => {
    const extra = queue.filter(
      (q) => q.challengeId === c.id && !c.check_ins.some((ci) => ci.date === q.date),
    );
    if (extra.length === 0) return c;
    return {
      ...c,
      check_ins: [...c.check_ins, ...extra.map(({ date, value, note }) => ({ date, value, note }))],
    };
  });
}
