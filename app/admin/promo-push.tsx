import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, Pressable, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { MegaphoneSimple, UsersThree } from 'phosphor-react-native';
import { collection, getCountFromServer, query, where } from 'firebase/firestore';

import { SafeContainer } from '@/components/layout/SafeContainer';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/context/ToastContext';
import { hapticLight } from '@/lib/haptics';
import { dismissOrFallback, FALLBACK_ADMIN } from '@/lib/navigation';
import { adminSendPromoBroadcast, adminSendSegmentPromo } from '@/services/admin';
import { getFirebaseDb, hasFirebaseConfig } from '@/services/firebase';
import { useIsRTL } from '@/hooks/useIsRTL';
import { useTheme } from '@/context/ThemeContext';

const SEGMENTS = [
  { key: 'new_user', title: 'New user', hint: '0–1 orders · account < 14d' },
  { key: 'at_risk', title: 'At risk', hint: 'Quiet 14+ days · was ordering' },
  { key: 'vip', title: 'VIP', hint: '8+ orders or SAR 500+' },
  { key: 'occasional', title: 'Occasional', hint: 'Regular but not VIP' },
  { key: 'dormant', title: 'Dormant', hint: 'No order 45+ days' },
] as const;

async function fetchSegmentCounts(): Promise<Record<string, number>> {
  if (!hasFirebaseConfig()) return {};
  const db = getFirebaseDb();
  const entries = await Promise.all(
    SEGMENTS.map(async (s) => {
      const q = query(collection(db, 'users'), where('segment.label', '==', s.key));
      const snap = await getCountFromServer(q);
      return [s.key, snap.data().count] as const;
    }),
  );
  return Object.fromEntries(entries);
}

