import { fonts, type Colors } from './theme';

/** One look for every stack header. */
export const stackOptions = (c: Colors) => ({
  headerStyle: { backgroundColor: c.background },
  headerTintColor: c.foreground,
  headerTitleStyle: { fontFamily: fonts.medium },
  headerShadowVisible: false,
  headerBackButtonDisplayMode: 'minimal' as const,
  contentStyle: { backgroundColor: c.background },
});
