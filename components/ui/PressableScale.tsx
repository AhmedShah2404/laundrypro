import React from 'react';
import { Pressable, type GestureResponderEvent, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { hapticLight, hapticMedium, hapticSuccess } from '@/lib/haptics';
import { springPressInteraction, SCALE_PRESS_DEFAULT } from '@/lib/animations';

type Haptic = 'none' | 'light' | 'medium' | 'success';

export type PressableScaleProps = Omit<PressableProps, 'style' | 'children'> & {
  children: React.ReactNode;
  /** Spec: interactive press scale → 0.96 */
  scaleTo?: number;
  /** Haptic on press-in. Default `light`. */
  haptic?: Haptic;
  /** Container style. */
  style?: StyleProp<ViewStyle>;
};

export function PressableScale({
  children,
  scaleTo = SCALE_PRESS_DEFAULT,
  haptic = 'light',
  style,
  onPress,
  onPressIn,
  onPressOut,
  disabled,
  ...rest
}: PressableScaleProps) {
  const scale = useSharedValue(1);

  const fireHaptic = () => {
    if (haptic === 'none') return;
    if (haptic === 'medium') return void hapticMedium();
    if (haptic === 'success') return void hapticSuccess();
    return void hapticLight();
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Pressable
      {...rest}
      disabled={disabled}
      onPressIn={(e: GestureResponderEvent) => {
        if (!disabled) {
          runOnJS(fireHaptic)();
          scale.value = withSpring(scaleTo, springPressInteraction);
        }
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.value = withSpring(1, springPressInteraction);
        onPressOut?.(e);
      }}
      onPress={onPress}
    >
      <Animated.View style={[animatedStyle, style]}>{children}</Animated.View>
    </Pressable>
  );
}
