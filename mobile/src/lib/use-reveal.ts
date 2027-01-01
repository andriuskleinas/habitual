import { useCallback, useEffect, useRef } from 'react';
import {
  Keyboard,
  Platform,
  TextInput,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';

const GAP = 16;
/** Long enough for a fold or rotation to lay the screen out again. */
const RESIZE_MS = 400;

/**
 * Keeps the whole focused field above the keyboard. iOS only follows the
 * cursor's first line, which leaves a growing note hidden.
 */
export function useReveal() {
  const scroll = useRef<ScrollViewInstance>(null);
  const offset = useRef(0);
  const keyboardTop = useRef<number | undefined>(undefined);
  const { width, height } = useWindowDimensions();

  const reveal = useCallback(() => {
    const top = keyboardTop.current ?? Keyboard.metrics()?.screenY;
    const field = TextInput.State.currentlyFocusedInput();
    if (Platform.OS === 'web' || top === undefined || !field) return;
    // Screens behind this one stay mounted and hear the same keyboard.
    if (!scroll.current?.contains(field)) return;
    field.measureInWindow((_x, y, _width, fieldHeight) => {
      const hidden = y + fieldHeight + GAP - top;
      if (hidden > 0) scroll.current?.scrollTo({ y: offset.current + hidden, animated: true });
    });
  }, []);

  useEffect(() => {
    const subs = [
      // Moves without a new "show" when a folding phone switches screens.
      Keyboard.addListener('keyboardDidChangeFrame', (e) => {
        keyboardTop.current = e.endCoordinates.screenY;
      }),
      Keyboard.addListener('keyboardDidShow', (e) => {
        keyboardTop.current = e.endCoordinates.screenY;
        reveal();
      }),
      Keyboard.addListener('keyboardDidHide', () => {
        keyboardTop.current = undefined;
      }),
    ];
    return () => subs.forEach((sub) => sub.remove());
  }, [reveal]);

  useEffect(() => {
    const timer = setTimeout(reveal, RESIZE_MS);
    return () => clearTimeout(timer);
  }, [reveal, width, height]);

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = e.nativeEvent.contentOffset.y;
  }, []);

  return { scroll, onScroll, reveal };
}
