import { useState } from 'react';

import { Button, Field, Notice, Screen, T } from '@/components/ui';
import { authRedirect, supabase } from '@/lib/supabase';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    const { error: failed } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: authRedirect('/account/password'),
    });
    setBusy(false);
    setError(failed?.message ?? null);
    setSent(!failed);
  }

  return (
    <Screen>
      <T variant="title">Reset your password</T>
      {sent ? (
        <T color="mutedForeground">
          If {email.trim()} has an account, a link is on its way. Open it on this phone.
        </T>
      ) : (
        <>
          <Field
            label="Email"
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            value={email}
            onChangeText={setEmail}
          />
          {error && <Notice tone="error">{error}</Notice>}
          <Button title="Email me a link" onPress={submit} busy={busy} disabled={!email.includes('@')} />
        </>
      )}
    </Screen>
  );
}
