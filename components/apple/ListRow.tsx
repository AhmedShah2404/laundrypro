import React from 'react';
import { Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { apple } from '@/components/apple/tokens';
import { useIsRTL } from '@/hooks/useIsRTL';
import { motion, pressScale } from '@/lib/motion';

export function AppleListRow({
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
          borderRadius: apple.radius.squircle,
          borderWidth: 1,
          borderColor: apple.colors.separator,
          backgroundColor: 'rgba(17,24,39,0.028)',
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
          backgroundColor: danger ? 'rgba(239,68,68,0.10)' : apple.colors.fill,
        }}
      >
        <Ionicons
          name={icon}
          size={18}
          color={danger ? apple.colors.danger : apple.colors.primary}
        />
      </View>

      <View style={{ flex: 1 }}>
        <Text
          style={{
            color: danger ? apple.colors.danger : apple.colors.labelPrimary,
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
              color: apple.colors.labelSecondary,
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
        <Text style={{ color: apple.colors.labelSecondary, fontSize: 12, fontWeight: '700' }}>
          {rightText}
        </Text>
      ) : null}

      <Ionicons
        name={isRTL ? 'chevron-back' : 'chevron-forward'}
        size={18}
        color={apple.colors.labelTertiary}
      />
    </View>
  );

  if (!onPress) return content;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [pressScale(pressed, motion.scale.crisp)]}
    >
      {content}
    </Pressable>
  );
}

