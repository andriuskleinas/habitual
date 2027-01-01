import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classify, drain, enqueue, withQueued, type QueuedCheckIn } from './check-in-queue.ts';
import { planReminders, type Remindable } from './reminder-plan.ts';

const item = (over: Partial<QueuedCheckIn> = {}): QueuedCheckIn => ({
  challengeId: 'a', userId: 'u', date: '2026-10-07', value: 1, note: null, ...over,
});

test('the queue keeps one check-in per challenge per day', () => {
  const q = enqueue(enqueue([item()], item({ value: 9 })), item({ date: '2026-10-08' }));
  assert.deepEqual(q.map((i) => [i.date, i.value]), [['2026-10-07', 1], ['2026-10-08', 1]]);
});

test('responses are sorted into sent, retry and give up', () => {
  assert.equal(classify({ status: 201, error: null }), 'sent');
  assert.equal(classify({ status: 409, error: { code: '23505' } }), 'sent');
  assert.equal(classify({ status: 0, error: { code: '' } }), 'offline');
  assert.equal(classify({ status: 401, error: { code: 'PGRST301' } }), 'offline');
  assert.equal(classify({ status: 503, error: {} }), 'offline');
  assert.equal(classify({ status: 403, error: { code: '42501' } }), 'rejected');
});

test('draining stops at the first dead connection and keeps the rest', async () => {
  const q = [item(), item({ challengeId: 'b' }), item({ challengeId: 'c' }), item({ challengeId: 'd' })];
  const replies = ['sent', 'rejected', 'offline'] as const;
  let i = 0;
  const { done, rejected } = await drain(q, async () => replies[i++]);
  assert.deepEqual(done.map((d) => d.challengeId), ['a', 'b']);
  assert.deepEqual(rejected.map((d) => d.challengeId), ['b']);
  assert.equal(i, 3);
});

test('queued check-ins show up once', () => {
  const challenges = [{ id: 'a', check_ins: [{ date: '2026-10-07', value: 1, note: null }] }];
  assert.equal(withQueued(challenges, [item()])[0].check_ins.length, 1);
  assert.equal(withQueued(challenges, [item({ date: '2026-10-08' })])[0].check_ins.length, 2);
});

const daily = (over: Partial<Remindable> = {}): Remindable => ({
  title: 'Read',
  rules: { cadence: 'daily', startDate: '2026-10-01', endDate: '2026-10-09', allowanceMode: null },
  checkIns: [],
  ...over,
});
const now = new Date('2026-10-07T12:00:00Z');
// Same wall-clock minute as `now`, one minute on, in whatever zone this runs.
const soon = new Date(now.getTime() + 60_000);
const time = { hour: soon.getHours(), minute: soon.getMinutes() };

test('reminders cover each day left in the run', () => {
  const plan = planReminders([daily()], time, now);
  assert.deepEqual(plan.map((r) => r.at.toISOString().slice(0, 10)), ['2026-10-07', '2026-10-08', '2026-10-09']);
});

test('checking in cancels that day only', () => {
  const plan = planReminders([daily({ checkIns: [{ date: '2026-10-07' }] })], time, now);
  assert.deepEqual(plan.map((r) => r.at.toISOString().slice(0, 10)), ['2026-10-08', '2026-10-09']);
});

test('a strict challenge still gets reminders after today', () => {
  const rules = { ...daily().rules, startDate: '2026-10-07', allowanceMode: 'count', allowanceValue: 0 };
  assert.equal(planReminders([daily({ rules })], time, now).length, 3);
});

test('a lost challenge stays quiet, and a time already past waits for tomorrow', () => {
  const lost = { ...daily().rules, allowanceMode: 'count', allowanceValue: 0 };
  assert.equal(planReminders([daily({ rules: lost })], time, now).length, 0);
  const past = { hour: now.getHours(), minute: now.getMinutes() };
  assert.equal(planReminders([daily()], past, now)[0].at.toISOString().slice(0, 10), '2026-10-08');
});

test('several due challenges share one reminder', () => {
  const plan = planReminders([daily(), daily({ title: 'Run' })], time, now);
  assert.equal(plan[0].body, '2 challenges still to log, starting with Read.');
});
