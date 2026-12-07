import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, ScrollView, Platform, RefreshControl, useWindowDimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  interpolate,
  Extrapolation,
  withTiming,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import {
  CaretDown,
  MagnifyingGlass,
  Sparkle,
  Lightning,
  ShoppingBag,
  ArrowRight,
  Star,
  Tag,
  Drop,
  Wind,
  ShirtFolded,
  Package,
  Clock,
  CreditCard,
  CaretRight,
  Confetti,
  TShirt,
  Sneaker,
  Bell,
  Heart,
  Question,
  MapPin,
} from 'phosphor-react-native';

import type { CatalogCategory } from '@/types/appConfig';
import { useTheme } from '@/context/ThemeContext';
import { useConfig } from '@/context/ConfigContext';
import { useAuth } from '@/context/AuthContext';
import { useShopping } from '@/context/ShoppingContext';
import { useDeliveryLocation } from '@/context/LocationContext';
import { useNotifications } from '@/context/NotificationsContext';
import { useToast } from '@/context/ToastContext';
import { PressableScale } from '@/components/ui/PressableScale';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { hasFirebaseConfig } from '@/services/firebase';
import { hapticLight, hapticMedium, hapticSuccess } from '@/lib/haptics';
import { computeUnlockedBadges } from '@/lib/milestones';
import { loadCelebratedBadgeIds, mergeCelebratedBadgeIds } from '@/lib/milestoneStorage';
import { PlayerHighlightsCard } from '@/components/home/PlayerHighlightsCard';
import { HabitNudgeCard } from '@/components/home/HabitNudgeCard';
import { LoomiAmbientHero } from '@/components/home/LoomiAmbientHero';

const HOME_SEARCH_KEYS = [
  'home.searchRotate0',
  'home.searchRotate1',
  'home.searchRotate2',
  'home.searchRotate3',
  'home.searchRotate4',
] as const;

const PROMO_COUNT = 3;

const AnimatedText = Animated.createAnimatedComponent(Text);

