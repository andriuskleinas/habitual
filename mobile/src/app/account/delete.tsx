import { useState } from 'react';

import { DELETE_CONFIRMATION } from '@shared/profile';
import { Button, Field, Notice, Screen, T } from '@/components/ui';
import { deleteAccount } from '@/lib/session';

export default function DeleteAccountScreen() {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setBusy(true);
    // On success the sign-in guard swaps this screen for the welcome one.
    const failed = await deleteAccount();
    if (failed) {
      setError(failed);
      setBusy(false);
    }
  }

  return (
    <Screen>
      <T variant="title">Leave, and take everything with you</T>
      <T color="mutedForeground">
        This removes your profile, challenges, check-ins and every reaction you sent, right away. Buddies lose
        access to your challenges. It can’t be undone.
      </T>
      <Field
        label={`Type ${DELETE_CONFIRMATION} to confirm`}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        value={typed}
        onChangeText={setTyped}
      />
      {error && <Notice tone="error">{error}</Notice>}
      <Button
        title="Delete my account"
        variant="destructive"
        onPress={remove}
        busy={busy}
        disabled={typed.trim().toUpperCase() !== DELETE_CONFIRMATION}
      />
    </Screen>
  );
}
