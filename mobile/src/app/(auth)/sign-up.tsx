import { router } from 'expo-router';
import { useState } from 'react';

import { checkPassword, isExistingAccount, MIN_PASSWORD_LENGTH } from '@shared/auth';
import { NAME_MAX } from '@shared/profile';
import { LegalLinks } from '@/components/legal-links';
import { Button, Field, Notice, Screen, T } from '@/components/ui';
import { authRedirect, supabase } from '@/lib/supabase';

export default function SignUpScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    const { data, error: failed } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { name: name.trim() }, emailRedirectTo: authRedirect() },
    });
    setBusy(false);
    if (failed) setError(failed.message);
    // Supabase reports a taken address as a user without identities.
    else if (isExistingAccount(data.user)) setError('That email already has an account. Sign in instead.');
    else if (data.session) router.replace('/');
    else setSent(true);
  }

  if (sent) {
    return (
      <Screen>
        <T variant="title">Confirm your email</T>
        <T color="mutedForeground">
          We sent a link to {email.trim()}. Open it on this phone to finish. Nothing yet? Check your spam folder.
        </T>
      </Screen>
    );
  }

  return (
    <Screen>
      <T variant="title">Create your account</T>
      <Field
        label="Your name"
        hint="Your buddies see this."
        placeholder="Alex"
        autoComplete="name"
        textContentType="name"
        maxLength={NAME_MAX}
        value={name}
        onChangeText={setName}
      />
      <Field
        label="Email"
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="username"
        value={email}
        onChangeText={setEmail}
      />
      <Field
        label="Password"
        hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        value={password}
        onChangeText={setPassword}
      />
      {error && <Notice tone="error">{error}</Notice>}
      <Button
        title="Create account"
        onPress={submit}
        busy={busy}
        disabled={!name.trim() || !email.includes('@') || !checkPassword(password).valid}
      />
      <LegalLinks lead="By creating an account you agree to the" />
      <Button title="I already have an account" variant="link" onPress={() => router.replace('/sign-in')} />
    </Screen>
  );
}
