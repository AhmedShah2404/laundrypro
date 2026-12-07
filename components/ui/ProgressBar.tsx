import React, { useEffect } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { useTheme } from '@/context/ThemeContext';
import { motion } from '@/lib/motion';

export function ProgressBar({
  /** 0..1 */
  progress,
  height = 6,
  style,
}: {
  progress: number;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const p = useSharedValue(Math.max(0, Math.min(1, progress)));

  useEffect(() => {
    const target = Math.max(0, Math.min(1, progress));
    p.value = withSpring(target, {
      stiffness: motion.progress.stiffness,
      damping: motion.progress.damping,
    });
  }, [progress, p]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${p.value * 100}%`,
  }));

  return (
    <View
      style={[
        {
          height,
          backgroundColor: 'rgba(13,13,13,0.06)',
          borderRadius: height / 2,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      <Animated.View
        style={[
          { height: '100%', borderRadius: height / 2, backgroundColor: colors.primary },
          fillStyle,
        ]}
      />
    </View>
  );
}