export default function HomeScreen() {
  const { t } = useTranslation();
  const { width: windowWidth } = useWindowDimensions();
  const { colors, spacing, typography, shadows, radii } = useTheme();
  const { config } = useConfig();
  const { user } = useAuth();
  const { cart, cartSubtotal, addToCart, orders, refreshOrdersSubscription } = useShopping();
  const { location } = useDeliveryLocation();
  const { showToast } = useToast();
  const { unread } = useNotifications();
  const activeOrder = useMemo(
    () => orders.find((o) => o.status !== 'delivered' && o.status !== 'cancelled'),
    [orders],
  );
  const quickAdd = (titleText: string, unitPrice: number, serviceId: string) => {
    void hapticMedium();
    addToCart({
      serviceId,
      garmentKey: serviceId,
      titleText,
      subtitleText: t('home.quickAddSubtitle'),
      unitPrice,
    });
    showToast({
      kind: 'success',
      title: t('home.toastAddedTitle', { name: titleText }),
      message: t('home.toastAddedBody', { price: unitPrice.toFixed(2) }),
    });
  };

  const quickAddFromHistory = (line: {
    serviceId: string;
    garmentKey: string;
    titleText?: string;
    titleKey?: string;
    subtitleText?: string;
    unitPrice: number;
  }) => {
    const title = line.titleText?.trim() || line.garmentKey;
    void hapticMedium();
    addToCart({
      serviceId: line.serviceId,
      garmentKey: line.garmentKey,
      titleText: title,
      subtitleText: line.subtitleText ?? t('home.quickAddSubtitle'),
      unitPrice: line.unitPrice,
    });
    showToast({
      kind: 'success',
      title: t('home.toastAddedTitle', { name: title }),
      message: t('home.toastAddedBody', { price: line.unitPrice.toFixed(2) }),
    });
  };
  const insets = useSafeAreaInsets();

  const fullName = user?.fullName?.trim();
  const firstName = fullName && fullName.length > 1 ? fullName.split(/\s+/)[0] : t('home.guestName');
  const itemCount = cart.reduce((n, l) => n + l.quantity, 0);

  const frequentFromHistory = useMemo(() => {
    type Agg = {
      qty: number;
      serviceId: string;
      garmentKey: string;
      titleText?: string;
      subtitleText?: string;
      unitPrice: number;
    };
    const map = new Map<string, Agg>();
    for (const o of orders) {
      if (o.status === 'cancelled') continue;
      for (const line of o.lines) {
        const k = `${line.serviceId}:${line.garmentKey}`;
        const prev = map.get(k);
        const add = line.quantity;
        if (prev) {
          prev.qty += add;
        } else {
          map.set(k, {
            qty: add,
            serviceId: line.serviceId,
            garmentKey: line.garmentKey,
            titleText: line.titleText,
            subtitleText: line.subtitleText,
            unitPrice: line.unitPrice,
          });
        }
      }
    }
    return [...map.values()].sort((a, b) => b.qty - a.qty).slice(0, 8);
  }, [orders]);

  const greetingLabel = (() => {
    const h = new Date().getHours();
    if (h < 5) return t('home.greetNight');
    if (h < 12) return t('home.greetMorning');
    if (h < 17) return t('home.greetAfternoon');
    return t('home.greetEvening');
  })();

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void hapticLight();
    if (hasFirebaseConfig()) {
      refreshOrdersSubscription();
    }
    setTimeout(() => {
      setRefreshing(false);
      void hapticSuccess();
    }, 420);
  }, [refreshOrdersSubscription]);

  // Rotating search placeholder
  const [phIdx, setPhIdx] = useState(0);
  const phOpacity = useSharedValue(1);
  const bumpPh = useCallback(() => {
    setPhIdx((i) => (i + 1) % HOME_SEARCH_KEYS.length);
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      phOpacity.value = withTiming(0, { duration: 220, easing: Easing.out(Easing.ease) }, (finished) => {
        if (!finished) return;
        runOnJS(bumpPh)();
        phOpacity.value = withTiming(1, { duration: 220, easing: Easing.out(Easing.ease) });
      });
    }, 2400);
    return () => clearInterval(id);
  }, [phOpacity, bumpPh]);

  const scrollY = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (e) => {
      scrollY.value = e.contentOffset.y;
    },
  });

  const headerBlurAnim = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, 60], [0, 1], Extrapolation.CLAMP),
  }));

  const phTextStyle = useAnimatedStyle(() => ({
    opacity: phOpacity.value,
  }));

  const promoGap = 12;
  const promoPeek = 18;
  const promoCardWidth = Math.max(260, windowWidth - spacing.screen * 2 - promoPeek);
  const promoSnapStride = promoCardWidth + promoGap;
  const [promoPage, setPromoPage] = useState(0);

  const celebratedRef = useRef<Set<string>>(new Set());
  const [milestoneHydrated, setMilestoneHydrated] = useState(false);

  useEffect(() => {
    void loadCelebratedBadgeIds().then((s) => {
      celebratedRef.current = s;
      setMilestoneHydrated(true);
    });
  }, []);

  useEffect(() => {
    if (!milestoneHydrated) return;
    const unlocked = computeUnlockedBadges(orders);
    const newOnes = unlocked.map((b) => b.id).filter((id) => !celebratedRef.current.has(id));
    if (newOnes.length === 0) return;

    newOnes.forEach((id) => celebratedRef.current.add(id));
    void mergeCelebratedBadgeIds(newOnes);

    const titles = unlocked.filter((b) => newOnes.includes(b.id)).map((b) => b.title);
    void hapticSuccess();
    if (newOnes.length === 1) {
      showToast({
        kind: 'success',
        title: t('player.toastNewBadge', { name: titles[0] ?? '' }),
        message: t('player.toastBadgeSub'),
      });
    } else {
      showToast({
        kind: 'success',
        title: t('player.toastNewBadgesTitle', { count: newOnes.length }),
        message: t('player.toastNewBadgesBody', { list: titles.slice(0, 4).join(' · ') }),
      });
    }
  }, [orders, milestoneHydrated, showToast, t]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
    <View style={{ flex: 1, backgroundColor: 'transparent' }}>
      {/* Glass header — scroll reveal */}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: insets.top + 62,
            zIndex: 5,
          },
          headerBlurAnim,
        ]}
      >
        <BlurView intensity={Platform.OS === 'ios' ? 20 : 16} tint="light" style={{ flex: 1 }}>
          <View
            style={{
              flex: 1,
              backgroundColor: colors.glassHeaderBg,
              borderBottomWidth: 1,
              borderBottomColor: colors.borderLight,
            }}
          />
        </BlurView>
      </Animated.View>

      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={scrollHandler}
        contentContainerStyle={{
          paddingTop: insets.top + 14,
          paddingBottom: 200,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* Address — compact delivery header */}
        <View style={{ paddingHorizontal: spacing.screen, marginBottom: spacing.sectionGap }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              backgroundColor: colors.card,
              borderRadius: radii.squircleCard,
              paddingVertical: spacing.sm + 4,
              paddingHorizontal: spacing.cardPadding,
              borderWidth: 1,
              borderColor: colors.glassBorderOnGlass,
              ...shadows.card,
            }}
          >
            <PressableScale
              onPress={() => router.push('/addresses')}
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}
            >
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: radii.chip,
                  backgroundColor: colors.primaryGhost,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <MapPin size={24} weight="regular" color={colors.primary} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text
                  style={[
                    typography.label,
                    { color: colors.textSecondary, marginBottom: 4, textTransform: 'uppercase' },
                  ]}
                >
                  {t('home.deliverTo')}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text
                    style={[
                      typography.body,
                      { color: colors.textPrimary, fontWeight: '600', flex: 1 },
                    ]}
                    numberOfLines={1}
                  >
                    {location?.label?.split(' · ')[0] ?? t('home.setDeliveryAddress')}
                  </Text>
                  <CaretDown size={16} weight="bold" color={colors.textSecondary} />
                </View>
                <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 4 }]} numberOfLines={1}>
                  {location?.label?.split(' · ').slice(1).join(' · ') || t('home.tapToAddOrChange')}
                </Text>
              </View>
            </PressableScale>
            <PressableScale
              onPress={() => router.push('/(tabs)/profile' as any)}
              accessibilityRole="button"
              accessibilityLabel={t('tabs.profile')}
              style={{
                width: 48,
                height: 48,
                borderRadius: radii.chip,
                backgroundColor: colors.accentMuted,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: 1,
                borderColor: colors.glassBorderOnGlass,
              }}
            >
              <Text style={[typography.title3, { color: colors.primary }]}>
                {(firstName.trim()[0] ?? '?').toUpperCase()}
              </Text>
            </PressableScale>
          </View>
        </View>

        {/* Live order first (Uber Eats / Deliveroo pattern) */}
        {activeOrder ? (
          (() => {
            const code = activeOrder.id.slice(-6).toUpperCase();
            const eta = activeOrder.etaMinutes ?? 18;
            const statusCopy =
              activeOrder.status === 'awaiting_payment'
                ? t('home.activeStatusAwaitingPayment')
                : activeOrder.status === 'received'
                  ? t('home.activeStatusReceived')
                  : activeOrder.status === 'processing'
                    ? t('home.activeStatusProcessing')
                    : activeOrder.status === 'ready'
                      ? t('home.activeStatusReady')
                      : t('home.activeStatusDefault');
            const progress =
              activeOrder.status === 'awaiting_payment'
                ? 0.06
                : activeOrder.status === 'received'
                  ? 0.2
                  : activeOrder.status === 'processing'
                    ? 0.55
                    : activeOrder.status === 'ready'
                      ? 0.78
                      : 0.85;
            const statusTint =
              activeOrder.status === 'awaiting_payment'
                ? colors.warning
                : activeOrder.status === 'ready'
                  ? colors.success
                  : colors.primary;
            return (
              <View style={{ paddingHorizontal: spacing.screen, marginBottom: spacing.md }}>
                <PressableScale
                  onPress={() => router.push({ pathname: '/tracking', params: { orderId: activeOrder.id } })}
                  style={[
                    {
                      borderRadius: radii.squircleCard,
                      backgroundColor: colors.card,
                      padding: spacing.cardPadding,
                      borderWidth: 1,
                      borderColor: colors.glassBorderOnGlass,
                      borderStartWidth: 4,
                      borderStartColor: statusTint,
                      gap: spacing.sm + 4,
                      ...shadows.card,
                    },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: radii.chip,
                        backgroundColor: colors.primaryGhost,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {activeOrder.status === 'awaiting_payment' ? (
                        <CreditCard size={22} weight="regular" color={colors.warning} />
                      ) : (
                        <Clock size={22} weight="regular" color={colors.primary} />
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[typography.caption, { color: colors.textSecondary, fontWeight: '600' }]}>
                        {activeOrder.status === 'awaiting_payment'
                          ? t('home.orderLineAwaitingPayment', { code })
                          : t('home.orderLineEta', { code, eta })}
                      </Text>
                      <Text style={[typography.body, { color: colors.textPrimary, fontWeight: '600', marginTop: 4 }]}>
                        {statusCopy}
                      </Text>
                    </View>
                    <CaretRight size={22} weight="bold" color={colors.textSecondary} />
                  </View>
                  <ProgressBar progress={progress} />
                </PressableScale>
              </View>
            );
          })()
        ) : null}

        {/* Search */}
        <View style={{ paddingHorizontal: spacing.screen, marginBottom: spacing.sectionGap }}>
          <PressableScale
            onPress={() => router.push('/price-list')}
            accessibilityRole="button"
            accessibilityLabel={t('home.searchCatalogA11y')}
            style={[
              {
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: colors.card,
                borderRadius: radii.inputField,
                paddingHorizontal: spacing.md,
                minHeight: 52,
                gap: spacing.sm + 4,
                borderWidth: 1,
                borderColor: colors.glassBorderOnGlass,
                ...shadows.card,
              },
            ]}
          >
            <View
              style={{
                width: 38,
                height: 38,
                borderRadius: radii.chip,
                backgroundColor: colors.primaryGhost,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <MagnifyingGlass size={22} weight="bold" color={colors.primary} />
            </View>
            <View style={{ flex: 1, justifyContent: 'center' }}>
              <AnimatedText style={[typography.body, { color: colors.textSecondary }, phTextStyle]}>
                {t(HOME_SEARCH_KEYS[phIdx])}
              </AnimatedText>
            </View>
            <Sparkle size={24} weight="regular" color={colors.accent} />
          </PressableScale>
        </View>

        {/* Categories */}
        <SectionHeader title={t('home.categoriesSectionTitle')} hint={t('home.viewAll')} onHint={() => router.push('/price-list')} />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: spacing.screen, gap: spacing.sm + 6, paddingBottom: spacing.sm }}
        >
          <Category
            tileBackground={colors.primary}
            icon={<TShirt size={24} weight="regular" color="#FFFFFF" />}
            label={t('home.washFold')}
            tab="wi"
          />
          <Category
            tileBackground={colors.primaryLight}
            icon={<Drop size={24} weight="regular" color="#FFFFFF" />}
            label={t('home.categoryDryCleanShort')}
            tab="dc"
          />
          <Category
            tileBackground="#4B0FA3"
            icon={<Wind size={24} weight="regular" color="#FFFFFF" />}
            label={t('home.categoryIronOnly')}
            tab="iron"
          />
          <Category
            tileBackground="#5918C8"
            icon={<ShirtFolded size={24} weight="regular" color="#FFFFFF" />}
            label={t('home.categoryThobe')}
            tab="wi"
            cat="traditional"
            q="thobe"
          />
          <Category
            tileBackground={colors.primaryDark}
            icon={<ShirtFolded size={24} weight="regular" color="#FFFFFF" />}
            label={t('home.categoryAbaya')}
            tab="dc"
            cat="traditional"
            q="abaya"
          />
          <Category
            tileBackground="#6B21D4"
            icon={<Sneaker size={24} weight="regular" color="#FFFFFF" />}
            label={t('home.categoryShoes')}
            tab="dc"
            cat="shoes"
          />
          <Category
            tileBackground="#4C1D95"
            icon={<Package size={24} weight="regular" color="#FFFFFF" />}
            label={t('home.bedding')}
            tab="wi"
            cat="bedding"
          />
          <Category
            tileBackground={colors.accent}
            icon={<Lightning size={24} weight="bold" color="#240454" />}
            label={t('home.categoryExpress')}
            onPress={() => router.push('/schedule')}
          />
        </ScrollView>
        <View style={{ height: spacing.sm + 8 }} />

        {/* Promo carousel */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          snapToInterval={promoSnapStride}
          snapToAlignment="start"
          disableIntervalMomentum
          onMomentumScrollEnd={(e) => {
            const x = e.nativeEvent.contentOffset.x;
            const page = Math.round(x / promoSnapStride);
            setPromoPage(Math.min(PROMO_COUNT - 1, Math.max(0, page)));
          }}
          contentContainerStyle={{
            paddingHorizontal: spacing.screen,
            gap: promoGap,
            paddingBottom: 8,
          }}
        >
          <PromoCard
            cardWidth={promoCardWidth}
            gradientColors={[colors.primaryLight, colors.primary, colors.primaryDark]}
            icon={<Lightning size={22} weight="regular" color="#FFFFFF" />}
            title={t('home.promo15MinTitle')}
            sub={t('home.promoExpressPickupLine')}
            cta={t('home.promoScheduleCta')}
            onPress={() => router.push('/schedule')}
          />
          <PromoCard
            cardWidth={promoCardWidth}
            gradientColors={[colors.accent, colors.primaryLight, colors.primary]}
            icon={<Confetti size={22} weight="regular" color="#FFFFFF" />}
            title={t('home.promo20OffTitle')}
            sub={t('home.promoDryCleanTodayLine')}
            cta={t('home.promoApplyCta')}
            onPress={() => router.push('/offers')}
          />
          <PromoCard
            cardWidth={promoCardWidth}
            gradientColors={[colors.primary, colors.primaryDark, '#10022A']}
            icon={<Tag size={22} weight="regular" color="#FFFFFF" />}
            title={t('home.promoFreeDeliveryMiniTitle')}
            sub={t('home.promoOver30Sar', { min: '30' })}
            cta={t('home.promoOrderCta')}
            onPress={() => router.push('/(tabs)/cart' as any)}
          />
        </ScrollView>
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginBottom: spacing.md }}>
          {Array.from({ length: PROMO_COUNT }, (_, i) => (
            <View
              key={i}
              style={{
                width: promoPage === i ? 24 : 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: promoPage === i ? colors.accent : colors.border,
                opacity: promoPage === i ? 1 : 0.65,
              }}
            />
          ))}
        </View>

        {/* Quick actions */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: spacing.screen,
            gap: spacing.sm + 2,
            marginBottom: spacing.md,
            alignItems: 'center',
          }}
        >
          <ShortcutChip
            tint={colors.accentMuted}
            icon={<Bell size={20} weight="regular" color={colors.primary} />}
            label={t('home.notifications')}
            badge={unread > 0 ? (unread > 9 ? '9+' : String(unread)) : undefined}
            onPress={() => router.push('/notifications')}
          />
          <ShortcutChip
            tint={colors.accentMuted}
            icon={<Tag size={20} weight="regular" color={colors.primary} />}
            label={t('home.offersTitle')}
            onPress={() => router.push('/offers')}
          />
          <ShortcutChip
            tint={colors.accentMuted}
            icon={<Sparkle size={20} weight="regular" color={colors.primary} />}
            label={t('home.shortcutAssistant')}
            onPress={() => router.push('/assistant')}
          />
          {config.pilotModules.wishlistBundles ? (
            <ShortcutChip
              tint={colors.accentMuted}
              icon={<Heart size={20} weight="regular" color={colors.primary} />}
              label={t('home.shortcutWishlist')}
              onPress={() => router.push('/wishlist')}
            />
          ) : null}
          <ShortcutChip
            tint={colors.accentMuted}
            icon={<Question size={20} weight="regular" color={colors.primary} />}
            label={t('home.shortcutHelp')}
            onPress={() => router.push('/help')}
          />
        </ScrollView>

        <PlayerHighlightsCard orders={orders} />

        {config.pilotModules.aiLabs && !activeOrder ? (
          <View style={{ paddingHorizontal: spacing.screen, marginBottom: 22 }}>
            <HabitNudgeCard firstName={firstName} orders={orders} />
          </View>
        ) : null}

        {/* Brand hero — mid-feed moment (common in membership / lifestyle apps) */}
        <View style={{ paddingHorizontal: spacing.screen, marginBottom: 20 }}>
          <LoomiAmbientHero
            title={`${greetingLabel}, ${firstName}`}
            subtitle={t('home.pickUpTagline')}
          />
        </View>

        {/* Frequently ordered */}
        <SectionHeader
          title={t('home.frequentOrderedTitle')}
          hint={frequentFromHistory.length ? t('home.frequentHintPersonalized') : t('home.reorder')}
          onHint={() => router.push('/reorder')}
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: spacing.screen, gap: 12, paddingBottom: 8 }}
        >
          {frequentFromHistory.length > 0 ? (
            frequentFromHistory.map((row) => {
              const name = row.titleText?.trim() || row.garmentKey;
              return (
                <FreqItem
                  key={`${row.serviceId}-${row.garmentKey}`}
                  name={name}
                  price={t('home.priceSar', { amount: row.unitPrice.toFixed(0) })}
                  rating={4.85}
                  eta={t('home.frequentDefaultEta')}
                  timesOrdered={row.qty > 1 ? row.qty : undefined}
                  onAdd={() =>
                    quickAddFromHistory({
                      serviceId: row.serviceId,
                      garmentKey: row.garmentKey,
                      titleText: row.titleText,
                      subtitleText: row.subtitleText,
                      unitPrice: row.unitPrice,
                    })
                  }
                />
              );
            })
          ) : (
            <>
              <FreqItem
                name={t('home.demoFreqPremiumThobe')}
                price={t('home.priceSar', { amount: '6' })}
                rating={4.9}
                eta={t('home.demoEta48')}
                onAdd={() => quickAdd(t('home.demoFreqPremiumThobe'), 6, 'wf:thobe')}
              />
              <FreqItem
                name={t('home.demoFreqAbayaFineCare')}
                price={t('home.priceSar', { amount: '9' })}
                rating={4.8}
                eta={t('home.demoEta60')}
                onAdd={() => quickAdd(t('home.demoFreqAbayaFineCare'), 9, 'dc:abaya')}
              />
              <FreqItem
                name={t('home.demoFreqBeddingSet')}
                price={t('home.priceSar', { amount: '35' })}
                rating={4.7}
                eta={t('home.demoEta2Hrs')}
                onAdd={() => quickAdd(t('home.demoFreqBeddingSet'), 35, 'wf:bedding')}
              />
            </>
          )}
        </ScrollView>
        <View style={{ height: 24 }} />

        {/* Trending services — Swiggy "top restaurants" style */}
        <SectionHeader title={t('home.topPicksSectionTitle')} hint={t('home.viewAll')} onHint={() => router.push('/price-list')} />
        <View style={{ paddingHorizontal: spacing.screen, gap: 12 }}>
          <PartnerCard
            name={t('home.demoPartner1Name')}
            tag={t('home.demoPartner1Tag')}
            rating={4.9}
            eta={t('home.demoPartner1Eta')}
            distance={t('home.demoPartner1Distance')}
            note={t('home.demoPartner1Note')}
            tagColor={colors.primary}
          />
          <PartnerCard
            name={t('home.demoPartner2Name')}
            tag={t('home.demoPartner2Tag')}
            rating={4.8}
            eta={t('home.demoPartner2Eta')}
            distance={t('home.demoPartner2Distance')}
            note={t('home.demoPartner2Note')}
            tagColor={colors.accent}
          />
          <PartnerCard
            name={t('home.demoPartner3Name')}
            tag={t('home.demoPartner3Tag')}
            rating={4.7}
            eta={t('home.demoPartner3Eta')}
            distance={t('home.demoPartner3Distance')}
            note={t('home.demoPartner3Note')}
            tagColor={colors.primaryLight}
          />
        </View>

        {/* Tax footer (ZATCA-compliant, minimal) */}
        <Text
          style={[
            typography.caption2,
            {
              marginTop: 28,
              paddingHorizontal: spacing.screen,
              color: colors.textTertiary,
              textAlign: 'center',
              lineHeight: 15,
              fontWeight: '500',
            },
          ]}
        >
          {t('home.vatFooterLine')}
        </Text>
      </Animated.ScrollView>

      {/* Sticky glass basket footer */}
      {itemCount > 0 ? (
        <View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            left: spacing.screen,
            right: spacing.screen,
            bottom: insets.bottom + 86,
          }}
        >
          <PressableScale
            onPress={() => router.push('/(tabs)/cart' as any)}
            accessibilityRole="button"
            accessibilityLabel={t('home.basketSummary', { count: itemCount })}
            haptic="medium"
            style={{
              borderRadius: radii.pill,
              overflow: 'hidden',
              ...shadows.card,
            }}
          >
            <LinearGradient
              colors={[colors.primaryLight, colors.primary, colors.primaryDark]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingHorizontal: 16,
                paddingVertical: 14,
              }}
            >
              <View
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: radii.chip,
                  backgroundColor: 'rgba(255,255,255,0.18)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <ShoppingBag size={22} weight="regular" color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[typography.body, { color: '#fff', fontWeight: '600' }]}>
                  {t('home.basketSummary', { count: itemCount })}
                </Text>
                <Text style={[typography.caption, { color: 'rgba(255,255,255,0.75)', marginTop: 4 }]}>
                  {t('home.basketSubtotalLine', { amount: cartSubtotal.toFixed(2) })}
                </Text>
              </View>
                <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  backgroundColor: colors.card,
                  paddingHorizontal: spacing.md,
                  paddingVertical: spacing.sm + 4,
                  borderRadius: radii.pill,
                  borderWidth: 1,
                  borderColor: colors.glassBorderOnGlass,
                }}
              >
                <Text style={[typography.label, { color: colors.primary, textTransform: 'uppercase', letterSpacing: 0.8 }]}>
                  {t('home.checkoutCta')}
                </Text>
                <ArrowRight size={18} weight="bold" color={colors.primary} />
              </View>
            </LinearGradient>
          </PressableScale>
        </View>
      ) : null}
    </View>
    </View>
  );
}

