import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ScrollView,
  Text,
  TextInput,
  View,
  Switch,
  type LayoutAnimationConfig,
  LayoutAnimation,
  Platform,
  UIManager,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useNetworkState } from 'expo-network';
import {
  ArrowLeft,
  ArrowRight,
  BookmarkSimple,
  CaretDown,
  CaretRight,
  CheckCircle,
  Clock,
  MapPin,
  Minus,
  NotePencil,
  Plus,
  ShirtFolded,
  ShoppingBag,
  Sparkle,
  Tag,
  Trash,
  Wallet,
  WifiSlash,
} from 'phosphor-react-native';

const AnimatedQty = Animated.createAnimatedComponent(Text);

import { SafeContainer } from '@/components/layout/SafeContainer';
import { PressableScale } from '@/components/ui/PressableScale';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useTheme } from '@/context/ThemeContext';
import { useConfig } from '@/context/ConfigContext';
import { useCartState, useShoppingActions, useShoppingMeta } from '@/context/ShoppingContext';
import { useDeliveryLocation } from '@/context/LocationContext';
import { useToast } from '@/context/ToastContext';
import { hapticLight, hapticMedium, hapticSuccess } from '@/lib/haptics';
import { dismissOrFallback, FALLBACK_HOME } from '@/lib/navigation';
import { upsertSavedBundle } from '@/lib/savedBundles';
import { useStaggerEnterStyle } from '@/lib/useStaggerEnterStyle';
import { OutboxSyncBanner } from '@/components/home/OutboxSyncBanner';
import { hasFirebaseConfig } from '@/services/firebase';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}
const SOFT_LAYOUT: LayoutAnimationConfig = {
  duration: 220,
  create: { type: 'easeInEaseOut', property: 'opacity' },
  update: { type: 'spring', springDamping: 0.8 },
  delete: { type: 'easeInEaseOut', property: 'opacity' },
};

type Slot = 'now' | 'today' | 'tomorrow';

