import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, Switch, Text, TextInput, View, ScrollView } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';

import { SafeContainer } from '@/components/layout/SafeContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { AdminListRow } from '@/components/admin/ListRow';
import { NumberPadSheet } from '@/components/admin/NumberPadSheet';
import { useIsRTL } from '@/hooks/useIsRTL';
import { hapticLight } from '@/lib/haptics';
import { dismissOrFallback, FALLBACK_ADMIN } from '@/lib/navigation';
import {
  useConfig,
  GARMENT_PRICE_KEYS,
  type GarmentPriceKey,
  type PriceList,
} from '@/context/ConfigContext';
import { useTheme } from '@/context/ThemeContext';
import {
  DEFAULT_DYNAMIC_PRICING_RULES,
  type DynamicPricingRules,
} from '@/lib/dynamicPricing';
import type { CheckoutTimeSlot } from '@/types/appConfig';
import { subscribeDynamicPricingRules, saveDynamicPricingRulesRemote } from '@/services/dynamicPricingFirestore';

function parseDayCsv(s: string, fallback: number[]): number[] {
  const nums = s
    .split(/[,;\s]+/)
    .map((x) => Number(x.trim()))
    .filter((n) => Number.isFinite(n) && n >= 0 && n <= 6);
  return nums.length ? nums : fallback;
}

function DynNum({
  label,
  value,
  minW,
  disabled,
  onCommit,
}: {
  label: string;
  value: number;
  minW?: number;
  disabled?: boolean;
  onCommit: (n: number) => void;
}) {
  const { colors } = useTheme();
  const [text, setText] = useState(String(value));
  useEffect(() => {
    setText(String(value));
  }, [value]);
  return (
    <View style={{ flex: 1, minWidth: minW ?? 100, opacity: disabled ? 0.45 : 1 }}>
      <Text style={{ fontSize: 10, fontWeight: '800', color: colors.textSecondary, marginBottom: 4 }}>
        {label}
      </Text>
      <TextInput
        editable={!disabled}
        keyboardType="decimal-pad"
        value={text}
        onChangeText={(t) => {
          setText(t);
          const n = Number(t);
          if (Number.isFinite(n)) onCommit(n);
        }}
        onBlur={() => {
          const n = Number(text);
          const next = Number.isFinite(n) ? n : value;
          onCommit(next);
          setText(String(next));
        }}
        placeholderTextColor={colors.textTertiary}
        style={{
          borderRadius: 12,
          paddingHorizontal: 10,
          paddingVertical: 8,
          backgroundColor: colors.backgroundTertiary,
          color: colors.textPrimary,
          fontSize: 14,
          fontWeight: '700',
        }}
      />
    </View>
  );
}

type PadTarget =
  | { kind: 'price'; key: GarmentPriceKey }
  | { kind: 'washIronMultiplier' }
  | { kind: 'dryCleanMultiplier' }
  | { kind: 'freeDeliveryThreshold' }
  | { kind: 'deliveryFee' }
  | null;

