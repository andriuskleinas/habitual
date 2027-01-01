import type { Href } from 'expo-router';

/**
 * Where to go after signing in. It can arrive from an emailed link, so only an
 * invite or the password screen is honoured; anything else goes home.
 */
export function nextRoute(next: string | string[] | undefined): Href {
  const value = Array.isArray(next) ? next[0] : next;
  const token = /^\/i\/([0-9a-f-]{36})$/i.exec(value ?? '')?.[1];
  if (token) return { pathname: '/i/[token]', params: { token } };
  if (value === '/account/password') return '/account/password';
  return '/';
}