/* ─── Sub-components ─────────────────────────────────────────────────── */

function ShortcutChip({
  icon,
  label,
  badge,
  tint,
  onPress,
}: {
  icon: React.ReactNode;
  label: string;
  badge?: string;
  tint?: string;
  onPress: () => void;
}) {
  const { colors, typography, radii, shadows, spacing } = useTheme();
  return (
    <PressableScale
      onPress={() => {
        void hapticLight();
        onPress();
      }}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          paddingHorizontal: spacing.md - 2,
          paddingVertical: spacing.sm + 2,
          borderRadius: radii.chip,
          backgroundColor: colors.card,
          borderWidth: 1,
          borderColor: colors.glassBorderOnGlass,
          ...shadows.sm,
        },
      ]}
    >
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: radii.chip,
          backgroundColor: tint ?? colors.accentMuted,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {icon}
      </View>
      <Text style={[typography.caption, { fontWeight: '600', color: colors.textPrimary }]}>{label}</Text>
      {badge ? (
        <View
          style={{
            minWidth: 22,
            height: 22,
            paddingHorizontal: 8,
            borderRadius: radii.pill,
            backgroundColor: colors.accent,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: colors.primary, fontSize: 10, fontWeight: '800' }}>{badge}</Text>
        </View>
      ) : null}
    </PressableScale>
  );
}

