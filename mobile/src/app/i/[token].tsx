import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { cadenceLabel, formatDay, periodNoun } from '@shared/challenges';
import { BUDDY_REACTIONS, type BuddyReaction } from '@shared/reactions';
import { Scoreboard, Stake } from '@/components/progress';
import { Moderation, Reactions } from '@/components/reactions';
import { Button, Card, Columns, Field, Loading, Notice, Screen, Section, T } from '@/components/ui';
import { evaluate, fetchInvite, useData } from '@/lib/data';
import { useSession } from '@/lib/session';
import { SITE_URL, supabase } from '@/lib/supabase';

/** A buddy's view. Opens from an invite link, signed in or not. */
export default function InviteScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const { session } = useSession();
  const signedIn = !!session;
  const { data, stale, refreshing, refresh, reload } = useData(
    `invite:${session?.user.id ?? 'anon'}:${token}`,
    async () => {
      const view = await fetchInvite(token);
      // Opening a link while signed in makes you a buddy, as on the website.
      if (view && signedIn && !view.viewer_is_owner && !view.viewer_is_buddy) {
        await supabase.rpc('claim_invite', { p_token: token });
      }
      return view;
    },
  );
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ text: string; ok: boolean } | null>(null);

  if (data === undefined) {
    if (!stale) return <Loading />;
    return (
      <Screen onRefresh={refresh} refreshing={refreshing}>
        <Notice>Can’t reach Habitual. Check your connection, then pull down to retry.</Notice>
      </Screen>
    );
  }
  if (data === null) {
    return (
      <Screen>
        <T variant="title">This link doesn’t work any more.</T>
        <T color="mutedForeground">Ask your friend for a new one.</T>
        <Button title="Go home" onPress={() => router.replace('/')} />
      </Screen>
    );
  }

  const owner = data.owner_name ?? 'Someone';
  const ev = evaluate(data);
  const noun = periodNoun(data.cadence);
  const headline =
    ev.status === 'failed'
      ? `${owner} blew it.${data.stake_text ? ' Time to collect.' : ''}`
      : ev.status === 'won'
        ? `${owner} finished the whole run.`
        : ev.status === 'upcoming'
          ? `Starts ${formatDay(data.start_date, { weekday: true })}.`
          : ev.dueNow
            ? `${owner} hasn’t logged ${noun.one === 'day' ? 'today' : `this ${noun.one}`} yet.`
            : `${owner} is on track.`;

  async function send(type: BuddyReaction) {
    const message = type === 'note' ? note.trim() : '';
    if (type === 'note' && !message) {
      setResult({ text: 'Write a note first.', ok: false });
      return;
    }
    setBusy(true);
    const { error } = await supabase.from('reactions').insert({
      challenge_id: data!.id,
      from_user_id: session!.user.id,
      type,
      message: message || null,
    });
    setBusy(false);
    if (error) {
      // 23514 is the wording filter, whose message is written for people.
      const text = error.code === '23514' ? error.message : 'That didn’t send. Try again.';
      setResult({ text, ok: false });
      return;
    }
    if (type === 'note') setNote('');
    setResult({ text: `Sent. ${owner} will see it.`, ok: true });
    reload();
  }

  return (
    <Screen
      onRefresh={refresh}
      refreshing={refreshing}
      aside={
        <>
          <Scoreboard challenge={data} ev={ev} />

          {data.reactions.length > 0 && (
            <Section title="Reactions">
              <Reactions reactions={data.reactions} token={token} canModerate={signedIn} onChange={reload} />
            </Section>
          )}

          {data.check_ins.some((ci) => ci.note) && (
            <Section title="Notes">
              {data.check_ins.filter((ci) => ci.note).slice(0, 10).map((ci) => (
                <T key={ci.date}>
                  {formatDay(ci.date, { weekday: true })}
                  <T color="mutedForeground">{'\n'}{ci.note}</T>
                </T>
              ))}
            </Section>
          )}

          {data.viewer_is_owner ? null : signedIn ? (
            <Moderation
              target={{ challengeId: data.id, token }}
              name={owner}
              subject="challenge"
              onChange={reload}
              onBlocked={() => router.replace('/')}
            />
          ) : (
            <Button title="Report a problem" variant="link" onPress={() => Linking.openURL(`${SITE_URL}/support`)} />
          )}
        </>
      }
    >
      <View style={{ gap: 8 }}>
        <T color="mutedForeground">{owner} asked you to keep them honest</T>
        <T variant="display">{data.title}</T>
        <T color="mutedForeground">
          {cadenceLabel(data.cadence, data.cadence_weekday)} · {formatDay(data.start_date)}
          {data.end_date ? ` – ${formatDay(data.end_date)}` : ''}
        </T>
      </View>
      {stale && <Notice>You’re offline. This is the last saved copy.</Notice>}
      <Stake text={data.stake_text} />

      <Card>
        <T variant="heading">{headline}</T>
        {data.viewer_is_owner ? (
          <Button
            title="Open my challenge"
            variant="outline"
            onPress={() => router.replace({ pathname: '/challenge/[id]', params: { id: data.id } })}
          />
        ) : signedIn ? (
          <>
            <Columns gap={10}>
              {BUDDY_REACTIONS.filter((r) => r.type !== 'note').map((r) => (
                <Button
                  key={r.type}
                  title={`${r.emoji} ${r.label}`}
                  accessibilityLabel={r.label}
                  variant={r.type === 'cheer' ? 'default' : 'outline'}
                  disabled={busy}
                  onPress={() => send(r.type)}
                />
              ))}
            </Columns>
            <Field
              label="Or leave a note"
              placeholder="Proud of you"
              maxLength={500}
              multiline
              value={note}
              onChangeText={setNote}
            />
            <Button title="Send note" variant="outline" disabled={busy} onPress={() => send('note')} />
          </>
        ) : (
          <>
            <T color="mutedForeground">Sign in to cheer, nudge or leave a note.</T>
            <Button
              title="Sign in to cheer"
              onPress={() => router.push({ pathname: '/sign-in', params: { next: `/i/${token}` } })}
            />
          </>
        )}
        {result && <Notice tone={result.ok ? 'success' : 'error'}>{result.text}</Notice>}
      </Card>
    </Screen>
  );
}
