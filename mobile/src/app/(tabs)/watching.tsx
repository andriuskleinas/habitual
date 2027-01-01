import { ChallengeCard } from '@/components/challenge-card';
import { Card, Loading, Notice, Screen, T } from '@/components/ui';
import { fetchWatching, useData } from '@/lib/data';
import { useUserId } from '@/lib/session';

export default function WatchingScreen() {
  const userId = useUserId();
  const { data, stale, refreshing, refresh } = useData(`watching:${userId}`, () => fetchWatching(userId));
  if (!data && !stale) return <Loading />;
  const cards = (data ?? []).map(({ token, view }) => (
    <ChallengeCard
      key={token}
      challenge={view}
      owner={view.owner_name ?? 'Someone'}
      href={{ pathname: '/i/[token]', params: { token } }}
    />
  ));
  const half = Math.ceil(cards.length / 2);
  return (
    <Screen
      topInset
      onRefresh={refresh}
      refreshing={refreshing}
      aside={cards.length > 1 && <>{cards.slice(half)}</>}
    >
      <T variant="display">Buddies</T>
      {stale && (
        <Notice>{data ? 'You’re offline. This is the last saved copy.' : 'Can’t reach Habitual. Pull down to retry.'}</Notice>
      )}
      {data?.length === 0 && (
        <Card>
          <T variant="title">Nobody to cheer yet</T>
          <T color="mutedForeground">
            When a friend sends you their Habitual link, open it on this phone and their challenge shows up here.
          </T>
        </Card>
      )}
      {cards.slice(0, half)}
    </Screen>
  );
}