export default function CartScreen() {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { colors, spacing } = useTheme();
  const { config } = useConfig();

  const slots = useMemo(
    () =>
      [
        { id: 'now' as const, label: t('cart.slotNowLabel'), sub: t('cart.slotNowSub') },
        { id: 'today' as const, label: t('cart.slotTodayLabel'), sub: t('cart.slotTodaySub') },
        { id: 'tomorrow' as const, label: t('cart.slotTomorrowLabel'), sub: t('cart.slotTomorrowSub') },
      ] as const,
    [t, i18n.language],
  );

  const promoOptions = useMemo(
    () =>
      [
        { code: 'LOOMI10', label: t('cart.promoLoomi10'), off: 0.1, min: 0 },
        { code: 'CLEAN20', label: t('cart.promoClean20'), off: 0.2, min: 30 },
        { code: 'WELCOME', label: t('cart.promoWelcome'), off: 0, min: 0 },
      ] as const,
    [t, i18n.language],
  );
  const { cart, cartSubtotal } = useCartState();
  const { incrementLine, decrementLine, removeLine, addToCart, outboxPendingCount, retryOutboxSync } =
    useShoppingActions();
  const params = useLocalSearchParams<{ seed?: string; appendInstructions?: string }>();
  const appendedRef = useRef(false);
  useEffect(() => {
    if (appendedRef.current) return;
    const raw = typeof params.appendInstructions === 'string' ? params.appendInstructions : '';
    if (!raw.trim()) return;
    appendedRef.current = true;
    setInstructions((p) => (p.trim() ? `${p.trim()}\n${raw.trim()}` : raw.trim()));
    setShowInstructions(true);
  }, [params.appendInstructions]);
  useEffect(() => {
    if (params.seed === '1' && cart.length === 0) {
      addToCart({
        serviceId: 'wf:thobe',
        garmentKey: 'thobe',
        titleText: t('cart.demoThobeTitle'),
        subtitleText: t('cart.demoThobeSub'),
        unitPrice: 6,
      });
      addToCart({
        serviceId: 'dc:abaya',
        garmentKey: 'abaya',
        titleText: t('cart.demoAbayaTitle'),
        subtitleText: t('cart.demoAbayaSub'),
        unitPrice: 9,
        quantity: 2,
      });
      addToCart({
        serviceId: 'wf:bedding',
        garmentKey: 'bedding',
        titleText: t('cart.demoBeddingTitle'),
        subtitleText: t('cart.demoBeddingSub'),
        unitPrice: 35,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.seed]);
  const { orderingEnabled } = useShoppingMeta();
  const { showToast } = useToast();
  const { location } = useDeliveryLocation();
  const addressLabel = location?.label ?? t('home.setDeliveryAddress');
  const net = useNetworkState();
  const offlineCartUx =
    config.pilotModules.platformLabs &&
    (net.isConnected === false || net.isInternetReachable === false);

  const saveCurrentBundle = async () => {
    if (!config.pilotModules.wishlistBundles) return;
    void hapticSuccess();
    await upsertSavedBundle({
      id: `${Date.now()}`,
      name: `${t('cart.bundleNamePrefix')} · ${new Date().toLocaleString(i18n.language === 'ar' ? 'ar-SA' : undefined, {
        month: 'short',
        day: 'numeric',
      })}`,
      createdAt: Date.now(),
      lines: cart.map((l) => ({ ...l })),
    });
    showToast({
      kind: 'success',
      title: t('cart.bundleSavedTitle'),
      message: t('cart.bundleSavedBody'),
    });
  };

  const [slot, setSlot] = useState<Slot>('today');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<string | null>(null);
  const [expressPickup, setExpressPickup] = useState(false);
  const [instructions, setInstructions] = useState('');
  const [showInstructions, setShowInstructions] = useState(false);

  const itemCount = cart.reduce((n, l) => n + l.quantity, 0);
  const freeThreshold = config.delivery.freeDeliveryThreshold;
  const fullDeliveryFee = config.delivery.deliveryFee;
  const qualifiesForFree = cartSubtotal >= freeThreshold;
  const deliveryCost = qualifiesForFree ? 0 : fullDeliveryFee;
  const remainingForFree = Math.max(0, freeThreshold - cartSubtotal);
  const freeProgress = freeThreshold > 0 ? Math.min(1, cartSubtotal / freeThreshold) : 1;

  const promoDef = useMemo(
    () => (appliedPromo ? promoOptions.find((p) => p.code === appliedPromo) ?? null : null),
    [appliedPromo, promoOptions],
  );
  const promoDiscount = useMemo(() => {
    if (!promoDef) return 0;
    if (cartSubtotal < promoDef.min) return 0;
    if (promoDef.code === 'WELCOME') return Math.min(15, cartSubtotal);
    return Math.round(cartSubtotal * promoDef.off * 100) / 100;
  }, [promoDef, cartSubtotal]);

  const taxesIncluded = Math.round(((cartSubtotal + deliveryCost) * 0.15 / 1.15) * 100) / 100;
  const grandTotal = Math.max(0, cartSubtotal + deliveryCost - promoDiscount);

  const applyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    const def = promoOptions.find((p) => p.code === code);
    if (!def) {
      void hapticMedium();
      showToast({ kind: 'error', title: t('cart.promoInvalidTitle'), message: t('cart.promoInvalidBody') });
      return;
    }
    if (cartSubtotal < def.min) {
      void hapticMedium();
      showToast({
        kind: 'info',
        title: t('cart.promoMinTitle'),
        message: t('cart.promoMinBody', { min: def.min, code: def.code }),
      });
      return;
    }
    void hapticSuccess();
    setAppliedPromo(def.code);
    setPromoInput('');
    showToast({
      kind: 'success',
      title: t('cart.promoAppliedBadge', { code: def.code }),
      message: def.label,
    });
  };

  const removePromo = () => {
    void hapticLight();
    setAppliedPromo(null);
  };

  const toggleInstructions = () => {
    LayoutAnimation.configureNext(SOFT_LAYOUT);
    void hapticLight();
    setShowInstructions((v: boolean) => !v);
  };

  const proceed = () => {
    if (!orderingEnabled) {
      showToast({
        kind: 'error',
        title: t('cart.orderingClosedTitle'),
        message: t('cart.orderingClosedBody'),
      });
      return;
    }
    void hapticMedium();
    const slotMeta = slots.find((s) => s.id === slot);
    router.push({
      pathname: '/checkout',
      params: {
        promo: appliedPromo ?? '',
        instructions: instructions.trim(),
        slot: slotMeta ? `${slotMeta.label} · ${slotMeta.sub}` : '',
        express: expressPickup ? '1' : '0',
      },
    });
  };

  if (cart.length === 0) {
    return (
      <SafeContainer style={{ backgroundColor: '#FFFFFF' }}>
        <CartHeader address={addressLabel} subtitle={t('cart.subtitleNothing')} />
        {hasFirebaseConfig() && outboxPendingCount > 0 ? (
          <OutboxSyncBanner
            count={outboxPendingCount}
            onRetry={() => void retryOutboxSync()}
            compact
            horizontalInset={20}
          />
        ) : null}
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, gap: 16 }}>
          <View
            style={{
              width: 120,
              height: 120,
              borderRadius: 36,
              backgroundColor: '#F5F1FC',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ShoppingBag size={56} weight="fill" color={colors.primary} />
          </View>
          <View style={{ alignItems: 'center', gap: 6 }}>
            <Text style={{ fontSize: 22, fontWeight: '800', color: '#1D1D1F', letterSpacing: -0.4 }}>
              {t('cart.emptyTitle')}
            </Text>
            <Text style={{ fontSize: 14, color: '#6B7280', textAlign: 'center', lineHeight: 20 }}>
              {t('cart.emptyBody')}
            </Text>
          </View>
          <PressableScale
            onPress={() => router.push('/(tabs)' as any)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              paddingHorizontal: 22,
              paddingVertical: 14,
              borderRadius: 22,
              backgroundColor: colors.primary,
              marginTop: 4,
            }}
          >
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 14 }}>{t('cart.browseServices')}</Text>
            <ArrowRight size={16} weight="bold" color="#fff" />
          </PressableScale>
        </View>
      </SafeContainer>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#FAFAFB' }}>
      <SafeContainer style={{ backgroundColor: '#FAFAFB' }}>
        <CartHeader address={addressLabel} subtitle={t('cart.subtitleItems', { count: itemCount })} />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 220, gap: 14, paddingTop: 6 }}
        >
          {hasFirebaseConfig() && outboxPendingCount > 0 ? (
            <OutboxSyncBanner
              count={outboxPendingCount}
              onRetry={() => void retryOutboxSync()}
              compact
              noHorizontalInset
            />
          ) : null}
          {offlineCartUx ? (
            <View
              style={{
                borderRadius: 18,
                padding: 14,
                backgroundColor: '#FFF7ED',
                borderWidth: 1,
                borderColor: '#FDBA74',
                flexDirection: 'row',
                gap: 10,
              }}
            >
              <WifiSlash size={20} weight="fill" color="#C2410C" style={{ marginTop: 2 }} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '900', color: '#9A3412' }}>{t('cart.offlineLockerTitle')}</Text>
                <Text style={{ fontSize: 12, color: '#C2410C', marginTop: 4, lineHeight: 17 }}>
                  {t('cart.offlineLockerBody')}
                </Text>
              </View>
            </View>
          ) : null}

          {/* Free delivery progress — Swiggy style upsell */}
          {!qualifiesForFree ? (
            <View
              style={{
                backgroundColor: '#fff',
                borderRadius: 22,
                padding: 14,
                borderWidth: 1,
                borderColor: 'rgba(0,0,0,0.05)',
                gap: 10,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Sparkle size={16} weight="fill" color={colors.primary} />
                <Text style={{ flex: 1, fontSize: 13, fontWeight: '700', color: '#1D1D1F' }}>
                  {t('cart.freePickupProgress', { amount: remainingForFree.toFixed(0) })}
                </Text>
                <Text style={{ fontSize: 11, color: '#9CA3AF', fontWeight: '600' }}>
                  {Math.round(freeProgress * 100)}%
                </Text>
              </View>
              <ProgressBar progress={freeProgress} />
            </View>
          ) : (
            <View
              style={{
                backgroundColor: '#ECFDF5',
                borderRadius: 22,
                padding: 14,
                borderWidth: 1,
                borderColor: 'rgba(16,185,129,0.18)',
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <CheckCircle size={18} weight="fill" color="#10B981" />
              <Text style={{ flex: 1, fontSize: 13, fontWeight: '700', color: '#065F46' }}>
                {t('cart.freePickupUnlocked')}
              </Text>
            </View>
          )}

          {/* Items card (grouped, single surface — Talabat style) */}
          <View
            style={{
              backgroundColor: '#fff',
              borderRadius: 24,
              borderWidth: 1,
              borderColor: 'rgba(0,0,0,0.05)',
              overflow: 'hidden',
            }}
          >
            <View style={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 15, fontWeight: '800', color: '#1D1D1F' }}>{t('cart.yourItems')}</Text>
              <PressableScale onPress={() => router.push('/(tabs)' as any)} scaleTo={0.94}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>{t('cart.addMore')}</Text>
              </PressableScale>
            </View>

            {cart.map((line, idx) => (
              <ItemRow
                key={line.id}
                index={idx}
                title={line.titleText ?? line.titleKey ?? t('cart.lineItemFallback')}
                sub={line.subtitleText ?? line.subtitleKey ?? t('cart.lineSubtitle', { price: line.unitPrice.toFixed(2) })}
                qty={line.quantity}
                lineTotal={line.unitPrice * line.quantity}
                isLast={idx === cart.length - 1}
                onInc={() => {
                  void hapticLight();
                  incrementLine(line.id);
                }}
                onDec={() => {
                  if (line.quantity <= 1) {
                    void hapticMedium();
                    LayoutAnimation.configureNext(SOFT_LAYOUT);
                    removeLine(line.id);
                  } else {
                    void hapticLight();
                    decrementLine(line.id);
                  }
                }}
              />
            ))}
          </View>

          {/* Pickup window */}
          <View style={{ backgroundColor: '#fff', borderRadius: 24, borderWidth: 1, borderColor: 'rgba(0,0,0,0.05)', padding: 16, gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Clock size={16} weight="fill" color={colors.primary} />
              <Text style={{ fontSize: 15, fontWeight: '800', color: '#1D1D1F' }}>{t('cart.pickupWindow')}</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {slots.map((s) => (
                <SlotChip
                  key={s.id}
                  label={s.label}
                  sub={s.sub}
                  active={slot === s.id}
                  onPress={() => setSlot(s.id)}
                />
              ))}
            </View>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                paddingTop: 4,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '800', color: '#1D1D1F' }}>Express same-day</Text>
                <Text style={{ fontSize: 11, color: '#6B7280', marginTop: 2, fontWeight: '600' }}>
                  Priority turnaround when capacity allows — surcharge at checkout.
                </Text>
              </View>
              <Switch
                value={expressPickup}
                onValueChange={(v) => {
                  void hapticLight();
                  setExpressPickup(v);
                }}
                trackColor={{ false: '#E5E7EB', true: 'rgba(36,4,84,0.35)' }}
                thumbColor={expressPickup ? colors.primary : '#f4f3f4'}
              />
            </View>
          </View>

          {/* Promo code */}
          <View style={{ backgroundColor: '#fff', borderRadius: 24, borderWidth: 1, borderColor: 'rgba(0,0,0,0.05)', padding: 16, gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Tag size={16} weight="fill" color={colors.primary} />
              <Text style={{ fontSize: 15, fontWeight: '800', color: '#1D1D1F' }}>{t('cart.promoSectionTitle')}</Text>
            </View>
            {appliedPromo ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: '#ECFDF5',
                  borderRadius: 16,
                  paddingVertical: 12,
                  paddingHorizontal: 14,
                  gap: 10,
                }}
              >
                <CheckCircle size={18} weight="fill" color="#10B981" />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: '#065F46' }}>
                    {t('cart.promoAppliedBadge', { code: appliedPromo })}
                  </Text>
                  <Text style={{ fontSize: 11, color: '#047857', marginTop: 2 }}>
                    {t('cart.promoSavingLine', { amount: promoDiscount.toFixed(2) })}
                  </Text>
                </View>
                <PressableScale onPress={removePromo} scaleTo={0.94} style={{ paddingHorizontal: 8 }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#10B981' }}>{t('cart.promoRemove')}</Text>
                </PressableScale>
              </View>
            ) : (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: '#F6F5F9',
                  borderRadius: 16,
                  paddingLeft: 14,
                  paddingRight: 5,
                  height: 50,
                  gap: 8,
                }}
              >
                <TextInput
                  value={promoInput}
                  onChangeText={(v) => setPromoInput(v.toUpperCase())}
                  placeholder={t('cart.promoPlaceholder')}
                  placeholderTextColor="#9CA3AF"
                  autoCapitalize="characters"
                  autoCorrect={false}
                  style={{ flex: 1, fontSize: 13, color: '#1D1D1F', letterSpacing: 0.5, fontWeight: '600' }}
                />
                <PressableScale
                  onPress={applyPromo}
                  style={{
                    paddingHorizontal: 16,
                    height: 40,
                    borderRadius: 12,
                    backgroundColor: promoInput ? colors.primary : 'rgba(36,4,84,0.18)',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>{t('cart.apply')}</Text>
                </PressableScale>
              </View>
            )}
          </View>

          {/* Driver instructions (progressive disclosure) */}
          <View style={{ backgroundColor: '#fff', borderRadius: 24, borderWidth: 1, borderColor: 'rgba(0,0,0,0.05)' }}>
            <PressableScale
              onPress={toggleInstructions}
              scaleTo={0.99}
              style={{ padding: 16, flexDirection: 'row', alignItems: 'center', gap: 10 }}
            >
              <NotePencil size={16} weight="fill" color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: '#1D1D1F' }}>
                  {t('cart.instructionsTitle')}
                </Text>
                <Text style={{ fontSize: 11, color: '#9CA3AF', marginTop: 2 }} numberOfLines={1}>
                  {instructions || t('cart.instructionsCollapsedHint')}
                </Text>
              </View>
              {showInstructions ? (
                <CaretDown size={16} weight="bold" color="#9CA3AF" />
              ) : (
                <CaretRight size={16} weight="bold" color="#9CA3AF" />
              )}
            </PressableScale>
            {showInstructions ? (
              <View style={{ paddingHorizontal: 16, paddingBottom: 16 }}>
                <TextInput
                  value={instructions}
                  onChangeText={setInstructions}
                  multiline
                  placeholder={t('cart.instructionsPlaceholder')}
                  placeholderTextColor="#9CA3AF"
                  style={{
                    minHeight: 86,
                    backgroundColor: '#F6F5F9',
                    borderRadius: 16,
                    padding: 14,
                    fontSize: 13,
                    color: '#1D1D1F',
                    textAlignVertical: 'top',
                    letterSpacing: 0,
                  }}
                />
              </View>
            ) : null}
          </View>

          {/* Bill details */}
          <View style={{ backgroundColor: '#fff', borderRadius: 24, borderWidth: 1, borderColor: 'rgba(0,0,0,0.05)', padding: 16, gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <Wallet size={16} weight="fill" color={colors.primary} />
              <Text style={{ fontSize: 15, fontWeight: '800', color: '#1D1D1F' }}>{t('cart.billDetails')}</Text>
            </View>

            <BillRow
              label={t('cart.itemTotal', { count: itemCount })}
              value={`${cartSubtotal.toFixed(2)} SAR`}
            />
            <BillRow
              label={t('cart.pickupDelivery')}
              value={
                qualifiesForFree ? t('cart.deliveryFree') : `${deliveryCost.toFixed(2)} SAR`
              }
              valueAccent={qualifiesForFree ? '#10B981' : undefined}
              strikeValue={qualifiesForFree ? `${fullDeliveryFee.toFixed(2)} SAR` : undefined}
            />
            {promoDiscount > 0 ? (
              <BillRow
                label={t('cart.promoLine', { code: appliedPromo ?? '' })}
                value={`− ${promoDiscount.toFixed(2)} SAR`}
                valueAccent="#10B981"
              />
            ) : null}
            <Text style={{ fontSize: 10, color: '#9CA3AF', marginTop: 6 }}>
              {t('cart.vatNote', { vat: taxesIncluded.toFixed(2) })}
            </Text>

            <View style={{ height: 1, backgroundColor: 'rgba(0,0,0,0.06)', marginVertical: 12 }} />

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 15, fontWeight: '800', color: '#1D1D1F' }}>{t('cart.toPay')}</Text>
              <Text style={{ fontSize: 18, fontWeight: '800', color: colors.primary, letterSpacing: -0.3 }}>
                {grandTotal.toFixed(2)} SAR
              </Text>
            </View>
          </View>

          {config.pilotModules.wishlistBundles ? (
            <PressableScale
              onPress={() => void saveCurrentBundle()}
              scaleTo={0.99}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                paddingVertical: 14,
                borderRadius: 18,
                backgroundColor: '#F5F1FC',
                borderWidth: 1,
                borderColor: 'rgba(36,4,84,0.12)',
              }}
            >
              <BookmarkSimple size={18} weight="fill" color={colors.primary} />
              <Text style={{ fontSize: 14, fontWeight: '900', color: colors.primary }}>{t('cart.saveBundleCta')}</Text>
            </PressableScale>
          ) : null}

          {/* Cancellation policy */}
          <View style={{ paddingHorizontal: 6, paddingTop: 4 }}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: '#6B7280', marginBottom: 4 }}>
              {t('cart.cancellationTitle')}
            </Text>
            <Text style={{ fontSize: 11, color: '#9CA3AF', lineHeight: 16 }}>
              {t('cart.cancellationBody')}
            </Text>
          </View>
        </ScrollView>
      </SafeContainer>

      {/* Sticky checkout footer */}
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          left: 16,
          right: 16,
          bottom: insets.bottom + 96,
        }}
      >
        <PressableScale
          onPress={proceed}
          style={{
            borderRadius: 24,
            overflow: 'hidden',
            shadowColor: '#240454',
            shadowOffset: { width: 0, height: 14 },
            shadowOpacity: 0.22,
            shadowRadius: 26,
            elevation: 14,
          }}
        >
          <LinearGradient
            colors={[colors.gradientFrom, colors.gradientTo]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 12 }}
          >
            <View>
              <Text style={{ color: 'rgba(255,255,255,0.78)', fontSize: 11, fontWeight: '600' }}>
                {slots.find((s) => s.id === slot)?.label} · {slots.find((s) => s.id === slot)?.sub}
              </Text>
              <Text style={{ color: '#fff', fontSize: 17, fontWeight: '800', marginTop: 1, letterSpacing: -0.3 }}>
                {grandTotal.toFixed(2)} SAR
              </Text>
            </View>
            <View style={{ flex: 1 }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={{ color: '#fff', fontSize: 15, fontWeight: '800' }}>{t('cart.footerProceed')}</Text>
              <ArrowRight size={16} weight="bold" color="#fff" />
            </View>
          </LinearGradient>
        </PressableScale>
      </View>
    </View>
  );
}

