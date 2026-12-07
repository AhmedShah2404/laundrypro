import React from 'react';
import { ActivityIndicator, Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { apple } from '@/components/apple/tokens';
import { pressScale, motion } from '@/lib/motion';

export function ApplePrimaryButton({
  label,
  icon,
  loading,
  disabled,
  onPress,
  style,
}: {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const isDisabled = !!disabled || !!loading;
  return (
    <Pressable
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        {
          height: 52,
          borderRadius: apple.radius.squircle,
          backgroundColor: isDisabled ? 'rgba(17,24,39,0.10)' : apple.colors.primary,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: 10,
        },
        pressScale(pressed && !isDisabled, motion.scale.soft),
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={18} color="#fff" /> : null}
          <Text style={{ color: '#fff', fontWeight: '900', fontSize: 15 }}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

export function AppleSecondaryButton({
  label,
  icon,
  disabled,
  onPress,
  style,
}: {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        {
          height: 48,
          borderRadius: apple.radius.squircle,
          backgroundColor: 'rgba(17,24,39,0.035)',
          borderWidth: 1,
          borderColor: apple.colors.separator,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: 10,
          opacity: disabled ? 0.55 : 1,
        },
        pressScale(pressed && !disabled, motion.scale.crisp),
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={18} color={apple.colors.primary} /> : null}
      <Text style={{ color: apple.colors.labelPrimary, fontWeight: '800', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

