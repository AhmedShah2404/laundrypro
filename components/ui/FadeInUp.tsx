import React, { useEffect } from 'react';
import { type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  useReducedMotion,
  withDelay,
} from 'react-native-reanimated';

import { motion } from '@/lib/motion';

type Props = {
  children: React.ReactNode;
  delay?: number;
  style?: ViewStyle;
  enabled?: boolean;
};

export function FadeInUp({ children, delay = 0, style, enabled = true }: Props) {
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(reduceMotion ? 1 : enabled ? 0 : 1);
  const translateY = useSharedValue(reduceMotion ? 0 : enabled ? 8 : 0);

  useEffect(() => {
    const instant = !!reduceMotion || !enabled;
    if (instant) {
      opacity.value = 1;
      translateY.value = 0;
      return;
    }
    opacity.value = 0;
    translateY.value = 8;

    const timing = { duration: motion.duration.normal } as const;
    opacity.value = withDelay(delay, withTiming(1, timing));
    translateY.value = withDelay(delay, withTiming(0, timing));
  }, [delay, enabled, reduceMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>;
}