function SectionHeader({
  title,
  hint,
  onHint,
}: {
  title: string;
  hint?: string;
  onHint?: (() => void) | null;
}) {
  const { colors, typography, spacing } = useTheme();
  return (
    <View
      style={{
        paddingHorizontal: spacing.screen,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: spacing.sm + 8,
      }}
    >
      <Text style={[typography.title, { color: colors.textPrimary }]}>
        {title}
      </Text>
      {hint && onHint ? (
        <PressableScale onPress={onHint}>
          <Text style={[typography.caption, { fontWeight: '600', color: colors.accent }]}>
            {hint.toUpperCase()}
          </Text>
        </PressableScale>
      ) : null}
    </View>
  );
}

function PromoCard({
  cardWidth,
  icon,
  title,
  sub,
  cta,
  gradientColors,
  onPress,
}: {
  cardWidth: number;
  icon: React.ReactNode;
  title: string;
  sub: string;
  cta: string;
  gradientColors: readonly [string, string, string];
  onPress: () => void;
}) {
  const { typography, shadows, colors, radii, spacing } = useTheme();
  return (
    <PressableScale onPress={onPress} style={{ width: cardWidth }} haptic="light">
      <LinearGradient
        colors={[...gradientColors]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          {
            borderRadius: radii.squircleCard,
            padding: spacing.cardPadding,
            minHeight: 152,
            justifyContent: 'space-between',
            borderWidth: 1,
            borderColor: colors.glassBorderOnGlass,
            ...shadows.card,
          },
        ]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: radii.chip,
              backgroundColor: 'rgba(255,255,255,0.22)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {icon}
          </View>
        </View>
        <Text style={[typography.title, { color: '#FFFFFF', marginTop: spacing.sm, lineHeight: 28 }]} numberOfLines={2}>
          {title}
        </Text>
        <Text
          style={[
            typography.body,
            { color: 'rgba(255,255,255,0.88)', marginTop: spacing.xs },
          ]}
          numberOfLines={2}
        >
          {sub}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.sm + 4 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              backgroundColor: colors.card,
              paddingHorizontal: spacing.md - 2,
              paddingVertical: spacing.sm + 4,
              borderRadius: radii.pill,
              borderWidth: 1,
              borderColor: colors.glassBorderOnGlass,
            }}
          >
            <Text style={[typography.caption, { color: colors.primary, fontWeight: '700' }]}>{cta}</Text>
            <ArrowRight size={16} weight="bold" color={colors.primary} />
          </View>
        </View>
      </LinearGradient>
    </PressableScale>
  );
}

