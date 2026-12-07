import React, { useEffect } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { House, Receipt, User, Sparkle } from 'phosphor-react-native';

import { useTheme } from '@/context/ThemeContext';
import { hapticLight } from '@/lib/haptics';
import { springPressInteraction, SCALE_PRESS_DEFAULT } from '@/lib/animations';

export type TabKey = 'home' | 'orders' | 'loomi' | 'profile';

const ICONS: Record<TabKey, React.ComponentType<{ size?: number; weight?: 'regular' | 'bold' | 'duotone'; color?: string }>> = {
  home: House,
  orders: Receipt,
  loomi: Sparkle,
  profile: User,
};

/** Glass nav: blur 24, active icon lifts -2 via spring + press micro-spring scale */
export function GlassTabBar({
  active,
  onChange,
  labels,
  hints,
}: {
  active: TabKey;
  onChange: (key: TabKey) => void;
  labels: Record<TabKey, string>;
  hints?: Partial<Record<TabKey, string>>;
}) {
  const { colors, typography, radii, spacing } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: spacing.screen,
        right: spacing.screen,
        bottom: Math.max(10, insets.bottom + 4),
      }}
    >
      <View style={{ borderRadius: radii.squircleCard, overflow: 'hidden' }}>
        <BlurView intensity={Platform.OS === 'ios' ? 24 : 18} tint="light">
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: colors.glassNavBg,
              paddingVertical: 10,
              paddingHorizontal: 6,
              borderRadius: radii.squircleCard,
              borderWidth: 1,
              borderColor: colors.glassBorderOnGlass,
            }}
          >
            {(Object.keys(labels) as TabKey[]).map((k) => (
              <TabItem
                key={k}
                isActive={active === k}
                label={labels[k]}
                hint={hints?.[k]}
                Icon={ICONS[k]}
                onTabPress={() => {
                  void hapticLight();
                  onChange(k);
                }}
                colors={colors}
                typography={typography}
              />
            ))}
          </View>
        </BlurView>
      </View>
    </View>
  );
}

function TabItem({
  isActive,
  label,
  hint,
  Icon,
  onTabPress,
  colors,
  typography,
}: {
  isActive: boolean;
  label: string;
  hint?: string;
  Icon: React.ComponentType<{ size?: number; weight?: 'regular' | 'bold' | 'duotone'; color?: string }>;
  onTabPress: () => void;
  colors: typeof import('@/lib/theme').LightTheme.colors;
  typography: typeof import('@/lib/theme').LightTheme.typography;
}) {
  const pressScale = useSharedValue(1);
  const iconLift = useSharedValue(isActive ? -2 : 0);

  useEffect(() => {
    iconLift.value = withSpring(isActive ? -2 : 0, springPressInteraction);
  }, [isActive, iconLift]);

  const rowStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: iconLift.value }],
  }));

  const weight = isActive ? ('bold' as const) : ('regular' as const);

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: isActive }}
      accessibilityLabel={label}
      accessibilityHint={hint}
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
      onPressIn={() => {
        pressScale.value = withSpring(SCALE_PRESS_DEFAULT, springPressInteraction);
      }}
      onPressOut={() => {
        pressScale.value = withSpring(1, springPressInteraction);
      }}
      onPress={onTabPress}
    >
      <Animated.View style={[{ alignItems: 'center', gap: 4, paddingVertical: 2, paddingHorizontal: 4 }, rowStyle]}>
        <Animated.View style={iconStyle}>
          <Icon size={28} weight={weight} color={isActive ? colors.primary : colors.textSecondary} />
        </Animated.View>
        <Text
          style={[
            typography.caption2,
            {
              fontSize: 10,
              letterSpacing: 0.35,
              color: isActive ? colors.primary : colors.textSecondary,
            },
          ]}
        >
          {label.toUpperCase()}
        </Text>
      </Animated.View>
    </Pressable>
  );
}
