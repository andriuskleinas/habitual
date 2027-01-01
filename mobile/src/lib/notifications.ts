import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { readJSON, rulesOf, writeJSON, type Challenge } from './data';
import { planReminders } from './reminder-plan';
import { supabase } from './supabase';

export type NotificationSettings = {
  reminders: boolean;
  hour: number;
  minute: number;
  buddies: boolean;
};

const DEFAULTS: NotificationSettings = { reminders: false, hour: 20, minute: 0, buddies: false };
const isNative = Platform.OS !== 'web';

export const readSettings = async (): Promise<NotificationSettings> => ({
  ...DEFAULTS,
  ...(await readJSON<Partial<NotificationSettings>>('notifications')),
});
export const saveSettings = (s: NotificationSettings) => writeJSON('notifications', s);

export async function setUpNotifications() {
  if (!isNative) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: false,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('reminders', {
      name: 'Daily reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
    await Notifications.setNotificationChannelAsync('buddies', {
      name: 'Cheers and nudges',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
}

/** Ask only when someone turns a notification on, never at launch. */
export async function requestPermission(): Promise<boolean> {
  if (!isNative) return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

let syncing: Promise<void> = Promise.resolve();

/** Replace every scheduled reminder with a plan based on what's still due. */
export function syncReminders(challenges: Challenge[]): Promise<void> {
  if (!isNative) return Promise.resolve();
  // One at a time: two overlapping runs would each schedule a full set.
  syncing = syncing
    .catch(() => {})
    .then(async () => {
      const settings = await readSettings();
      await Notifications.cancelAllScheduledNotificationsAsync();
      if (!settings.reminders) return;
      const plan = planReminders(
        challenges.map((c) => ({ title: c.title, rules: rulesOf(c), checkIns: c.check_ins })),
        settings,
      );
      for (const r of plan) {
        await Notifications.scheduleNotificationAsync({
          content: { title: 'Your streak is waiting', body: r.body, data: { url: '/' } },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: r.at,
            channelId: 'reminders',
          },
        });
      }
    });
  return syncing;
}

async function pushToken(): Promise<string | null> {
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!isNative || !Device.isDevice || !projectId) return null;
  return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
}

/** Returns an error message, or null when this phone is registered. */
export async function enableBuddyPush(): Promise<string | null> {
  try {
    const token = await pushToken();
    if (!token) return 'Cheers can only reach an installed copy of the app on a real phone.';
    const { error } = await supabase.rpc('register_push_token', {
      p_token: token,
      p_platform: Platform.OS,
    });
    return error ? 'Couldn’t turn that on. Try again.' : null;
  } catch {
    return 'Couldn’t turn that on. Check your connection and try again.';
  }
}

export async function disableBuddyPush() {
  try {
    const token = await pushToken();
    if (token) await supabase.rpc('unregister_push_token', { p_token: token });
  } catch {
    // Offline sign-out. The token moves to whoever signs in here next.
  }
}

export async function disableNotifications() {
  if (!isNative) return;
  if ((await readSettings()).buddies) await disableBuddyPush();
  await Notifications.cancelAllScheduledNotificationsAsync();
  await Notifications.dismissAllNotificationsAsync();
}
