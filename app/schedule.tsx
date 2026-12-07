import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle,
  Clock,
  Lightning,
  Moon,
  NavigationArrow,
  Sun,
  SunHorizon,
} from 'phosphor-react-native';

import { dismissOrFallback, FALLBACK_HOME } from '@/lib/navigation';
import { useTheme } from '@/context/ThemeContext';
import { useConfig } from '@/context/ConfigContext';
import { useToast } from '@/context/ToastContext';
import { hapticLight, hapticSuccess } from '@/lib/haptics';
import { PressableScale } from '@/components/ui/PressableScale';

type DayKey = 'today' | 'tomorrow' | 'day3';

type Slot = { id: string; label: string; sub: string; icon: React.ReactNode; recommended?: boolean };

function buildSlots(smart: boolean): Slot[] {
  return [
    {
      id: 'asap',
      label: 'ASAP',
      sub: smart ? 'Next van · ~34 min (maps + live traffic)' : 'Next available · ~25 min',
      icon: <Lightning size={20} weight="fill" color="#FF9500" />,
      recommended: true,
    },
    {
      id: 'morning',
      label: 'Morning',
      sub: smart ? '9 AM — 12 PM · +4 min detour (school traffic)' : '9 AM — 12 PM',
      icon: <Sun size={20} weight="fill" color="#F59E0B" />,
    },
    {
      id: 'afternoon',
      label: 'Afternoon',
      sub: smart ? '12 — 5 PM · stable ETAs' : '12 PM — 5 PM',
      icon: <SunHorizon size={20} weight="fill" color="#FB7185" />,
    },
    {
      id: 'evening',
      label: 'Evening',
      sub: smart ? '5 — 9 PM · suggested (area congestion)' : '5 PM — 9 PM',
      icon: <Moon size={20} weight="fill" color="#6366F1" />,
    },
  ];
}

