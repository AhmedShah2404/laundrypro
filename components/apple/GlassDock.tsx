import React from 'react';
import { Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { GlassSurface } from '@/components/ui/GlassSurface';
import { apple } from '@/components/apple/tokens';
import { pressScale, motion } from '@/lib/motion';
import { hapticLight } from '@/lib/haptics';

export function GlassDock({
  title,
  subtitle,
  rightText,
  ctaLabel,
  onPress,
  style,
}: {
  title: string;
  subtitle?: string;
  rightText?: string;
  ctaLabel?: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ position: 'absolute', left: 12, right: 12, bottom: 0 }, style]}>
      <Pressable
        onPress={() => {
          void hapticLight();
          onPress();
        }}
        style={({ pressed }) => [pressScale(pressed, motion.scale.soft)]}
      >
        <GlassSurface
          intensity={34}
          tint="light"
          style={{
            borderRadius: apple.radius.dock,
            overflow: 'hidden',
            paddingHorizontal: 14,
            paddingVertical: 12,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 12,
                backgroundColor: apple.colors.fill,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="cart" size={18} color={apple.colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: apple.colors.labelPrimary, fontWeight: '800', fontSize: 14 }} numberOfLines={1}>
                {title}
              </Text>
              {subtitle ? (
                <Text style={{ color: apple.colors.labelSecondary, fontSize: 12, marginTop: 2 }} numberOfLines={1}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 6 }}>
            {rightText ? (
              <Text style={{ color: apple.colors.primary, fontSize: 15, fontWeight: '900' }}>{rightText}</Text>
            ) : null}
            {ctaLabel ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  backgroundColor: apple.colors.primary,
                  paddingHorizontal: 10,
                  paddingVertical: 7,
                  borderRadius: apple.radius.pill,
                }}
              >
                <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>{ctaLabel}</Text>
                <Ionicons name="chevron-forward" size={14} color="#fff" />
              </View>
            ) : null}
          </View>
        </GlassSurface>
      </Pressable>
    </View>
  );
}

