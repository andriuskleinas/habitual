import { Children, createContext, use, useState, type PropsWithChildren, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fonts, useColors, type ColorName } from '@/lib/theme';
import { useReveal } from '@/lib/use-reveal';

/* ------------------------------------------------------------------- text -- */

const variants = {
  display: { fontFamily: fonts.regular, fontSize: 38, lineHeight: 40, letterSpacing: -1.6 },
  title: { fontFamily: fonts.regular, fontSize: 28, lineHeight: 32, letterSpacing: -0.9 },
  heading: { fontFamily: fonts.medium, fontSize: 19, lineHeight: 25, letterSpacing: -0.4 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23 },
  strong: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  serif: { fontFamily: fonts.serif, fontSize: 27, lineHeight: 31 },
  number: {
    fontFamily: fonts.regular,
    fontSize: 42,
    lineHeight: 46,
    letterSpacing: -1.8,
    fontVariant: ['tabular-nums'],
  },
} satisfies Record<string, TextStyle>;

/**
 * How far already-large type may grow with the phone's text size. Without a
 * limit one word no longer fits a line and breaks in the middle. Everything
 * else scales all the way.
 */
const maxScale: Partial<Record<keyof typeof variants, number>> = {
  display: 1.6,
  number: 1.6,
  title: 1.9,
  serif: 1.9,
};

export function T({
  variant = 'body',
  color = 'foreground',
  style,
  ...props
}: TextProps & { variant?: keyof typeof variants; color?: ColorName }) {
  const c = useColors();
  const isHeader = variant === 'display' || variant === 'title' || variant === 'heading';
  return (
    <Text
      accessibilityRole={isHeader ? 'header' : undefined}
      maxFontSizeMultiplier={maxScale[variant]}
      {...props}
      style={[variants[variant], { color: c[color] }, style]}
    />
  );
}

/* ----------------------------------------------------------------- layout -- */

/** Lets a field ask its screen to scroll it clear of the keyboard. */
const RevealContext = createContext<() => void>(() => {});

/** Narrowest window, at normal text size, that gets two columns. */
const TWO_COLUMNS = 700;

/**
 * `aside` follows the children, or sits beside them when there's room, as on an
 * open iPhone Duo. The gap is then exactly mid-window, so nothing crosses the
 * fold. An empty `aside` (null or false) still keeps the children to the left
 * page; leave it out for a centred form. Both layouts share one tree: folding the phone mid-sentence mustn't
 * remount the field being typed in.
 */
export function Screen({
  children,
  aside,
  refreshing,
  onRefresh,
  topInset = false,
}: PropsWithChildren<{
  aside?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  /** For screens without a navigation header. */
  topInset?: boolean;
}>) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const { scroll, onScroll, reveal } = useReveal();
  const split = aside !== undefined && (width - insets.left - insets.right) / Math.max(fontScale, 1) >= TWO_COLUMNS;
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView
        ref={scroll}
        onScroll={onScroll}
        scrollEventThrottle={16}
        // Makes room for the keyboard on iOS. Android resizes the window itself.
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        // The side insets differ: iPhone Duo keeps its clock and camera on one edge.
        contentContainerStyle={{
          paddingTop: topInset ? insets.top + 24 : 16,
          paddingBottom: insets.bottom + 40,
          paddingLeft: split ? 0 : insets.left,
          paddingRight: split ? 0 : insets.right,
        }}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={!!refreshing}
              onRefresh={onRefresh}
              tintColor={c.mutedForeground}
            />
          ) : undefined
        }
      >
        <RevealContext value={reveal}>
          <View style={split ? styles.split : styles.content}>
            <View style={split ? [styles.half, { paddingLeft: insets.left + 20, paddingRight: 14 }] : styles.stack}>
              {children}
            </View>
            {aside ? (
              <View style={split ? [styles.half, { paddingLeft: 14, paddingRight: insets.right + 20 }] : styles.stack}>
                {aside}
              </View>
            ) : null}
          </View>
        </RevealContext>
      </ScrollView>
    </View>
  );
}

export function Card({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  const c = useColors();
  return (
    <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }, style]}>
      {children}
    </View>
  );
}

export function Section({ title, children }: PropsWithChildren<{ title: string }>) {
  return (
    <View style={{ gap: 12 }}>
      <T variant="heading">{title}</T>
      {children}
    </View>
  );
}

/** Equal columns, stacked instead when large text would break words in them. */
export function Columns({ children, gap }: PropsWithChildren<{ gap: number }>) {
  const stacked = useWindowDimensions().fontScale > 1.5;
  return (
    <View style={{ flexDirection: stacked ? 'column' : 'row', gap }}>
      {Children.map(children, (child) => (
        <View style={stacked ? undefined : { flex: 1 }}>{child}</View>
      ))}
    </View>
  );
}

