import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useConfig } from '@/context/ConfigContext';
import { useTheme } from '@/context/ThemeContext';
import { useIsRTL } from '@/hooks/useIsRTL';
import { priceForGarmentService } from '@/lib/pricing';
import { colors as themeColors } from '@/constants/Theme';
import { Ionicons } from '@expo/vector-icons';

/**
 * Phase 2 (Hotels) and Phase 3 (Dry Cleaning Hub) — gated by config.phases.
 * All example prices come from ConfigContext (no hard-coded SAR amounts).
 */
export function PhaseBusinessSections() {
  const { t } = useTranslation();
  const { config } = useConfig();
  const { colors } = useTheme();
  const isRTL = useIsRTL();
  const { phases, prices, delivery } = config;

  const brand = themeColors.primary;

  if (!phases.isPhase2Active && !phases.isPhase3Active) {
    return null;
  }

  const dcThobe = priceForGarmentService(config, 'thobe', 'dc');
  const dcAbaya = priceForGarmentService(config, 'abaya', 'dc');

  const rowDir = isRTL ? 'row-reverse' : 'row';
  const textAlign = isRTL ? 'right' : 'left';

  return (
    <View style={styles.wrap}>
      {phases.isPhase2Active ? (
        <Pressable
          style={({ pressed }) => [
            styles.card,
            {
              backgroundColor: '#F7F4FF',
              borderColor: '#E9E1FF',
              shadowColor: brand,
              transform: [{ scale: pressed ? 0.995 : 1 }],
            },
          ]}
        >
          <View style={styles.decorTopRight} />
          <View style={[styles.cardHead, { flexDirection: rowDir }]}>
            <View style={[styles.iconCircle, { backgroundColor: '#ECE5FF' }]}>
              <Ionicons name="business-outline" size={22} color={brand} />
            </View>
            <View style={styles.cardHeadText}>
              <Text style={[styles.title, { color: '#1E1338', textAlign }]}>
                {t('phases.hotelTitle')}
              </Text>
              <Text style={[styles.badge, { color: '#5B21B6', alignSelf: isRTL ? 'flex-end' : 'flex-start' }]}>
                {t('phases.phase2Badge')}
              </Text>
            </View>
          </View>
          <Text style={[styles.body, { color: '#4B5563', textAlign }]}>
            {t('phases.hotelBody')}
          </Text>
          <View style={[styles.metricsGrid, { flexDirection: rowDir }]}>
            <View style={styles.metricCard}>
              <Text style={[styles.metricLabel, { color: '#6B7280', textAlign }]}>{t('phases.hotelDuvetFrom')}</Text>
              <Text style={[styles.metricValue, { color: brand }]}>{prices.duvet.toFixed(2)} SAR</Text>
            </View>
            <View style={styles.metricCard}>
              <Text style={[styles.metricLabel, { color: '#6B7280', textAlign }]}>{t('phases.hotelBeddingFrom')}</Text>
              <Text style={[styles.metricValue, { color: brand }]}>{prices.beddingSet.toFixed(2)} SAR</Text>
            </View>
          </View>
          <Text style={[styles.note, { color: '#6B7280', textAlign }]}>
            {t('phases.hotelBulkNote', {
              fee: delivery.deliveryFee.toFixed(2),
            })}
          </Text>
        </Pressable>
      ) : null}

      {phases.isPhase3Active ? (
        <Pressable
          style={({ pressed }) => [
            styles.card,
            {
              backgroundColor: '#F2F8FF',
              borderColor: '#DDEEFF',
              shadowColor: brand,
              marginTop: phases.isPhase2Active ? 12 : 0,
              transform: [{ scale: pressed ? 0.995 : 1 }],
            },
          ]}
        >
          <View style={[styles.decorTopRight, { backgroundColor: 'rgba(14,116,144,0.08)' }]} />
          <View style={[styles.cardHead, { flexDirection: rowDir }]}>
            <View style={[styles.iconCircle, { backgroundColor: '#E4F2FF' }]}>
              <Ionicons name="sparkles-outline" size={22} color={brand} />
            </View>
            <View style={styles.cardHeadText}>
              <Text style={[styles.title, { color: '#10243A', textAlign }]}>
                {t('phases.hubTitle')}
              </Text>
              <Text style={[styles.badge, { color: '#0E7490', alignSelf: isRTL ? 'flex-end' : 'flex-start' }]}>
                {t('phases.phase3Badge')}
              </Text>
            </View>
          </View>
          <Text style={[styles.body, { color: '#4B5563', textAlign }]}>
            {t('phases.hubBody')}
          </Text>
          <View style={[styles.metricsGrid, { flexDirection: rowDir }]}>
            <View style={styles.metricCard}>
              <Text style={[styles.metricLabel, { color: '#6B7280', textAlign }]}>{t('phases.hubThobeDc')}</Text>
              <Text style={[styles.metricValue, { color: brand }]}>{dcThobe.toFixed(2)} SAR</Text>
            </View>
            <View style={styles.metricCard}>
              <Text style={[styles.metricLabel, { color: '#6B7280', textAlign }]}>{t('phases.hubAbayaDc')}</Text>
              <Text style={[styles.metricValue, { color: brand }]}>{dcAbaya.toFixed(2)} SAR</Text>
            </View>
          </View>
          <Text style={[styles.note, { color: '#6B7280', textAlign }]}>
            {t('phases.hubMoreInShop')}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  cardHead: {
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  decorTopRight: {
    position: 'absolute',
    top: -20,
    right: -20,
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(91,33,182,0.08)',
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardHeadText: {
    flex: 1,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
  },
  badge: {
    fontSize: 11,
    fontWeight: '800',
    marginTop: 4,
    letterSpacing: 0.5,
  },
  body: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 12,
  },
  metricsGrid: {
    gap: 8,
    marginBottom: 6,
  },
  metricCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#ECECEC',
  },
  metricLabel: {
    fontSize: 12,
  },
  metricValue: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 4,
  },
  note: {
    fontSize: 11,
    marginTop: 8,
    lineHeight: 16,
  },
});
