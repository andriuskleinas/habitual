import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Platform, Switch, View } from 'react-native';

import { displayName } from '@shared/profile';
import { openSite } from '@/components/legal-links';
import { confirm } from '@/components/reactions';
import { Button, Notice, Row, Screen, Section, T } from '@/components/ui';
import { fetchMine, useData } from '@/lib/data';
import {
  disableBuddyPush,
  enableBuddyPush,
  readSettings,
  requestPermission,
  saveSettings,
  syncReminders,
  type NotificationSettings,
} from '@/lib/notifications';
import { signOut, useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { useColors } from '@/lib/theme';

const clock = (hour: number, minute: number) =>
  new Date(2000, 0, 1, hour, minute).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

export default function AccountScreen() {
  const { session } = useSession();
  const userId = session?.user.id ?? '';
  const { data: profile } = useData(`profile:${userId}`, async () => {
    const { data, error } = await supabase
      .from('users')
      .select('name, surname, nickname, email')
      .eq('id', userId)
      .single();
    if (error) throw error;
    return data;
  });
  const email = session?.user.email ?? '';

  return (
    <Screen
      topInset
      aside={
        <>
          <Section title="Your account">
            <View>
              <Row title="Your details" onPress={() => router.push('/account/profile')} />
              <Row title="Password" onPress={() => router.push('/account/password')} />
              <Row title="Blocked people" onPress={() => router.push('/account/blocked')} />
              <Row title="Delete account" destructive onPress={() => router.push('/account/delete')} />
            </View>
          </Section>

          <Section title="Help">
            <View>
              <Row title="Support" onPress={() => openSite('/support')} />
              <Row title="Privacy policy" onPress={() => openSite('/privacy')} />
              <Row title="Terms of use" onPress={() => openSite('/terms')} />
            </View>
          </Section>

          <Button
            title="Sign out"
            variant="outline"
            onPress={() =>
              confirm('Sign out?', 'Check-ins that haven’t been sent yet will be lost.', 'Sign out', signOut)
            }
          />
          <T variant="small" color="mutedForeground" style={{ textAlign: 'center' }}>
            Habitual {Constants.expoConfig?.version}
          </T>
        </>
      }
    >
      <View style={{ gap: 4 }}>
        <T variant="display">{displayName(profile ?? { email })}</T>
        <T color="mutedForeground">{email}</T>
      </View>

      {Platform.OS !== 'web' && <NotificationSection userId={userId} />}
    </Screen>
  );
}

function NotificationSection({ userId }: { userId: string }) {
  const c = useColors();
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [problem, setProblem] = useState<'denied' | string | null>(null);

  useEffect(() => {
    readSettings().then(setSettings);
  }, []);
  if (!settings) return null;

  async function update(change: Partial<NotificationSettings>) {
    const next = { ...settings!, ...change };
    setSettings(next);
    await saveSettings(next);
    if ('buddies' in change) return;
    try {
      await syncReminders(next.reminders ? await fetchMine(userId) : []);
    } catch {
      // Offline: the Today tab plans them next time it loads.
    }
  }

  async function toggle(key: 'reminders' | 'buddies', on: boolean) {
    setProblem(null);
    if (on && !(await requestPermission())) {
      setProblem('denied');
      return;
    }
    if (key === 'buddies') {
      const error = on ? await enableBuddyPush() : await disableBuddyPush();
      if (error) {
        setProblem(error);
        return;
      }
    }
    await update({ [key]: on });
  }

  const shift = (minutes: number) => {
    const total = (settings.hour * 60 + settings.minute + minutes + 1440) % 1440;
    update({ hour: Math.floor(total / 60), minute: total % 60 });
  };

  const line = (key: 'reminders' | 'buddies', title: string, detail: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
      <View style={{ flex: 1 }}>
        <T variant="strong">{title}</T>
        <T variant="small" color="mutedForeground">{detail}</T>
      </View>
      <Switch
        accessibilityLabel={title}
        value={settings[key]}
        onValueChange={(on) => toggle(key, on)}
        trackColor={{ true: c.success }}
      />
    </View>
  );

  return (
    <Section title="Notifications">
      {line('reminders', 'Daily reminder', 'Only on days something is still due.')}
      {settings.reminders && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Button title="−" accessibilityLabel="30 minutes earlier" variant="outline" onPress={() => shift(-30)} />
          <T variant="heading" accessibilityRole="text" style={{ flex: 1, textAlign: 'center' }}>
            {clock(settings.hour, settings.minute)}
          </T>
          <Button title="+" accessibilityLabel="30 minutes later" variant="outline" onPress={() => shift(30)} />
        </View>
      )}
      {line('buddies', 'Cheers and nudges', 'When a buddy reacts to your challenge.')}
      {problem === 'denied' ? (
        <>
          <Notice>Notifications are turned off for Habitual in your phone’s settings.</Notice>
          <Button title="Open settings" variant="outline" onPress={() => Linking.openSettings()} />
        </>
      ) : problem ? (
        <Notice tone="error">{problem}</Notice>
      ) : null}
    </Section>
  );
}
