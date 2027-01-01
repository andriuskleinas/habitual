import { useState } from 'react';

import { Button, Card, Loading, Notice, Screen, T } from '@/components/ui';
import { useData } from '@/lib/data';
import { useUserId } from '@/lib/session';
import { supabase } from '@/lib/supabase';

export default function BlockedScreen() {
  const userId = useUserId();
  const { data, stale, reload } = useData(`blocks:${userId}`, async () => {
    const res = await supabase.rpc('my_blocks');
    if (res.error) throw res.error;
    return res.data;
  });
  const [error, setError] = useState(false);

  async function unblock(id: string) {
    const res = await supabase.rpc('unblock_user', { p_user_id: id });
    setError(!!res.error);
    await reload();
  }

  if (!data && !stale) return <Loading />;
  return (
    <Screen>
      <T color="mutedForeground">
        They can’t see your challenges or react to them, and you don’t see theirs. Unblocking doesn’t make you
        buddies again.
      </T>
      {(stale || error) && <Notice tone="error">Can’t reach Habitual. Try again.</Notice>}
      {data?.length === 0 && <T>You haven’t blocked anyone.</T>}
      {data?.map((b) => (
        <Card key={b.user_id}>
          <T variant="strong">{b.name}</T>
          <Button
            title="Unblock"
            accessibilityLabel={`Unblock ${b.name}`}
            variant="outline"
            onPress={() => unblock(b.user_id)}
          />
        </Card>
      ))}
    </Screen>
  );
}