function Category({
  tileBackground,
  icon,
  label,
  tab,
  cat,
  q,
  onPress,
}: {
  tileBackground: string;
  icon: React.ReactNode;
  label: string;
  tab?: 'wi' | 'iron' | 'dc';
  cat?: CatalogCategory;
  q?: string;
  onPress?: () => void;
}) {
  const { colors, typography, radii, shadows } = useTheme();
  const go =
    onPress ??
    (() => {
      const params: Record<string, string> = {};
      if (tab) params.tab = tab;
      if (cat) params.cat = cat;
      if (q) params.q = q;
      router.push(Object.keys(params).length ? ({ pathname: '/price-list', params } as const) : '/price-list');
    });

  return (
    <PressableScale onPress={go} style={{ width: 78, alignItems: 'center', gap: 8 }} haptic="light">
      <View
        style={{
          width: 68,
          height: 68,
          borderRadius: radii.chip + 6,
          backgroundColor: tileBackground,
          alignItems: 'center',
          justifyContent: 'center',
          ...shadows.sm,
        }}
      >
        {icon}
      </View>
      <Text
        style={[
          typography.caption,
          { fontWeight: '600', lineHeight: 16, color: colors.textPrimary, textAlign: 'center' },
        ]}
        numberOfLines={2}
      >
        {label}
      </Text>
    </PressableScale>
  );
}

