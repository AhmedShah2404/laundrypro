import React from 'react';
import { TextInput, View, type ViewStyle } from 'react-native';
import { MagnifyingGlass } from 'phosphor-react-native';

import { useTheme } from '@/context/ThemeContext';

export function SearchPill({
  value,
  onChange,
  placeholder,
  style,
  rtl,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  style?: ViewStyle;
  rtl?: boolean;
}) {
  const { colors, radius, typography } = useTheme();
  const isRTL = !!rtl;
  return (
    <View
      style={[
        {
          height: 42,
          borderRadius: radius.full,
          paddingHorizontal: 12,
          flexDirection: isRTL ? 'row-reverse' : 'row',
          alignItems: 'center',
          gap: 10,
          backgroundColor: colors.backgroundSecondary,
          borderWidth: 1,
          borderColor: colors.border,
        },
        style,
      ]}
    >
      <MagnifyingGlass size={18} color={colors.textTertiary} weight="regular" />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textTertiary}
        style={[
          typography.callout,
          {
            flex: 1,
            color: colors.textPrimary,
            paddingVertical: 0,
            textAlign: isRTL ? 'right' : 'left',
          },
        ]}
        returnKeyType="search"
      />
    </View>
  );
}

