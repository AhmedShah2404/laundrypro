import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '@/context/ThemeContext';
import { useIsRTL } from '@/hooks/useIsRTL';
import { colors as themeColors } from '@/constants/Theme';

const BRAND = themeColors.primary;

const STEPS: {
  labelKey: string;
  descKey: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    labelKey: 'home.processPickup',
    descKey: 'home.processPickupDesc',
    icon: 'home-outline',
  },
  {
    labelKey: 'home.processWash',
    descKey: 'home.processWashDesc',
    icon: 'water-outline',
  },
  {
    labelKey: 'home.processDelivery',
    descKey: 'home.processDeliveryDesc',
    icon: 'car-outline',
  },
];

export function ProcessTracker() {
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
        {t('home.howItWorks')}
      </Text>
      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.white,
            shadowColor: BRAND,
          },
        ]}
      >
        <View
          style={[
            styles.stepsRow,
            { flexDirection: isRTL ? 'row-reverse' : 'row' },
          ]}
        >
          {STEPS.map((step, i) => (
            <View key={step.labelKey} style={styles.step}>
              <View style={[styles.circle, { backgroundColor: BRAND }]}>
                <Ionicons name={step.icon} size={20} color="#fff" />
              </View>
              <Text
                style={[
                  styles.stepTitle,
                  { color: colors.gray900, textAlign: 'center' },
                ]}
              >
                {t(step.labelKey)}
              </Text>
              <Text
                style={[
                  styles.stepDesc,
                  { color: colors.gray500, textAlign: 'center' },
                ]}
                numberOfLines={2}
              >
                {t(step.descKey)}
              </Text>
            </View>
          ))}
        </View>
        <View
          style={[
            styles.numbersRow,
            { flexDirection: isRTL ? 'row-reverse' : 'row' },
          ]}
        >
          {STEPS.map((_, i) => (
            <View key={i} style={styles.numWrap}>
              <View
                style={[
                  styles.numBadge,
                  { backgroundColor: colors.gray100 },
                ]}
              >
                <Text style={[styles.numText, { color: BRAND }]}>{i + 1}</Text>
              </View>
            </View>
          ))}
        </View>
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
    marginBottom: 16,
  },
  card: {
    borderRadius: 20,
    padding: 20,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  stepsRow: {
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  step: {
    flex: 1,
    alignItems: 'center',
    position: 'relative',
    paddingHorizontal: 2,
  },
  circle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  stepTitle: {
    fontSize: 12,
    fontWeight: '800',
  },
  stepDesc: {
    fontSize: 10,
    marginTop: 4,
    lineHeight: 13,
  },
  numbersRow: {
    marginTop: 12,
    justifyContent: 'space-between',
  },
  numWrap: {
    flex: 1,
    alignItems: 'center',
  },
  numBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numText: {
    fontSize: 10,
    fontWeight: '800',
  },
});
