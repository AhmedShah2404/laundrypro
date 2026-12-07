import { useEffect } from 'react';
import {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  Easing,
} from 'react-native-reanimated';

import { staggerDelayForIndex } from '@/lib/animations';

/**
 * List item stagger: opacity 0→1, translateY 14→0 after `index × 40ms` delay.
 */
export function useStaggerEnterStyle(index: number, enabled = true): ReturnType<typeof useAnimatedStyle> {
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(reduceMotion ? 1 : enabled ? 0 : 1);
  const ty = useSharedValue(reduceMotion ? 0 : enabled ? 14 : 0);

  useEffect(() => {
    const instant = !!reduceMotion || !enabled;
    if (instant) {
      opacity.value = 1;
      ty.value = 0;
      return;
    }
    const delay = staggerDelayForIndex(index);
    opacity.value = 0;
    ty.value = 14;
    const t = { duration: 280, easing: Easing.out(Easing.cubic) };
    opacity.value = withDelay(delay, withTiming(1, t));
    ty.value = withDelay(delay, withTiming(0, t));
  }, [index, enabled, reduceMotion]);

  return useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: ty.value }],
  }));
}
