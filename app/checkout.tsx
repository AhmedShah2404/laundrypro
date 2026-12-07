import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Platform,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AppleLogo,
  ArrowRight,
  Bag,
  Bank,
  CaretLeft,
  CheckCircle,
  CreditCard,
  GoogleLogo,
  HandCoins,
  House,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkle,
  Wallet,
} from 'phosphor-react-native';

import { PressableScale } from '@/components/ui/PressableScale';
import { SchedulePicker, type ScheduleModeUi, type ScheduledSlotSelection } from '@/components/checkout/SchedulePicker';
import { FadeInDown } from '@/components/ui/FadeInDown';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { useConfig } from '@/context/ConfigContext';
import { useCartState, useShoppingActions, useShoppingMeta } from '@/context/ShoppingContext';
import { useDeliveryLocation } from '@/context/LocationContext';
import { useNotifications } from '@/context/NotificationsContext';
import { hapticHeavy, hapticLight, hapticMedium, hapticSuccess } from '@/lib/haptics';
import { computeAsapPickupWindow, formatSlotRangeLabel } from '@/lib/pickupSchedule';
import { hasStripeConfig } from '@/services/payments';
import { startStripePaymentSheet, startStripePaymentSheetFromSecrets } from '@/services/stripePaymentSheet';
import { isReasonablePhone } from '@/lib/validation';
import { hasFirebaseConfig, getFirebaseDb } from '@/services/firebase';
import { collection, getCountFromServer, query, where } from 'firebase/firestore';
import { subscribeDynamicPricingRules } from '@/services/dynamicPricingFirestore';
import { computeDynamicPricing, vatFromInclusive, type DynamicPricingRules, DEFAULT_DYNAMIC_PRICING_RULES } from '@/lib/dynamicPricing';
import { dismissOrFallback, FALLBACK_CART } from '@/lib/navigation';
import { getStoredReferralCode } from '@/lib/referral';
import { createCardOrderOnServer, confirmCardOrderOnServer } from '@/services/checkoutServer';
import type { LaundryOrder } from '@/context/ShoppingContext';

type PayMethod = 'card' | 'apple' | 'google' | 'cash';

const TIP_PRESETS = [2, 5, 10] as const;

