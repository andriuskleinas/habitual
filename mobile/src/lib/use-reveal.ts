import { useCallback, useEffect, useRef } from 'react';
import {
  Keyboard,
  Platform,
  TextInput,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';

const GAP = 16;

/**
 * Keeps the whole focused field above the keyboard. iOS only follows the
 * cursor's first line, which leaves a growing note hidden.
 */
export function useReveal() {
  const scroll = useRef<ScrollViewInstance>(null);
  const offset = useRef(0);

  const reveal = useCallback(() => {
    const keyboard = Keyboard.metrics();
    const field = TextInput.State.currentlyFocusedInput();
    if (Platform.OS === 'web' || !keyboard || !field) return;
    field.measureInWindow((_x, y, _width, height) => {
      const hidden = y + height + GAP - keyboard.screenY;
      if (hidden > 0) scroll.current?.scrollTo({ y: offset.current + hidden, animated: true });
    });
  }, []);

  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', reveal);
    return () => sub.remove();
  }, [reveal]);

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = e.nativeEvent.contentOffset.y;
  }, []);

  return { scroll, onScroll, reveal };
}
