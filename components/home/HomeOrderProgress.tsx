import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { useTheme } from '@/context/ThemeContext';
import { useIsRTL } from '@/hooks/useIsRTL';
import { useShopping } from '@/context/ShoppingContext';
import type { OrderStatus } from '@/context/ShoppingContext';
import { colors as themeColors } from '@/constants/Theme';

const BRAND = themeColors.primary;
const ACCENT = themeColors.accent;

const STEPS: {
  key: 'washing' | 'drying' | 'delivering' | 'ready';
  labelKey: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: 'washing', labelKey: 'home.washing', icon: 'shirt-outline' },
  { key: 'drying', labelKey: 'home.drying', icon: 'time-outline' },
  { key: 'delivering', labelKey: 'home.delivering', icon: 'car-outline' },
  { key: 'ready', labelKey: 'home.ready', icon: 'checkmark-circle-outline' },
];

function statusToPipeline(status: OrderStatus): {
  stepIndex: number;
  progress: number;
} {
  switch (status) {
    case 'received':
      return { stepIndex: 0, progress: 25 };
    case 'processing':
      return { stepIndex: 1, progress: 50 };
    case 'ready':
      return { stepIndex: 3, progress: 100 };
    case 'delivered':
      return { stepIndex: 3, progress: 100 };
    default:
      return { stepIndex: 0, progress: 0 };
  }
}

