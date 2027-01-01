import { router } from 'expo-router';
import { View } from 'react-native';

import { Logo } from '@/components/logo';
import { Button, Screen, T } from '@/components/ui';
import { fonts } from '@/lib/theme';

const STEPS = [
  ['Set a challenge', 'Anything you want to keep doing.'],
  ['Put something on the line', 'A promise your friend will hold you to.'],
  ['Send one link', 'They watch your streak, cheer, and nudge.'],
] as const;

export default function WelcomeScreen() {
  return (
    <Screen
      topInset
      aside={
        <>
          <View style={{ gap: 18 }}>
            {STEPS.map(([title, detail]) => (
              <View key={title}>
                <T variant="strong">{title}</T>
                <T color="mutedForeground">{detail}</T>
              </View>
            ))}
          </View>
          <View style={{ gap: 12 }}>
            <Button title="Create an account" onPress={() => router.push('/sign-up')} />
            <Button title="Sign in" variant="outline" onPress={() => router.push('/sign-in')} />
          </View>
        </>
      }
    >
      <View style={{ paddingTop: 16, gap: 24 }}>
        <Logo />
        <T variant="display" style={{ fontSize: 46, lineHeight: 48 }}>
          Build habits with a buddy{' '}
          <T style={{ fontFamily: fonts.serif, fontSize: 50, lineHeight: 48 }}>watching</T>
        </T>
      </View>
    </Screen>
  );
}
