import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import * as Crypto from 'expo-crypto';
import { AppState, Platform } from 'react-native';

import type { Database } from '@shared/supabase/types';
import { secureStorage } from './secure-storage';

// Hermes has no WebCrypto. Without it, supabase-js falls back to Math.random
// and an unhashed PKCE challenge for emailed sign-in links.
if (Platform.OS !== 'web' && !globalThis.crypto?.subtle) {
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: {
      getRandomValues: Crypto.getRandomValues,
      randomUUID: Crypto.randomUUID,
      subtle: {
        digest: (_algorithm: string, data: BufferSource) =>
          Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, data),
      },
    },
  });
}

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !key) {
  throw new Error('Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY (see .env.example).');
}

export const supabase = createClient<Database>(url, key, {
  auth: {
    storage: Platform.OS === 'web' ? AsyncStorage : secureStorage,
    flowType: 'pkce',
    persistSession: true,
    autoRefreshToken: true,
    // Links are handled by the /auth/callback screen.
    detectSessionInUrl: false,
  },
});

// Timers don't run reliably in the background, so refresh only while visible.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

export const SITE_URL = (
  process.env.EXPO_PUBLIC_SITE_URL ?? 'https://habitual-app-kappa.vercel.app'
).replace(/\/+$/, '');

/** Every emailed link lands here. Must be on Supabase's redirect allow-list. */
export function authRedirect(next?: string) {
  return `habitual://auth/callback${next ? `?next=${encodeURIComponent(next)}` : ''}`;
}
