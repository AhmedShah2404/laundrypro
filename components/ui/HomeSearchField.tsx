import React from 'react';
import { View, TextInput, type TextInputProps } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '@/context/ThemeContext';
import { useIsRTL } from '@/hooks/useIsRTL';

/** Home/catalog search — themed; replaces legacy Apple search field. */
export function HomeSearchField({
  value,
  onChangeText,
  placeholder,
  style,
  ...props
}: Omit<TextInputProps, 'value' | 'onChangeText'> & {
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
}) {
  const { colors, radius } = useTheme();
  const isRTL = useIsRTL();
  return (
    <View
      style={[
        {
          flexDirection: isRTL ? 'row-reverse' : 'row',
          alignItems: 'center',
          gap: 10,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.backgroundSecondary,
          borderRadius: radius.xxl,
          paddingHorizontal: 14,
          paddingVertical: 10,
        },
        style,
      ]}
    >
      <Ionicons name="search" size={18} color={colors.textTertiary} />
      <TextInput
        {...props}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textTertiary}
        style={{
          flex: 1,
          fontSize: 16,
          paddingVertical: 0,
          color: colors.textPrimary,
          textAlign: isRTL ? 'right' : 'left',
        }}
        returnKeyType="search"
      />
    </View>
  );
}
