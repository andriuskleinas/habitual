import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { LegalLinks } from '@/components/legal-links';
import { Button, Field, Notice, Screen, T } from '@/components/ui';
import { nextRoute } from '@/lib/next';
import { authRedirect, supabase } from '@/lib/supabase';

export default function SignInScreen() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  // Someone following an invite probably has no password yet.
  const [byLink, setByLink] = useState(!!next);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    const address = email.trim();
    const { error: failed } = byLink
      ? await supabase.auth.signInWithOtp({
          email: address,
          options: { emailRedirectTo: authRedirect(next) },
        })
      : await supabase.auth.signInWithPassword({ email: address, password });
    setBusy(false);
    if (failed) {
      setError(
        failed.message === 'Invalid login credentials'
          ? 'That email and password don’t match. Check them, or use an emailed link.'
          : failed.message,
      );
    } else if (byLink) setSent(true);
    else router.replace(nextRoute(next));
  }

  if (sent) {
    return (
      <Screen>
        <T variant="title">Check your email</T>
        <T color="mutedForeground">
          We sent a link to {email.trim()}. Open it on this phone to sign in. Nothing yet? Check your spam folder.
        </T>
        <Button title="Use a different email" variant="outline" onPress={() => setSent(false)} />
      </Screen>
    );
  }

  return (
    <Screen>
      <T variant="title">{next ? 'Sign in to cheer' : 'Welcome back'}</T>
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
      {!byLink && (
        <Field
          label="Password"
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={submit}
        />
      )}
      {error && <Notice tone="error">{error}</Notice>}
      <Button
        title={byLink ? 'Email me a link' : 'Sign in'}
        onPress={submit}
        busy={busy}
        disabled={!email.includes('@') || (!byLink && !password)}
      />
      <Button
        title={byLink ? 'Use a password instead' : 'Email me a link instead'}
        variant="link"
        onPress={() => {
          setByLink(!byLink);
          setError(null);
        }}
      />
      {byLink ? (
        <LegalLinks lead="If you’re new, the link creates your account and you agree to the" />
      ) : (
        <Button title="Forgot password?" variant="link" onPress={() => router.push('/forgot-password')} />
      )}
    </Screen>
  );
}
