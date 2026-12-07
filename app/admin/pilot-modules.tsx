import React from 'react';
import { ScrollView, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ArrowLeft } from 'phosphor-react-native';

import { useTheme } from '@/context/ThemeContext';
import { useConfig } from '@/context/ConfigContext';
import type { PilotModuleKey } from '@/types/pilotModules';
import { PILOT_MODULE_KEYS } from '@/types/pilotModules';
import { SafeContainer } from '@/components/layout/SafeContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useToast } from '@/context/ToastContext';
import { hapticLight } from '@/lib/haptics';
import { PressableScale } from '@/components/ui/PressableScale';

const COPY: Record<PilotModuleKey, { t: string; s: string }> = {
  recurringPlans: { t: 'Recurring pickups', s: 'Weekly shirts · monthly duvet' },
  smartScheduling: { t: 'Traffic-smart scheduling', s: 'Congestion-aware pickup slots' },
  multiAddress: { t: 'Multi-stop addresses', s: 'Home vs office ladders' },
  corpBilling: { t: 'Corporate billing', s: 'Split invoice / PO path' },
  ratingBreakdown: { t: 'Driver rating breakdown', s: 'Punctuality · care · comms' },
  shopChatMedia: { t: 'Shop chat + stains', s: 'Photo attach with messages' },
  garmentTracking: { t: 'Garment line tracking', s: '"Your suit at pressing"' },
  wishlistBundles: { t: 'Saved bundles', s: 'Reorder templates' },
  smbTemplates: { t: 'SMB uniform templates', s: 'Bulk SKU paste drafts' },
  vatReceipts: { t: 'VAT-aware receipts', s: 'ZATCA phased line-items' },
  voiceSearch: { t: 'Voice assistant search', s: 'Accessibility + concierge' },
  walletPayLayers: { t: 'Wallet pay UX', s: 'Apple / Google Pay affordances' },
  driverLabs: { t: 'Driver roadmap labs', s: 'Route hints · POD · offline queue' },
  adminOpsLabs: { t: 'Ops intelligence surface', s: 'SLA · surge · zones' },
  aiLabs: { t: 'AI vision & churn', s: 'Stain assist · reschedule nudges' },
  platformLabs: { t: 'Platform hardening', s: 'Remote flags · deep links · telemetry' },
  trustLabs: { t: 'Trust & compliance', s: 'KYC-lite · export/delete · moderation' },
};

export default function PilotModulesScreen() {
  const insets = useSafeAreaInsets();
  const { colors, radius } = useTheme();
  const { config, updateConfig } = useConfig();
  const { showToast } = useToast();

  const toggle = (key: PilotModuleKey, v: boolean) => {
    updateConfig({ pilotModules: { ...config.pilotModules, [key]: v } });
  };

  return (
    <SafeContainer edges={['top']}>
      <View style={{ paddingHorizontal: 20, paddingTop: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <PressableScale
          onPress={() => {
            void hapticLight();
            router.back();
          }}
          scaleTo={0.92}
          style={{
            width: 42,
            height: 42,
            borderRadius: 16,
            backgroundColor: colors.primaryGhost,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ArrowLeft size={18} weight="bold" color={colors.textPrimary} />
        </PressableScale>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 18, fontWeight: '900', color: colors.textPrimary }}>Pilot roadmap</Text>
          <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
            Toggle staged capabilities without shipping separate builds.
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
        <SectionHeader title="Customer" subtitle="Catalog, scheduling, loyalty" />
        <View style={{ paddingHorizontal: 20, gap: 10 }}>
          {(
            [
              'recurringPlans',
              'smartScheduling',
              'multiAddress',
              'corpBilling',
              'ratingBreakdown',
              'shopChatMedia',
              'garmentTracking',
              'wishlistBundles',
              'smbTemplates',
              'vatReceipts',
              'voiceSearch',
              'walletPayLayers',
            ] as PilotModuleKey[]
          ).map((key) => (
            <Row
              key={key}
              title={COPY[key].t}
              sub={COPY[key].s}
              value={config.pilotModules[key]}
              onValueChange={(v) => {
                void hapticLight();
                toggle(key, v);
              }}
              colors={colors}
              radius={radius.xxl}
            />
          ))}
        </View>

        <SectionHeader title="Driver · Admin · Platform" subtitle="Ops + engineering surfaces" />
        <View style={{ paddingHorizontal: 20, gap: 10 }}>
          {(['driverLabs', 'adminOpsLabs', 'aiLabs', 'platformLabs', 'trustLabs'] as PilotModuleKey[]).map((key) => (
            <Row
              key={key}
              title={COPY[key].t}
              sub={COPY[key].s}
              value={config.pilotModules[key]}
              onValueChange={(v) => {
                void hapticLight();
                toggle(key, v);
              }}
              colors={colors}
              radius={radius.xxl}
            />
          ))}
        </View>

        <View style={{ paddingHorizontal: 20, marginTop: 12 }}>
          <PressableScale
            onPress={() => {
              void hapticLight();
              const next = PILOT_MODULE_KEYS.reduce(
                (acc, k) => {
                  acc[k] = true;
                  return acc;
                },
                {} as Record<PilotModuleKey, boolean>,
              );
              updateConfig({ pilotModules: next });
              showToast({ kind: 'success', title: 'All pilots on', message: 'Every gate enabled.' });
            }}
            scaleTo={0.98}
            style={{
              paddingVertical: 14,
              borderRadius: 16,
              backgroundColor: colors.primary,
              alignItems: 'center',
            }}
          >
            <Text style={{ color: '#fff', fontWeight: '900' }}>Enable everything</Text>
          </PressableScale>
        </View>
      </ScrollView>
    </SafeContainer>
  );
}

function Row({
  title,
  sub,
  value,
  onValueChange,
  colors,
  radius,
}: {
  title: string;
  sub: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
  colors: ReturnType<typeof useTheme>['colors'];
  radius: number;
}) {
  return (
    <View
      style={{
        borderRadius: radius,
        padding: 14,
        backgroundColor: colors.backgroundSecondary,
        borderWidth: 1,
        borderColor: colors.border,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 14, fontWeight: '800', color: colors.textPrimary }}>{title}</Text>
        <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 4, lineHeight: 15 }}>{sub}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: 'rgba(17,24,39,0.12)', true: colors.primary }}
        thumbColor="#fff"
      />
    </View>
  );
}
