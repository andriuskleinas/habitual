import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { cadenceLabel, formatDay, periodNoun } from '@shared/challenges';
import { Chain } from '@/components/progress';
import { Card, T } from '@/components/ui';
import { evaluate, type Challenge } from '@/lib/data';

const DAY_DONE = 'Logged today';

export function statusLine(challenge: Challenge): string {
  const ev = evaluate(challenge);
  const noun = periodNoun(challenge.cadence);
  switch (ev.status) {
    case 'failed':
      return 'Lost';
    case 'won':
      return 'Finished';
    case 'upcoming':
      return `Starts ${formatDay(challenge.start_date, { weekday: true })}`;
    default:
      if (ev.dueNow) return noun.one === 'day' ? 'Due today' : `Due this ${noun.one}`;
      return ev.coversToday && noun.one === 'day' ? DAY_DONE : 'Nothing due';
  }
}

export function ChallengeCard({
  challenge,
  owner,
  href,
  action,
}: {
  challenge: Challenge;
  owner?: string;
  href: { pathname: '/challenge/[id]'; params: { id: string } } | { pathname: '/i/[token]'; params: { token: string } };
  action?: React.ReactNode;
}) {
  const ev = evaluate(challenge);
  const noun = periodNoun(challenge.cadence);
  const status = statusLine(challenge);
  const streak = `${ev.streak} ${ev.streak === 1 ? noun.one : noun.many}`;
  return (
    <Card>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${owner ? `${owner}: ` : ''}${challenge.title}. ${status}. Streak ${streak}.`}
        onPress={() => router.push(href)}
        style={({ pressed }) => ({ gap: 12, opacity: pressed ? 0.7 : 1 })}
      >
        <View style={{ gap: 2 }}>
          {owner ? <T variant="small" color="mutedForeground">{owner}</T> : null}
          <T variant="heading" accessibilityRole="text">{challenge.title}</T>
          <T variant="small" color="mutedForeground">
            {cadenceLabel(challenge.cadence, challenge.cadence_weekday)} · {status}
          </T>
        </View>
        <Chain challenge={challenge} recent={14} />
        <T variant="small" color={ev.streak > 0 ? 'successInk' : 'mutedForeground'}>
          {streak} in a row
        </T>
      </Pressable>
      {action}
    </Card>
  );
}
