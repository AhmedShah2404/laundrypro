import React, { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';
import { Eye, EyeSlash } from 'phosphor-react-native';

import { useTheme } from '@/context/ThemeContext';
import { useIsRTL } from '@/hooks/useIsRTL';
import { hapticLight } from '@/lib/haptics';

export function Input({
  label,
  left,
  error,
  secureTextEntry,
  showPasswordToggle = true,
  value,
  ...props
}: TextInputProps & {
  label?: string;
  left?: React.ReactNode;
  error?: string;
  /** When `secureTextEntry` is set, show eye toggles only while focused or after you start typing (unless false, e.g. PIN). */
  showPasswordToggle?: boolean;
}) {
  const { colors, typography, radius } = useTheme();
  const isRTL = useIsRTL();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const isSecureField = Boolean(secureTextEntry);
  const allowToggle = isSecureField && showPasswordToggle;
  const showEye = allowToggle && (focused || String(value ?? '').length > 0);
  const obscured =
    isSecureField &&
    (!allowToggle || !showEye || !revealed);

  useEffect(() => {
    if (!showEye) setRevealed(false);
  }, [showEye]);

  return (
    <View style={{ gap: 6 }}>
      {label ? (
        <Text style={[typography.caption1, { color: colors.textSecondary, fontWeight: '600', textAlign: isRTL ? 'right' : 'left' }]}>
          {label}
        </Text>
      ) : null}
      <View
        style={{
          height: 56,
          borderRadius: radius.md,
          backgroundColor: colors.backgroundTertiary,
          borderWidth: focused ? 2 : 1,
          borderColor: error ? colors.error : focused ? colors.primary : colors.borderLight,
          paddingHorizontal: 16,
          flexDirection: isRTL ? 'row-reverse' : 'row',
          alignItems: 'center',
          gap: 10,
        }}
      >
        {left ? <View>{left}</View> : null}
        <TextInput
          {...props}
          value={value}
          secureTextEntry={isSecureField ? obscured : undefined}
          placeholderTextColor={colors.textTertiary}
          style={[
            typography.body,
            {
              flex: 1,
              color: colors.textPrimary,
              textAlign: isRTL ? 'right' : 'left',
            },
            props.style,
          ]}
          onFocus={(e) => {
            setFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            props.onBlur?.(e);
          }}
        />
        {showEye ? (
          <Pressable
            onPress={() => {
              void hapticLight();
              setRevealed((v) => !v);
            }}
            style={({ pressed }) => ({
              width: 36,
              height: 36,
              borderRadius: 18,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: pressed ? colors.primaryGhost : 'transparent',
            })}
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
          >
            {revealed ? (
              <EyeSlash size={20} color={colors.textSecondary} weight="regular" />
            ) : (
              <Eye size={20} color={colors.textSecondary} weight="regular" />
            )}
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text style={[typography.footnote, { color: colors.error, fontWeight: '600', textAlign: isRTL ? 'right' : 'left' }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

