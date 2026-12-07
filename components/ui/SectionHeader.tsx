import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '@/context/ThemeContext';
import { useIsRTL } from '@/hooks/useIsRTL';
import { colors as themeColors } from '@/constants/Theme';
import { pressScale, motion } from '@/lib/motion';

const BRAND = themeColors.primary;

export function SectionHeader({
  title,
  subtitle,
  actionLabel,
  onAction,
}: {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors } = useTheme();
  const isRTL = useIsRTL();
  return (
    <View style={{ paddingHorizontal: 20, paddingBottom: 10 }}>
      <View
        style={{
          flexDirection: isRTL ? 'row-reverse' : 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.gray900, fontSize: 18, fontWeight: '800', textAlign: isRTL ? 'right' : 'left' }}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={{ color: colors.gray500, fontSize: 12, marginTop: 3, textAlign: isRTL ? 'right' : 'left' }}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {actionLabel && onAction ? (
          <Pressable
            onPress={onAction}
            hitSlop={8}
            style={({ pressed }) => [
              {
                flexDirection: isRTL ? 'row-reverse' : 'row',
                alignItems: 'center',
                gap: 6,
                paddingVertical: 6,
                paddingHorizontal: 10,
                borderRadius: 999,
                backgroundColor: `${BRAND}10`,
              },
              pressScale(pressed, motion.scale.crisp),
            ]}
          >
            <Text style={{ color: BRAND, fontSize: 12, fontWeight: '800' }}>{actionLabel}</Text>
            <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={14} color={BRAND} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

