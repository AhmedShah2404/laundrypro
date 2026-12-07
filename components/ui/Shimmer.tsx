import React, { useCallback, useEffect, useState } from 'react';
import { LayoutChangeEvent, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  cancelAnimation,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';

import { useTheme } from '@/context/ThemeContext';
import { SHIMMER_LOOP_MS } from '@/lib/animations';

/** Shimmer skeleton: LinearGradient band sweeps left→right, 1.2s loop */
export function Shimmer({
  width = '100%',
  height = 12,
  radius = 12,
  style,
}: {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const [trackW, setTrackW] = useState(220);
  const x = useSharedValue(-1);

  useEffect(() => {
    const sweep = trackW + 120;
    cancelAnimation(x);
    x.value = -sweep;
    x.value = withRepeat(
      withTiming(sweep, { duration: SHIMMER_LOOP_MS, easing: Easing.linear }),
      -1,
      false,
    );
  }, [trackW, x]);

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 8) setTrackW(w);
  }, []);

  const sweepAnim = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }],
  }));

  return (
    <View
      onLayout={onLayout}
      style={[
        {
          width,
          height,
          borderRadius: radius,
          overflow: 'hidden',
          backgroundColor: colors.backgroundTertiary,
        },
        style,
      ]}
    >
      <Animated.View style={[{ width: '55%', height: '100%' }, sweepAnim]} pointerEvents="none">
        <LinearGradient
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          colors={['rgba(255,255,255,0)', colors.card, colors.background, 'rgba(255,255,255,0)']}
          locations={[0, 0.35, 0.55, 1]}
          style={{ flex: 1 }}
        />
      </Animated.View>
    </View>
  );
}
