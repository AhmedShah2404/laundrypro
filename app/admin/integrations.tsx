import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';

import {
  hasAwsConfig,
  hasMapsConfig,
  hasAiConfig,
  hasGoogleAuthConfig,
  hasAppleAuthConfig,
  queryAwsHealth,
  getAiRuntimeInfo,
} from '@/services/platform';
import { hasFirebaseConfig } from '@/services/firebase';
import { hapticLight } from '@/lib/haptics';
import { dismissOrFallback, FALLBACK_ADMIN } from '@/lib/navigation';
import { Card } from '@/components/ui/Card';
import { SafeContainer } from '@/components/layout/SafeContainer';
import { Button } from '@/components/ui/Button';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useIsRTL } from '@/hooks/useIsRTL';
import { useToast } from '@/context/ToastContext';
import { useTheme } from '@/context/ThemeContext';

export default function AdminIntegrationsScreen() {
  const { t } = useTranslation();
  const isRTL = useIsRTL();
  const { colors, radius } = useTheme();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [awsHealth, setAwsHealth] = useState<{ ok: boolean; reason?: string } | null>(null);
  const aiInfo = getAiRuntimeInfo();

  const runAwsHealth = async () => {
    await hapticLight();
    setLoading(true);
    try {
      const r = await queryAwsHealth();
      setAwsHealth(r);
    } finally {
      setLoading(false);
    }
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
              {t('admin.menuIntegrations')}
            </Text>
            <Text style={{ color: colors.textSecondary, marginTop: 2, fontSize: 12, textAlign: isRTL ? 'right' : 'left' }}>
              {t('admin.integrationsHint')}
            </Text>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 30 }} showsVerticalScrollIndicator={false}>
        <SectionHeader title={t('admin.aiModeTitle')} subtitle={t('admin.integrationsHint')} />
        <View style={{ paddingHorizontal: 20 }}>
          <Card radius={radius.xxl} style={{ padding: 14 }}>
            <Row label={t('admin.aiModeLabel')} value={aiInfo.mode === 'cloud' ? t('assistant.modeCloud') : t('assistant.modeLocal')} />
            <Row label={t('assistant.runtimeModel')} value={aiInfo.model} />
            <Row label={t('assistant.runtimeEndpoint')} value={aiInfo.endpointHost} />
          </Card>
        </View>

        <SectionHeader title={t('admin.authProviders')} subtitle={t('admin.authProvidersHint', { defaultValue: 'These must be configured in app.json extra.' })} />
        <View style={{ paddingHorizontal: 20 }}>
          <Card radius={radius.xxl} style={{ padding: 14 }}>
            <StatusLine label="Google" ok={hasGoogleAuthConfig()} okText={t('admin.configured')} badText={t('admin.notConfigured')} />
            <StatusLine label="Apple" ok={hasAppleAuthConfig()} okText={t('admin.configured')} badText={t('admin.notConfigured')} />
          </Card>
        </View>

        <SectionHeader title={t('admin.cloudServices')} subtitle={t('admin.cloudHint', { defaultValue: 'Optional in dev. Required in production.' })} />
        <View style={{ paddingHorizontal: 20, gap: 10 }}>
          <Card radius={radius.xxl} style={{ padding: 14 }}>
            <StatusLine label="AWS" ok={hasAwsConfig()} okText={t('admin.configured')} badText={t('admin.notConfigured')} />
            <StatusLine label="Maps" ok={hasMapsConfig()} okText={t('admin.configured')} badText={t('admin.notConfigured')} />
            <StatusLine
              label={t('admin.firebaseBackend')}
              ok={hasFirebaseConfig()}
              okText={t('admin.configured')}
              badText={t('admin.notConfigured')}
            />
            <StatusLine
              label={t('admin.aiDirectApi')}
              ok={hasAiConfig()}
              okText={t('admin.configured')}
              badText={t('admin.notConfigured')}
            />
            <Text
              style={{
                marginTop: 10,
                fontSize: 11,
                lineHeight: 16,
                fontWeight: '600',
                color: colors.textSecondary,
              }}
            >
              {t('admin.integrationsMlHint')}
            </Text>
            <View style={{ height: 12 }} />
            <Button
              label={t('admin.runAwsHealth')}
              loading={loading}
              onPress={() => {
                void hapticLight();
                void runAwsHealth();
              }}
              left={<Ionicons name="pulse-outline" size={20} color="#fff" />}
            />
            {awsHealth ? (
              <Text style={{ marginTop: 10, fontSize: 12, fontWeight: '800', color: awsHealth.ok ? '#16a34a' : colors.error }}>
                {awsHealth.ok ? t('admin.awsHealthy') : `${t('admin.awsUnhealthy')}: ${awsHealth.reason ?? '-'}`}
              </Text>
            ) : null}
            <View style={{ height: 10 }} />
            <Button
              variant="secondary"
              label={t('admin.copyDebug', { defaultValue: 'Show status toast' })}
              onPress={() => {
                void hapticLight();
                showToast({
                  kind: 'info',
                  title: t('admin.menuIntegrations') as unknown as string,
                  message: `${hasAwsConfig() ? 'AWS ✓' : 'AWS ✕'} · ${hasMapsConfig() ? 'Maps ✓' : 'Maps ✕'} · ${hasFirebaseConfig() ? 'FB ✓' : 'FB ✕'} · ${hasAiConfig() ? 'AI API ✓' : 'AI API ✕'}` as unknown as string,
                });
              }}
              left={<Ionicons name="information-circle-outline" size={20} color={colors.textPrimary} />}
            />
          </Card>
        </View>
      </ScrollView>
    </SafeContainer>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  const isRTL = useIsRTL();
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 }}>
      <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '800' }}>{label}</Text>
      <Text style={{ color: colors.textPrimary, fontSize: 12, fontWeight: '900' }} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function StatusLine({
  label,
  ok,
  okText,
  badText,
}: {
  label: string;
  ok: boolean;
  okText: string;
  badText: string;
}) {
  const isRTL = useIsRTL();
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 }}>
      <Text style={{ color: colors.textPrimary, fontSize: 13, fontWeight: '900' }}>{label}</Text>
      <Text style={{ color: ok ? '#16a34a' : colors.error, fontSize: 12, fontWeight: '900' }}>
        {ok ? okText : badText}
      </Text>
    </View>
  );
}