function makeReceiptId(): string {
  return `rcpt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

export default function CheckoutScreen() {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { colors, spacing } = useTheme();
  const { showToast } = useToast();
  const params = useLocalSearchParams<{ promo?: string; instructions?: string; slot?: string; express?: string }>();
  const { config } = useConfig();
  const { cart, cartSubtotal } = useCartState();
  const { orderingEnabled } = useShoppingMeta();
  const { placeOrder, updateOrderStatus, clearCart, applyServerOrder } = useShoppingActions();
  const { pushNotification } = useNotifications();
  const { location } = useDeliveryLocation();

  const [method, setMethod] = useState<PayMethod>('card');
  const [phone, setPhone] = useState('');
  const [tip, setTip] = useState(0);
  const [tipPreset, setTipPreset] = useState<'none' | '2' | '5' | '10' | 'custom'>('none');
  const [customTipDraft, setCustomTipDraft] = useState('');
  const [corpInvoice, setCorpInvoice] = useState(false);
  const [paying, setPaying] = useState(false);
  const [success, setSuccess] = useState<{ orderId: string; amount: number; queued?: boolean } | null>(null);
  const [invitePromo, setInvitePromo] = useState<string | null>(null);

  useEffect(() => {
    void getStoredReferralCode().then((c) => {
      if (c) setInvitePromo(c);
    });
  }, []);

  const expressPickup = params.express === '1';
  const [scheduleMode, setScheduleMode] = useState<ScheduleModeUi>('asap');
  const [scheduledSel, setScheduledSel] = useState<ScheduledSlotSelection | null>(null);
  const [scheduleError, setScheduleError] = useState(false);
  const scheduleShake = useSharedValue(0);
  const scheduleShakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: scheduleShake.value }],
  }));
  const [dynRules, setDynRules] = useState<DynamicPricingRules>(() => ({ ...DEFAULT_DYNAMIC_PRICING_RULES }));
  const [demandCount, setDemandCount] = useState(0);
  const dynChipFade = useSharedValue(0);

  useEffect(() => {
    return subscribeDynamicPricingRules(setDynRules);
  }, []);

  useEffect(() => {
    if (!hasFirebaseConfig()) return undefined;
    let cancelled = false;
    void (async () => {
      try {
        const db = getFirebaseDb();
        const q = query(collection(db, 'orders'), where('status', 'in', ['received', 'processing', 'ready']));
        const snap = await getCountFromServer(q);
        if (!cancelled) setDemandCount(snap.data().count);
      } catch {
        if (!cancelled) setDemandCount(0);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    dynChipFade.value = 0;
    dynChipFade.value = withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) });
  }, [dynRules, demandCount, expressPickup, dynChipFade]);

  const dyn = useMemo(
    () =>
      computeDynamicPricing(dynRules, {
        now: new Date(),
        pendingOrdersCount: demandCount,
        expressPickup,
      }),
    [dynRules, demandCount, expressPickup],
  );

  const dynChipAnim = useAnimatedStyle(() => ({ opacity: dynChipFade.value }));

  const asapPickup = useMemo(
    () => computeAsapPickupWindow(new Date(), config.storePickupHours, i18n.language),
    [config.storePickupHours, i18n.language],
  );

  const scheduleBundle = useMemo(() => {
    if (scheduleMode === 'asap') {
      return {
        scheduleType: 'asap' as const,
        scheduledSlot: {
          date: asapPickup.date,
          startTime: asapPickup.startTime,
          endTime: asapPickup.endTime,
        },
        pickupSummary: asapPickup.summary,
      };
    }
    if (scheduledSel?.date && scheduledSel.startTime && scheduledSel.endTime) {
      return {
        scheduleType: 'scheduled' as const,
        scheduledSlot: scheduledSel,
        pickupSummary: `${scheduledSel.date.replace(/^\d{4}-(\d{2})-(\d{2})$/, '$2/$1')} · ${formatSlotRangeLabel(scheduledSel.startTime, scheduledSel.endTime, i18n.language)}`,
      };
    }
    return {
      scheduleType: 'scheduled' as const,
      scheduledSlot: null as ScheduledSlotSelection | null,
      pickupSummary: '',
    };
  }, [scheduleMode, asapPickup, scheduledSel, i18n.language]);

  useEffect(() => {
    if (tipPreset !== 'custom') return;
    const n = Number(customTipDraft.replace(',', '.'));
    if (Number.isFinite(n) && n >= 0) {
      setTip(Math.min(500, Math.round(n * 100) / 100));
    }
  }, [customTipDraft, tipPreset]);

  const itemCount = cart.reduce((n, l) => n + l.quantity, 0);
  const adjustedSubtotal = Math.round(cartSubtotal * dyn.lineMultiplier * 100) / 100;
  const qualifiesForFree = adjustedSubtotal >= config.delivery.freeDeliveryThreshold;
  const fullDeliveryFee = config.delivery.deliveryFee;
  const deliveryCost = qualifiesForFree ? 0 : Math.round(fullDeliveryFee * dyn.lineMultiplier * 100) / 100;

  const promoBase = useMemo((): Record<string, { label: string; off: number; min: number }> => {
    return {
      LOOMI10: { label: t('cart.promoLoomi10'), off: 0.1, min: 0 },
      CLEAN20: { label: t('cart.promoClean20'), off: 0.2, min: 30 },
      WELCOME: { label: t('cart.promoWelcome'), off: 0, min: 0 },
    };
  }, [t, i18n.language]);

  const promoExtras = useMemo(() => {
    if (!invitePromo) return {} as Record<string, { label: string; off: number; min: number }>;
    const k = invitePromo.toUpperCase();
    if (k in promoBase) return {};
    return { [k]: { label: t('checkout.promoReferral'), off: 0.05, min: 0 } } as Record<
      string,
      { label: string; off: number; min: number }
    >;
  }, [invitePromo, promoBase, t]);

  const promoTable = useMemo(() => ({ ...promoBase, ...promoExtras }), [promoBase, promoExtras]);

  const promoCode = (params.promo || invitePromo || '').toUpperCase();
  const promoDef = promoCode ? promoTable[promoCode] : undefined;
  const promoDiscount = useMemo(() => {
    if (!promoDef) return 0;
    if (adjustedSubtotal < promoDef.min) return 0;
    if (promoCode === 'WELCOME') return Math.min(15, adjustedSubtotal);
    return Math.round(adjustedSubtotal * promoDef.off * 100) / 100;
  }, [promoDef, adjustedSubtotal, promoCode]);

  const grandTotal = Math.max(0, adjustedSubtotal + deliveryCost + tip - promoDiscount);
  const taxesIncluded = vatFromInclusive(Math.max(0, adjustedSubtotal + deliveryCost));
  const hasDelivery = Boolean(location?.latitude && location?.longitude);
  const hasPhone = isReasonablePhone(phone);
  const canPay = orderingEnabled && cart.length > 0 && hasPhone && !paying;

  const proceed = async () => {
    if (paying) return;
    if (!hasPhone) {
      void hapticMedium();
      showToast({ kind: 'info', title: t('checkout.toastPhoneTitle'), message: t('checkout.toastPhoneBody') });
      return;
    }
    if (!hasDelivery) {
      void hapticMedium();
      showToast({ kind: 'error', title: t('checkout.toastAddressTitle'), message: t('checkout.toastAddressBody') });
      router.push('/location');
      return;
    }
    if (
      scheduleMode === 'scheduled' &&
      (!scheduledSel?.date || !scheduledSel.startTime || !scheduledSel.endTime)
    ) {
      setScheduleError(true);
      scheduleShake.value = withSequence(
        withTiming(-10, { duration: 40 }),
        withTiming(10, { duration: 44 }),
        withTiming(-8, { duration: 38 }),
        withTiming(8, { duration: 38 }),
        withTiming(0, { duration: 42 }),
      );
      void hapticMedium();
      return;
    }
    setScheduleError(false);
    setPaying(true);
    try {
      let order: LaundryOrder | null = null;

      if (method === 'card' && hasStripeConfig() && hasFirebaseConfig() && location) {
        const created = await createCardOrderOnServer({
          lines: cart,
          deliveryLocation: {
            latitude: location.latitude,
            longitude: location.longitude,
            label: location.label,
          },
          customerPhone: phone,
          customerInstructions: params.instructions || undefined,
          pickupWindow: scheduleBundle.pickupSummary,
          promoCode: promoCode || null,
          driverTip: tip,
          tipAmount: tip,
          scheduleType: scheduleBundle.scheduleType,
          scheduledSlot: scheduleBundle.scheduledSlot ?? undefined,
        });
        if (!created.ok) {
          showToast({ kind: 'error', title: t('checkout.checkoutFailedTitle'), message: created.error });
          return;
        }

        const paid = await startStripePaymentSheetFromSecrets({
          paymentIntentClientSecret: created.paymentIntentClientSecret,
          customerId: created.customerId,
          customerEphemeralKeySecret: created.customerEphemeralKeySecret,
        });
        if (!paid.ok) {
          await updateOrderStatus(created.orderId, 'cancelled');
          showToast({
            kind: 'error',
            title: t('checkout.paymentFailedTitle'),
            message: paid.error ?? t('checkout.tryDifferentCard'),
          });
          return;
        }

        const confirmed = await confirmCardOrderOnServer(created.orderId);
        if (!confirmed.ok) {
          clearCart();
          showToast({
            kind: 'info',
            title: t('checkout.finalizingTitle'),
            message: t('checkout.finalizingBody'),
          });
          router.replace('/(tabs)/orders');
          return;
        }

        clearCart();
        applyServerOrder(confirmed.order);
        order = confirmed.order;
      } else {
        if (method === 'card') {
          if (hasStripeConfig()) {
            const r = await startStripePaymentSheet({ amountSar: grandTotal });
            if (!r.ok) {
              showToast({
                kind: 'error',
                title: t('checkout.paymentFailedTitle'),
                message: r.error ?? t('checkout.tryDifferentCard'),
              });
              return;
            }
          } else {
            await new Promise((r) => setTimeout(r, 900));
            const id = makeReceiptId();
            const prev = (await AsyncStorage.getItem('laundrypro.payments')) ?? '[]';
            const list = JSON.parse(prev) as Array<any>;
            list.unshift({ id, amount: grandTotal, createdAt: Date.now(), currency: 'SAR', method: 'card_test' });
            await AsyncStorage.setItem('laundrypro.payments', JSON.stringify(list.slice(0, 50)));
          }
        } else if (method === 'apple') {
          await new Promise((r) => setTimeout(r, 700));
        } else if (method === 'google') {
          await new Promise((r) => setTimeout(r, 650));
        }

        order = await placeOrder({
          customerPhone: phone,
          customerInstructions: params.instructions || undefined,
          pickupWindow: scheduleBundle.pickupSummary,
          promoCode: promoCode || null,
          driverTip: tip,
          tipAmount: tip,
          scheduleType: scheduleBundle.scheduleType,
          scheduledSlot: scheduleBundle.scheduledSlot ?? undefined,
          paymentMethod: method,
          corporateBilling: config.pilotModules.corpBilling ? corpInvoice : false,
        });
        if (!order) {
          showToast({
            kind: 'error',
            title: t('checkout.orderCreateFailedTitle'),
            message:
              method === 'card' && hasStripeConfig()
                ? t('checkout.orderCreateFailedCard')
                : t('checkout.orderCreateFailedGeneric'),
          });
          return;
        }
      }

      if (!order) {
        return;
      }

      void hapticSuccess();
      if (!order.queuedLocal) {
        pushNotification({
          kind: 'order',
          title: t('checkout.pushOrderPlacedTitle'),
          message: t('checkout.pushOrderPlacedBody', { total: grandTotal.toFixed(0) }),
          href: '/tracking',
          params: { orderId: order.id },
        });
      }
      setSuccess({ orderId: order.id, amount: grandTotal, queued: Boolean(order.queuedLocal) });
    } finally {
      setPaying(false);
    }
  };

  const closeSuccess = () => {
    const id = success?.orderId;
    const queued = success?.queued;
    setSuccess(null);
    if (!id) {
      router.replace('/(tabs)/orders');
      return;
    }
    if (queued) {
      router.replace('/(tabs)/orders');
      return;
    }
    router.replace({ pathname: '/tracking', params: { orderId: id } });
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#FAFAFB' }}>
      {/* Header */}
      <View
        style={{
          paddingTop: insets.top + 6,
          paddingHorizontal: 16,
          paddingBottom: 12,
          backgroundColor: '#FAFAFB',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <PressableScale
          accessibilityLabel={t('common.back')}
          onPress={() => dismissOrFallback(FALLBACK_CART)}
          style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)' }}
        >
          <CaretLeft size={20} weight="bold" color="#1D1D1F" />
        </PressableScale>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 18, fontWeight: '800', color: '#1D1D1F', letterSpacing: -0.3 }}>
            {t('checkout.title')}
          </Text>
          <Text style={{ fontSize: 11, color: '#6B7280', fontWeight: '600', marginTop: 1 }}>
            {t('cart.subtitleItems', { count: itemCount })} · {adjustedSubtotal.toFixed(2)} SAR
            {dyn.lineMultiplier !== 1 ? ` · ×${dyn.lineMultiplier}` : ''}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, height: 28, borderRadius: 14, backgroundColor: '#ECFDF5' }}>
          <ShieldCheck size={12} weight="fill" color="#10B981" />
          <Text style={{ fontSize: 11, color: '#065F46', fontWeight: '800' }}>{t('checkout.secureBadge')}</Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 200, gap: 14 }}
      >
        {/* Pickup address */}
        <View style={{ backgroundColor: '#fff', borderRadius: 24, borderWidth: 1, borderColor: 'rgba(0,0,0,0.05)', padding: 16, gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <MapPin size={16} weight="fill" color={colors.primary} />
            <Text style={{ flex: 1, fontSize: 14, fontWeight: '800', color: '#1D1D1F' }}>{t('checkout.pickupAddress')}</Text>
            <PressableScale onPress={() => router.push('/addresses')} scaleTo={0.94}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>{t('cart.changeAddress')}</Text>
            </PressableScale>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: '#F5F1FC', alignItems: 'center', justifyContent: 'center' }}>
              <House size={20} weight="fill" color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F' }}>
                {location?.label?.split(' · ')[0] ?? t('checkout.pickupFallbackTitle')}
              </Text>
              <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }} numberOfLines={2}>
                {location?.label?.split(' · ').slice(1).join(' · ') || t('checkout.pickupFallbackSubtitle')}
              </Text>
            </View>
          </View>
          {scheduleBundle.pickupSummary ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.05)' }}>
              <Text style={{ fontSize: 11, fontWeight: '800', color: '#6B7280', letterSpacing: 0.4 }}>{t('checkout.pickupWindowLabel')}</Text>
              <Text style={{ flex: 1, fontSize: 12, color: '#1D1D1F', fontWeight: '700' }} numberOfLines={2}>
                {scheduleBundle.pickupSummary}
              </Text>
            </View>
          ) : null}
          {expressPickup ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.05)' }}>
              <Text style={{ fontSize: 11, fontWeight: '800', color: '#6B7280', letterSpacing: 0.4 }}>Express</Text>
              <Text style={{ flex: 1, fontSize: 12, color: colors.primary, fontWeight: '800' }} numberOfLines={1}>
                Same-day priority (rules apply at checkout)
              </Text>
            </View>
          ) : null}
          {params.instructions ? (
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.05)' }}>
              <Text style={{ fontSize: 11, fontWeight: '800', color: '#6B7280', letterSpacing: 0.4, paddingTop: 2 }}>{t('checkout.noteLabel')}</Text>
              <Text style={{ flex: 1, fontSize: 12, color: '#1D1D1F', fontWeight: '600' }} numberOfLines={3}>
                {params.instructions}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Phone */}
        <View style={{ backgroundColor: '#fff', borderRadius: 24, borderWidth: 1, borderColor: 'rgba(0,0,0,0.05)', padding: 16, gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Phone size={16} weight="fill" color={colors.primary} />
            <Text style={{ flex: 1, fontSize: 14, fontWeight: '800', color: '#1D1D1F' }}>{t('checkout.phoneTitle')}</Text>
          </View>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: '#F6F5F9',
              borderRadius: 16,
              paddingHorizontal: 14,
              height: 48,
              gap: 8,
            }}
          >
            <Text style={{ fontSize: 14, fontWeight: '700', color: '#1D1D1F' }}>+966</Text>
            <View style={{ width: 1, height: 18, backgroundColor: 'rgba(0,0,0,0.1)' }} />
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder={t('checkout.phonePlaceholder')}
              placeholderTextColor="#9CA3AF"
              keyboardType="phone-pad"
              style={{ flex: 1, fontSize: 14, color: '#1D1D1F', letterSpacing: 0.4, fontWeight: '600' }}
            />
            {hasPhone ? <CheckCircle size={18} weight="fill" color="#10B981" /> : null}
          </View>
        </View>

        <View style={{ backgroundColor: '#fff', borderRadius: 24, borderWidth: 1, borderColor: 'rgba(0,0,0,0.05)', padding: 16, gap: 12 }}>
          <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F' }}>
            {t('checkout.scheduleTitle', { defaultValue: 'Pickup schedule' })}
          </Text>
          <Animated.View style={scheduleShakeStyle}>
            <SchedulePicker
              timeSlots={config.timeSlots}
              storePickupHours={config.storePickupHours}
              mode={scheduleMode}
              onModeChange={(m) => {
                setScheduleMode(m);
                setScheduleError(false);
              }}
              selectedScheduled={scheduledSel}
              onSelectScheduled={(s) => {
                setScheduledSel(s);
                setScheduleError(false);
              }}
              localeTag={i18n.language}
            />
          </Animated.View>
          {scheduleError ? (
            <View
              style={{
                alignSelf: 'flex-start',
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 999,
                backgroundColor: '#FEE2E2',
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '900', color: '#B91C1C' }}>Please select a time slot</Text>
            </View>
          ) : null}
        </View>

        {config.pilotModules.corpBilling ? (
          <View style={{ backgroundColor: '#fff', borderRadius: 24, borderWidth: 1, borderColor: 'rgba(0,0,0,0.05)', padding: 16, gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Bank size={16} weight="fill" color={colors.primary} />
              <Text style={{ flex: 1, fontSize: 14, fontWeight: '800', color: '#1D1D1F' }}>{t('checkout.corpTitle')}</Text>
              <Switch
                value={corpInvoice}
                onValueChange={setCorpInvoice}
                trackColor={{ false: '#E5E7EB', true: colors.primary }}
                thumbColor="#fff"
              />
            </View>
            <Text style={{ fontSize: 11, color: '#6B7280', lineHeight: 16 }}>
              {t('checkout.corpHint')}
            </Text>
          </View>
        ) : null}

        {/* Payment method */}
        <View style={{ backgroundColor: '#fff', borderRadius: 24, borderWidth: 1, borderColor: 'rgba(0,0,0,0.05)', padding: 16, gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Wallet size={16} weight="fill" color={colors.primary} />
            <Text style={{ flex: 1, fontSize: 14, fontWeight: '800', color: '#1D1D1F' }}>{t('checkout.payTitle')}</Text>
          </View>
          <PayTile
            id="card"
            active={method === 'card'}
            onPress={setMethod}
            icon={<CreditCard size={20} weight="fill" color={method === 'card' ? '#fff' : colors.primary} />}
            title={t('checkout.payCardTitle')}
            sub={t('checkout.payCardSub')}
          />
          {Platform.OS === 'ios' ? (
            <PayTile
              id="apple"
              active={method === 'apple'}
              onPress={setMethod}
              icon={<AppleLogo size={20} weight="fill" color={method === 'apple' ? '#fff' : '#1D1D1F'} />}
              title={t('checkout.payAppleTitle')}
              sub={t('checkout.payAppleSub')}
            />
          ) : null}
          {config.pilotModules.walletPayLayers ? (
            <PayTile
              id="google"
              active={method === 'google'}
              onPress={setMethod}
              icon={<GoogleLogo size={20} weight="bold" color={method === 'google' ? '#fff' : '#4285F4'} />}
              title={t('checkout.payGoogleTitle')}
              sub={t('checkout.payGoogleSub')}
            />
          ) : null}
          <PayTile
            id="cash"
            active={method === 'cash'}
            onPress={setMethod}
            icon={<HandCoins size={20} weight="fill" color={method === 'cash' ? '#fff' : '#10B981'} />}
            title={t('checkout.payCashTitle')}
            sub={t('checkout.payCashSub')}
          />
        </View>

        <View style={{ backgroundColor: '#fff', borderRadius: 24, borderWidth: 1, borderColor: 'rgba(0,0,0,0.05)', padding: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <Bag size={16} weight="fill" color={colors.primary} />
            <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F' }}>{t('checkout.billSummary')}</Text>
          </View>
          <Row label={t('checkout.itemTotalCount', { count: itemCount })} value={`${adjustedSubtotal.toFixed(2)} SAR`} />
          {config.pilotModules.vatReceipts ? (
            <>
              <Row label={t('checkout.taxablePreVat')} value={`${(adjustedSubtotal / 1.15).toFixed(2)} SAR`} />
              <Row label={t('checkout.vat15')} value={`${(adjustedSubtotal - adjustedSubtotal / 1.15).toFixed(2)} SAR`} />
            </>
          ) : null}
          <Row
            label={t('cart.pickupDelivery')}
            value={qualifiesForFree ? t('cart.deliveryFree') : `${deliveryCost.toFixed(2)} SAR`}
            valueAccent={qualifiesForFree ? '#10B981' : undefined}
            strikeValue={qualifiesForFree ? `${(fullDeliveryFee * dyn.lineMultiplier).toFixed(2)} SAR` : undefined}
          />
          {tip > 0 ? <Row label={t('checkout.driverTip')} value={`${tip.toFixed(2)} SAR`} /> : null}
          {promoDiscount > 0 ? (
            <Row label={t('cart.promoLine', { code: promoCode })} value={`− ${promoDiscount.toFixed(2)} SAR`} valueAccent="#10B981" />
          ) : null}
          <Text style={{ fontSize: 10, color: '#9CA3AF', marginTop: 6 }}>
            {t('cart.vatNote', { vat: taxesIncluded.toFixed(2) })} · After active pricing adjustments.
          </Text>
          {dyn.chips.length > 0 ? (
            <Animated.View style={[dynChipAnim, { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }]}>
              {dyn.chips.map((c) => {
                const bg =
                  c.tone === 'amber'
                    ? '#FEF3C7'
                    : c.tone === 'green'
                      ? '#D1FAE5'
                      : c.tone === 'purple'
                        ? '#EDE9FE'
                        : '#FFE4E6';
                const fg =
                  c.tone === 'amber'
                    ? '#92400E'
                    : c.tone === 'green'
                      ? '#065F46'
                      : c.tone === 'purple'
                        ? '#5B21B6'
                        : '#9F1239';
                return (
                  <View
                    key={c.id}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 12,
                      backgroundColor: bg,
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: fg }}>{c.label}</Text>
                  </View>
                );
              })}
            </Animated.View>
          ) : null}
          <View style={{ height: 1, backgroundColor: 'rgba(0,0,0,0.06)', marginVertical: 12 }} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontSize: 15, fontWeight: '800', color: '#1D1D1F' }}>{t('checkout.grandTotal')}</Text>
            <Text style={{ fontSize: 20, fontWeight: '800', color: colors.primary, letterSpacing: -0.4 }}>
              {grandTotal.toFixed(2)} SAR
            </Text>
          </View>
        </View>

        <FadeInDown delay={80} translateFrom={16} durationMs={260} enabled={cart.length > 0}>
          <View style={{ backgroundColor: '#fff', borderRadius: 24, borderWidth: 1, borderColor: 'rgba(0,0,0,0.05)', padding: 16, gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Sparkle size={16} weight="fill" color={colors.primary} />
              <Text style={{ flex: 1, fontSize: 14, fontWeight: '800', color: '#1D1D1F' }}>
                Add a tip for your driver
              </Text>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              {TIP_PRESETS.map((sar) => (
                <CheckoutTipChip
                  key={sar}
                  label={`SAR ${sar}`}
                  active={(tipPreset === '2' && sar === 2) || (tipPreset === '5' && sar === 5) || (tipPreset === '10' && sar === 10)}
                  onPress={() => {
                    void hapticMedium();
                    const k = sar === 2 ? '2' : sar === 5 ? '5' : '10';
                    setTipPreset(k);
                    setTip(sar);
                    setCustomTipDraft('');
                  }}
                />
              ))}
              <CheckoutTipChip
                label="Custom"
                active={tipPreset === 'custom'}
                onPress={() => {
                  void hapticMedium();
                  setTipPreset('custom');
                  if (!customTipDraft.trim()) setCustomTipDraft(tip ? String(tip) : '');
                }}
              />
              <View style={{ flex: 1 }} />
              <PressableScale
                onPress={() => {
                  void hapticMedium();
                  setTipPreset('none');
                  setTip(0);
                  setCustomTipDraft('');
                }}
                scaleTo={0.97}
                style={{ paddingHorizontal: 12, paddingVertical: 10 }}
              >
                <Text style={{ fontSize: 12, fontWeight: '800', color: '#9CA3AF' }}>No tip</Text>
              </PressableScale>
            </View>
            {tipPreset === 'custom' ? (
              <View>
                <TextInput
                  value={customTipDraft}
                  onChangeText={setCustomTipDraft}
                  keyboardType="decimal-pad"
                  placeholder="Tip (SAR)"
                  placeholderTextColor="#9CA3AF"
                  style={{
                    marginTop: 4,
                    backgroundColor: '#F6F5F9',
                    borderRadius: 16,
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                    fontSize: 15,
                    fontWeight: '700',
                    color: '#1D1D1F',
                  }}
                />
              </View>
            ) : null}
          </View>
        </FadeInDown>

        <Text style={{ fontSize: 11, color: '#9CA3AF', textAlign: 'center', paddingHorizontal: 12, lineHeight: 16 }}>
          {t('checkout.legalFootnote')}
        </Text>
      </ScrollView>

      {/* Sticky Pay button */}
      <View
        pointerEvents="box-none"
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}
      >
        <BlurView intensity={Platform.OS === 'ios' ? 50 : 24} tint="light">
          <View
            style={{
              paddingHorizontal: 16,
              paddingTop: 12,
              paddingBottom: insets.bottom + 12,
              backgroundColor: 'rgba(255,255,255,0.86)',
              borderTopWidth: 1,
              borderTopColor: 'rgba(0,0,0,0.05)',
            }}
          >
            <PressableScale
              onPress={proceed}
              haptic="medium"
              style={{
                borderRadius: 22,
                overflow: 'hidden',
                opacity: canPay ? 1 : 0.55,
                shadowColor: '#240454',
                shadowOffset: { width: 0, height: 12 },
                shadowOpacity: 0.22,
                shadowRadius: 22,
                elevation: 12,
              }}
            >
              <LinearGradient
                colors={[colors.gradientFrom, colors.gradientTo]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingHorizontal: 16,
                  paddingVertical: 16,
                  gap: 12,
                }}
              >
                <View>
                  <Text style={{ color: 'rgba(255,255,255,0.78)', fontSize: 11, fontWeight: '600' }}>
                    {t('checkout.stickyTotalLabel')}
                  </Text>
                  <Text style={{ color: '#fff', fontSize: 17, fontWeight: '800', marginTop: 1, letterSpacing: -0.3 }}>
                    {grandTotal.toFixed(2)} SAR
                  </Text>
                </View>
                <View style={{ flex: 1 }} />
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={{ color: '#fff', fontSize: 15, fontWeight: '800' }}>
                    {paying
                      ? t('checkout.processing')
                      : method === 'cash'
                        ? t('checkout.placeOrder')
                        : t('checkout.payNow')}
                  </Text>
                  <ArrowRight size={16} weight="bold" color="#fff" />
                </View>
              </LinearGradient>
            </PressableScale>
          </View>
        </BlurView>
      </View>

      {/* Success modal */}
      <SuccessModal
        visible={!!success}
        amount={success?.amount ?? 0}
        orderId={success?.orderId ?? ''}
        onClose={closeSuccess}
      />
    </View>
  );
}

/* ─── Pieces ─────────────────────────────────────────────────────────── */

function PayTile({
  id,
  active,
  onPress,
  icon,
  title,
  sub,
}: {
  id: PayMethod;
  active: boolean;
  onPress: (id: PayMethod) => void;
  icon: React.ReactNode;
  title: string;
  sub: string;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={() => onPress(id)}
      scaleTo={0.99}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 12,
        paddingVertical: 12,
        borderRadius: 18,
        borderWidth: 1.5,
        borderColor: active ? colors.primary : 'rgba(0,0,0,0.08)',
        backgroundColor: active ? 'rgba(36,4,84,0.04)' : '#fff',
      }}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 12,
          backgroundColor: active ? colors.primary : '#F5F1FC',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {icon}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 13, fontWeight: '800', color: '#1D1D1F' }}>{title}</Text>
        <Text style={{ fontSize: 11, color: '#9CA3AF', marginTop: 1 }}>{sub}</Text>
      </View>
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: 11,
          borderWidth: 2,
          borderColor: active ? colors.primary : 'rgba(0,0,0,0.18)',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {active ? (
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary }} />
        ) : null}
      </View>
    </PressableScale>
  );
}

function CheckoutTipChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const scale = useSharedValue(1);
  useEffect(() => {
    scale.value = active
      ? withSpring(1.06, { damping: 13, stiffness: 260 })
      : withSpring(1, { damping: 15, stiffness: 230 });
  }, [scale, active]);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={anim}>
      <PressableScale
        onPress={onPress}
        scaleTo={0.95}
        style={{
          paddingHorizontal: 14,
          paddingVertical: 10,
          borderRadius: 999,
          backgroundColor: active ? '#240454' : '#fff',
          borderWidth: 1.5,
          borderColor: active ? '#240454' : 'rgba(0,0,0,0.08)',
          alignItems: 'center',
          minWidth: 76,
        }}
      >
        <Text style={{ fontSize: 12, fontWeight: '900', color: active ? '#fff' : '#1D1D1F' }}>{label}</Text>
      </PressableScale>
    </Animated.View>
  );
}

function Row({
  label,
  value,
  strikeValue,
  valueAccent,
}: {
  label: string;
  value: string;
  strikeValue?: string;
  valueAccent?: string;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 5 }}>
      <Text style={{ fontSize: 13, color: '#6B7280', fontWeight: '500', flexShrink: 1 }}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {strikeValue ? (
          <Text style={{ fontSize: 12, color: '#9CA3AF', textDecorationLine: 'line-through' }}>
            {strikeValue}
          </Text>
        ) : null}
        <Text style={{ fontSize: 13, fontWeight: '800', color: valueAccent ?? '#1D1D1F' }}>
          {value}
        </Text>
      </View>
    </View>
  );
}

function SuccessModal({
  visible,
  amount,
  orderId,
  onClose,
}: {
  visible: boolean;
  amount: number;
  orderId: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const scale = useSharedValue(0);
  const fade = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      scale.value = 0;
      fade.value = 0;
      scale.value = withSpring(1, { damping: 12, stiffness: 180 });
      fade.value = withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) });
    } else {
      scale.value = 0;
      fade.value = 0;
    }
  }, [visible, scale, fade]);

  const backdropAnim = useAnimatedStyle(() => ({ opacity: fade.value }));
  const cardAnim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Modal visible={visible} transparent animationType="none">
      <Animated.View
        style={[
          {
            flex: 1,
            backgroundColor: 'rgba(15, 9, 27, 0.55)',
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 28,
          },
          backdropAnim,
        ]}
      >
        <Animated.View
          style={[
            {
              width: '100%',
              backgroundColor: '#fff',
              borderRadius: 32,
              padding: 24,
              alignItems: 'center',
              gap: 14,
            },
            cardAnim,
          ]}
        >
          <View
            style={{
              width: 84,
              height: 84,
              borderRadius: 24,
              backgroundColor: '#ECFDF5',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <CheckCircle size={48} weight="fill" color="#10B981" />
          </View>
          <Text style={{ fontSize: 22, fontWeight: '800', color: '#1D1D1F', letterSpacing: -0.4 }}>
            {t('checkout.successTitle')}
          </Text>
          <Text style={{ fontSize: 14, color: '#6B7280', textAlign: 'center', lineHeight: 20 }}>
            {t('checkout.successBody')}
          </Text>
          <View
            style={{
              width: '100%',
              backgroundColor: '#FAFAFB',
              borderRadius: 18,
              padding: 14,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginTop: 4,
            }}
          >
            <View>
              <Text style={{ fontSize: 11, color: '#9CA3AF', fontWeight: '600' }}>{t('checkout.successOrderId')}</Text>
              <Text style={{ fontSize: 13, color: '#1D1D1F', fontWeight: '800', marginTop: 2 }}>
                #{orderId.slice(-8).toUpperCase()}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={{ fontSize: 11, color: '#9CA3AF', fontWeight: '600' }}>{t('checkout.successCharged')}</Text>
              <Text style={{ fontSize: 14, color: colors.primary, fontWeight: '800', marginTop: 2 }}>
                {amount.toFixed(2)} SAR
              </Text>
            </View>
          </View>
          <PressableScale
            onPress={onClose}
            haptic="medium"
            style={{
              width: '100%',
              borderRadius: 20,
              backgroundColor: colors.primary,
              paddingVertical: 14,
              alignItems: 'center',
              marginTop: 4,
              flexDirection: 'row',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <Text style={{ color: '#fff', fontSize: 15, fontWeight: '800' }}>{t('checkout.trackOrder')}</Text>
            <ArrowRight size={16} weight="bold" color="#fff" />
          </PressableScale>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}