/* ─── Pieces ─────────────────────────────────────────────────────────── */

function CartHeader({ address, subtitle }: { address: string; subtitle: string }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  return (
    <View
      style={{
        paddingHorizontal: 20,
        paddingTop: 8,
        paddingBottom: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <PressableScale
        onPress={() => dismissOrFallback(FALLBACK_HOME)}
        scaleTo={0.92}
        accessibilityRole="button"
        accessibilityLabel={t('cart.backA11y')}
        style={{
          width: 40,
          height: 40,
          borderRadius: 14,
          backgroundColor: '#F5F1FC',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ArrowLeft size={18} weight="bold" color="#1D1D1F" />
      </PressableScale>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 24, fontWeight: '800', color: '#1D1D1F', letterSpacing: -0.5 }}>
          {t('cart.title')}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
          <MapPin size={11} weight="fill" color="#6B7280" />
          <Text
            style={{ fontSize: 12, color: '#6B7280', fontWeight: '600', flexShrink: 1 }}
            numberOfLines={1}
          >
            {address.split(' · ')[0]} · {subtitle}
          </Text>
        </View>
      </View>
      <PressableScale
        onPress={() => router.push('/addresses')}
        style={{
          height: 36,
          paddingHorizontal: 12,
          borderRadius: 18,
          backgroundColor: '#F5F1FC',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 4,
        }}
      >
        <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700' }}>{t('cart.changeAddress')}</Text>
        <CaretRight size={12} weight="bold" color={colors.primary} />
      </PressableScale>
    </View>
  );
}

function ItemRow({
  title,
  sub,
  qty,
  lineTotal,
  isLast,
  index,
  onInc,
  onDec,
}: {
  title: string;
  sub: string;
  qty: number;
  lineTotal: number;
  isLast: boolean;
  index: number;
  onInc: () => void;
  onDec: () => void;
}) {
  const { colors } = useTheme();
  const enterStyle = useStaggerEnterStyle(index);

  return (
    <Animated.View
      style={[
        {
          paddingHorizontal: 16,
          paddingVertical: 14,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          borderBottomWidth: isLast ? 0 : 1,
          borderBottomColor: 'rgba(0,0,0,0.05)',
        },
        enterStyle,
      ]}
    >
      <View
        style={{
          width: 52,
          height: 52,
          borderRadius: 18,
          backgroundColor: '#F5F1FC',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ShirtFolded size={26} weight="fill" color={colors.primary} />
      </View>

      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: 14, fontWeight: '700', color: '#1D1D1F' }} numberOfLines={1}>
          {title}
        </Text>
        <Text style={{ fontSize: 11, color: '#9CA3AF' }} numberOfLines={1}>
          {sub}
        </Text>
        <Text style={{ fontSize: 13, fontWeight: '800', color: colors.primary, marginTop: 2 }}>
          {lineTotal.toFixed(2)} SAR
        </Text>
      </View>

      <Stepper qty={qty} onInc={onInc} onDec={onDec} />
    </Animated.View>
  );
}

function Stepper({ qty, onInc, onDec }: { qty: number; onInc: () => void; onDec: () => void }) {
  const { colors } = useTheme();
  const scale = useSharedValue(1);
  const prevQty = useRef(qty);

  React.useEffect(() => {
    if (qty !== prevQty.current) {
      prevQty.current = qty;
      scale.value = withSequence(
        withTiming(1.18, { duration: 120 }),
        withSpring(1, { damping: 12, stiffness: 220 }),
      );
    }
  }, [qty, scale]);

  const qtyStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.primary,
        borderRadius: 14,
        height: 36,
        minWidth: 100,
      }}
    >
      <PressableScale
        onPress={onDec}
        scaleTo={0.9}
        haptic="none"
        style={{ width: 32, height: 36, alignItems: 'center', justifyContent: 'center' }}
      >
        {qty <= 1 ? (
          <Trash size={14} weight="bold" color="#fff" />
        ) : (
          <Minus size={14} weight="bold" color="#fff" />
        )}
      </PressableScale>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <AnimatedQty style={[{ color: '#fff', fontSize: 14, fontWeight: '800' }, qtyStyle]}>{qty}</AnimatedQty>
      </View>
      <PressableScale
        onPress={onInc}
        scaleTo={0.9}
        haptic="none"
        style={{ width: 32, height: 36, alignItems: 'center', justifyContent: 'center' }}
      >
        <Plus size={14} weight="bold" color="#fff" />
      </PressableScale>
    </View>
  );
}

function SlotChip({
  label,
  sub,
  active,
  onPress,
}: {
  label: string;
  sub: string;
  active: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.97}
      style={{
        flex: 1,
        height: 60,
        borderRadius: 16,
        borderWidth: 1.5,
        borderColor: active ? colors.primary : 'rgba(0,0,0,0.08)',
        backgroundColor: active ? colors.primary : '#fff',
        paddingHorizontal: 12,
        justifyContent: 'center',
        gap: 2,
      }}
    >
      <Text style={{ fontSize: 13, fontWeight: '800', color: active ? '#fff' : '#1D1D1F' }}>
        {label}
      </Text>
      <Text style={{ fontSize: 11, color: active ? 'rgba(255,255,255,0.78)' : '#9CA3AF', fontWeight: '600' }}>
        {sub}
      </Text>
    </PressableScale>
  );
}

function BillRow({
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
