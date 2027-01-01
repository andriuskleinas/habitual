import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { Button, Loading, Screen, T } from '@/components/ui';
import { nextRoute } from '@/lib/next';
import { supabase } from '@/lib/supabase';

/** Every emailed link opens here with a one-time code. */
export default function AuthCallback() {
  const { code, next } = useLocalSearchParams<{ code?: string; next?: string }>();
  const [failed, setFailed] = useState(false);
  const used = useRef(false);

  useEffect(() => {
    // A code works once, and effects can run twice in development.
    if (!code || used.current) return;
    used.current = true;
    supabase.auth.exchangeCodeForSession(code).then(
      ({ error }) => (error ? setFailed(true) : router.replace(nextRoute(next))),
      () => setFailed(true),
    );
  }, [code, next]);

  if (code && !failed) return <Loading />;
  return (
    <Screen topInset>
      <T variant="title">That link didn’t work</T>
      <T color="mutedForeground">
        Links work once, expire after a while, and have to be opened on the phone you asked from.
      </T>
      <Button title="Back to sign in" onPress={() => router.replace('/')} />
    </Screen>
  );
}
