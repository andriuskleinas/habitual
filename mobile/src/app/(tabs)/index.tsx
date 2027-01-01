import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import { ChallengeCard } from '@/components/challenge-card';
import { Button, Card, Loading, Notice, Screen, Section, T } from '@/components/ui';
import { checkIn, dayEnds, sendWaiting } from '@/lib/check-in';
import { evaluate, fetchMine, useData, useQueued, type Challenge } from '@/lib/data';
import { syncReminders } from '@/lib/notifications';
import { useUserId } from '@/lib/session';

export default function TodayScreen() {
  const userId = useUserId();
  const { data, stale, loads, refreshing, refresh, reload } = useData(`mine:${userId}`, async () => {
    await sendWaiting(userId);
    return fetchMine(userId);
  });
  const { challenges, waiting } = useQueued(data, loads);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (challenges) syncReminders(challenges).catch(() => {});
  }, [challenges]);

  if (!challenges) {
    if (!stale) return <Loading />;
    return (
      <Screen topInset aside={null} onRefresh={refresh} refreshing={refreshing}>
        <T variant="display">Today</T>
        <Notice>Can’t reach Habitual. Check your connection, then pull down to retry.</Notice>
      </Screen>
    );
  }

  const scored = challenges.map((challenge) => ({ challenge, ev: evaluate(challenge) }));
  const due = scored.filter((s) => s.ev.status === 'active' && s.ev.dueNow);
  const rest = scored.filter((s) => (s.ev.status === 'active' && !s.ev.dueNow) || s.ev.status === 'upcoming');
  const over = scored.filter((s) => s.ev.status === 'won' || s.ev.status === 'failed');

  async function tick(challenge: Challenge) {
    setBusy(challenge.id);
    setError(await checkIn(challenge.id, userId, 1, ''));
    await reload();
    setBusy(null);
  }

  const card = ({ challenge, ev }: (typeof scored)[number], isDue = false) => (
    <ChallengeCard
      key={challenge.id}
      challenge={challenge}
      href={{ pathname: '/challenge/[id]', params: { id: challenge.id } }}
      action={
        isDue ? (
          ev.mode === 'tick' ? (
            <Button
              title="Mark today done"
              accessibilityLabel={`Mark ${challenge.title} done today`}
              busy={busy === challenge.id}
              disabled={busy !== null}
              onPress={() => tick(challenge)}
            />
          ) : (
            <Button
              title="Log today"
              accessibilityLabel={`Log ${challenge.title} today`}
              onPress={() => router.push({ pathname: '/challenge/[id]', params: { id: challenge.id } })}
            />
          )
        ) : undefined
      }
    />
  );

  return (
    <Screen
      topInset
      onRefresh={refresh}
      refreshing={refreshing}
      aside={
        rest.length + over.length > 0 && (
          <>
            {rest.length > 0 && <Section title="On track">{rest.map((s) => card(s))}</Section>}
            {over.length > 0 && <Section title="Finished">{over.map((s) => card(s))}</Section>}
          </>
        )
      }
    >
      <T variant="display">Today</T>
      {stale && <Notice>You’re offline. This is the last saved copy.</Notice>}
      {waiting > 0 && (
        <Notice>
          {waiting === 1 ? 'One check-in is' : `${waiting} check-ins are`} saved on this phone and will
          send when you’re back online. Get online before {dayEnds()} if you can.
        </Notice>
      )}
      {error && <Notice tone="error">{error}</Notice>}

      {challenges.length === 0 ? (
        <Card>
          <T variant="title">Start your first challenge</T>
          <T color="mutedForeground">
            Pick a habit, put something on the line, and send the link to a friend who’ll notice if you stop.
          </T>
        </Card>
      ) : due.length > 0 ? (
        <Section title="Still to log">
          <T variant="small" color="mutedForeground">The day ends at {dayEnds()} your time.</T>
          {due.map((s) => card(s, true))}
        </Section>
      ) : (
        <T color="mutedForeground">Nothing left to log.</T>
      )}

      <Button
        title="New challenge"
        variant={challenges.length === 0 ? 'default' : 'outline'}
        onPress={() => router.push('/new')}
      />
    </Screen>
  );
}
