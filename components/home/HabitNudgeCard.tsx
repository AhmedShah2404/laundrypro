import React, { useMemo } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Brain, WarningCircle } from 'phosphor-react-native';

import type { LaundryOrder } from '@/context/ShoppingContext';
import { useTheme } from '@/context/ThemeContext';
import { PressableScale } from '@/components/ui/PressableScale';
import { FadeInUp } from '@/components/ui/FadeInUp';
import { hapticLight } from '@/lib/haptics';

type Props = {
  firstName: string;
  orders: LaundryOrder[];
};

/** Habit / churn nudge + congestion hint when aiLabs pilot flag is enabled. */
export function HabitNudgeCard({ firstName, orders }: Props) {
  const { t } = useTranslation();
  const { colors, typography, shadows } = useTheme();

  const insight = useMemo(() => {
    const delivered = orders
      .filter((o) => o.status === 'delivered')
      .sort((a, b) => b.createdAt - a.createdAt);
    const last = delivered[0] ?? null;
    if (!last) {
      return {
        headline: t('habitNudge.firstPickupHeadline', { name: firstName }),
        body: t('habitNudge.firstPickupBody'),
      };
    }
    const ms = Date.now() - last.createdAt;
    const days = ms / (1000 * 60 * 60 * 24);
    const rounded = Math.max(1, Math.round(days));
    return {
      headline:
        days >= 10
          ? t('habitNudge.churnHeadline', { days: rounded })
          : days >= 6
            ? t('habitNudge.refreshHeadline')
            : t('habitNudge.streakHeadline'),
      body:
        days >= 10
          ? t('habitNudge.churnBody', { withinDays: Math.min(rounded, 14) })
          : t('habitNudge.calmEveningBody'),
    };
  }, [firstName, orders, t]);

  const hour = new Date().getHours();
  const rushHint =
    hour >= 15 && hour <= 18 ? t('habitNudge.rushHint') : null;

  return (
    <FadeInUp delay={90}>
      <View style={[styles.wrap, shadows.sm]}>
        <PressableScale
          onPress={() => {
            void hapticLight();
            router.push('/schedule');
          }}
          scaleTo={0.99}
          accessibilityRole="button"
          accessibilityLabel={t('habitNudge.a11y')}
          style={[styles.press, { backgroundColor: colors.background, borderColor: colors.borderLight }]}
        >
          <View style={[styles.accentStripe, { backgroundColor: colors.primary }]} />
          <View style={styles.row}>
            <View style={[styles.iconWell, { backgroundColor: colors.lavender50 }]}>
              <Brain size={20} weight="regular" color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={[typography.caption2, { color: colors.textTertiary, fontWeight: '700', letterSpacing: 0.4 }]}
              >
                {t('habitNudge.kicker')}
              </Text>
              <Text style={[typography.title3, { color: colors.textPrimary, fontWeight: '700', marginTop: 6 }]}>
                {insight.headline}
              </Text>
              <Text style={[typography.footnote, { color: colors.textSecondary, marginTop: 8, lineHeight: 20 }]}>
                {insight.body}
              </Text>
              {rushHint ? (
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 10 }}>
                  <View style={{ marginTop: 1 }}>
                    <WarningCircle size={15} weight="regular" color={colors.warning} />
                  </View>
                  <Text style={[typography.caption1, { flex: 1, color: colors.textSecondary, lineHeight: 17 }]}>
                    {rushHint}
                  </Text>
                </View>
              ) : null}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14 }}>
                <Text style={[typography.footnote, { color: colors.primary, fontWeight: '700' }]}>
                  {t('habitNudge.cta')}
                </Text>
                <ArrowRight size={16} weight="bold" color={colors.primary} />
              </View>
            </View>
          </View>
        </PressableScale>
      </View>
    </FadeInUp>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: 16, overflow: 'hidden' },
  press: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  accentStripe: { width: 3 },
  row: { flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 16 },
  iconWell: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
