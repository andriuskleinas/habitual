import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { useColors } from '@/lib/theme';

/** Stands in for Back when a link or notification opened the screen directly. */
function HomeButton() {
  const c = useColors();
  // Decided again here: the screen may have gained something to go back to.
  const back = router.canGoBack();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={back ? 'Back' : 'Home'}
      hitSlop={12}
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
    >
      <Ionicons name={back ? 'chevron-back' : 'home-outline'} size={22} color={c.foreground} />
    </Pressable>
  );
}

type LinkableProps = {
  route: { key?: string };
  navigation: { getState: () => { routes: { key?: string }[] } | undefined };
};

/**
 * Keeps the system Back button unless this is the bottom screen. Asks about this
 * route, not `router.canGoBack()`, which still describes the previous screen
 * while a new one is being added.
 */
export const linkable = ({ route, navigation }: LinkableProps) =>
  navigation.getState()?.routes[0]?.key === route.key
    ? { title: '', headerLeft: () => <HomeButton /> }
    : { title: '' };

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
