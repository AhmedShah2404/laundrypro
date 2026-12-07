import React from 'react';
import { View, TextInput, type TextInputProps } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { apple } from '@/components/apple/tokens';
import { useIsRTL } from '@/hooks/useIsRTL';

export function AppleSearchField({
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
  const isRTL = useIsRTL();
  return (
    <View
      style={[
        {
          flexDirection: isRTL ? 'row-reverse' : 'row',
          alignItems: 'center',
          gap: 10,
          borderWidth: 1,
          borderColor: apple.colors.separator,
          backgroundColor: 'rgba(17,24,39,0.028)',
          borderRadius: apple.radius.squircle,
          paddingHorizontal: 14,
          paddingVertical: 10,
        },
        style,
      ]}
    >
      <Ionicons name="search" size={18} color={apple.colors.labelTertiary} />
      <TextInput
        {...props}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={apple.colors.labelTertiary}
        style={{
          flex: 1,
          fontSize: 16,
          paddingVertical: 0,
          color: apple.colors.labelPrimary,
          textAlign: isRTL ? 'right' : 'left',
        }}
        returnKeyType="search"
      />
    </View>
  );
}

