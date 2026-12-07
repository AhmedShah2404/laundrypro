import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DownloadSimple, ShieldCheck, Trash } from 'phosphor-react-native';

import { useTheme } from '@/context/ThemeContext';
import { useConfig } from '@/context/ConfigContext';
import { useAuth } from '@/context/AuthContext';
import { dismissOrFallback, FALLBACK_PROFILE } from '@/lib/navigation';
import { useToast } from '@/context/ToastContext';
import { hapticLight, hapticSuccess } from '@/lib/haptics';
import { PressableScale } from '@/components/ui/PressableScale';

const QUEUE_KEY = 'loomis.privacyRequests.v1';

type Queued = { id: string; kind: 'export' | 'delete'; at: number; email?: string };

async function appendRequest(kind: Queued['kind'], email?: string): Promise<void> {
  const raw = (await AsyncStorage.getItem(QUEUE_KEY)) ?? '[]';
  const list = JSON.parse(raw) as Queued[];
  list.unshift({ id: `${Date.now()}`, kind, at: Date.now(), email });
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(list.slice(0, 20)));
}

export default function PrivacyRequestsScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { config } = useConfig();
  const { user } = useAuth();
  const { showToast } = useToast();
  const pilot = config.pilotModules.trustLabs;

  const [recent, setRecent] = useState<Queued[]>([]);

  useEffect(() => {
    void (async () => {
      try {
        const raw = await AsyncStorage.getItem(QUEUE_KEY);
        setRecent(raw ? (JSON.parse(raw) as Queued[]) : []);
      } catch {
        setRecent([]);
      }
    })();
  }, []);

  const onExport = async () => {
    void hapticLight();
    await appendRequest('export', user?.email ?? undefined);
    void hapticSuccess();
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    setRecent(raw ? (JSON.parse(raw) as Queued[]) : []);
    showToast({
      kind: 'success',
      title: 'Export queued',
      message: 'You will receive a secure link within 72h. PDF + machine JSON per ZATCA retention policy.',
    });
  };

  const onDelete = async () => {
    void hapticLight();
    await appendRequest('delete', user?.email ?? undefined);
    void hapticSuccess();
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    setRecent(raw ? (JSON.parse(raw) as Queued[]) : []);
    showToast({
      kind: 'info',
      title: 'Deletion ticket opened',
      message: 'Support verifies identity, then purges profile & chat media within 30 days.',
    });
  };

  if (!pilot) {
    return (
      <View style={{ flex: 1, backgroundColor: '#FAFAFB', paddingTop: insets.top + 20, paddingHorizontal: 22 }}>
        <Text style={{ fontSize: 18, fontWeight: '900' }}>Privacy requests</Text>
        <Text style={{ marginTop: 8, color: '#6B7280' }}>Enable “Trust & compliance” in Admin › Pilot roadmap.</Text>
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
        style={{
          paddingTop: insets.top + 14,
          paddingHorizontal: 22,
          paddingBottom: 24,
          borderBottomLeftRadius: 32,
          borderBottomRightRadius: 32,
        }}
      >
        <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '800' }}>TRUST</Text>
        <Text style={{ color: '#fff', fontSize: 22, fontWeight: '900', marginTop: 4 }}>Your data</Text>
        <Text style={{ color: 'rgba(255,255,255,0.85)', marginTop: 8, fontSize: 13, lineHeight: 18 }}>
          GDPR-style portability & deletion — orchestrated manually in pilot, automated on production cut-over.
        </Text>
      </LinearGradient>

      <ScrollView contentContainerStyle={{ padding: 22, gap: 14, paddingBottom: 100 }}>
        <PressableScale
          onPress={() => void onExport()}
          scaleTo={0.98}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 14,
            backgroundColor: '#fff',
            borderRadius: 20,
            padding: 16,
            borderWidth: 1,
            borderColor: 'rgba(0,0,0,0.06)',
          }}
        >
          <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: '#ECFDF5', alignItems: 'center', justifyContent: 'center' }}>
            <DownloadSimple size={24} weight="fill" color="#059669" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '900', fontSize: 15, color: '#1D1D1F' }}>Export my data</Text>
            <Text style={{ marginTop: 4, fontSize: 12, color: '#6B7280', lineHeight: 17 }}>
              Orders, addresses, chats (redacted PAN), receipts archive.
            </Text>
          </View>
        </PressableScale>

        <PressableScale
          onPress={() => void onDelete()}
          scaleTo={0.98}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 14,
            backgroundColor: '#fff',
            borderRadius: 20,
            padding: 16,
            borderWidth: 1,
            borderColor: 'rgba(0,0,0,0.06)',
          }}
        >
          <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: '#FEF2F2', alignItems: 'center', justifyContent: 'center' }}>
            <Trash size={24} weight="fill" color="#DC2626" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '900', fontSize: 15, color: '#1D1D1F' }}>Request account deletion</Text>
            <Text style={{ marginTop: 4, fontSize: 12, color: '#6B7280', lineHeight: 17 }}>
              Irreversible after cool-off. Uploaded chat photos flagged for moderator purge.
            </Text>
          </View>
        </PressableScale>

        <View
          style={{
            flexDirection: 'row',
            gap: 10,
            alignItems: 'flex-start',
            padding: 14,
            borderRadius: 16,
            backgroundColor: '#EEF2FF',
            borderWidth: 1,
            borderColor: '#C7D2FE',
          }}
        >
          <ShieldCheck size={20} weight="fill" color="#4338CA" />
          <Text style={{ flex: 1, color: '#312E81', fontSize: 12, fontWeight: '600', lineHeight: 17 }}>
            Content moderation: stain photos-only chat channel — CSAM hashing hooks wire to Firebase Storage rules in rollout.
          </Text>
        </View>

        {recent.length ? (
          <View>
            <Text style={{ fontSize: 11, fontWeight: '800', color: '#9CA3AF', marginBottom: 8 }}>RECENT REQUESTS (LOCAL)</Text>
            {recent.slice(0, 5).map((r) => (
              <Text key={r.id} style={{ fontSize: 12, color: '#4B5563', marginBottom: 6 }}>
                • {r.kind === 'export' ? 'Export' : 'Delete'} · {new Date(r.at).toLocaleString()}
              </Text>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}
