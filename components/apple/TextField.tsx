import React, { useMemo, useState } from 'react';
import { Pressable, TextInput, View, Text, type TextInputProps } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { apple } from '@/components/apple/tokens';
import { useIsRTL } from '@/hooks/useIsRTL';

export function AppleTextField({
  label,
  hint,
  error,
  allowPasswordReveal,
  ...props
}: TextInputProps & {
  label: string;
  hint?: string;
  error?: string;
  allowPasswordReveal?: boolean;
}) {
  const isRTL = useIsRTL();
  const isPassword = Boolean(props.secureTextEntry);
  const canReveal = Boolean(allowPasswordReveal && isPassword);
  const [revealed, setRevealed] = useState(false);
  const secure = useMemo(() => (isPassword ? !revealed : false), [isPassword, revealed]);

  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={{ color: apple.colors.labelSecondary, fontSize: 12, fontWeight: '700', marginBottom: 6, textAlign: isRTL ? 'right' : 'left' }}>
        {label}
      </Text>
      <View
        style={{
          flexDirection: isRTL ? 'row-reverse' : 'row',
          alignItems: 'center',
          backgroundColor: 'rgba(17,24,39,0.035)',
          borderColor: error ? apple.colors.danger : apple.colors.separator,
          borderWidth: 1,
          borderRadius: apple.radius.squircle,
          paddingHorizontal: 14,
        }}
      >
        <TextInput
          {...props}
          secureTextEntry={canReveal ? secure : props.secureTextEntry}
          placeholderTextColor={apple.colors.labelTertiary}
          style={[
            {
              flex: 1,
              paddingVertical: 12,
              fontSize: 16,
              color: apple.colors.labelPrimary,
              textAlign: isRTL ? 'right' : 'left',
            },
            props.style,
          ]}
        />
        {canReveal ? (
          <Pressable
            onPress={() => setRevealed((v) => !v)}
            style={({ pressed }) => [
              {
                width: 36,
                height: 36,
                borderRadius: 18,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: pressed ? apple.colors.fill : 'transparent',
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
          >
            <Ionicons
              name={revealed ? 'eye-off-outline' : 'eye-outline'}
              size={18}
              color={apple.colors.labelSecondary}
            />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text style={{ marginTop: 6, color: apple.colors.danger, fontSize: 12, fontWeight: '600', textAlign: isRTL ? 'right' : 'left' }}>
          {error}
        </Text>
      ) : hint ? (
        <Text style={{ marginTop: 6, color: apple.colors.labelSecondary, fontSize: 12, textAlign: isRTL ? 'right' : 'left' }}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

