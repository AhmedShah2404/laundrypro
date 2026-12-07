import React from 'react';
import { Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '@/context/ThemeContext';
import { useIsRTL } from '@/hooks/useIsRTL';
import { motion, pressScale } from '@/lib/motion';

export function AdminListRow({
  icon,
  title,
  subtitle,
  onPress,
  rightText,
  danger,
  style,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  rightText?: string;
  danger?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, radius } = useTheme();
  const isRTL = useIsRTL();
  const content = (
    <View
      style={[
        {
          flexDirection: isRTL ? 'row-reverse' : 'row',
          alignItems: 'center',
          gap: 12,
          paddingVertical: 14,
          paddingHorizontal: 14,
          borderRadius: radius.xxl,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.backgroundSecondary,
        },
        style,
      ]}
    >
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 14,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: danger ? 'rgba(255, 59, 48, 0.10)' : colors.primaryGhost,
        }}
      >
        <Ionicons name={icon} size={18} color={danger ? colors.error : colors.primary} />
      </View>

      <View style={{ flex: 1 }}>
        <Text
          style={{
            color: danger ? colors.error : colors.textPrimary,
            fontSize: 15,
            fontWeight: '800',
            textAlign: isRTL ? 'right' : 'left',
          }}
          numberOfLines={1}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={{
              marginTop: 2,
              color: colors.textSecondary,
              fontSize: 12,
              lineHeight: 16,
              textAlign: isRTL ? 'right' : 'left',
            }}
            numberOfLines={2}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>

      {rightText ? (
        <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '700' }}>{rightText}</Text>
      ) : null}

      <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={18} color={colors.textTertiary} />
    </View>
  );

  if (!onPress) return content;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [pressScale(pressed, motion.scale.crisp)]}>
      {content}
    </Pressable>
  );
}
