import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Share } from 'react-native';

import { cadenceLabel, formatCount, formatDay, todayISO } from '@shared/challenges';
import { Scoreboard, Stake } from '@/components/progress';
import { confirm, Reactions } from '@/components/reactions';
import { statusLine } from '@/components/challenge-card';
import { Button, Card, Field, Loading, Notice, Screen, Section, T } from '@/components/ui';
import { checkIn, dayEnds, sendWaiting } from '@/lib/check-in';
import { evaluate, fetchDetail, savedDetail, useData, useQueued } from '@/lib/data';
import { useUserId } from '@/lib/session';
import { SITE_URL, supabase } from '@/lib/supabase';

export default function ChallengeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useUserId();
  const { data, stale, loads, refreshing, refresh, reload } = useData(
    `challenge:${id}`,
    async () => {
      await sendWaiting(userId);
      return fetchDetail(id);
    },
    () => savedDetail(userId, id),
  );
  const { challenges } = useQueued(data ? [data.challenge] : undefined, loads);
  const challenge = challenges?.[0];

  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (data === null) {
    return (
      <Screen>
        <Notice>This challenge isn’t available any more.</Notice>
        <Button title="Back to today" onPress={() => router.replace('/')} />
      </Screen>
    );
  }
  if (!data || !challenge) {
    if (!stale) return <Loading />;
    return (
      <Screen onRefresh={refresh} refreshing={refreshing}>
        <Notice>Can’t reach Habitual. Check your connection, then pull down to retry.</Notice>
      </Screen>
    );
  }

  const ev = evaluate(challenge);
  const today = challenge.check_ins.find((ci) => ci.date === todayISO());
  const suggested = ev.mode === 'total' ? (ev.perCheckInToFinish ?? 1) : challenge.daily_target;
  const unit = challenge.target_unit;
  const recent = [...challenge.check_ins].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10);

  async function submit() {
    const value = ev.mode === 'tick' ? 1 : Math.round(Number(amount.trim() || suggested));
    if (!Number.isFinite(value) || value < 0 || value > 100000) {
      setError('Enter a number between 0 and 100,000.');
      return;
    }
    setBusy(true);
    const problem = await checkIn(id, userId, value, note);
    setError(problem);
    if (!problem) {
      setAmount('');
      setNote('');
    }
    await reload();
    setBusy(false);
  }

  function invite() {
    const url = `${SITE_URL}/i/${data!.token}`;
    Share.share({ message: `Keep me accountable: ${challenge!.title}\n${url}` }).catch(() => {});
  }

  function remove() {
    confirm(
      'Delete this challenge?',
      'Its check-ins and reactions go too, and your buddies lose access. This can’t be undone.',
      'Delete',
      async () => {
        setBusy(true);
        const res = await supabase.from('challenges').delete().eq('id', id);
        setBusy(false);
        if (res.error) setError('Couldn’t delete it. Check your connection and try again.');
        else router.replace('/');
      },
    );
  }

  return (
    <Screen
      onRefresh={refresh}
      refreshing={refreshing}
      aside={
        <>
          <Scoreboard challenge={challenge} ev={ev} />

          {data.token && (
            <Card>
              <T variant="heading">Your buddy</T>
              <T color="mutedForeground">
                Anyone with this link can watch, with or without the app. They sign in only to cheer.
              </T>
              <Button title="Share invite link" onPress={invite} variant="outline" />
            </Card>
          )}

          {data.reactions.length > 0 && (
            <Section title="From your buddies">
              <Reactions reactions={data.reactions} canModerate onChange={reload} />
            </Section>
          )}

          {recent.length > 0 && (
            <Section title="Recent">
              {recent.map((ci) => (
                <T key={ci.date}>
                  {formatDay(ci.date, { weekday: true })}
                  <T color="successInk">{'  '}{ev.mode === 'tick' ? 'Kept' : formatCount(ci.value, unit)}</T>
                  {ci.note ? <T color="mutedForeground">{'\n'}{ci.note}</T> : null}
                </T>
              ))}
            </Section>
          )}

          <Button title="Delete challenge" variant="destructive" onPress={remove} disabled={busy} />
        </>
      }
    >
      <T variant="display">{challenge.title}</T>
      <T color="mutedForeground" style={{ marginTop: -16 }}>
        {cadenceLabel(challenge.cadence, challenge.cadence_weekday)} · {formatDay(challenge.start_date)}
        {challenge.end_date ? ` – ${formatDay(challenge.end_date)}` : ''} · {statusLine(challenge)}
      </T>
      {stale && <Notice>You’re offline. This is the last saved copy.</Notice>}
      <Stake text={challenge.stake_text} />

      {ev.status === 'won' && <Notice tone="success">You made it, inside the rules you set.</Notice>}
      {ev.status === 'failed' && (
        <Notice tone="error">Challenge lost. Time to pay up, then start a fresh one.</Notice>
      )}

      {ev.status === 'active' && (
        <Card>
          {today ? (
            <>
              <T variant="heading" color="successInk">Today’s in the books</T>
              {ev.mode !== 'tick' && <T>{formatCount(today.value, unit)}</T>}
              {today.note ? <T color="mutedForeground">{today.note}</T> : null}
            </>
          ) : (
            <>
              <T variant="heading">Log today</T>
              {ev.mode !== 'tick' && (
                <Field
                  label={`How much?${unit ? ` (${unit})` : ''}`}
                  hint={
                    ev.mode === 'total'
                      ? `${formatCount(suggested, unit)} keeps you on pace.`
                      : `Your target is ${formatCount(suggested, unit)}.`
                  }
                  keyboardType="number-pad"
                  placeholder={String(suggested)}
                  value={amount}
                  onChangeText={setAmount}
                />
              )}
              <Field
                label="Note (optional)"
                hint="Your buddies can read this."
                placeholder="How did it go?"
                maxLength={280}
                multiline
                value={note}
                onChangeText={setNote}
              />
              <Button title="Mark today done" onPress={submit} busy={busy} />
              <T variant="small" color="mutedForeground">
                One check-in a day, and it can’t be changed. The day ends at {dayEnds()} your time.
              </T>
            </>
          )}
        </Card>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </Screen>
  );
}
