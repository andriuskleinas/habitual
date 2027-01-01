import type { ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui';
import { useColors } from '@/lib/theme';

/** System font on purpose: this can show before ours have loaded. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  const c = useColors();
  useEffect(() => {
    SplashScreen.hide();
  }, []);
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 16, backgroundColor: c.background }}>
      <Text accessibilityRole="header" style={{ fontSize: 26, color: c.foreground }}>
        Something broke.
      </Text>
      <Text style={{ fontSize: 16, color: c.mutedForeground }}>
        Your streak is safe. Try again, and if it keeps happening, restart the app.
      </Text>
      <Button title="Try again" onPress={retry} />
    </View>
  );
}
