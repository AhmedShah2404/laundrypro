import React from 'react';
import { Pressable, Text, View, type ViewStyle } from 'react-native';

import { useTheme } from '@/context/ThemeContext';
import { hapticLight } from '@/lib/haptics';
import { motion, pressScale } from '@/lib/motion';

export type SegmentedOption<T extends string> = { key: T; label: string };

export function SegmentedPills<T extends string>({
  value,
  options,
  onChange,
  style,
}: {
  value: T;
  options: SegmentedOption<T>[];
  onChange: (next: T) => void;
  style?: ViewStyle;
}) {
  const { colors, radius, typography } = useTheme();

  return (
    <View
      style={[
        {
          flexDirection: 'row',
          gap: 8,
          padding: 6,
          borderRadius: radius.full,
          backgroundColor: colors.backgroundTertiary,
          borderWidth: 1,
          borderColor: colors.border,
        },
        style,
      ]}
    >
      {options.map((opt) => {
        const active = opt.key === value;
        return (
          <Pressable
            key={opt.key}
            onPress={() => {
              if (active) return;
              void hapticLight();
              onChange(opt.key);
            }}
            style={({ pressed }) => [
              {
                flex: 1,
                height: 34,
                borderRadius: radius.full,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: active ? colors.primary : 'transparent',
                ...pressScale(pressed, motion.scale.crisp),
              },
            ]}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            <Text
              style={[
                typography.caption1,
                {
                  color: active ? '#fff' : colors.textSecondary,
                  fontWeight: active ? '700' : '600',
                },
              ]}
              numberOfLines={1}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

