import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { LOGO_PATH, LOGO_VIEWBOX } from '@shared/logo';
import { useColors } from '@/lib/theme';

export function Logo({ size = 56 }: { size?: number }) {
  const c = useColors();
  return (
    <View
      accessibilityLabel="Habitual"
      accessibilityRole="image"
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.28,
        backgroundColor: c.foreground,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Svg viewBox={LOGO_VIEWBOX} width={size * 0.54} height={size * 0.56}>
        <Path d={LOGO_PATH} fill={c.background} />
      </Svg>
    </View>
  );
}
