import { router } from 'expo-router';
import { useState } from 'react';

import { checkPassword, MIN_PASSWORD_LENGTH } from '@shared/auth';
import { Button, Field, Notice, Screen } from '@/components/ui';
import { supabase } from '@/lib/supabase';

export default function PasswordScreen() {
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    const { data, error: failed } = await supabase.auth.updateUser({ password });
    if (data.user) {
      // Auth can't say whether a password was ever chosen, so we record it.
      await supabase
        .from('users')
        .update({ password_set_at: new Date().toISOString() })
        .eq('id', data.user.id);
    }
    setBusy(false);
    if (failed) setError(failed.message);
    // Opened from a reset email there's nothing behind this screen.
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  const field = (label: string, value: string, onChangeText: (v: string) => void, hint?: string) => (
    <Field
      label={label}
      hint={hint}
      secureTextEntry
      autoCapitalize="none"
      autoComplete="new-password"
      textContentType="newPassword"
      value={value}
      onChangeText={onChangeText}
    />
  );

  return (
    <Screen>
      {field('New password', password, setPassword, `At least ${MIN_PASSWORD_LENGTH} characters.`)}
      {field('Type it again', again, setAgain)}
      {again.length > 0 && again !== password && <Notice>Those two don’t match yet.</Notice>}
      {error && <Notice tone="error">{error}</Notice>}
      <Button
        title="Save password"
        onPress={save}
        busy={busy}
        disabled={!checkPassword(password).valid || again !== password}
      />
    </Screen>
  );
}
