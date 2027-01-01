import * as Haptics from 'expo-haptics';
import { Alert, Platform } from 'react-native';

import { todayISO } from '@shared/challenges';
import { flushQueue, logCheckIn } from './data';

/** Log today and buzz. Returns a message only when something went wrong. */
export async function checkIn(
  challengeId: string,
  userId: string,
  value: number,
  note: string,
): Promise<string | null> {
  const result = await logCheckIn({
    challengeId,
    userId,
    value,
    note: note.trim() || null,
    date: todayISO(),
  });
  if (result === 'rejected') return 'That couldn’t be logged. Check the note, then try again.';
  if (Platform.OS !== 'web') {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }
  return null;
}

/** Send anything logged offline, and say so if a day closed in the meantime. */
export async function sendWaiting(userId: string) {
  const refused = await flushQueue(userId);
  if (refused > 0 && Platform.OS !== 'web') {
    Alert.alert(
      'A check-in came too late',
      `${refused === 1 ? 'One check-in' : `${refused} check-ins`} made offline couldn’t be saved, because the day had already closed.`,
    );
  }
}

/** "5:00 PM": when Habitual's UTC day ends on this phone's clock. */
export function dayEnds(now = new Date()): string {
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  return end.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}
