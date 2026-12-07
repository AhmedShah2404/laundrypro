import React, { useEffect, useState } from 'react';
import { ScrollView, Switch, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bed, Repeat, ShirtFolded, Sparkle } from 'phosphor-react-native';

import { useTheme } from '@/context/ThemeContext';
import { useConfig } from '@/context/ConfigContext';
import {
  clearRecurringPickup,
  loadRecurringPickup,
  saveRecurringPickup,
  type RecurringPickupPref,
} from '@/lib/recurringPickupPrefs';
import { dismissOrFallback, FALLBACK_PROFILE } from '@/lib/navigation';
import { hapticLight, hapticSuccess } from '@/lib/haptics';
import { PressableScale } from '@/components/ui/PressableScale';

const PLANS = [
  {
    kind: 'weekly_shirts' as const,
    title: 'Weekly shirt service',
    sub: 'Press-ready business shirts picked up each week.',
  },
  {
    kind: 'monthly_duvet' as const,
    title: 'Monthly duvet refresh',
    sub: 'Deep clean duvet & bedding rotation once per month.',
  },
];

const SLOT_OPTIONS = ['ASAP (~25 min)', 'Morning bucket', 'Evening 6–9 PM'];

export default function SubscriptionsScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { config } = useConfig();
  const pilot = config.pilotModules.recurringPlans;

  const [enabled, setEnabled] = useState(false);
  const [plan, setPlan] = useState<RecurringPickupPref['plan']>('weekly_shirts');
  const [slotIdx, setSlotIdx] = useState(1);
  const [smartTraffic, setSmartTraffic] = useState(true);

  useEffect(() => {
    void (async () => {
      const cur = await loadRecurringPickup();
      if (!cur) return;
      setEnabled(true);
      setPlan(cur.plan);
      const si = SLOT_OPTIONS.findIndex((s) => s === cur.preferredSlotLabel);
      setSlotIdx(si >= 0 ? si : 1);
      setSmartTraffic(cur.trafficSmart);
    })();
  }, []);

  const persist = async (nextEnabled: boolean) => {
    if (!nextEnabled) {
      await clearRecurringPickup();
      void hapticSuccess();
      return;
    }
    const pref: RecurringPickupPref = {
      plan,
      weekday: 1,
      preferredSlotLabel: SLOT_OPTIONS[slotIdx] ?? SLOT_OPTIONS[1]!,
      trafficSmart: smartTraffic,
    };
    await saveRecurringPickup(pref);
    void hapticSuccess();
  };

  const onTogglePlans = async (v: boolean) => {
    void hapticLight();
    setEnabled(v);
    await persist(v);
  };

  if (!pilot) {
    return (
      <View style={{ flex: 1, backgroundColor: '#FAFAFB', paddingTop: insets.top + 20, paddingHorizontal: 22 }}>
        <Text style={{ fontSize: 18, fontWeight: '900', color: '#1D1D1F' }}>Subscriptions</Text>
        <Text style={{ marginTop: 8, fontSize: 13, color: '#6B7280', lineHeight: 18 }}>
          Recurring pickups are disabled. Enable “Recurring / subscription pickup” under Admin › Pilot roadmap.
        </Text>
        <PressableScale onPress={() => dismissOrFallback(FALLBACK_PROFILE)} scaleTo={0.97} style={{ marginTop: 18 }}>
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
          paddingTop: insets.top + 14,
          paddingBottom: 28,
          paddingHorizontal: 22,
          borderBottomLeftRadius: 32,
          borderBottomRightRadius: 32,
        }}
      >
        <Text style={{ color: 'rgba(255,255,255,0.78)', fontSize: 11, fontWeight: '800', letterSpacing: 0.4 }}>
          SUBSCRIPTIONS
        </Text>
        <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', marginTop: 4 }}>
          Repeat pickup
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 16, gap: 10 }}>
          <Repeat size={20} weight="fill" color="#fff" />
          <Text style={{ flex: 1, color: 'rgba(255,255,255,0.9)', fontSize: 13, fontWeight: '600' }}>
            Automate pickups with your preferred rhythm — billing runs through your wallet or card on file.
          </Text>
          <Switch
            value={enabled}
            onValueChange={onTogglePlans}
            trackColor={{ false: 'rgba(255,255,255,0.2)', true: 'rgba(16,185,129,0.95)' }}
            thumbColor="#fff"
          />
        </View>
      </LinearGradient>

      <ScrollView contentContainerStyle={{ padding: 22, paddingBottom: 120 }}>
        {PLANS.map((p) => {
          const active = plan === p.kind;
          return (
            <PressableScale
              key={p.kind}
              onPress={() => {
                void hapticLight();
                setPlan(p.kind);
                void (async () => {
                  const cur = enabled;
                  await saveRecurringPickup({
                    plan: p.kind,
                    weekday: 1,
                    preferredSlotLabel: SLOT_OPTIONS[slotIdx]!,
                    trafficSmart: smartTraffic,
                  });
                  void hapticLight();
                  if (!cur) {
                    setEnabled(true);
                  }
                })();
              }}
              scaleTo={0.99}
              style={{
                marginBottom: 12,
                borderRadius: 22,
                padding: 16,
                backgroundColor: '#fff',
                borderWidth: 2,
                borderColor: active ? colors.primary : 'rgba(0,0,0,0.06)',
              }}
            >
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 16,
                    backgroundColor: '#F5F1FC',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {p.kind === 'weekly_shirts' ? (
                    <ShirtFolded size={22} weight="fill" color={colors.primary} />
                  ) : (
                    <Bed size={22} weight="fill" color={colors.primary} />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '800', color: '#1D1D1F', fontSize: 15 }}>{p.title}</Text>
                  <Text style={{ marginTop: 4, color: '#6B7280', fontSize: 12, lineHeight: 17 }}>{p.sub}</Text>
                </View>
              </View>
            </PressableScale>
          );
        })}

        <Text style={{ fontSize: 11, fontWeight: '800', color: '#9CA3AF', letterSpacing: 0.4, marginVertical: 8 }}>
          PREFERRED WINDOW
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {SLOT_OPTIONS.map((s, i) => (
            <PressableScale
              key={s}
              onPress={() => {
                void hapticLight();
                setSlotIdx(i);
                void (async () => {
                  await saveRecurringPickup({
                    plan,
                    weekday: 1,
                    preferredSlotLabel: s,
                    trafficSmart: smartTraffic,
                  });
                })();
              }}
              scaleTo={0.97}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 10,
                borderRadius: 16,
                backgroundColor: slotIdx === i ? colors.primary : '#fff',
                borderWidth: 1,
                borderColor: slotIdx === i ? colors.primary : 'rgba(0,0,0,0.06)',
              }}
            >
              <Text style={{ fontWeight: '800', fontSize: 12, color: slotIdx === i ? '#fff' : '#1D1D1F' }}>{s}</Text>
            </PressableScale>
          ))}
        </View>

        <View
          style={{
            marginTop: 20,
            borderRadius: 22,
            padding: 16,
            backgroundColor: '#fff',
            borderWidth: 1,
            borderColor: 'rgba(0,0,0,0.05)',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <Sparkle size={22} weight="fill" color="#F97316" />
          <Text style={{ flex: 1, fontSize: 13, fontWeight: '700', color: '#1D1D1F' }}>
            Traffic-aware rescheduling nudges (maps congestion heuristics)
          </Text>
          <Switch
            value={smartTraffic}
            onValueChange={(v) => {
              setSmartTraffic(v);
              void (async () => {
                await saveRecurringPickup({
                  plan,
                  weekday: 1,
                  preferredSlotLabel: SLOT_OPTIONS[slotIdx]!,
                  trafficSmart: v,
                });
              })();
            }}
            trackColor={{ false: '#E5E7EB', true: colors.primary }}
            thumbColor="#fff"
          />
        </View>
      </ScrollView>
    </View>
  );
}
