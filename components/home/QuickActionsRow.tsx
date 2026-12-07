import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { useTheme } from '@/context/ThemeContext';
import { useIsRTL } from '@/hooks/useIsRTL';
import { borderRadius, colors as themeColors } from '@/constants/Theme';
import { pressScale, motion } from '@/lib/motion';
import { hapticLight } from '@/lib/haptics';

const ACCENT = themeColors.accent;

const ACTIONS: {
  key: string;
  labelKey: string;
  subKey: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    key: 'schedule',
    labelKey: 'home.schedule',
    subKey: 'home.scheduleDesc',
    icon: 'calendar-outline',
  },
  {
    key: 'reorder',
    labelKey: 'home.reorder',
    subKey: 'home.reorderDesc',
    icon: 'repeat-outline',
  },
  {
    key: 'gift',
    labelKey: 'home.gift',
    subKey: 'home.giftDesc',
    icon: 'gift-outline',
  },
];

export function QuickActionsRow() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const isRTL = useIsRTL();

  const onPress = (key: string) => {
    void hapticLight();
    if (key === 'schedule') {
      router.push('/schedule');
      return;
    }
    if (key === 'reorder') {
      router.push('/reorder');
      return;
    }
    if (key === 'gift') {
      router.push('/gift');
      return;
    }
  };

  return (
    <View style={styles.section}>
      <Text
        style={[
          styles.h2,
          { color: colors.gray900, textAlign: isRTL ? 'right' : 'left' },
        ]}
      >
        {t('home.quickActionsTitle')}
      </Text>
      <View
        style={[
          styles.row,
          { flexDirection: isRTL ? 'row-reverse' : 'row' },
        ]}
      >
        {ACTIONS.map((a) => (
          <Pressable
            key={a.key}
            onPress={() => onPress(a.key)}
            style={({ pressed }) => [
              styles.card,
              {
                backgroundColor: colors.white,
                shadowColor: '#000',
                ...pressScale(pressed, motion.scale.crisp),
              },
            ]}
          >
            <View style={[styles.iconBg, { backgroundColor: `${themeColors.primary}12` }]}>
              <Ionicons name={a.icon} size={22} color={ACCENT} />
            </View>
            <Text
              style={[
                styles.title,
                { color: colors.gray900, textAlign: 'center' },
              ]}
            >
              {t(a.labelKey)}
            </Text>
            <Text
              style={[
                styles.sub,
                { color: colors.gray500, textAlign: 'center' },
              ]}
              numberOfLines={2}
            >
              {t(a.subKey)}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  h2: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 12,
  },
  row: {
    gap: 10,
  },
  card: {
    flex: 1,
    borderRadius: borderRadius.squircle,
    padding: 14,
    alignItems: 'center',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  iconBg: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  title: {
    fontSize: 12,
    fontWeight: '700',
  },
  sub: {
    fontSize: 10,
    marginTop: 4,
    lineHeight: 13,
  },
});
