import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { useColors } from '@/lib/theme';

/** Stands in for Back when a link or notification opened the screen directly. */
export function HomeButton() {
  const c = useColors();
  if (router.canGoBack()) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Home"
      hitSlop={12}
      onPress={() => router.replace('/')}
      style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
    >
      <Ionicons name="home-outline" size={22} color={c.foreground} />
    </Pressable>
  );
}

/** Keeps the system Back button whenever there is somewhere to go back to. */
export const linkable = () =>
  router.canGoBack() ? { title: '' } : { title: '', headerLeft: () => <HomeButton /> };

/** Closes a sheet. Swiping down works too, but not everyone can or knows to. */
export function CloseButton() {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Cancel"
      hitSlop={12}
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
    >
      <Ionicons name="close" size={24} color={c.foreground} />
    </Pressable>
  );
}
