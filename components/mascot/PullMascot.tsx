import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/context/ThemeContext';

export function PullMascot({
  pullProgress,
  refreshing,
  align = 'right',
}: {
  /** 0..1 where 1 = max pull */
  pullProgress: number;
  refreshing: boolean;
  align?: 'left' | 'right';
}) {
  const { colors } = useTheme();
  const pull = useSharedValue(0);
  const idle = useSharedValue(0);

  useEffect(() => {
    if (refreshing) return;
    pull.value = withTiming(pullProgress, { duration: 80, easing: Easing.out(Easing.quad) });
  }, [pullProgress, refreshing, pull]);

  useEffect(() => {
    if (refreshing) return;
    cancelAnimation(idle);
    if (pullProgress < 0.01) {
      idle.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }),
          withTiming(0, { duration: 1100, easing: Easing.inOut(Easing.quad) }),
        ),
        -1,
        false,
      );
    } else {
      idle.value = withTiming(0, { duration: 150 });
    }
    return () => cancelAnimation(idle);
  }, [refreshing, pullProgress, idle]);

  useEffect(() => {
    if (!refreshing) return;
    cancelAnimation(idle);
    pull.value = withSpring(0, { damping: 14, stiffness: 160 });
    idle.value = withSequence(
      withTiming(0.6, { duration: 140 }),
      withTiming(0, { duration: 260 }),
    );
  }, [refreshing, pull, idle]);

  const wrapStyle = useAnimatedStyle(() => ({
    opacity: interpolate(pull.value, [0, 1], [0.9, 1]),
    transform: [
      {
        translateY:
          interpolate(pull.value, [0, 1], [0, 18]) + interpolate(idle.value, [0, 1], [0, -4]),
      },
      { scale: interpolate(pull.value, [0, 1], [1, 1.02]) },
    ],
  }));

  const rotDeg = align === 'right' ? -22 : 22;
  const armStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(pull.value, [0, 1], [0, -14]) },
      { rotate: `${interpolate(pull.value, [0, 1], [0, rotDeg])}deg` },
    ],
  }));

  const handStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(pull.value, [0, 1], [1, 1.15]) }],
  }));

  const bodyStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: interpolate(pull.value, [0, 1], [1, 0.92]) }],
  }));

  const containerSide = align === 'right' ? { right: 14 } : { left: 14 };

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          top: 8,
          zIndex: 50,
          width: 88,
          height: 88,
          alignItems: 'center',
          justifyContent: 'center',
          ...containerSide,
        },
        wrapStyle,
      ]}
    >
      <View
        style={{
          width: 88,
          height: 88,
          borderRadius: 28,
          backgroundColor: colors.glassBg,
          borderWidth: 1,
          borderColor: colors.border,
          shadowColor: colors.glassShadow,
          shadowOpacity: 0.6,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 8 },
          elevation: 6,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Animated.View style={[{ alignItems: 'center' }, bodyStyle]}>
          <View
            style={{
              width: 30,
              height: 30,
              borderRadius: 15,
              backgroundColor: colors.backgroundTertiary,
              borderWidth: 1,
              borderColor: colors.border,
              marginBottom: 6,
            }}
          />
          <View
            style={{
              width: 34,
              height: 24,
              borderRadius: 14,
              backgroundColor: colors.backgroundSecondary,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          />
        </Animated.View>

        <Animated.View
          style={[
            {
              position: 'absolute',
              top: 18,
              [align === 'right' ? 'right' : 'left']: 10,
              width: 26,
              height: 26,
              alignItems: 'center',
              justifyContent: 'flex-end',
            } as const,
            armStyle,
          ]}
        >
          <View
            style={{
              width: 10,
              height: 16,
              borderRadius: 6,
              backgroundColor: colors.backgroundSecondary,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          />
          <Animated.View
            style={[
              {
                width: 12,
                height: 12,
                borderRadius: 6,
                backgroundColor: colors.backgroundTertiary,
                borderWidth: 1,
                borderColor: colors.border,
                marginTop: -2,
              },
              handStyle,
            ]}
          />
        </Animated.View>
      </View>
    </Animated.View>
  );
}
