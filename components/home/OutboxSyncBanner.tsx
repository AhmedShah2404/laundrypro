import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ArrowClockwise, CaretRight } from 'phosphor-react-native';

import { PressableScale } from '@/components/ui/PressableScale';
import { useTheme } from '@/context/ThemeContext';

type Props = {
  count: number;
  onRetry: () => void;
  /** Tighter layout for dense surfaces (cart). */
  compact?: boolean;
  /** When nested inside a view that already has horizontal padding (e.g. ScrollView content). */
  noHorizontalInset?: boolean;
  /** Overrides default horizontal gutter (aligned with Cart header when set to 20). */
  horizontalInset?: number;
};

export function OutboxSyncBanner({
  count,
  onRetry,
  compact,
  noHorizontalInset,
  horizontalInset,
}: Props) {
  const { t } = useTranslation();
  const { typography, shadows, spacing } = useTheme();
  if (count <= 0) return null;

  const pad =
    horizontalInset !== undefined ? horizontalInset : noHorizontalInset ? 0 : spacing.lg;

  return (
    <View style={{ paddingHorizontal: pad, marginBottom: compact ? 10 : 16 }}>
      <PressableScale
        onPress={onRetry}
        accessibilityRole="button"
        accessibilityLabel={t('home.outboxPendingTitle', { count })}
        style={[
          {
            flexDirection: 'row',
            alignItems: 'center',
            gap: compact ? 10 : 12,
            backgroundColor: 'rgba(245, 158, 11, 0.12)',
            borderRadius: compact ? 14 : 16,
            paddingVertical: compact ? 10 : 12,
            paddingHorizontal: compact ? 12 : 14,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: 'rgba(245, 158, 11, 0.35)',
          },
          shadows.sm,
        ]}
      >
        <View
          style={{
            width: compact ? 32 : 40,
            height: compact ? 32 : 40,
            borderRadius: compact ? 10 : 12,
            backgroundColor: 'rgba(245, 158, 11, 0.2)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ArrowClockwise size={compact ? 18 : 20} weight="bold" color="#B45309" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[typography.footnote, { fontWeight: '800', color: '#92400E' }]} numberOfLines={compact ? 2 : 3}>
            {t('home.outboxPendingTitle', { count })}
          </Text>
          {!compact ? (
            <Text style={[typography.caption2, { color: '#A16207', marginTop: 3 }]}>{t('home.outboxPendingSubtitle')}</Text>
          ) : null}
        </View>
        <CaretRight size={compact ? 14 : 16} weight="bold" color="#B45309" />
      </PressableScale>
    </View>
  );
}
