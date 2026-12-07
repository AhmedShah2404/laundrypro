import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';

import { useIsRTL } from '@/hooks/useIsRTL';
import { colors as themeColors } from '@/constants/Theme';

const BRAND = themeColors.primary;
const TOTAL_STAMPS = 10;
const FILLED_STAMPS = 7;

export function LoyaltyCard() {
  const { t } = useTranslation();
  const isRTL = useIsRTL();

  return (
    <View style={styles.section} accessibilityRole="summary">
      <View style={[styles.card, { backgroundColor: BRAND }]}>
        <View style={styles.decor1} />
        <View style={styles.decor2} />
        <View style={styles.row}>
          <View
            style={[
              styles.left,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <View style={styles.starWrap}>
              <Ionicons name="star" size={18} color="#FBBF24" />
            </View>
            <View style={{ alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
              <Text style={styles.title}>{t('home.loyaltyTitle')}</Text>
              <Text style={styles.sub}>{t('home.loyaltyProgress')}</Text>
            </View>
          </View>
          <View style={{ alignItems: isRTL ? 'flex-start' : 'flex-end' }}>
            <Text style={styles.labelSmall}>{t('home.loyaltyLabel')}</Text>
            <Text style={styles.discount}>{t('home.loyaltyDiscount')}</Text>
          </View>
        </View>
        <View
          style={styles.stamps}
          accessibilityRole="progressbar"
          accessibilityLabel={t('home.loyaltyProgressSr')}
        >
          {Array.from({ length: TOTAL_STAMPS }).map((_, i) => (
            <View
              key={i}
              style={[
                styles.stamp,
                i < FILLED_STAMPS
                  ? { backgroundColor: '#FBBF24' }
                  : { backgroundColor: 'rgba(255,255,255,0.15)' },
              ]}
            />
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
  card: {
    borderRadius: 20,
    padding: 20,
    overflow: 'hidden',
    shadowColor: BRAND,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 6,
  },
  decor1: {
    position: 'absolute',
    top: -24,
    right: -24,
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: 'rgba(124,58,237,0.1)',
  },
  decor2: {
    position: 'absolute',
    bottom: -16,
    left: -16,
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(124,58,237,0.1)',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  left: {
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  starWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: 'rgba(124,58,237,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 14,
    fontWeight: '800',
    color: '#fff',
  },
  sub: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 2,
  },
  labelSmall: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.5)',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  discount: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FBBF24',
    marginTop: 2,
  },
  stamps: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 16,
  },
  stamp: {
    height: 8,
    flex: 1,
    borderRadius: 4,
  },
});
