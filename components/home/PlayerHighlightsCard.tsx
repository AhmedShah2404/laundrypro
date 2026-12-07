import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Share } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  interpolateColor,
  Easing,
} from 'react-native-reanimated';

import { PressableScale } from '@/components/ui/PressableScale';
import { hapticLight, hapticSuccess } from '@/lib/haptics';
import type { LaundryOrder } from '@/context/ShoppingContext';
import { useTheme } from '@/context/ThemeContext';
import { BADGE_CATALOG, computePlayerStats, computeUnlockedBadges, type BadgeId, type PlayerBadge } from '@/lib/milestones';

type Props = {
  orders: LaundryOrder[];
};

const TOTAL_STAMPS = 10;

function BadgeChip({
  badge,
  locked,
}: {
  badge: PlayerBadge;
  locked: boolean;
}) {
  const pulse = useSharedValue(locked ? 0 : 1);
  useEffect(() => {
    pulse.value = withSpring(locked ? 0.92 : 1, { damping: 16, stiffness: 180 });
  }, [locked, pulse]);

  const style = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
    opacity: locked ? 0.38 : 1,
  }));

  return (
    <Animated.View
      style={[
        styles.badgeChip,
        style,
        locked ? { backgroundColor: 'rgba(255,255,255,0.08)' } : { backgroundColor: 'rgba(255,255,255,0.16)' },
      ]}
    >
      <Text style={styles.badgeEmoji}>{locked ? '🔒' : badge.emoji}</Text>
      <Text style={styles.badgeTitle} numberOfLines={1}>
        {locked ? '???' : badge.title}
      </Text>
    </Animated.View>
  );
}

export function PlayerHighlightsCard({ orders }: Props) {
  const { t } = useTranslation();
  const { colors, shadows } = useTheme();
  const stats = computePlayerStats(orders);
  const unlocked = computeUnlockedBadges(orders);
  const unlockedIds = new Set(unlocked.map((b) => b.id));

  const cardScale = useSharedValue(0.96);
  const cardBright = useSharedValue(0);
  useEffect(() => {
    cardScale.value = withSpring(1, { damping: 15, stiffness: 220 });
    cardBright.value = withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) });
  }, [cardBright, cardScale]);

  const cardAnim = useAnimatedStyle(() => ({
    transform: [{ scale: cardScale.value }],
  }));

  const headerAccent = useAnimatedStyle(() => ({
    color: interpolateColor(cardBright.value, [0, 1], ['rgba(255,255,255,0.55)', 'rgba(255,255,255,0.82)']),
  }));

  const onShare = async () => {
    void hapticLight();
    const msg = t('player.shareMessage', {
      delivered: stats.deliveredCount,
      badges: unlocked.length,
      totalBadges: BADGE_CATALOG.length,
      water: stats.waterLitersEstimate,
    });
    try {
      await Share.share({ message: msg });
      void hapticSuccess();
    } catch {
      // dismiss
    }
  };

  return (
    <View style={styles.section} accessibilityRole="summary">
      <Animated.View style={[cardAnim, shadows.sm]}>
        <View style={[styles.card, { backgroundColor: colors.textPrimary }]}>
          <View style={styles.rowTop}>
            <View style={{ flex: 1 }}>
              <Animated.Text style={[styles.kicker, headerAccent]}>{t('player.kicker')}</Animated.Text>
              <Text style={styles.headline}>{t('player.headline')}</Text>
              <Text style={styles.sub}>
                {t('player.sub', {
                  delivered: stats.deliveredCount,
                  stamps: stats.loyaltyStampsFilled,
                  totalStamps: TOTAL_STAMPS,
                })}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.statHuge}>{stats.deliveredCount}</Text>
              <Text style={styles.statLabel}>{t('player.deliveredLabel')}</Text>
            </View>
          </View>

          <View style={styles.stampsRow} accessibilityRole="progressbar" accessibilityLabel={t('player.stampsA11y')}>
            {Array.from({ length: TOTAL_STAMPS }).map((_, i) => (
              <View
                key={i}
                style={[
                  styles.stamp,
                  i < stats.loyaltyStampsFilled
                    ? { backgroundColor: '#C9A961' }
                    : { backgroundColor: 'rgba(255,255,255,0.12)' },
                ]}
              />
            ))}
          </View>

          <View style={styles.impactRow}>
            <ImpactPill emoji="💧" label={t('player.impactWater', { liters: stats.waterLitersEstimate })} />
            <ImpactPill emoji="🚗" label={t('player.impactKm', { km: stats.drivingKmEstimate })} />
          </View>
          <Text style={styles.disclaimer}>{t('player.disclaimer')}</Text>

          <Text style={styles.badgesHeading}>{t('player.badgesHeading')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.badgesScroll}>
            {BADGE_CATALOG.map((b) => (
              <BadgeChip key={b.id} badge={b} locked={!unlockedIds.has(b.id as BadgeId)} />
            ))}
          </ScrollView>

          <PressableScale
            onPress={onShare}
            scaleTo={0.97}
            style={[styles.shareBtn, { borderColor: 'rgba(255,255,255,0.22)' }]}
          >
            <Text style={[styles.shareText, { color: '#fff' }]}>{t('player.shareCta')}</Text>
          </PressableScale>
        </View>
      </Animated.View>
    </View>
  );
}

function ImpactPill({ emoji, label }: { emoji: string; label: string }) {
  return (
    <View style={styles.pill}>
      <Text style={styles.pillEmoji}>{emoji}</Text>
      <Text style={styles.pillLabel} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    paddingHorizontal: 20,
    marginBottom: 22,
  },
  card: {
    borderRadius: 18,
    padding: 18,
    overflow: 'hidden',
  },
  rowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 14,
  },
  kicker: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  headline: {
    fontSize: 17,
    fontWeight: '700',
    color: '#fff',
    letterSpacing: -0.25,
  },
  sub: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.72)',
    marginTop: 4,
    lineHeight: 16,
    fontWeight: '600',
  },
  statHuge: {
    fontSize: 34,
    fontWeight: '700',
    color: '#C9A961',
    lineHeight: 38,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: 'rgba(255,255,255,0.55)',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginTop: 2,
  },
  stampsRow: {
    flexDirection: 'row',
    gap: 5,
    marginBottom: 14,
  },
  stamp: {
    height: 7,
    flex: 1,
    borderRadius: 4,
  },
  impactRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 6,
  },
  pill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(0,0,0,0.12)',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  pillEmoji: {
    fontSize: 18,
  },
  pillLabel: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.88)',
    lineHeight: 14,
  },
  disclaimer: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.45)',
    fontWeight: '600',
    marginBottom: 14,
    lineHeight: 13,
  },
  badgesHeading: {
    fontSize: 11,
    fontWeight: '900',
    color: 'rgba(255,255,255,0.7)',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  badgesScroll: {
    gap: 8,
    paddingBottom: 4,
    paddingRight: 4,
  },
  badgeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    maxWidth: 160,
  },
  badgeEmoji: {
    fontSize: 16,
  },
  badgeTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#fff',
    flex: 1,
  },
  shareBtn: {
    marginTop: 14,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  shareText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