export default function AdminPromoPushScreen() {
  const isRTL = useIsRTL();
  const { colors, radius } = useTheme();
  const { showToast } = useToast();
  const [pushMode, setPushMode] = useState<'broadcast' | 'cohort'>('broadcast');
  const [segmentKey, setSegmentKey] = useState<(typeof SEGMENTS)[number]['key']>('vip');
  const [segmentCounts, setSegmentCounts] = useState<Record<string, number>>({});
  const [countsBusy, setCountsBusy] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [discountCode, setDiscountCode] = useState('');
  const [audience, setAudience] = useState<'customers' | 'drivers'>('customers');
  const [busy, setBusy] = useState(false);

  const refreshSegmentCounts = useCallback(async () => {
    if (!hasFirebaseConfig()) return;
    setCountsBusy(true);
    try {
      setSegmentCounts(await fetchSegmentCounts());
    } finally {
      setCountsBusy(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refreshSegmentCounts();
    }, [refreshSegmentCounts]),
  );

  const onSend = async () => {
    void hapticLight();
    const ti = title.trim();
    const bo = body.trim();
    if (!ti || !bo) {
      showToast({ kind: 'error', title: 'Missing text', message: 'Add a title and message.' });
      return;
    }
    setBusy(true);
    try {
      if (pushMode === 'broadcast') {
        const res = await adminSendPromoBroadcast({ title: ti, body: bo, audience });
        if (!res.ok) {
          showToast({
            kind: 'error',
            title: 'Could not send',
            message: res.error ?? 'Check Firebase and admin role.',
          });
          return;
        }
        showToast({
          kind: 'success',
          title: 'Push queued',
          message: `Expo accepted ${res.count ?? 0} message(s). First 250 ${audience} docs scanned.`,
        });
        return;
      }
      const res = await adminSendSegmentPromo({
        segment: segmentKey,
        title: ti,
        body: bo,
        discountCode: discountCode.trim() || undefined,
      });
      if (!res.ok) {
        showToast({
          kind: 'error',
          title: 'Could not send',
          message: res.error ?? 'Check Firebase, admin role, and segment index.',
        });
        return;
      }
      showToast({
        kind: 'success',
        title: 'Segment push sent',
        message: `Delivered ~${res.count ?? 0} message(s). Users need push tokens; promo rate-limited to 1 / 7 days.`,
      });
      void refreshSegmentCounts();
    } finally {
      setBusy(false);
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
            <Text
              style={{
                color: colors.textPrimary,
                fontSize: 18,
                fontWeight: '900',
                textAlign: isRTL ? 'right' : 'left',
              }}
            >
              Promo push
            </Text>
            <Text
              style={{
                color: colors.textSecondary,
                marginTop: 2,
                fontSize: 12,
                textAlign: isRTL ? 'right' : 'left',
              }}
            >
              Uses the Offers notification channel. Batch is capped server-side.
            </Text>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            marginBottom: 16,
            padding: 14,
            borderRadius: radius.xxl,
            backgroundColor: colors.primaryGhost,
          }}
        >
          <MegaphoneSimple size={28} weight="fill" color={colors.primary} />
          <Text style={{ flex: 1, fontSize: 12, color: colors.textSecondary, lineHeight: 17 }}>
            Broadcast uses <Text style={{ fontWeight: '800' }}>adminSendPromoBroadcast</Text>. Cohort promos use{' '}
            <Text style={{ fontWeight: '800' }}>adminSendSegmentPromo</Text> with{' '}
            <Text style={{ fontWeight: '800' }}>{'{firstName}'}</Text> /{' '}
            <Text style={{ fontWeight: '800' }}>{'{lastOrderDaysAgo}'}</Text> in the body.
          </Text>
        </View>

        <Text style={{ fontSize: 12, fontWeight: '800', color: colors.textSecondary, marginBottom: 8 }}>Send mode</Text>
        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 18 }}>
          {(
            [
              ['broadcast', 'Broadcast', MegaphoneSimple] as const,
              ['cohort', 'Segments', UsersThree] as const,
            ] as const
          ).map(([key, label, Icon]) => (
            <Pressable
              key={key}
              onPress={() => {
                void hapticLight();
                setPushMode(key);
              }}
              style={{
                flex: 1,
                paddingVertical: 12,
                borderRadius: 14,
                backgroundColor: pushMode === key ? colors.primary : colors.backgroundTertiary,
                alignItems: 'center',
                flexDirection: 'row',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <Icon size={18} weight="fill" color={pushMode === key ? '#fff' : colors.textPrimary} />
              <Text style={{ fontWeight: '800', color: pushMode === key ? '#fff' : colors.textPrimary }}>{label}</Text>
            </Pressable>
          ))}
        </View>

        {pushMode === 'broadcast' ? (
          <>
            <Text style={{ fontSize: 12, fontWeight: '800', color: colors.textSecondary, marginBottom: 8 }}>Audience</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 18 }}>
              {(['customers', 'drivers'] as const).map((key) => (
                <Pressable
                  key={key}
                  onPress={() => {
                    void hapticLight();
                    setAudience(key);
                  }}
                  style={{
                    flex: 1,
                    paddingVertical: 12,
                    borderRadius: 14,
                    backgroundColor: audience === key ? colors.primary : colors.backgroundTertiary,
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ fontWeight: '800', color: audience === key ? '#fff' : colors.textPrimary }}>
                    {key === 'customers' ? 'Customers' : 'Drivers'}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: '800', color: colors.textSecondary }}>Cohort</Text>
              <Pressable onPress={() => void refreshSegmentCounts()}>
                <Text style={{ fontSize: 11, color: colors.primary, fontWeight: '800' }}>
                  {countsBusy ? 'Refreshing…' : 'Refresh counts'}
                </Text>
              </Pressable>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingBottom: 12 }}
            >
              {SEGMENTS.map((s) => {
                const n = segmentCounts[s.key] ?? 0;
                const active = segmentKey === s.key;
                return (
                  <Pressable
                    key={s.key}
                    onPress={() => {
                      void hapticLight();
                      setSegmentKey(s.key);
                    }}
                    style={{
                      paddingVertical: 10,
                      paddingHorizontal: 14,
                      borderRadius: 16,
                      backgroundColor: active ? colors.primary : colors.backgroundTertiary,
                      borderWidth: 1,
                      borderColor: active ? colors.primary : colors.border,
                      maxWidth: 200,
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={{ fontWeight: '900', color: active ? '#fff' : colors.textPrimary }}>{s.title}</Text>
                      <View
                        style={{
                          minWidth: 24,
                          paddingHorizontal: 8,
                          paddingVertical: 2,
                          borderRadius: 999,
                          backgroundColor: active ? 'rgba(255,255,255,0.25)' : colors.primaryGhost,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '900',
                            color: active ? '#fff' : colors.primary,
                            textAlign: 'center',
                          }}
                        >
                          {n}
                        </Text>
                      </View>
                    </View>
                    <Text style={{ fontSize: 10, marginTop: 4, color: active ? 'rgba(255,255,255,0.85)' : colors.textSecondary }}>
                      {s.hint}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View
              style={{
                marginBottom: 16,
                padding: 12,
                borderRadius: 14,
                backgroundColor: colors.backgroundTertiary,
              }}
            >
              <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                Estimated reach (Firestore):{' '}
                <Text style={{ fontWeight: '900', color: colors.textPrimary }}>
                  {segmentCounts[segmentKey] ?? '—'} users
                </Text>{' '}
                tagged <Text style={{ fontWeight: '800' }}>{segmentKey}</Text>. Server scans up to 200 per call and skips
                users without tokens or contacted in the last 7 days.
              </Text>
            </View>

            <Text style={{ fontSize: 12, fontWeight: '800', color: colors.textSecondary, marginBottom: 8 }}>
              Optional discount code (appended to body)
            </Text>
            <TextInput
              value={discountCode}
              onChangeText={setDiscountCode}
              placeholder="e.g. SPRING15"
              placeholderTextColor={colors.textTertiary}
              autoCapitalize="characters"
              style={{
                borderRadius: 14,
                padding: 14,
                marginBottom: 18,
                backgroundColor: colors.backgroundTertiary,
                color: colors.textPrimary,
                fontSize: 15,
              }}
            />
          </>
        )}

        <Text style={{ fontSize: 12, fontWeight: '800', color: colors.textSecondary, marginBottom: 8 }}>Title</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="e.g. 20% off dry cleaning"
          placeholderTextColor={colors.textTertiary}
          style={{
            borderRadius: 14,
            padding: 14,
            marginBottom: 14,
            backgroundColor: colors.backgroundTertiary,
            color: colors.textPrimary,
            fontSize: 15,
          }}
        />

        <Text style={{ fontSize: 12, fontWeight: '800', color: colors.textSecondary, marginBottom: 8 }}>Message</Text>
        <TextInput
          value={body}
          onChangeText={setBody}
          placeholder={
            pushMode === 'cohort'
              ? `Hi ${'{firstName}'} — it has been ${'{lastOrderDaysAgo'}'} days since your last order…`
              : 'Short promo copy'
          }
          placeholderTextColor={colors.textTertiary}
          multiline
          style={{
            borderRadius: 14,
            padding: 14,
            minHeight: 100,
            textAlignVertical: 'top',
            backgroundColor: colors.backgroundTertiary,
            color: colors.textPrimary,
            fontSize: 15,
          }}
        />

        <Button
          label={pushMode === 'broadcast' ? 'Send promo push' : 'Send to segment'}
          onPress={() => void onSend()}
          loading={busy}
          disabled={busy}
          style={{ marginTop: 22 }}
        />

        <Pressable onPress={() => router.push('/admin/integrations' as never)} style={{ marginTop: 16 }}>
          <Text style={{ fontSize: 12, color: colors.primary, fontWeight: '700', textAlign: 'center' }}>
            Deploy the function → Integrations
          </Text>
        </Pressable>
      </ScrollView>
    </SafeContainer>
  );
}