export function Notice({ children, tone }: PropsWithChildren<{ tone?: 'error' | 'success' }>) {
  const c = useColors();
  return (
    <View
      accessibilityRole={tone === 'error' ? 'alert' : undefined}
      accessibilityLiveRegion="polite"
      style={[styles.notice, { backgroundColor: c.muted }]}
    >
      <T
        variant="small"
        color={tone === 'error' ? 'destructive' : tone === 'success' ? 'successInk' : 'mutedForeground'}
      >
        {children}
      </T>
    </View>
  );
}

export function Loading() {
  const c = useColors();
  return (
    <View style={[styles.center, { backgroundColor: c.background }]}>
      <ActivityIndicator color={c.mutedForeground} accessibilityLabel="Loading" />
    </View>
  );
}

/* --------------------------------------------------------------- controls -- */

export function Button({
  title,
  onPress,
  variant = 'default',
  busy = false,
  disabled = false,
  accessibilityLabel,
}: {
  title: string;
  onPress: () => void;
  variant?: 'default' | 'outline' | 'destructive' | 'link';
  busy?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const c = useColors();
  const off = disabled || busy;
  const fill: ViewStyle =
    variant === 'default'
      ? { backgroundColor: c.foreground }
      : variant === 'outline'
        ? { borderColor: c.border, borderWidth: 1 }
        : variant === 'destructive'
          ? { backgroundColor: c.muted }
          : {};
  const label =
    variant === 'default'
      ? c.background
      : variant === 'destructive'
        ? c.destructive
        : variant === 'link'
          ? c.primary
          : c.foreground;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: off, busy }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        fill,
        { opacity: disabled ? 0.45 : pressed ? 0.75 : 1 },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={label} />
      ) : (
        <Text style={[variants.strong, { color: label, textAlign: 'center' }]}>{title}</Text>
      )}
    </Pressable>
  );
}

export function Field({
  label,
  hint,
  style,
  ...props
}: TextInputProps & { label: string; hint?: string }) {
  const c = useColors();
  const [focused, setFocused] = useState(false);
  const reveal = use(RevealContext);
  return (
    <View style={{ gap: 6 }}>
      <T variant="small" style={{ fontFamily: fonts.medium }}>
        {label}
      </T>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={hint}
        placeholderTextColor={c.mutedForeground}
        {...props}
        onFocus={() => {
          setFocused(true);
          reveal();
        }}
        // Notes grow as they're typed.
        onContentSizeChange={focused && props.multiline ? reveal : undefined}
        onBlur={() => setFocused(false)}
        style={[
          styles.input,
          {
            color: c.foreground,
            backgroundColor: c.card,
            borderColor: focused ? c.primary : c.border,
          },
          props.multiline && { minHeight: 84, textAlignVertical: 'top' },
          style,
        ]}
      />
      {hint ? (
        <T variant="small" color="mutedForeground">
          {hint}
        </T>
      ) : null}
    </View>
  );
}

/** Pick one. Wraps onto more lines instead of hiding options in a menu. */
export function Choices<V extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: V; label: string }[];
  value: V;
  onChange: (v: V) => void;
}) {
  const c = useColors();
  return (
    <View style={{ gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <T variant="small" style={{ fontFamily: fonts.medium }}>
        {label}
      </T>
      <View style={styles.wrap}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => onChange(o.value)}
              style={[
                styles.choice,
                {
                  borderColor: on ? c.foreground : c.border,
                  backgroundColor: on ? c.foreground : c.card,
                },
              ]}
            >
              <T variant="small" color={on ? 'background' : 'foreground'}>
                {o.label}
              </T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** A tappable line in a list, e.g. on the account screen. */
export function Row({
  title,
  detail,
  onPress,
  destructive,
}: {
  title: string;
  detail?: string;
  onPress: () => void;
  destructive?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={detail ? `${title}, ${detail}` : title}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { borderColor: c.border, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <T color={destructive ? 'destructive' : 'foreground'} style={{ flexShrink: 1 }}>
        {title}
      </T>
      <T color="mutedForeground" numberOfLines={1} style={{ flexShrink: 1 }}>
        {detail ?? '›'}
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, gap: 28, width: '100%', maxWidth: 640, alignSelf: 'center' },
  stack: { gap: 28 },
  split: { flexDirection: 'row' },
  // Not flex: 1, which would let the padding move the middle.
  half: { width: '50%', gap: 28 },
  card: { borderWidth: 1, borderRadius: 24, padding: 18, gap: 14 },
  notice: { borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  button: {
    minHeight: 50,
    borderRadius: 999,
    paddingHorizontal: 22,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: fonts.regular,
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: {
    minHeight: 44,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 12,
  },
});
