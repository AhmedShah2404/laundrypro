import React, { useEffect, useState } from 'react';
import { Platform, Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Eye, EyeSlash } from 'phosphor-react-native';
import { Feather } from '@expo/vector-icons';

import { useTheme } from '@/context/ThemeContext';
import { useIsRTL } from '@/hooks/useIsRTL';
import { hapticLight } from '@/lib/haptics';
import { springPressInteraction } from '@/lib/animations';

type Props = TextInputProps & {
  /** Left icon slot; use `Feather mail` etc. Omit when using preset `presetIcon`. */
  left?: React.ReactNode;
  /** Renders Feather `mail` on the left (spec: email field). */
  presetIcon?: 'mail';
  error?: string;
  secureTextEntry?: boolean;
  showPasswordToggle?: boolean;
};

/** Auth glass-card fields: Lavender focus ring, subtle spring scale on focus (1.005). */
export function AuthGlassField({
  presetIcon,
  left,
  error,
  secureTextEntry,
  showPasswordToggle = true,
  value,
  style,
  onFocus,
  onBlur,
  ...props
}: Props) {
  const { colors, typography, radii } = useTheme();
  const isRTL = useIsRTL();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const scale = useSharedValue(1);

  const isSecure = Boolean(secureTextEntry);
  const allowToggle = isSecure && showPasswordToggle;
  const showEye = allowToggle && (focused || String(value ?? '').length > 0);
  const obscured = isSecure && (!allowToggle || !showEye || !revealed);

  useEffect(() => {
    if (!showEye) setRevealed(false);
  }, [showEye]);

  useEffect(() => {
    scale.value = withSpring(focused ? 1.005 : 1, springPressInteraction);
  }, [focused, scale]);

  const glow = focused ? colors.authInputBorderFocus : colors.authInputBorderIdle;
  const leftNode =
    left ??
    (presetIcon === 'mail' ? (
      <Feather name="mail" size={20} color={colors.textSecondary} />
    ) : null);

  const scaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <View style={{ gap: 6 }}>
      <Animated.View
        style={[
          scaleStyle,
          {
            borderRadius: radii.inputField,
            overflow: Platform.OS === 'android' ? 'hidden' : 'visible',
            borderWidth: focused ? 2 : 1,
            borderColor: error ? colors.destructive : glow,
            backgroundColor: 'rgba(255,255,255,0.42)',
          },
        ]}
      >
        <View
          style={{
            minHeight: 52,
            borderRadius: radii.inputField,
            paddingHorizontal: 14,
            flexDirection: isRTL ? 'row-reverse' : 'row',
            alignItems: 'center',
            gap: 10,
          }}
        >
          {leftNode ? <View style={{ opacity: 0.95 }}>{leftNode}</View> : null}
          <TextInput
            {...props}
            value={value}
            secureTextEntry={isSecure ? obscured : undefined}
            placeholderTextColor={colors.textTertiary}
            style={[
              typography.body,
              {
                flex: 1,
                paddingVertical: 14,
                color: colors.textPrimary,
                textAlign: isRTL ? 'right' : 'left',
              },
              style,
            ]}
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
          />
          {showEye ? (
            <Pressable
              onPress={() => {
                void hapticLight();
                setRevealed((v) => !v);
              }}
              hitSlop={8}
              style={({ pressed }) => ({
                width: 38,
                height: 38,
                borderRadius: 19,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: pressed ? colors.accentMuted : 'transparent',
              })}
              accessibilityRole="button"
              accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
            >
              {revealed ? (
                <EyeSlash size={22} weight="regular" color={colors.textSecondary} />
              ) : (
                <Eye size={22} weight="regular" color={colors.textSecondary} />
              )}
            </Pressable>
          ) : null}
        </View>
      </Animated.View>
      {error ? (
        <Text
          style={[
            typography.caption,
            { color: colors.destructive, fontWeight: '600', textAlign: isRTL ? 'right' : 'left' },
          ]}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}