export default function AdminBusinessScreen() {
  const { t } = useTranslation();
  const isRTL = useIsRTL();
  const { colors, radius } = useTheme();
  const {
    config: { phases, prices, delivery, washIronMultiplier, dryCleanMultiplier, timeSlots, storePickupHours },
    updateConfig,
  } = useConfig();

  const [localPhases, setLocalPhases] = useState(phases);
  const [localPrices, setLocalPrices] = useState<Record<GarmentPriceKey, string>>(() => {
    const o = {} as Record<GarmentPriceKey, string>;
    for (const k of GARMENT_PRICE_KEYS) o[k] = String(prices[k]);
    return o;
  });
  const [localWashIronMult, setLocalWashIronMult] = useState(String(washIronMultiplier));
  const [localDryCleanMult, setLocalDryCleanMult] = useState(String(dryCleanMultiplier));
  const [localDelivery, setLocalDelivery] = useState({
    freeDeliveryThreshold: String(delivery.freeDeliveryThreshold),
    deliveryFee: String(delivery.deliveryFee),
  });
  const [padTarget, setPadTarget] = useState<PadTarget>(null);

  const [localSlots, setLocalSlots] = useState<CheckoutTimeSlot[]>(() => timeSlots.map((s) => ({ ...s })));
  const [pickupHours, setPickupHours] = useState(() => ({
    open: storePickupHours.open,
    close: storePickupHours.close,
  }));

  useEffect(() => {
    setLocalSlots(timeSlots.map((s) => ({ ...s })));
  }, [timeSlots]);

  useEffect(() => {
    setPickupHours({ open: storePickupHours.open, close: storePickupHours.close });
  }, [storePickupHours.open, storePickupHours.close]);

  const [dynRules, setDynRules] = useState<DynamicPricingRules>({ ...DEFAULT_DYNAMIC_PRICING_RULES });
  const [dynSurgeCsv, setDynSurgeCsv] = useState(
    DEFAULT_DYNAMIC_PRICING_RULES.surgeHoursDays.join(','),
  );
  const [dynOffCsv, setDynOffCsv] = useState(DEFAULT_DYNAMIC_PRICING_RULES.offPeakDays.join(','));
  const [dynBusy, setDynBusy] = useState(false);

  useEffect(() => {
    const unsub = subscribeDynamicPricingRules((r) => {
      setDynRules(r);
      setDynSurgeCsv(r.surgeHoursDays.join(','));
      setDynOffCsv(r.offPeakDays.join(','));
    });
    return unsub;
  }, []);

  const pad = useMemo(() => {
    if (!padTarget) return { title: '', value: '0', allowDecimal: false, suffix: undefined as string | undefined };
    if (padTarget.kind === 'price') {
      return {
        title: t(`catalog.${padTarget.key}`),
        value: localPrices[padTarget.key] ?? '0',
        allowDecimal: true,
        suffix: 'SAR',
      };
    }
    if (padTarget.kind === 'washIronMultiplier') {
      return { title: t('admin.washIronMultiplier'), value: localWashIronMult, allowDecimal: true, suffix: undefined };
    }
    if (padTarget.kind === 'dryCleanMultiplier') {
      return { title: t('admin.dryCleanMultiplier'), value: localDryCleanMult, allowDecimal: true, suffix: undefined };
    }
    if (padTarget.kind === 'freeDeliveryThreshold') {
      return { title: t('admin.freeDeliveryThreshold'), value: localDelivery.freeDeliveryThreshold, allowDecimal: true, suffix: 'SAR' };
    }
    return { title: t('admin.deliveryFee'), value: localDelivery.deliveryFee, allowDecimal: true, suffix: 'SAR' };
  }, [padTarget, t, localPrices, localWashIronMult, localDryCleanMult, localDelivery.deliveryFee, localDelivery.freeDeliveryThreshold]);

  const onPadChange = (next: string) => {
    if (!padTarget) return;
    if (padTarget.kind === 'price') {
      setLocalPrices((p) => ({ ...p, [padTarget.key]: next }));
      return;
    }
    if (padTarget.kind === 'washIronMultiplier') {
      setLocalWashIronMult(next);
      return;
    }
    if (padTarget.kind === 'dryCleanMultiplier') {
      setLocalDryCleanMult(next);
      return;
    }
    if (padTarget.kind === 'freeDeliveryThreshold') {
      setLocalDelivery((p) => ({ ...p, freeDeliveryThreshold: next }));
      return;
    }
    setLocalDelivery((p) => ({ ...p, deliveryFee: next }));
  };

  const onSave = () => {
    const parsedPrices = {} as PriceList;
    for (const k of GARMENT_PRICE_KEYS) parsedPrices[k] = Number(localPrices[k]) || 0;
    updateConfig({
      phases: localPhases,
      prices: parsedPrices,
      washIronMultiplier: Number(localWashIronMult) || 1.65,
      dryCleanMultiplier: Number(localDryCleanMult) || 2.4,
      delivery: {
        freeDeliveryThreshold: Number(localDelivery.freeDeliveryThreshold) || 0,
        deliveryFee: Number(localDelivery.deliveryFee) || 0,
      },
      timeSlots: localSlots.map((s) => ({
        ...s,
        id: s.id || `slot_${Math.random().toString(36).slice(2, 8)}`,
        startTime: String(s.startTime ?? '').slice(0, 5),
        endTime: String(s.endTime ?? '').slice(0, 5),
        enabled: s.enabled !== false,
      })),
      storePickupHours: {
        open: pickupHours.open.slice(0, 5),
        close: pickupHours.close.slice(0, 5),
      },
    });
    Alert.alert(t('admin.savedTitle'), t('admin.savedMessage'));
  };

  const onSaveDynamicPricing = async () => {
    setDynBusy(true);
    try {
      await saveDynamicPricingRulesRemote({
        ...dynRules,
        surgeHoursDays: parseDayCsv(dynSurgeCsv, DEFAULT_DYNAMIC_PRICING_RULES.surgeHoursDays),
        offPeakDays: parseDayCsv(dynOffCsv, DEFAULT_DYNAMIC_PRICING_RULES.offPeakDays),
      });
      Alert.alert(
        t('admin.savedTitle'),
        t('admin.dynamicPricingSavedHint', { defaultValue: 'Dynamic pricing synced to Firestore (checkout reads this doc).' }),
      );
    } catch {
      Alert.alert(
        t('admin.errorGeneric', { defaultValue: 'Could not save' }),
        t('admin.dynamicPricingSavedErr', { defaultValue: 'Check admin permissions and pricing/dynamicRules rules.' }),
      );
    } finally {
      setDynBusy(false);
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
              {t('admin.menuBusiness')}
            </Text>
            <Text style={{ color: colors.textSecondary, marginTop: 2, fontSize: 12, textAlign: isRTL ? 'right' : 'left' }}>
              {t('admin.businessHint')}
            </Text>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 30 }} showsVerticalScrollIndicator={false}>
        <SectionHeader title={t('admin.phases')} subtitle={t('admin.phasesHint', { defaultValue: 'Control which business phases are visible in the app.' })} />
        <View style={{ paddingHorizontal: 20, gap: 10 }}>
          <Card radius={radius.xxl} style={{ padding: 14 }}>
            {(
              [
                ['isPhase1Active', 'admin.phase1'] as const,
                ['isPhase2Active', 'admin.phase2'] as const,
                ['isPhase3Active', 'admin.phase3'] as const,
                ['isPhase4Active', 'admin.phase4'] as const,
              ] satisfies [keyof typeof phases, string][]
            ).map(([key, labelKey], idx, arr) => (
              <View key={key} style={{ paddingVertical: 10, borderBottomWidth: idx === arr.length - 1 ? 0 : 1, borderBottomColor: colors.border }}>
                <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: '800' }}>{t(labelKey)}</Text>
                  <Switch
                    value={localPhases[key]}
                    onValueChange={() => setLocalPhases((p) => ({ ...p, [key]: !p[key] }))}
                    trackColor={{ false: 'rgba(17,24,39,0.12)', true: colors.primary }}
                    thumbColor="#ffffff"
                  />
                </View>
              </View>
            ))}
          </Card>
        </View>

        <SectionHeader title={t('admin.pricesSar')} subtitle={t('admin.pricesHint', { defaultValue: 'Tap an item to edit its base price.' })} />
        <View style={{ paddingHorizontal: 20, gap: 10 }}>
          <Card radius={radius.xxl} style={{ padding: 6 }}>
            {GARMENT_PRICE_KEYS.map((k) => (
              <AdminListRow
                key={k}
                icon="pricetag-outline"
                title={t(`catalog.${k}`)}
                rightText={`${Number(localPrices[k] ?? 0).toFixed(2)} SAR`}
                onPress={() => setPadTarget({ kind: 'price', key: k })}
                style={{ marginBottom: 0 }}
              />
            ))}
          </Card>
        </View>

        <SectionHeader title={t('admin.multipliers', { defaultValue: 'Multipliers' })} subtitle={t('admin.multipliersHint', { defaultValue: 'Advanced pricing controls.' })} />
        <View style={{ paddingHorizontal: 20, gap: 10 }}>
          <Card radius={radius.xxl} style={{ padding: 6 }}>
            <AdminListRow
              icon="sparkles-outline"
              title={t('admin.washIronMultiplier')}
              rightText={String(Number(localWashIronMult || 0).toFixed(2))}
              onPress={() => setPadTarget({ kind: 'washIronMultiplier' })}
              style={{ marginBottom: 0 }}
            />
            <AdminListRow
              icon="flame-outline"
              title={t('admin.dryCleanMultiplier')}
              rightText={String(Number(localDryCleanMult || 0).toFixed(2))}
              onPress={() => setPadTarget({ kind: 'dryCleanMultiplier' })}
              style={{ marginBottom: 0 }}
            />
          </Card>
        </View>

        <SectionHeader
          title={t('admin.dynamicPricingTitle', { defaultValue: 'Dynamic checkout pricing' })}
          subtitle={t('admin.dynamicPricingHint', {
            defaultValue: 'Rules apply to cart subtotal + delivery before promo. VAT stays ZATCA-style on the adjusted total.',
          })}
        />
        <View style={{ paddingHorizontal: 20, gap: 10 }}>
          <Card radius={radius.xxl} style={{ padding: 14, gap: 14 }}>
            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flex: 1, paddingRight: isRTL ? 0 : 8, paddingLeft: isRTL ? 8 : 0 }}>
                <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: '800' }}>
                  {t('admin.dynPeakSurge', { defaultValue: 'Peak hours surge' })}
                </Text>
                <Text style={{ color: colors.textSecondary, fontSize: 11, marginTop: 4, lineHeight: 15 }}>
                  {t('admin.dynPeakSurgeSub', { defaultValue: 'Thu/Fri-style window in device local time; tune days below (0=Sun).' })}
                </Text>
              </View>
              <Switch
                value={dynRules.surgeEnabled}
                onValueChange={(v) => setDynRules((p) => ({ ...p, surgeEnabled: v }))}
                trackColor={{ false: 'rgba(17,24,39,0.12)', true: colors.primary }}
                thumbColor="#ffffff"
              />
            </View>
            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', flexWrap: 'wrap', gap: 10 }}>
              <DynNum
                label={t('admin.dynMult', { defaultValue: '× multiplier' })}
                value={dynRules.surgeMultiplier}
                disabled={!dynRules.surgeEnabled}
                onCommit={(n) => setDynRules((p) => ({ ...p, surgeMultiplier: Math.max(1, Math.min(3, n || 1)) }))}
              />
              <DynNum
                label={t('admin.dynStartH', { defaultValue: 'Start hour' })}
                value={dynRules.surgeStartHour}
                disabled={!dynRules.surgeEnabled}
                onCommit={(n) => setDynRules((p) => ({ ...p, surgeStartHour: Math.max(0, Math.min(23, Math.round(n))) }))}
              />
              <DynNum
                label={t('admin.dynEndH', { defaultValue: 'End hour' })}
                value={dynRules.surgeEndHour}
                disabled={!dynRules.surgeEnabled}
                onCommit={(n) => setDynRules((p) => ({ ...p, surgeEndHour: Math.max(0, Math.min(24, Math.round(n))) }))}
              />
            </View>
            <View style={{ opacity: dynRules.surgeEnabled ? 1 : 0.45 }}>
              <Text style={{ fontSize: 10, fontWeight: '800', color: colors.textSecondary, marginBottom: 4 }}>
                {t('admin.dynPeakDaysCsv', { defaultValue: 'Surge weekdays (comma, 0–6)' })}
              </Text>
              <TextInput
                editable={dynRules.surgeEnabled}
                value={dynSurgeCsv}
                onChangeText={setDynSurgeCsv}
                placeholder="4,5"
                placeholderTextColor={colors.textTertiary}
                style={{
                  borderRadius: 12,
                  paddingHorizontal: 10,
                  paddingVertical: 8,
                  backgroundColor: colors.backgroundTertiary,
                  color: colors.textPrimary,
                  fontSize: 14,
                  fontWeight: '700',
                }}
              />
            </View>

            <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 4 }} />

            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: '800' }}>
                {t('admin.dynExpress', { defaultValue: 'Express pickup uplift' })}
              </Text>
              <Switch
                value={dynRules.expressEnabled}
                onValueChange={(v) => setDynRules((p) => ({ ...p, expressEnabled: v }))}
                trackColor={{ false: 'rgba(17,24,39,0.12)', true: colors.primary }}
                thumbColor="#ffffff"
              />
            </View>
            <DynNum
              label={t('admin.dynExpressMult', { defaultValue: 'Express ×' })}
              value={dynRules.expressMultiplier}
              minW={140}
              disabled={!dynRules.expressEnabled}
              onCommit={(n) => setDynRules((p) => ({ ...p, expressMultiplier: Math.max(1, Math.min(3, n || 1)) }))}
            />

            <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 4 }} />

            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: '800' }}>
                {t('admin.dynDemand', { defaultValue: 'Demand surge' })}
              </Text>
              <Switch
                value={dynRules.demandEnabled}
                onValueChange={(v) => setDynRules((p) => ({ ...p, demandEnabled: v }))}
                trackColor={{ false: 'rgba(17,24,39,0.12)', true: colors.primary }}
                thumbColor="#ffffff"
              />
            </View>
            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', flexWrap: 'wrap', gap: 10 }}>
              <DynNum
                label={t('admin.dynPendingOver', { defaultValue: 'If pending orders >' })}
                value={dynRules.demandSurgeThreshold}
                disabled={!dynRules.demandEnabled}
                onCommit={(n) => setDynRules((p) => ({ ...p, demandSurgeThreshold: Math.max(1, Math.round(n)) }))}
              />
              <DynNum
                label={t('admin.dynDemandMult', { defaultValue: 'Demand ×' })}
                value={dynRules.demandSurgeMultiplier}
                disabled={!dynRules.demandEnabled}
                onCommit={(n) => setDynRules((p) => ({ ...p, demandSurgeMultiplier: Math.max(1, Math.min(3, n || 1)) }))}
              />
            </View>

            <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 4 }} />

            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: '800' }}>
                {t('admin.dynOffPeak', { defaultValue: 'Off-peak discount' })}
              </Text>
              <Switch
                value={dynRules.offPeakEnabled}
                onValueChange={(v) => setDynRules((p) => ({ ...p, offPeakEnabled: v }))}
                trackColor={{ false: 'rgba(17,24,39,0.12)', true: colors.primary }}
                thumbColor="#ffffff"
              />
            </View>
            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', flexWrap: 'wrap', gap: 10 }}>
              <DynNum
                label={t('admin.dynOffMult', { defaultValue: 'Price × (e.g. 0.9)' })}
                value={dynRules.offPeakDiscount}
                disabled={!dynRules.offPeakEnabled}
                onCommit={(n) => setDynRules((p) => ({ ...p, offPeakDiscount: Math.max(0.5, Math.min(1, n || 0.9)) }))}
              />
              <DynNum
                label={t('admin.dynOffEndH', { defaultValue: 'Before hour' })}
                value={dynRules.offPeakEndHour}
                disabled={!dynRules.offPeakEnabled}
                onCommit={(n) => setDynRules((p) => ({ ...p, offPeakEndHour: Math.max(0, Math.min(23, Math.round(n))) }))}
              />
            </View>
            <View style={{ opacity: dynRules.offPeakEnabled ? 1 : 0.45 }}>
              <Text style={{ fontSize: 10, fontWeight: '800', color: colors.textSecondary, marginBottom: 4 }}>
                {t('admin.dynOffDaysCsv', { defaultValue: 'Off-peak weekdays (comma)' })}
              </Text>
              <TextInput
                editable={dynRules.offPeakEnabled}
                value={dynOffCsv}
                onChangeText={setDynOffCsv}
                placeholder="6,0,1"
                placeholderTextColor={colors.textTertiary}
                style={{
                  borderRadius: 12,
                  paddingHorizontal: 10,
                  paddingVertical: 8,
                  backgroundColor: colors.backgroundTertiary,
                  color: colors.textPrimary,
                  fontSize: 14,
                  fontWeight: '700',
                }}
              />
            </View>
          </Card>
          <Button
            label={t('admin.saveDynamicPricing', { defaultValue: 'Save dynamic pricing rules' })}
            onPress={() => void onSaveDynamicPricing()}
            loading={dynBusy}
            disabled={dynBusy}
            variant="secondary"
            left={<Ionicons name="flash-outline" size={20} color={colors.primary} />}
          />
        </View>

        <SectionHeader
          title={t('admin.pickupSchedulingTitle', { defaultValue: 'Pickup scheduling' })}
          subtitle={t('admin.pickupSchedulingHint', {
            defaultValue: 'Store opening hours estimate ASAP pickup. Time slots appear in checkout when customers choose a scheduled pickup.',
          })}
        />
        <View style={{ paddingHorizontal: 20, gap: 10 }}>
          <Card radius={radius.xxl} style={{ padding: 14, gap: 12 }}>
            <Text style={{ color: colors.textPrimary, fontSize: 13, fontWeight: '800' }}>
              {t('admin.storePickupHoursTitle', { defaultValue: 'Store pickup hours (today / ASAP)' })}
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 11, lineHeight: 15 }}>
              {t('admin.storePickupHoursHint', {
                defaultValue: 'Use 24-hour times (HH:MM). Used to suggest the earliest pickup window.',
              })}
            </Text>
            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 10, fontWeight: '800', color: colors.textSecondary, marginBottom: 4 }}>
                  {t('admin.storeOpen', { defaultValue: 'Opens' })}
                </Text>
                <TextInput
                  value={pickupHours.open}
                  onChangeText={(t) =>
                    setPickupHours((p) => ({ ...p, open: t.replace(/[^\d:]/g, '').slice(0, 5) }))
                  }
                  placeholder="08:00"
                  placeholderTextColor={colors.textTertiary}
                  style={{
                    borderRadius: 12,
                    paddingHorizontal: 10,
                    paddingVertical: 8,
                    backgroundColor: colors.backgroundTertiary,
                    color: colors.textPrimary,
                    fontSize: 14,
                    fontWeight: '700',
                  }}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 10, fontWeight: '800', color: colors.textSecondary, marginBottom: 4 }}>
                  {t('admin.storeClose', { defaultValue: 'Closes' })}
                </Text>
                <TextInput
                  value={pickupHours.close}
                  onChangeText={(t) =>
                    setPickupHours((p) => ({ ...p, close: t.replace(/[^\d:]/g, '').slice(0, 5) }))
                  }
                  placeholder="20:00"
                  placeholderTextColor={colors.textTertiary}
                  style={{
                    borderRadius: 12,
                    paddingHorizontal: 10,
                    paddingVertical: 8,
                    backgroundColor: colors.backgroundTertiary,
                    color: colors.textPrimary,
                    fontSize: 14,
                    fontWeight: '700',
                  }}
                />
              </View>
            </View>

            <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 4 }} />

            <Text style={{ color: colors.textPrimary, fontSize: 13, fontWeight: '800' }}>
              {t('admin.timeSlotsTitle', { defaultValue: 'Checkout time slots' })}
            </Text>
            {localSlots.map((slot, idx) => (
              <View
                key={slot.id || `idx_${idx}`}
                style={{
                  flexDirection: isRTL ? 'row-reverse' : 'row',
                  alignItems: 'center',
                  gap: 10,
                  paddingVertical: 10,
                  borderBottomWidth: idx === localSlots.length - 1 ? 0 : 1,
                  borderBottomColor: colors.border,
                }}
              >
                <Switch
                  value={slot.enabled !== false}
                  onValueChange={(v) =>
                    setLocalSlots((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, enabled: v } : s)),
                    )
                  }
                  trackColor={{ false: 'rgba(17,24,39,0.12)', true: colors.primary }}
                  thumbColor="#ffffff"
                />
                <TextInput
                  value={slot.startTime ?? ''}
                  onChangeText={(t) =>
                    setLocalSlots((prev) =>
                      prev.map((s, i) =>
                        i === idx ? { ...s, startTime: t.replace(/[^\d:]/g, '').slice(0, 5) } : s,
                      ),
                    )
                  }
                  placeholder="10:00"
                  placeholderTextColor={colors.textTertiary}
                  style={{
                    width: 64,
                    borderRadius: 10,
                    paddingHorizontal: 8,
                    paddingVertical: 8,
                    backgroundColor: colors.backgroundTertiary,
                    color: colors.textPrimary,
                    fontSize: 13,
                    fontWeight: '700',
                  }}
                />
                <Text style={{ color: colors.textSecondary, fontWeight: '900' }}>–</Text>
                <TextInput
                  value={slot.endTime ?? ''}
                  onChangeText={(t) =>
                    setLocalSlots((prev) =>
                      prev.map((s, i) =>
                        i === idx ? { ...s, endTime: t.replace(/[^\d:]/g, '').slice(0, 5) } : s,
                      ),
                    )
                  }
                  placeholder="12:00"
                  placeholderTextColor={colors.textTertiary}
                  style={{
                    width: 64,
                    borderRadius: 10,
                    paddingHorizontal: 8,
                    paddingVertical: 8,
                    backgroundColor: colors.backgroundTertiary,
                    color: colors.textPrimary,
                    fontSize: 13,
                    fontWeight: '700',
                  }}
                />
                <View style={{ flex: 1 }} />
                <Pressable
                  onPress={() => {
                    void hapticLight();
                    setLocalSlots((prev) => prev.filter((_, i) => i !== idx));
                  }}
                  hitSlop={8}
                  style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
                >
                  <Ionicons name="trash-outline" size={18} color={colors.textSecondary} />
                </Pressable>
              </View>
            ))}
            <Pressable
              onPress={() => {
                void hapticLight();
                setLocalSlots((prev) => [
                  ...prev,
                  {
                    id: `slot_${Date.now().toString(36)}`,
                    startTime: '10:00',
                    endTime: '12:00',
                    enabled: true,
                  },
                ]);
              }}
              style={({ pressed }) => ({
                flexDirection: isRTL ? 'row-reverse' : 'row',
                alignItems: 'center',
                alignSelf: isRTL ? 'flex-end' : 'flex-start',
                gap: 6,
                marginTop: 4,
                opacity: pressed ? 0.72 : 1,
              })}
            >
              <Ionicons name="add-circle-outline" size={18} color={colors.primary} />
              <Text style={{ color: colors.primary, fontSize: 13, fontWeight: '800' }}>
                {t('admin.addTimeSlot', { defaultValue: 'Add slot' })}
              </Text>
            </Pressable>
          </Card>
        </View>

        <SectionHeader title={t('admin.delivery')} subtitle={t('admin.deliveryHint', { defaultValue: 'Fees and thresholds.' })} />
        <View style={{ paddingHorizontal: 20, gap: 10 }}>
          <Card radius={radius.xxl} style={{ padding: 6 }}>
            <AdminListRow
              icon="car-outline"
              title={t('admin.freeDeliveryThreshold')}
              rightText={`${Number(localDelivery.freeDeliveryThreshold || 0).toFixed(2)} SAR`}
              onPress={() => setPadTarget({ kind: 'freeDeliveryThreshold' })}
              style={{ marginBottom: 0 }}
            />
            <AdminListRow
              icon="cash-outline"
              title={t('admin.deliveryFee')}
              rightText={`${Number(localDelivery.deliveryFee || 0).toFixed(2)} SAR`}
              onPress={() => setPadTarget({ kind: 'deliveryFee' })}
              style={{ marginBottom: 0 }}
            />
          </Card>
        </View>

        <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 30 }}>
          <Button label={t('admin.saveConfig')} onPress={onSave} left={<Ionicons name="save-outline" size={20} color="#fff" />} />
        </View>
      </ScrollView>

      <NumberPadSheet
        visible={padTarget != null}
        title={pad.title}
        value={pad.value}
        suffix={pad.suffix}
        allowDecimal={pad.allowDecimal}
        onChange={onPadChange}
        onClose={() => setPadTarget(null)}
      />
    </SafeContainer>
  );
}
