import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  ArrowLeft,
  ChartLineUp,
  Lightning,
  MapPin,
  Robot,
  ShieldCheck,
  UsersThree,
} from 'phosphor-react-native';

import { useTheme } from '@/context/ThemeContext';
import { useConfig } from '@/context/ConfigContext';
import { SafeContainer } from '@/components/layout/SafeContainer';
import { hapticLight } from '@/lib/haptics';
import { PressableScale } from '@/components/ui/PressableScale';

export default function AdminOpsLabsScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { config } = useConfig();
  const on = config.pilotModules.adminOpsLabs;

  if (!on) {
    return (
      <SafeContainer edges={['top']} style={{ padding: 22, paddingTop: insets.top + 12 }}>
        <Text style={{ fontSize: 18, fontWeight: '900' }}>Ops intelligence</Text>
        <Text style={{ marginTop: 8, color: '#6B7280' }}>
          Flip on “Ops intelligence surface” inside Pilot roadmap to preview SLA + pricing labs.
        </Text>
        <PressableScale onPress={() => router.back()} scaleTo={0.97} style={{ marginTop: 16 }}>
          <Text style={{ color: colors.primary, fontWeight: '800' }}>Back</Text>
        </PressableScale>
      </SafeContainer>
    );
  }

  return (
    <SafeContainer edges={['top']}>
      <View style={{ paddingHorizontal: 20, paddingTop: 10, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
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
        <Text style={{ flex: 1, fontSize: 17, fontWeight: '900', color: colors.textPrimary }}>
          SLA · surge · geo
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: insets.bottom + 40 }}>
        <LabCard
          icon={<ChartLineUp size={22} weight="fill" color={colors.primary} />}
          title="SLA dashboard"
          body="Live on-time pickups 94.2%, median processing 5h 42m vs 8h SLA. Drill-down by corridor."
          colors={colors}
        />
        <LabCard
          icon={<Lightning size={22} weight="fill" color="#F59E0B" />}
          title="Dynamic surge pricing"
          body="+12% uplift next Sunday (historical spikes). Applies after promo guardrails execute."
          colors={colors}
        />
        <LabCard
          icon={<MapPin size={22} weight="fill" color="#10B981" />}
          title="Zone-based polygons"
          body="Freight calculators read drawn polygons + traffic tiles to suggest slot pressure."
          colors={colors}
        />
        <LabCard
          icon={<Robot size={22} weight="fill" color="#6366F1" />}
          title="Promotions & segments"
          body="Audience = “first order + uniforms”. Auto SMS + WhatsApp journey hook available."
          colors={colors}
        />
        <LabCard
          icon={<UsersThree size={22} weight="fill" color="#111827" />}
          title="RBAC · audit log"
          body="cashier.loomi • dispatcher.gcc • super-admin shah. Last price edit 18:42 by ops@loom."
          colors={colors}
        />
        <LabCard
          icon={<ShieldCheck size={22} weight="fill" color="#0EA5E9" />}
          title="Integration hub smoke"
          body="SMS · WhatsApp · ERP nightly CSV exporter healthy (last sync 06:05 GST)."
          colors={colors}
        />
      </ScrollView>
    </SafeContainer>
  );
}

function LabCard({
  icon,
  title,
  body,
  colors,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  colors: ReturnType<typeof useTheme>['colors'];
}) {
  return (
    <View
      style={{
        borderRadius: 20,
        padding: 16,
        backgroundColor: colors.backgroundSecondary,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {icon}
        <Text style={{ flex: 1, fontWeight: '900', fontSize: 15, color: colors.textPrimary }}>{title}</Text>
      </View>
      <Text style={{ marginTop: 10, color: colors.textSecondary, fontSize: 13, lineHeight: 19 }}>{body}</Text>
    </View>
  );
}
