import {
  InstrumentSans_400Regular,
  InstrumentSans_500Medium,
  InstrumentSans_600SemiBold,
} from '@expo-google-fonts/instrument-sans';
import { InstrumentSerif_400Regular_Italic } from '@expo-google-fonts/instrument-serif';
import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, useColorScheme } from 'react-native';

import { CloseButton, linkable } from '@/components/header-buttons';
import { setUpNotifications } from '@/lib/notifications';
import { SessionProvider, useSession } from '@/lib/session';
import { stackOptions } from '@/lib/stack-options';
import { useColors } from '@/lib/theme';

export { ErrorBoundary } from '@/components/error-boundary';

SplashScreen.preventAutoHideAsync();
setUpNotifications().catch(() => {});

export default function RootLayout() {
  return (
    <SessionProvider>
      <Navigator />
    </SessionProvider>
  );
}

function Navigator() {
  const { session, isLoading } = useSession();
  const c = useColors();
  const [fontsLoaded, fontError] = useFonts({
    InstrumentSans_400Regular,
    InstrumentSans_500Medium,
    InstrumentSans_600SemiBold,
    InstrumentSerif_400Regular_Italic,
  });
  const ready = !isLoading && (fontsLoaded || !!fontError);
  const signedIn = !!session;
  const dark = useColorScheme() === 'dark';

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  if (!ready) return null;

  return (
    // Our own colours are set per screen; this is for the system's header buttons.
    <ThemeProvider value={dark ? DarkTheme : DefaultTheme}>
      <StatusBar style="auto" />
      {signedIn && Platform.OS !== 'web' && <NotificationLinks />}
      <Stack screenOptions={stackOptions(c)}>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Home' }} />
          <Stack.Screen
            name="new"
            options={{
              title: 'New challenge',
              presentation: 'modal',
              headerLeft: () => <CloseButton />,
            }}
          />
          <Stack.Screen name="challenge/[id]" options={linkable} />
          <Stack.Screen name="account/profile" options={{ title: 'Your details' }} />
          <Stack.Screen name="account/password" options={{ title: 'Password' }} />
          <Stack.Screen name="account/blocked" options={{ title: 'Blocked people' }} />
          <Stack.Screen name="account/delete" options={{ title: 'Delete account' }} />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Screen name="i/[token]" options={linkable} />
        <Stack.Screen name="auth/callback" options={{ headerShown: false }} />
      </Stack>
    </ThemeProvider>
  );
}

/** Opens the screen a tapped notification points at, also from a cold start. */
function NotificationLinks() {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const url = response?.notification.request.content.data?.url;
    if (typeof url !== 'string') return;
    // Only our own screens: the payload comes from outside the app.
    const id = /^\/challenge\/([0-9a-f-]{36})$/i.exec(url)?.[1];
    if (id) router.push({ pathname: '/challenge/[id]', params: { id } });
    Notifications.clearLastNotificationResponse();
  }, [response]);
  return null;
}
