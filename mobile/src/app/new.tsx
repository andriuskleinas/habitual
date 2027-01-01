import { router } from 'expo-router';
import { useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  CADENCES,
  cadenceNeedsWeekday,
  describeAllowance,
  DURATIONS,
  formatDay,
  resolveSkipsAllowed,
  schedulePeriods,
  START_OPTIONS,
  todayISO,
  WEEKDAYS,
} from '@shared/challenges';
import { buildChallenge, STAKE_MAX, TITLE_MAX, UNIT_MAX } from '@shared/new-challenge';
import { Button, Choices, Field, Notice, Screen, T } from '@/components/ui';
import { useUserId } from '@/lib/session';
import { supabase } from '@/lib/supabase';

const GOALS = [
  { value: 'tick', label: 'Tick it off' },
  { value: 'each', label: 'A number each time' },
  { value: 'total', label: 'Running total' },
] as const;
const SKIPS = [
  { value: 0, label: 'None' },
  { value: 1, label: '1' },
  { value: 3, label: '3' },
  { value: 5, label: '5' },
  { value: -1, label: 'No limit' },
] as const;
const IN_A_ROW = [
  { value: '', label: 'No rule' },
  { value: '1', label: 'Never twice' },
  { value: '2', label: 'Never 3 times' },
] as const;
const durations = DURATIONS.map((d) => ({ value: d.days as number, label: d.label }));

/** A sheet can float clear of the phone's edges, so it measures its own insets. */
export default function NewChallengeScreen() {
  return (
    <SafeAreaProvider>
      <NewChallengeForm />
    </SafeAreaProvider>
  );
}

function NewChallengeForm() {
  const userId = useUserId();
  const [title, setTitle] = useState('');
  const [stake, setStake] = useState('');
  const [cadence, setCadence] = useState<string>('daily');
  const [weekday, setWeekday] = useState<number>(1);
  const [start, setStart] = useState<string>('today');
  const [duration, setDuration] = useState(28);
  const [goal, setGoal] = useState<(typeof GOALS)[number]['value']>('tick');
  const [target, setTarget] = useState('');
  const [unit, setUnit] = useState('');
  const [skips, setSkips] = useState<number>(3);
  const [inARow, setInARow] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const build = (over: { title?: string; stakeText?: string } = {}) =>
    buildChallenge(
      {
        title,
        stakeText: stake,
        cadence,
        cadenceWeekday: weekday,
        startWhen: start,
        duration,
        goalMode: goal,
        dailyTarget: target,
        totalTarget: target,
        targetUnit: unit,
        allowanceMode: skips < 0 ? 'none' : 'count',
        allowanceValue: Math.max(0, skips),
        maxMissesInRow: inARow,
        ...over,
      },
      todayISO(),
    );

  // The plan doesn't depend on the words, so show it before they're written.
  const plan = build({ title: 'Plan', stakeText: 'Plan' }).row;
  const count = plan
    ? schedulePeriods({
        cadence: plan.cadence,
        cadenceWeekday: plan.cadence_weekday,
        startDate: plan.start_date,
        endDate: plan.end_date,
      }).length
    : 0;

  async function create() {
    const { row, error: invalid } = build();
    if (!row) {
      setError(invalid);
      return;
    }
    setBusy(true);
    setError(null);
    const { data, error: failed } = await supabase
      .from('challenges')
      .insert({ owner_id: userId, ...row })
      .select('id')
      .single();
    if (failed) {
      setBusy(false);
      setError(
        failed.code === '23514' ? failed.message : 'Couldn’t create it. Check your connection and try again.',
      );
      return;
    }
    // Every challenge is born with an invite link.
    await supabase.from('buddies').insert({ challenge_id: data.id, status: 'pending' });
    setBusy(false);
    router.dismissTo('/');
    router.push({ pathname: '/challenge/[id]', params: { id: data.id } });
  }

  return (
    <Screen>
      <Field
        label="What is your challenge?"
        placeholder="Read 20 pages"
        maxLength={TITLE_MAX}
        value={title}
        onChangeText={setTitle}
      />
      <Field
        label="What’s on the line?"
        placeholder="I buy the next dinner"
        hint="A promise between friends. Habitual doesn’t handle money."
        maxLength={STAKE_MAX}
        multiline
        value={stake}
        onChangeText={setStake}
      />
      <Choices label="How often" options={CADENCES} value={cadence} onChange={setCadence} />
      {cadenceNeedsWeekday(cadence) && (
        <Choices label="Which day" options={WEEKDAYS} value={weekday} onChange={setWeekday} />
      )}
      <Choices label="Starting" options={START_OPTIONS} value={start} onChange={setStart} />
      <Choices label="For how long" options={durations} value={duration} onChange={setDuration} />
      <Choices
        label="How you’ll measure it"
        options={GOALS}
        value={goal}
        onChange={(g) => {
          setGoal(g);
          // A running total forgives single days, so a skip limit contradicts it.
          if (g === 'total') setSkips(-1);
        }}
      />
      {goal !== 'tick' && (
        <>
          <Field
            label={goal === 'total' ? 'Total to reach' : 'How many each time'}
            placeholder={goal === 'total' ? '1000' : '20'}
            keyboardType="number-pad"
            value={target}
            onChangeText={setTarget}
          />
          <Field label="Unit" placeholder="pages" maxLength={UNIT_MAX} value={unit} onChangeText={setUnit} />
        </>
      )}
      <Choices label="Skips allowed" options={SKIPS} value={skips} onChange={setSkips} />
      <Choices label="Missing in a row" options={IN_A_ROW} value={inARow} onChange={setInARow} />

      {plan && (
        <Notice>
          {`${count} check-in${count === 1 ? '' : 's'}, ${formatDay(plan.start_date)} to ${formatDay(plan.end_date)}. `}
          {describeAllowance({
            skipsAllowed: resolveSkipsAllowed(plan.allowance_mode, plan.allowance_value, count),
            maxMissesInRow: plan.max_misses_in_row,
            cadence: plan.cadence,
          })}
        </Notice>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      <Button title="Create challenge" onPress={create} busy={busy} />
      <T variant="small" color="mutedForeground">
        Anyone you send the link to can see the title, stake and check-ins.
      </T>
    </Screen>
  );
}
