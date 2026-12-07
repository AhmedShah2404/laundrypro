import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/context/ThemeContext';

/** Squircle surface per design system (#card + shadow.card) */
export function Card({
  children,
  style,
  radius,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  radius?: number;
}) {
  const { colors, radii, shadows } = useTheme();
  const r = radius ?? radii.squircleCard;

  return (
    <View
      style={[
        {
          backgroundColor: colors.card,
          borderWidth: 1,
          borderColor: colors.glassBorderOnGlass,
          borderRadius: r,
          ...shadows.card,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
