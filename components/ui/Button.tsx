import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';

import { useTheme } from '@/context/ThemeContext';
import { hapticLight, hapticMedium, hapticSuccess } from '@/lib/haptics';
import { springPressInteraction, SCALE_PRESS_DEFAULT } from '@/lib/animations';

type Variant = 'primary' | 'secondary' | 'ghost' | 'gradient';
type Size = 'sm' | 'md' | 'lg';

export function Button({
  label,
  onPress,
  loading,
  disabled,
  variant = 'primary',
  size = 'md',
  style,
  haptic = variant === 'primary' || variant === 'gradient' ? 'medium' : 'light',
  left,
  right,
  fullWidth = true,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: Variant;
  size?: Size;
  style?: StyleProp<ViewStyle>;
  haptic?: 'light' | 'medium' | 'success' | 'none';
  left?: React.ReactNode;
  right?: React.ReactNode;
  fullWidth?: boolean;
}) {
  const { colors, typography, radii } = useTheme();
  const scale = useSharedValue(1);

  const palette = (() => {
    if (variant === 'primary') return { bg: colors.primary, fg: '#fff', border: 'transparent' };
    if (variant === 'secondary') return { bg: colors.lavender100, fg: colors.primary, border: 'transparent' };
    if (variant === 'gradient') return { bg: 'transparent', fg: '#fff', border: 'transparent' };
    return { bg: 'transparent', fg: colors.primary, border: 'transparent' };
  })();

  const heightFor: Record<Size, number> = { sm: 42, md: 52, lg: 56 };

  const fireHaptic = () => {
    if (haptic === 'none') return;
    if (haptic === 'success') return void hapticSuccess();
    if (haptic === 'medium') return void hapticMedium();
    return void hapticLight();
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: disabled ? 0.55 : 1,
  }));

  const inner = (
    <View
      style={{
        height: heightFor[size],
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        paddingHorizontal: 18,
      }}
    >
      {left ? <View>{left}</View> : null}
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <Text
          style={[
            typography.body,
            { color: palette.fg, fontSize: size === 'sm' ? 14 : 16, fontWeight: '600' },
          ]}
        >
          {label}
        </Text>
      )}
      {right ? <View>{right}</View> : null}
    </View>
  );

  return (
    <Pressable
      disabled={disabled || loading}
      onPressIn={() => {
        if (!disabled && !loading) {
          runOnJS(fireHaptic)();
          scale.value = withSpring(SCALE_PRESS_DEFAULT, springPressInteraction);
        }
      }}
      onPressOut={() => {
        scale.value = withSpring(1, springPressInteraction);
      }}
      onPress={onPress}
      style={fullWidth ? { width: '100%' } : undefined}
    >
      <Animated.View
        style={[
          {
            borderRadius: radii.pill,
            backgroundColor: palette.bg,
            overflow: 'hidden',
          },
          animatedStyle,
          style,
        ]}
      >
        {variant === 'gradient' ? (
          <LinearGradient
            colors={[colors.gradientFrom, colors.gradientTo]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ borderRadius: radii.pill }}
          >
            {inner}
          </LinearGradient>
        ) : (
          inner
        )}
      </Animated.View>
    </Pressable>
  );
}
