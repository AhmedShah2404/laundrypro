import React, { useEffect } from 'react';
import { type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  useReducedMotion,
  withDelay,
} from 'react-native-reanimated';

import { ENTRY_SCREEN_MS } from '@/lib/animations';

type Props = {
  children: React.ReactNode;
  delay?: number;
  /** Entrance duration in ms. Default global screen entry (`ENTRY_SCREEN_MS`). Auth may pass 300. */
  durationMs?: number;
  /** Positive = slides up into place from below (`+20` is default frame entry). */
  translateFrom?: number;
  style?: ViewStyle;
  enabled?: boolean;
};

/** Screen entry + optional slide; Reanimated timing ease-out cubic */
export function FadeInDown({
  children,
  delay = 0,
  durationMs = ENTRY_SCREEN_MS,
  translateFrom = 20,
  style,
  enabled = true,
}: Props) {
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(reduceMotion ? 1 : enabled ? 0 : 1);
  const translateY = useSharedValue(reduceMotion ? 0 : enabled ? translateFrom : 0);

  useEffect(() => {
    const instant = !!reduceMotion || !enabled;
    if (instant) {
      opacity.value = 1;
      translateY.value = 0;
      return;
    }
    opacity.value = 0;
    translateY.value = translateFrom;

    const timing = {
      duration: durationMs,
      easing: Easing.out(Easing.cubic),
    };
    opacity.value = withDelay(delay, withTiming(1, timing));
    translateY.value = withDelay(delay, withTiming(0, timing));
  }, [delay, durationMs, enabled, translateFrom, reduceMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>;
}
