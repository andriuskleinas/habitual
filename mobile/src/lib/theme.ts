import { useColorScheme } from 'react-native';

/**
 * The website's palette (src/app/globals.css) converted to hex. Same rules:
 * buttons are ink, green is a kept day, amber is a stake or a buddy's voice,
 * red is a miss, indigo is for links. `*Ink` is the shade for text.
 */
const light = {
  background: '#FDFDFF',
  foreground: '#0E1320',
  card: '#FFFFFF',
  muted: '#F1F4F9',
  mutedForeground: '#596071',
  border: '#E0E3EA',
  primary: '#344EAD',
  destructive: '#C10007',
  success: '#30A76A',
  successInk: '#047D49',
  cheerInk: '#8A5608',
  miss: '#E66E68',
  avatar: '#FBE2A7',
};

const dark: typeof light = {
  background: '#0B0F19',
  foreground: '#F4F5F9',
  card: '#141926',
  muted: '#202635',
  mutedForeground: '#A3ABBE',
  border: '#2A3040',
  primary: '#80A0F9',
  destructive: '#FF6467',
  success: '#4BBE7F',
  successInk: '#64D594',
  cheerInk: '#FBC865',
  miss: '#CA5551',
  avatar: '#3F3112',
};

export type Colors = typeof light;
export type ColorName = keyof Colors;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

export const fonts = {
  regular: 'InstrumentSans_400Regular',
  medium: 'InstrumentSans_500Medium',
  semibold: 'InstrumentSans_600SemiBold',
  serif: 'InstrumentSerif_400Regular_Italic',
};