export function HomeOrderProgress() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const isRTL = useIsRTL();
  const { orders } = useShopping();

  const activeOrder = useMemo(() => {
    const latest = orders[0];
    if (!latest || latest.status === 'delivered' || latest.status === 'cancelled') return null;
    return latest;
  }, [orders]);

  const Chevron = isRTL ? 'chevron-back' : 'chevron-forward';

  if (!activeOrder) {
    return (
      <View style={styles.section}>
        <Text
          style={[
            styles.h2,
            { color: colors.gray900, textAlign: isRTL ? 'right' : 'left' },
          ]}
        >
          {t('home.activeOrderTitle')}
        </Text>
        <Pressable
          onPress={() => router.push('/(tabs)/orders')}
          style={[
            styles.emptyCard,
            {
              backgroundColor: colors.white,
              shadowColor: BRAND,
              flexDirection: isRTL ? 'row-reverse' : 'row',
            },
          ]}
        >
          <View
            style={[styles.iconBox, { backgroundColor: colors.gray100 }]}
          >
            <Ionicons
              name="cube-outline"
              size={24}
              color={colors.gray500}
            />
          </View>
          <View style={styles.emptyText}>
            <Text
              style={[
                styles.emptyTitle,
                { color: colors.gray900, textAlign: isRTL ? 'right' : 'left' },
              ]}
            >
              {t('home.noActiveOrders')}
            </Text>
            <Text
              style={[
                styles.emptySub,
                { color: colors.gray500, textAlign: isRTL ? 'right' : 'left' },
              ]}
            >
              {t('home.noActiveOrdersDesc')}
            </Text>
          </View>
          <Ionicons name={Chevron} size={20} color={colors.gray400} />
        </Pressable>
      </View>
    );
  }

  const itemCount = activeOrder.lines.reduce((s, l) => s + l.quantity, 0);
  const orderLabel = `#${activeOrder.id.slice(-6).toUpperCase()}`;

  if (activeOrder.status === 'awaiting_payment') {
    return (
      <View style={styles.section}>
        <Text
          style={[
            styles.h2,
            { color: colors.gray900, textAlign: isRTL ? 'right' : 'left' },
          ]}
        >
          {t('home.activeOrderTitle')}
        </Text>
        <Pressable
          onPress={() => router.push({ pathname: '/tracking', params: { orderId: activeOrder.id } })}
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
              styles.topRow,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <View
              style={[
                styles.topLeft,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              <View style={[styles.iconBox, { backgroundColor: '#FFFBEB' }]}>
                <Ionicons name="card-outline" size={24} color="#D97706" />
              </View>
              <View>
                <Text
                  style={[
                    styles.statusTitle,
                    { color: colors.gray900, textAlign: isRTL ? 'right' : 'left' },
                  ]}
                >
                  {t('home.awaitingPaymentTitle')}
                </Text>
                <Text
                  style={[
                    styles.meta,
                    { color: colors.gray500, textAlign: isRTL ? 'right' : 'left' },
                  ]}
                >
                  {t('home.orderLabel')} {orderLabel} · {itemCount} {t('home.pieces')}
                </Text>
              </View>
            </View>
            <Ionicons name={Chevron} size={20} color={colors.gray400} />
          </View>
          <Text
            style={[
              styles.awaitingDesc,
              { color: colors.gray600, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {t('home.awaitingPaymentDesc')}
          </Text>
          <View
            style={[
              styles.progressRow,
              { flexDirection: isRTL ? 'row-reverse' : 'row', marginTop: 14 },
            ]}
          >
            <View style={[styles.barBg, { backgroundColor: colors.gray100 }]}>
              <View
                style={[
                  styles.barFill,
                  { width: '12%', backgroundColor: '#D97706' },
                ]}
              />
            </View>
            <Text style={[styles.eta, { color: '#D97706' }]}>…</Text>
          </View>
        </Pressable>
      </View>
    );
  }

  const { stepIndex, progress } = statusToPipeline(activeOrder.status);
  const currentStep = STEPS[Math.min(stepIndex, STEPS.length - 1)];

  return (
    <View style={styles.section}>
      <Text
        style={[
          styles.h2,
          { color: colors.gray900, textAlign: isRTL ? 'right' : 'left' },
        ]}
      >
        {t('home.activeOrderTitle')}
      </Text>
      <Pressable
        onPress={() => router.push('/(tabs)/orders')}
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
            styles.topRow,
            { flexDirection: isRTL ? 'row-reverse' : 'row' },
          ]}
        >
          <View
            style={[
              styles.topLeft,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <View style={[styles.iconBox, { backgroundColor: `${ACCENT}18` }]}>
              <Ionicons name={currentStep.icon} size={24} color={ACCENT} />
            </View>
            <View>
              <Text
                style={[
                  styles.statusTitle,
                  { color: colors.gray900, textAlign: isRTL ? 'right' : 'left' },
                ]}
              >
                {t(currentStep.labelKey)}
              </Text>
              <Text
                style={[
                  styles.meta,
                  { color: colors.gray500, textAlign: isRTL ? 'right' : 'left' },
                ]}
              >
                {t('home.orderLabel')} {orderLabel} · {itemCount}{' '}
                {t('home.pieces')}
              </Text>
            </View>
          </View>
          <Ionicons name={Chevron} size={20} color={colors.gray400} />
        </View>
        <View
          style={[
            styles.progressRow,
            { flexDirection: isRTL ? 'row-reverse' : 'row' },
          ]}
        >
          <View style={[styles.barBg, { backgroundColor: colors.gray100 }]}>
            <View
              style={[
                styles.barFill,
                {
                  width: `${progress}%`,
                  backgroundColor: ACCENT,
                },
              ]}
            />
          </View>
          <Text style={[styles.eta, { color: ACCENT }]}>
            {activeOrder.etaMinutes != null
              ? `~${activeOrder.etaMinutes} min`
              : '—'}
          </Text>
        </View>
        <View style={styles.stepsRow}>
          {STEPS.map((step, i) => {
            const active = i <= stepIndex;
            return (
              <View key={step.key} style={styles.stepCol}>
                <View
                  style={[
                    styles.stepIcon,
                    active
                      ? { backgroundColor: ACCENT }
                      : { backgroundColor: colors.gray100 },
                  ]}
                >
                  <Ionicons
                    name={step.icon}
                    size={16}
                    color={active ? '#fff' : colors.gray500}
                  />
                </View>
                <Text
                  style={[
                    styles.stepLabel,
                    active
                      ? { color: colors.gray900, fontWeight: '700' }
                      : { color: colors.gray500 },
                  ]}
                  numberOfLines={1}
                >
                  {t(step.labelKey)}
                </Text>
              </View>
            );
          })}
        </View>
      </Pressable>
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
  emptyCard: {
    alignItems: 'center',
    borderRadius: 20,
    padding: 20,
    gap: 16,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  card: {
    borderRadius: 20,
    padding: 20,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    flex: 1,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  emptySub: {
    fontSize: 12,
    marginTop: 4,
  },
  topRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topLeft: {
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  statusTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  meta: {
    fontSize: 12,
    marginTop: 4,
  },
  awaitingDesc: {
    fontSize: 12,
    marginTop: 12,
    lineHeight: 17,
  },
  progressRow: {
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
  },
  barBg: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 3,
  },
  eta: {
    fontSize: 11,
    fontWeight: '700',
    minWidth: 48,
    textAlign: 'center',
  },
  stepsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  stepCol: {
    alignItems: 'center',
    flex: 1,
    gap: 6,
  },
  stepIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLabel: {
    fontSize: 10,
    textAlign: 'center',
  },
});
