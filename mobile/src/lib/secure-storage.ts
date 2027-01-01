import * as SecureStore from 'expo-secure-store';

/**
 * Keychain / Keystore storage for the session. A session is bigger than the
 * 2 KB some platforms accept per entry, so it's split into numbered chunks
 * with the count stored under the key itself.
 */
const CHUNK = 1800;
// Keys may only hold letters, digits, ".", "-" and "_".
const safe = (key: string) => key.replace(/[^\w.-]/g, '_');
const options = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

async function count(key: string) {
  return Number((await SecureStore.getItemAsync(key, options)) ?? 0) || 0;
}

export const secureStorage = {
  async getItem(name: string) {
    const key = safe(name);
    const n = await count(key);
    if (n === 0) return null;
    const parts = await Promise.all(
      Array.from({ length: n }, (_, i) => SecureStore.getItemAsync(`${key}.${i}`, options)),
    );
    // A missing chunk means a half-finished write: treat it as signed out.
    return parts.some((p) => p === null) ? null : decodeURIComponent(parts.join(''));
  },

  async setItem(name: string, value: string) {
    const key = safe(name);
    const before = await count(key);
    // Encoded first, so no chunk can split a character or exceed the byte limit.
    const encoded = encodeURIComponent(value);
    const n = Math.ceil(encoded.length / CHUNK);
    for (let i = 0; i < n; i++) {
      await SecureStore.setItemAsync(`${key}.${i}`, encoded.slice(i * CHUNK, (i + 1) * CHUNK), options);
    }
    await SecureStore.setItemAsync(key, String(n), options);
    for (let i = n; i < before; i++) await SecureStore.deleteItemAsync(`${key}.${i}`, options);
  },

  async removeItem(name: string) {
    const key = safe(name);
    const n = await count(key);
    await SecureStore.deleteItemAsync(key, options);
    for (let i = 0; i < n; i++) await SecureStore.deleteItemAsync(`${key}.${i}`, options);
  },
};