function FreqItem({
  name,
  price,
  rating,
  eta,
  timesOrdered,
  onAdd,
}: {
  name: string;
  price: string;
  rating: number;
  eta: string;
  timesOrdered?: number;
  onAdd: () => void;
}) {
  const { colors, typography, shadows, radii, spacing } = useTheme();
  const { t } = useTranslation();
  const detail =
    timesOrdered != null && timesOrdered > 1
      ? t('home.frequentTimesOrdered', { count: timesOrdered })
      : eta;
  return (
    <View
      style={[
        {
          width: 176,
          backgroundColor: colors.card,
          borderRadius: radii.squircleCard,
          borderWidth: 1,
          borderColor: colors.glassBorderOnGlass,
          padding: spacing.cardPadding,
          gap: spacing.sm,
          ...shadows.card,
        },
      ]}
    >
      <View
        style={{
          height: 88,
          borderRadius: radii.chip + 2,
          backgroundColor: colors.accentMuted,
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
        }}
      >
        <ShirtFolded size={40} weight="regular" color={colors.textSecondary} />
        <PressableScale
          onPress={onAdd}
          haptic="medium"
          style={{
            position: 'absolute',
            right: 8,
            bottom: 8,
            width: 36,
            height: 36,
            borderRadius: radii.pill,
            backgroundColor: colors.primary,
            alignItems: 'center',
            justifyContent: 'center',
            ...shadows.sm,
          }}
        >
          <Text style={{ fontSize: 18, fontWeight: '800', color: '#fff', marginTop: -1 }}>+</Text>
        </PressableScale>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Star size={12} weight="fill" color={colors.accent} />
        <Text style={[typography.caption, { fontWeight: '600', color: colors.textPrimary }]}>{rating}</Text>
        <Text style={[typography.caption, { color: colors.textSecondary }]}>· {detail}</Text>
      </View>
      <Text style={[typography.body, { fontWeight: '600', color: colors.textPrimary }]} numberOfLines={1}>
        {name}
      </Text>
      <Text style={[typography.caption, { color: colors.textSecondary, fontWeight: '600' }]}>
        {t('home.fromPrice', { price })}
      </Text>
    </View>
  );
}

