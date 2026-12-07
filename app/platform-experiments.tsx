import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNetworkState } from 'expo-network';
import { ArrowLeft, CloudArrowDown, Cpu, LinkSimple } from 'phosphor-react-native';

import { useTheme } from '@/context/ThemeContext';
import { useConfig } from '@/context/ConfigContext';
import { dismissOrFallback, FALLBACK_PROFILE } from '@/lib/navigation';
import { PressableScale } from '@/components/ui/PressableScale';
import type { PilotModuleKey } from '@/types/pilotModules';

const EXPERIMENT_FLAGS: PilotModuleKey[] = [
  'wishlistBundles',
  'voiceSearch',
  'walletPayLayers',
  'garmentTracking',
  'shopChatMedia',
];

export default function PlatformExperimentsScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { config, remotePilotSyncedAt } = useConfig();
  const net = useNetworkState();
  const pilot = config.pilotModules.platformLabs;

  const reachable =
    net.isInternetReachable === true
      ? 'Online'
      : net.isInternetReachable === false
        ? 'No route'
        : net.isConnected === false
          ? 'Disconnected'
          : 'Checking…';

  if (!pilot) {
    return (
      <View style={{ flex: 1, backgroundColor: '#FAFAFB', paddingTop: insets.top + 20, paddingHorizontal: 22 }}>
        <Text style={{ fontSize: 18, fontWeight: '900', color: '#1D1D1F' }}>Platform experiments</Text>
        <Text style={{ marginTop: 8, color: '#6B7280', lineHeight: 20 }}>
          Enable “Platform hardening” in Admin › Pilot roadmap to preview connectivity and rollout notes.
        </Text>
        <PressableScale onPress={() => dismissOrFallback(FALLBACK_PROFILE)} style={{ marginTop: 16 }}>
          <Text style={{ color: colors.primary, fontWeight: '800' }}>Back</Text>
        </PressableScale>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#FAFAFB' }}>
      <LinearGradient
        colors={[colors.gradientFrom, colors.gradientTo]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          paddingTop: insets.top + 12,
          paddingBottom: 28,
          paddingHorizontal: 18,
          borderBottomLeftRadius: 32,
          borderBottomRightRadius: 32,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <PressableScale onPress={() => dismissOrFallback(FALLBACK_PROFILE)} scaleTo={0.92} haptic="light">
            <ArrowLeft size={18} weight="bold" color="#fff" />
          </PressableScale>
          <View style={{ flex: 1 }}>
            <Text
              style={{ color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '800', letterSpacing: 0.4 }}
            >
              ENGINEERING PREVIEW
            </Text>
            <Text style={{ color: '#fff', fontSize: 22, fontWeight: '900', marginTop: 4 }}>Platform</Text>
          </View>
        </View>
      </LinearGradient>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 28 }}
      >
        <View
          style={{
            marginTop: -20,
            backgroundColor: '#fff',
            borderRadius: 20,
            padding: 16,
            gap: 14,
            shadowColor: '#240454',
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.07,
            shadowRadius: 18,
            elevation: 5,
          }}
        >
          <Row icon={<Cpu size={20} weight="fill" color="#240454" />} title="Connectivity" value={reachable} />
          <Text style={{ fontSize: 12, color: '#6B7280', lineHeight: 17 }}>
            Cart shows an offline ribbon when unreachable. Firebase Remote Config can gate heavier sync once wired.
          </Text>
          <Divider />
          <Row
            icon={<CloudArrowDown size={20} weight="fill" color="#240454" />}
            title="Remote pilot flags"
            value={
              remotePilotSyncedAt ? new Date(remotePilotSyncedAt).toLocaleString() : 'Not synced yet'
            }
          />
          <Text style={{ fontSize: 12, color: '#6B7280', lineHeight: 17 }}>
            Firestore doc <Text style={{ fontWeight: '800' }}>config/global</Text> (public read). Set{' '}
            <Text style={{ fontWeight: '800' }}>pilotModules</Text> booleans in Console to roll out without an app build.
            Firebase Remote Config keys can cover finer toggles later (e.g. cart_outbox_strict).
          </Text>
          <Divider />
          <Row icon={<LinkSimple size={20} weight="fill" color="#240454" />} title="Receipt deep links" value="OPEN_RECEIPT" />
          <Text style={{ fontSize: 12, color: '#6B7280', lineHeight: 17 }}>
            Push payloads with OPEN_RECEIPT or target=receipt jump to Order detail for VAT-style receipts when trust +
            corp pilots are live.
          </Text>
          <Divider />
          <Text style={{ fontSize: 13, fontWeight: '900', color: '#1D1D1F' }}>Pilot flags (local config)</Text>
          {EXPERIMENT_FLAGS.map((key) => (
            <View key={key} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 13, color: '#374151', fontWeight: '600' }}>{key}</Text>
              <Text style={{ fontSize: 12, fontWeight: '800', color: config.pilotModules[key] ? colors.primary : '#9CA3AF' }}>
                {config.pilotModules[key] ? 'on' : 'off'}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function Row({ icon, title, value }: { icon: React.ReactNode; title: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 14,
          backgroundColor: '#F5F1FC',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {icon}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F' }}>{title}</Text>
      </View>
      <Text style={{ fontSize: 13, fontWeight: '700', color: '#6B7280' }}>{value}</Text>
    </View>
  );
}

function Divider() {
  return <View style={{ height: 1, backgroundColor: '#F3F4F6' }} />;
}
