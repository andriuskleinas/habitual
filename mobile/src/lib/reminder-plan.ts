import { evaluateChallenge, type ChallengeRules, type CheckInLike } from '../../../src/lib/challenges.ts';

/** Two weeks ahead. iOS keeps at most 64 scheduled notifications per app. */
export const REMINDER_DAYS = 14;

export type Remindable = { title: string; rules: ChallengeRules; checkIns: CheckInLike[] };
export type Reminder = { at: Date; body: string };

/**
 * One reminder a day, only on days something is still due, naming what it is.
 * Planned on the phone each time the data changes, so checking in cancels that
 * day's reminder.
 */
export function planReminders(
  challenges: Remindable[],
  time: { hour: number; minute: number },
  now: Date = new Date(),
): Reminder[] {
  const plan: Reminder[] = [];
  for (let i = 0; i < REMINDER_DAYS; i++) {
    const at = new Date(now);
    at.setDate(at.getDate() + i);
    at.setHours(time.hour, time.minute, 0, 0);
    if (at <= now) continue;

    // Habitual's days are UTC, so ask about the UTC day it'll be at that moment.
    const day = at.toISOString().slice(0, 10);
    const due = challenges.filter((c) => {
      const ev = evaluateChallenge(c.rules, c.checkIns, day);
      // Tomorrow's view counts an empty today as a miss. That's a guess, so a
      // run that only fails in the forecast still gets its reminder.
      const today = evaluateChallenge(c.rules, c.checkIns, now.toISOString().slice(0, 10));
      return ev.dueNow && today.status !== 'failed' && today.status !== 'won';
    });
    if (due.length === 0) continue;
    plan.push({
      at,
      body:
        due.length === 1
          ? `${due[0].title}: not logged yet.`
          : `${due.length} challenges still to log, starting with ${due[0].title}.`,
    });
  }
  return plan;
}
