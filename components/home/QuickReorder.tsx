import React from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '@/context/ThemeContext';
import { useIsRTL } from '@/hooks/useIsRTL';
import { colors as themeColors } from '@/constants/Theme';

const BRAND = themeColors.primary;

const ITEMS: {
  id: string;
  labelKey: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { id: 'usual-wash', labelKey: 'home.usualWash', icon: 'shirt-outline' },
  { id: 'last-iron', labelKey: 'home.lastWeekIron', icon: 'hand-left-outline' },
  { id: 'abaya', labelKey: 'home.abayaCare', icon: 'woman-outline' },
  { id: 'thobe', labelKey: 'home.thobeCare', icon: 'man-outline' },
  { id: 'bedding', labelKey: 'home.bedding', icon: 'bed-outline' },
];

type Props = {
  /** e.g. scroll to shop or open search */
  onItemPress?: (id: string) => void;
};

export function QuickReorder({ onItemPress }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const isRTL = useIsRTL();

  return (
    <View style={styles.section}>
      <Text
        style={[
          styles.h2,
          { color: colors.gray900, textAlign: isRTL ? 'right' : 'left' },
        ]}
      >
        {t('home.quickReorderTitle')}
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[
          styles.row,
          { flexDirection: isRTL ? 'row-reverse' : 'row' },
        ]}
      >
        {ITEMS.map((item) => (
          <Pressable
            key={item.id}
            onPress={() => onItemPress?.(item.id)}
            style={({ pressed }) => [
              styles.chip,
              {
                borderColor: colors.gray200,
                backgroundColor: colors.white,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <View
              style={[
                styles.iconCircle,
                { borderColor: `${BRAND}44` },
              ]}
            >
              <Ionicons name={item.icon} size={24} color={BRAND} />
            </View>
            <Text
              style={[
                styles.label,
                { color: colors.gray900, textAlign: 'center' },
              ]}
              numberOfLines={2}
            >
              {t(item.labelKey)}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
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
    gap: 16,
    paddingBottom: 4,
  },
  chip: {
    alignItems: 'center',
    width: 76,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    maxWidth: 72,
    lineHeight: 14,
  },
});