function PartnerCard({
  name,
  tag,
  rating,
  eta,
  distance,
  note,
  tagColor,
}: {
  name: string;
  tag: string;
  rating: number;
  eta: string;
  distance: string;
  note: string;
  tagColor: string;
}) {
  const { colors, typography, shadows, radii, spacing } = useTheme();
  return (
    <PressableScale
      onPress={() => router.push('/(tabs)/cart' as any)}
      haptic="light"
      style={[
        {
          backgroundColor: colors.card,
          borderRadius: radii.squircleCard,
          borderWidth: 1,
          borderColor: colors.glassBorderOnGlass,
          overflow: 'hidden',
          ...shadows.card,
        },
      ]}
    >
      <View
        style={{
          height: 112,
          backgroundColor: colors.surface,
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
        }}
      >
        <ShirtFolded size={42} weight="duotone" color={colors.textTertiary} />
        <View
          style={{
            position: 'absolute',
            top: spacing.sm + 2,
            left: spacing.sm + 2,
            backgroundColor: tagColor,
            paddingHorizontal: spacing.sm + 2,
            paddingVertical: spacing.xs + 2,
            borderRadius: radii.pill,
          }}
        >
          <Text style={[typography.label, { color: '#fff', textTransform: 'uppercase' }]}>{tag}</Text>
        </View>
      </View>
      <View style={{ padding: spacing.cardPadding, gap: spacing.xs + 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Text style={[typography.body, { flex: 1, fontWeight: '600', color: colors.textPrimary }]} numberOfLines={1}>
            {name}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Star size={14} weight="fill" color={colors.accent} />
            <Text style={[typography.caption, { fontWeight: '700', color: colors.textSecondary }]}>{rating}</Text>
          </View>
        </View>
        <Text style={[typography.caption, { color: colors.textSecondary }]} numberOfLines={2}>
          {note}
        </Text>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            marginTop: 2,
            paddingTop: spacing.sm,
            borderTopWidth: 1,
            borderTopColor: colors.borderLight,
          }}
        >
          <Clock size={18} weight="regular" color={colors.textSecondary} />
          <Text style={[typography.caption, { fontWeight: '600', color: colors.textPrimary }]}>{eta}</Text>
          <View style={{ width: 3, height: 3, borderRadius: 1.5, backgroundColor: colors.textTertiary }} />
          <Text style={[typography.caption, { color: colors.textSecondary }]}>{distance}</Text>
        </View>
      </View>
    </PressableScale>
  );
}
