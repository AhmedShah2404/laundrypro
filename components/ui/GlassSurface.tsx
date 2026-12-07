import React from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';

import { useTheme } from '@/context/ThemeContext';

export function GlassSurface({
  children,
  style,
  intensity = 48,
  tint = 'light',
  fallbackOpacity = 0.72,
}: {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  intensity?: number;
  tint?: 'light' | 'default' | 'dark';
  fallbackOpacity?: number;
}) {
  const { colors } = useTheme();
  const border = colors.border;
  const bg =
    tint === 'dark'
      ? `rgba(10,12,24,${Math.max(0, Math.min(1, fallbackOpacity))})`
      : `rgba(255,255,255,${Math.max(0, Math.min(1, fallbackOpacity))})`;

  // BlurView is best on iOS; on Android it still works but can be heavier.
  // Provide a consistent fallback surface if blur is not available.
  if (Platform.OS === 'web') {
    return (
      <View
        style={[
          {
            backgroundColor: bg,
            borderColor: border,
            borderWidth: 1,
          },
          style,
        ]}
      >
        {children}
      </View>
    );
  }

  return (
    <BlurView
      intensity={intensity}
      tint={tint}
      style={[
        {
          backgroundColor: bg,
          borderColor: border,
          borderWidth: 1,
        },
        style as any,
      ]}
    >
      {children}
    </BlurView>
  );
}

