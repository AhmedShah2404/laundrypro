import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { router } from 'expo-router';

import { useIsRTL } from '@/hooks/useIsRTL';
import { useTheme } from '@/context/ThemeContext';
import { SafeContainer } from '@/components/layout/SafeContainer';
import { GlassHeader } from '@/components/layout/GlassHeader';
import { dismissOrFallback, FALLBACK_PROFILE } from '@/lib/navigation';
import { Card } from '@/components/ui/Card';

/** Mobile UX principles (navigation, scale, focus, gestures, empty states) — readable ~17pt body on iOS. */
export default function DesignPrinciplesScreen() {
  const { t } = useTranslation();
  const isRTL = useIsRTL();
  const { colors, spacing, radius, typography } = useTheme();

  const bodyStyle = {
    fontSize: 17,
    lineHeight: 24,
    color: colors.textSecondary,
    textAlign: (isRTL ? 'right' : 'left') as 'right' | 'left',
  };

  const titleStyle = [
    typography.title3,
    {
      color: colors.textPrimary,
      fontWeight: '700' as const,
      marginBottom: 10,
      textAlign: (isRTL ? 'right' : 'left') as 'right' | 'left',
    },
  ];

  const items = [
    { titleKey: 'designPrinciples.navTitle', bodyKey: 'designPrinciples.navBody' },
    { titleKey: 'designPrinciples.scaleTitle', bodyKey: 'designPrinciples.scaleBody' },
    { titleKey: 'designPrinciples.focusTitle', bodyKey: 'designPrinciples.focusBody' },
    { titleKey: 'designPrinciples.gestureTitle', bodyKey: 'designPrinciples.gestureBody' },
    { titleKey: 'designPrinciples.emptyTitle', bodyKey: 'designPrinciples.emptyBody' },
  ] as const;

  return (
    <SafeContainer>
      <GlassHeader title={t('designPrinciples.screenTitle')} onBack={() => dismissOrFallback(FALLBACK_PROFILE)} />
      <ScrollView
        contentContainerStyle={{
          padding: spacing.lg,
          paddingBottom: spacing.xxl * 2,
        }}
        showsVerticalScrollIndicator={false}
      >
        <Text
          style={[
            typography.title3,
            {
              color: colors.textPrimary,
              fontWeight: '800',
              marginBottom: 8,
              textAlign: isRTL ? 'right' : 'left',
            },
          ]}
        >
          {t('designPrinciples.introTitle')}
        </Text>
        <Text style={[bodyStyle, { marginBottom: spacing.lg, color: colors.textPrimary }]}>
          {t('designPrinciples.introBody')}
        </Text>

        {items.map(({ titleKey, bodyKey }) => (
          <View key={titleKey} style={{ marginBottom: spacing.md }}>
            <Card radius={radius.xl} style={{ padding: spacing.lg, borderColor: colors.border }}>
              <Text style={titleStyle}>{t(titleKey)}</Text>
              <Text style={bodyStyle}>{t(bodyKey)}</Text>
            </Card>
          </View>
        ))}
      </ScrollView>
    </SafeContainer>
  );
}
