import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

/**
 * Squircle: iOS-style continuous-curvature container.
 * Approximated with a 28-radius rounded rect (Apple uses 22 for app icons,
 * we use 28 for cards per the design system).
 */
export function Squircle({
  children,
  radius = 28,
  style,
  elevation = 'sm',
  bg = '#FFFFFF',
}: {
  children?: React.ReactNode;
  radius?: number;
  style?: StyleProp<ViewStyle>;
  elevation?: 'none' | 'sm' | 'md' | 'lg';
  bg?: string;
}) {
  const shadow =
    elevation === 'none'
      ? null
      : elevation === 'lg'
        ? { shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.12, shadowRadius: 28, elevation: 12 }
        : elevation === 'md'
          ? { shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.08, shadowRadius: 18, elevation: 6 }
          : { shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 2 };

  return (
    <View
      style={[
        {
          backgroundColor: bg,
          borderRadius: radius,
          shadowColor: '#240454',
        },
        shadow as any,
        style,
      ]}
    >
      {children}
    </View>
  );
}
