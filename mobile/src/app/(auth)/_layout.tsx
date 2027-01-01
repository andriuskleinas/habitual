import { Stack } from 'expo-router';

import { stackOptions } from '@/lib/stack-options';
import { useColors } from '@/lib/theme';

// Signed-out visitors start at the welcome screen, and always have it to go
// back to. Without this the router falls back to the first file by name.
export const unstable_settings = { anchor: 'welcome' };

export default function AuthLayout() {
  return (
    <Stack screenOptions={{ ...stackOptions(useColors()), title: '' }}>
      <Stack.Screen name="welcome" options={{ headerShown: false }} />
    </Stack>
  );
}
