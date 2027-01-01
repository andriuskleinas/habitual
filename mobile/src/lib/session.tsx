import type { Session } from '@supabase/supabase-js';
import { createContext, use, useEffect, useState, type PropsWithChildren } from 'react';

import { clearLocalData } from './data';
import { disableNotifications } from './notifications';
import { supabase } from './supabase';

type SessionState = { session: Session | null; isLoading: boolean };

const SessionContext = createContext<SessionState>({ session: null, isLoading: true });

export const useSession = () => use(SessionContext);

/** For screens behind the sign-in guard. Empty for a frame while signing out. */
export const useUserId = () => useSession().session?.user.id ?? '';

export function SessionProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<SessionState>({ session: null, isLoading: true });

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) => setState({ session: data.session, isLoading: false }))
      .catch(() => setState({ session: null, isLoading: false }));
    const { data } = supabase.auth.onAuthStateChange((_event, session) =>
      setState({ session, isLoading: false }),
    );
    return () => data.subscription.unsubscribe();
  }, []);

  return <SessionContext value={state}>{children}</SessionContext>;
}

/** Leave nothing of this person on the phone for the next one. */
export async function signOut() {
  await disableNotifications();
  await clearLocalData();
  await supabase.auth.signOut({ scope: 'local' });
}

/** Returns an error message, or null once the account is gone. */
export async function deleteAccount(): Promise<string | null> {
  const { error } = await supabase.rpc('delete_account');
  if (error) return 'Couldn’t delete your account. Check your connection and try again.';
  await signOut();
  return null;
}