export default function ScheduleScreen() {
  const { colors } = useTheme();
  const { config } = useConfig();
  const smart = config.pilotModules.smartScheduling;
  const slots = useMemo(() => buildSlots(smart), [smart]);
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();

  const [day, setDay] = useState<DayKey>('today');
  const [slot, setSlot] = useState<string>('asap');

  const days = useMemo(() => buildDays(), []);
  const dayLabel = days.find((d) => d.key === day)?.label ?? 'Today';
  const slotLabel = slots.find((s) => s.id === slot)?.label ?? 'ASAP';

  // Fade-in animation when slot changes
  const fade = useSharedValue(1);
  useEffect(() => {
    fade.value = 0;
    fade.value = withTiming(1, { duration: 280, easing: Easing.out(Easing.ease) });
  }, [slot, fade]);

  const summaryAnim = useAnimatedStyle(() => ({
    opacity: fade.value,
  }));

  const save = async () => {
    void hapticSuccess();
    const payload = { day, slot, savedAt: Date.now() };
    await AsyncStorage.setItem('laundrypro.schedule', JSON.stringify(payload));
    showToast({
      kind: 'success',
      title: 'Pickup scheduled',
      message: `${dayLabel} · ${slotLabel}`,
    });
    dismissOrFallback(FALLBACK_HOME);
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#FAFAFB' }}>
      {/* Hero header */}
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
          <PressableScale
            onPress={() => dismissOrFallback(FALLBACK_HOME)}
            scaleTo={0.92}
            style={{
              width: 40,
              height: 40,
              borderRadius: 14,
              backgroundColor: 'rgba(255,255,255,0.16)',
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.22)',
            }}
          >
            <ArrowLeft size={18} weight="bold" color="#fff" />
          </PressableScale>
          <View style={{ flex: 1 }}>
            <Text style={{ color: 'rgba(255,255,255,0.78)', fontSize: 11, fontWeight: '700', letterSpacing: 0.4 }}>
              SCHEDULE
            </Text>
            <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', marginTop: 2, letterSpacing: -0.4 }}>
              Pickup window
            </Text>
          </View>
        </View>
      </LinearGradient>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 120 }}
      >
        {/* Day picker */}
        <View
          style={{
            marginTop: -18,
            backgroundColor: '#fff',
            borderRadius: 24,
            padding: 14,
            shadowColor: '#240454',
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.08,
            shadowRadius: 20,
            elevation: 6,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 }}>
            <Calendar size={14} weight="fill" color={colors.primary} />
            <Text style={{ fontSize: 11, fontWeight: '800', color: '#6B7280', letterSpacing: 0.4 }}>
              CHOOSE A DAY
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {days.map((d) => (
              <PressableScale
                key={d.key}
                onPress={() => setDay(d.key)}
                scaleTo={0.96}
                style={{
                  flex: 1,
                  paddingVertical: 14,
                  paddingHorizontal: 8,
                  borderRadius: 18,
                  alignItems: 'center',
                  backgroundColor: day === d.key ? colors.primary : '#F8F7FB',
                }}
              >
                <Text
                  style={{
                    fontSize: 10,
                    fontWeight: '800',
                    color: day === d.key ? 'rgba(255,255,255,0.78)' : '#9CA3AF',
                    letterSpacing: 0.3,
                  }}
                >
                  {d.weekday}
                </Text>
                <Text
                  style={{
                    fontSize: 22,
                    fontWeight: '800',
                    color: day === d.key ? '#fff' : '#1D1D1F',
                    marginTop: 2,
                    letterSpacing: -0.4,
                  }}
                >
                  {d.dayNum}
                </Text>
                <Text
                  style={{
                    fontSize: 10,
                    fontWeight: '700',
                    color: day === d.key ? 'rgba(255,255,255,0.78)' : '#6B7280',
                    marginTop: 2,
                  }}
                >
                  {d.label}
                </Text>
              </PressableScale>
            ))}
          </View>
        </View>

        {/* Traffic insight */}
        {smart ? (
          <View
            style={{
              marginTop: 18,
              marginHorizontal: 0,
              flexDirection: 'row',
              gap: 12,
              padding: 14,
              borderRadius: 20,
              backgroundColor: '#EFF6FF',
              borderWidth: 1,
              borderColor: '#BFDBFE',
            }}
          >
            <NavigationArrow size={22} weight="fill" color="#2563EB" />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: '900', color: '#1D4ED8' }}>Suggested window</Text>
              <Text style={{ fontSize: 12, color: '#1E3A8A', marginTop: 4, lineHeight: 17 }}>
                Evening slots look calmer tonight — your area clears after 18:40. Evening row adds ~8 modeled minutes vs
                noon rush.
              </Text>
            </View>
          </View>
        ) : null}

        {/* Time slots */}
        <View style={{ marginTop: 22 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10, paddingHorizontal: 6 }}>
            <Clock size={14} weight="fill" color={colors.primary} />
            <Text style={{ fontSize: 11, fontWeight: '800', color: '#6B7280', letterSpacing: 0.4 }}>
              TIME WINDOW
            </Text>
          </View>
          <View style={{ gap: 10 }}>
            {slots.map((s) => {
              const active = slot === s.id;
              return (
                <PressableScale
                  key={s.id}
                  onPress={() => setSlot(s.id)}
                  scaleTo={0.99}
                  style={{
                    padding: 14,
                    borderRadius: 22,
                    backgroundColor: '#fff',
                    borderWidth: active ? 2 : 1,
                    borderColor: active ? colors.primary : 'rgba(0,0,0,0.05)',
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 14,
                  }}
                >
                  <View
                    style={{
                      width: 46,
                      height: 46,
                      borderRadius: 14,
                      backgroundColor: active ? '#F5F1FC' : '#F8F7FB',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {s.icon}
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={{ fontSize: 15, fontWeight: '800', color: '#1D1D1F' }}>{s.label}</Text>
                      {s.recommended ? (
                        <View
                          style={{
                            paddingHorizontal: 7,
                            paddingVertical: 2,
                            borderRadius: 7,
                            backgroundColor: '#FFF4E5',
                          }}
                        >
                          <Text style={{ fontSize: 9, fontWeight: '800', color: '#FF9500', letterSpacing: 0.3 }}>
                            RECOMMENDED
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{s.sub}</Text>
                  </View>
                  {active ? (
                    <View
                      style={{
                        width: 26,
                        height: 26,
                        borderRadius: 13,
                        backgroundColor: colors.primary,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <CheckCircle size={18} weight="fill" color="#fff" />
                    </View>
                  ) : (
                    <View
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 11,
                        borderWidth: 2,
                        borderColor: '#E5E7EB',
                      }}
                    />
                  )}
                </PressableScale>
              );
            })}
          </View>
        </View>

        {/* Summary preview */}
        <Animated.View
          style={[
            {
            marginTop: 22,
            padding: 16,
            borderRadius: 22,
            backgroundColor: '#F5F1FC',
            },
            summaryAnim,
          ]}
        >
          <Text style={{ fontSize: 11, fontWeight: '800', color: colors.primary, letterSpacing: 0.4 }}>
            PICKUP SUMMARY
          </Text>
          <Text style={{ fontSize: 16, fontWeight: '800', color: '#1D1D1F', marginTop: 6, letterSpacing: -0.3 }}>
            {dayLabel} · {slotLabel}
          </Text>
          <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 4, lineHeight: 17 }}>
            We'll text you 10 minutes before our driver arrives. You can reschedule anytime up to 30 minutes before pickup.
          </Text>
        </Animated.View>
      </ScrollView>

      {/* Sticky save */}
      <View
        style={{
          position: 'absolute',
          left: 18,
          right: 18,
          bottom: insets.bottom + 12,
        }}
      >
        <PressableScale
          onPress={save}
          scaleTo={0.98}
          haptic="success"
          style={{ borderRadius: 22, overflow: 'hidden' }}
        >
          <LinearGradient
            colors={[colors.gradientFrom, colors.gradientTo]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              paddingVertical: 18,
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'row',
              gap: 8,
            }}
          >
            <Text style={{ color: '#fff', fontSize: 15, fontWeight: '800' }}>Confirm pickup</Text>
            <ArrowRight size={16} weight="bold" color="#fff" />
          </LinearGradient>
        </PressableScale>
      </View>
    </View>
  );
}

function buildDays(): Array<{ key: DayKey; weekday: string; dayNum: number; label: string }> {
  const today = new Date();
  const make = (offset: number, label: string, key: DayKey) => {
    const d = new Date(today);
    d.setDate(today.getDate() + offset);
    const weekday = d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
    return { key, weekday, dayNum: d.getDate(), label };
  };
  return [make(0, 'Today', 'today'), make(1, 'Tomorrow', 'tomorrow'), make(2, 'In 2 days', 'day3')];
}
