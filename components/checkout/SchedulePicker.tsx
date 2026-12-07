import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { PressableScale } from '@/components/ui/PressableScale';
import type { CheckoutTimeSlot, StorePickupHours } from '@/types/appConfig';
import {
  addDaysMidnight,
  computeAsapPickupWindow,
  formatDateChip,
  formatSlotRangeLabel,
  isSlotSelectableForDay,
  ymdLocal,
} from '@/lib/pickupSchedule';

export type ScheduleModeUi = 'asap' | 'scheduled';

export type ScheduledSlotSelection = { date: string; startTime: string; endTime: string };

type Props = {
  timeSlots: CheckoutTimeSlot[];
  storePickupHours: StorePickupHours;
  mode: ScheduleModeUi;
  onModeChange: (m: ScheduleModeUi) => void;
  selectedScheduled: ScheduledSlotSelection | null;
  onSelectScheduled: (s: ScheduledSlotSelection) => void;
  localeTag: string;
};

function SlotCell({
  label,
  selected,
  disabled,
  onPress,
}: {
  label: string;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const scale = useSharedValue(1);
  useEffect(() => {
    scale.value = selected
      ? withSpring(1.04, { damping: 12, stiffness: 260 })
      : withSpring(1, { damping: 14, stiffness: 220 });
  }, [scale, selected]);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View style={[{ flex: 1, minWidth: '45%' }, style]}>
      <PressableScale
        onPress={onPress}
        disabled={disabled}
        scaleTo={disabled ? 1 : 0.97}
        style={{
          paddingVertical: 14,
          paddingHorizontal: 10,
          borderRadius: 16,
          borderWidth: 1.5,
          borderColor: disabled ? 'rgba(0,0,0,0.06)' : selected ? '#240454' : 'rgba(0,0,0,0.08)',
          backgroundColor: disabled ? '#F3F4F6' : selected ? '#240454' : '#fff',
          opacity: disabled ? 0.55 : 1,
        }}
      >
        <Text
          style={{
            textAlign: 'center',
            fontSize: 13,
            fontWeight: '800',
            color: disabled ? '#9CA3AF' : selected ? '#fff' : '#1D1D1F',
          }}
        >
          {label}
        </Text>
        {disabled ? (
          <Text style={{ textAlign: 'center', fontSize: 10, color: '#9CA3AF', marginTop: 4 }}>Unavailable</Text>
        ) : null}
      </PressableScale>
    </Animated.View>
  );
}

export function SchedulePicker(props: Props) {
  const now = useMemo(() => new Date(), []);
  const asap = useMemo(
    () => computeAsapPickupWindow(now, props.storePickupHours, props.localeTag),
    [now, props.storePickupHours, props.localeTag],
  );

  const railDays = useMemo(() => {
    const arr: Date[] = [];
    for (let i = 0; i < 7; i++) arr.push(addDaysMidnight(now, i));
    return arr;
  }, [now]);

  const [dayIndex, setDayIndex] = useState(0);
  const chosenDay = railDays[dayIndex] ?? now;
  const chosenYmd = ymdLocal(chosenDay);

  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', backgroundColor: '#F3F4F6', padding: 4, borderRadius: 16 }}>
        {(['asap', 'scheduled'] as const).map((m) => {
          const active = props.mode === m;
          return (
            <PressableScale
              key={m}
              onPress={() => props.onModeChange(m)}
              scaleTo={0.98}
              style={{
                flex: 1,
                paddingVertical: 10,
                borderRadius: 12,
                backgroundColor: active ? '#fff' : 'transparent',
                alignItems: 'center',
                shadowColor: active ? '#000' : 'transparent',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: active ? 0.06 : 0,
                shadowRadius: 6,
                elevation: active ? 2 : 0,
              }}
            >
              <Text style={{ fontWeight: '900', color: active ? '#240454' : '#6B7280', fontSize: 13 }}>
                {m === 'asap' ? 'ASAP' : 'Schedule'}
              </Text>
            </PressableScale>
          );
        })}
      </View>

      {props.mode === 'asap' ? (
        <View
          style={{
            backgroundColor: '#F0FDF4',
            borderRadius: 20,
            padding: 16,
            borderWidth: 1,
            borderColor: 'rgba(16,185,129,0.35)',
            gap: 10,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: '#10B981' }}>
              <Text style={{ fontSize: 11, fontWeight: '900', color: '#fff' }}>Fastest</Text>
            </View>
            <Text style={{ fontSize: 12, fontWeight: '800', color: '#065F46' }}>Estimated pickup</Text>
          </View>
          <Text style={{ fontSize: 16, fontWeight: '800', color: '#064E3B', letterSpacing: -0.2 }}>{asap.summary}</Text>
          <Text style={{ fontSize: 11, color: '#059669', lineHeight: 16 }}>
            Based on store hours ({props.storePickupHours.open}–{props.storePickupHours.close}). We&apos;ll refine with dispatch.
          </Text>
        </View>
      ) : (
        <>
          <Text style={{ fontSize: 12, fontWeight: '800', color: '#6B7280', letterSpacing: 0.3 }}>PICK A DAY</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {railDays.map((d, idx) => {
              const sel = idx === dayIndex;
              const ymd = ymdLocal(d);
              const hasAnySlot = props.timeSlots.some((s) => isSlotSelectableForDay(s, d, now));
              return (
                <PressableScale
                  key={ymd}
                  onPress={() => setDayIndex(idx)}
                  scaleTo={0.96}
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                    borderRadius: 16,
                    backgroundColor: sel ? '#240454' : '#fff',
                    borderWidth: 1,
                    borderColor: sel ? '#240454' : 'rgba(0,0,0,0.08)',
                    opacity: hasAnySlot ? 1 : 0.45,
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '900', color: sel ? '#fff' : '#1D1D1F' }}>
                    {formatDateChip(d, props.localeTag)}
                  </Text>
                  {idx === 0 ? (
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '700',
                        color: sel ? 'rgba(255,255,255,0.85)' : '#9CA3AF',
                        marginTop: 4,
                      }}
                    >
                      {props.localeTag.startsWith('ar') ? 'اليوم' : 'Today'}
                    </Text>
                  ) : null}
                </PressableScale>
              );
            })}
          </ScrollView>

          <Text style={{ fontSize: 12, fontWeight: '800', color: '#6B7280', letterSpacing: 0.3 }}>TIME</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {props.timeSlots.map((slot) => {
              if (!slot.enabled) return null;
              const selectable = isSlotSelectableForDay(slot, chosenDay, now);
              const label = formatSlotRangeLabel(slot.startTime, slot.endTime, props.localeTag);
              const sel =
                props.selectedScheduled?.date === chosenYmd &&
                props.selectedScheduled?.startTime === slot.startTime &&
                props.selectedScheduled?.endTime === slot.endTime;
              return (
                <SlotCell
                  key={`${chosenYmd}-${slot.id}`}
                  label={label}
                  selected={sel && selectable}
                  disabled={!selectable}
                  onPress={() =>
                    props.onSelectScheduled({
                      date: chosenYmd,
                      startTime: slot.startTime,
                      endTime: slot.endTime,
                    })
                  }
                />
              );
            })}
          </View>
        </>
      )}
    </View>
  );
}
