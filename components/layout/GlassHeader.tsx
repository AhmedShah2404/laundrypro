import React, { useMemo } from 'react';
import { Platform, Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { CaretLeft } from 'phosphor-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/context/ThemeContext';
import { hapticLight } from '@/lib/haptics';
import { useIsRTL } from '@/hooks/useIsRTL';

export function GlassHeader({
  title,
  onBack,
  right,
  style,
  opacity = 0.72,
}: {
  title?: string;
  onBack?: (() => void) | null;
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  opacity?: number;
}) {
  const { colors, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const isRTL = useIsRTL();

  const bg = useMemo(() => {
    // expo-blur still benefits from a fallback color on Android.
    const alpha = Math.max(0, Math.min(1, opacity));
    return `rgba(255,255,255,${alpha})`;
  }, [opacity]);

  return (
    <View
      style={[
        {
          paddingTop: insets.top,
          borderBottomWidth: 0.5,
          borderBottomColor: colors.border,
        },
        style,
      ]}
    >
      <BlurView intensity={Platform.OS === 'ios' ? 14 : 12} tint="light">
        <View
          style={{
            height: 54,
            backgroundColor: bg,
            paddingHorizontal: 16,
            flexDirection: isRTL ? 'row-reverse' : 'row',
            alignItems: 'center',
          }}
        >
          <View style={{ width: 44, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
            {onBack ? (
              <Pressable
                onPress={() => {
                  void hapticLight();
                  onBack();
                }}
                style={({ pressed }) => ({
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: pressed ? colors.primaryGhost : 'transparent',
                  transform: [{ scale: pressed ? 0.97 : 1 }],
                })}
                accessibilityRole="button"
                accessibilityLabel="Back"
              >
                <CaretLeft
                  size={28}
                  weight="regular"
                  color={colors.textPrimary}
                  mirrored={isRTL}
                />
              </Pressable>
            ) : null}
          </View>

          <View style={{ flex: 1, alignItems: 'center' }}>
            {title ? (
              <Text
                numberOfLines={1}
                style={[
                  typography.headline,
                  { color: colors.textPrimary },
                ]}
              >
                {title}
              </Text>
            ) : null}
          </View>

          <View style={{ width: 44, alignItems: isRTL ? 'flex-start' : 'flex-end' }}>{right}</View>
        </View>
      </BlurView>
    </View>
  );
}

