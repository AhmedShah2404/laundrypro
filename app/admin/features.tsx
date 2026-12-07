import React from 'react';
import { View, Text, ScrollView, Switch, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { router } from 'expo-router';

import { DEFAULT_UI_FEATURES } from '@/constants/configDefaults';
import { useConfig } from '@/context/ConfigContext';
import { useIsRTL } from '@/hooks/useIsRTL';
import type { HomeFeatureKey } from '@/types/appConfig';
import { Card } from '@/components/ui/Card';
import { SafeContainer } from '@/components/layout/SafeContainer';
import { Button } from '@/components/ui/Button';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useToast } from '@/context/ToastContext';
import { hapticLight } from '@/lib/haptics';
import { dismissOrFallback, FALLBACK_ADMIN } from '@/lib/navigation';
import { useTheme } from '@/context/ThemeContext';

const ORDER: HomeFeatureKey[] = [
  'urgencyBanner',
  'freeDeliveryStrip',
  'offersCarousel',
  'phaseSections',
  'storeCatalog',
  'quickReorder',
  'quickActions',
  'loyaltyCard',
  'orderProgress',
  'checkoutSummary',
  'processTracker',
  'zatcaFooter',
  'whatsappFab',
  'bottomCartBar',
];

export default function AdminFeaturesScreen() {
  const { t } = useTranslation();
  const { config, updateConfig } = useConfig();
  const isRTL = useIsRTL();
  const { showToast } = useToast();
  const { colors, radius } = useTheme();

  const toggle = (key: HomeFeatureKey, value: boolean) => {
    updateConfig({ uiFeatures: { ...config.uiFeatures, [key]: value } });
  };

  const onReset = () => {
    void hapticLight();
    updateConfig({ uiFeatures: { ...DEFAULT_UI_FEATURES } });
    showToast({
      kind: 'success',
      title: t('admin.resetFeaturesTitle') as unknown as string,
      message: t('admin.savedMessage') as unknown as string,
    });
  };

  return (
    <SafeContainer>
      <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>
        <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
          <Pressable
            onPress={() => {
              void hapticLight();
              dismissOrFallback(FALLBACK_ADMIN);
            }}
            style={({ pressed }) => [
              {
                width: 42,
                height: 42,
                borderRadius: 18,
                backgroundColor: colors.primaryGhost,
                alignItems: 'center',
                justifyContent: 'center',
                transform: [{ scale: pressed ? 0.97 : 1 }],
              },
            ]}
          >
            <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={18} color={colors.textPrimary} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.textPrimary, fontSize: 18, fontWeight: '900', textAlign: isRTL ? 'right' : 'left' }}>
              {t('admin.menuFeatures')}
            </Text>
            <Text style={{ color: colors.textSecondary, marginTop: 2, fontSize: 12, textAlign: isRTL ? 'right' : 'left' }}>
              {t('admin.featuresHint')}
            </Text>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 30 }} showsVerticalScrollIndicator={false}>
        <SectionHeader title={t('admin.menuFeatures')} subtitle={t('admin.featuresHint')} />
        <View style={{ paddingHorizontal: 20 }}>
          <Card radius={radius.xxl} style={{ padding: 14 }}>
            {ORDER.map((key, idx) => (
              <View
                key={key}
                style={{
                  paddingVertical: 10,
                  borderBottomWidth: idx === ORDER.length - 1 ? 0 : 1,
                  borderBottomColor: colors.border,
                  flexDirection: isRTL ? 'row-reverse' : 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <Text style={{ flex: 1, color: colors.textPrimary, fontSize: 14, fontWeight: '800', textAlign: isRTL ? 'right' : 'left' }}>
                  {t(`admin.feat.${key}`)}
                </Text>
                <Switch
                  value={config.uiFeatures[key]}
                  onValueChange={(v) => {
                    void hapticLight();
                    toggle(key, v);
                  }}
                  trackColor={{ false: 'rgba(17,24,39,0.12)', true: colors.primary }}
                  thumbColor="#fff"
                />
              </View>
            ))}
          </Card>
        </View>

        <View style={{ paddingHorizontal: 20, gap: 10, marginTop: 8 }}>
          <Button variant="secondary" label={t('admin.menuReset')} onPress={onReset} left={<Ionicons name="refresh-outline" size={20} color={colors.textPrimary} />} />
          <Button
            label={t('admin.savedTitle', { defaultValue: 'Saved' })}
            onPress={() => {
              void hapticLight();
              showToast({
                kind: 'success',
                title: t('admin.savedTitle') as unknown as string,
                message: t('admin.savedMessage') as unknown as string,
              });
            }}
            left={<Ionicons name="checkmark-outline" size={20} color="#fff" />}
          />
        </View>
      </ScrollView>
    </SafeContainer>
  );
}
