import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  ArrowsClockwise,
  Bell,
  CaretRight,
  ChatCircleDots,
  CheckCircle,
  ClockCountdown,
  CreditCard,
  CaretLeft,
  Drop,
  MagnifyingGlass,
  Package,
  Receipt,
  ShoppingBag,
  TShirt,
  X,
} from 'phosphor-react-native';

import { useTheme } from '@/context/ThemeContext';
import { useOrdersState, useShoppingActions } from '@/context/ShoppingContext';
import { useNotifications } from '@/context/NotificationsContext';
import { hapticLight, hapticSuccess } from '@/lib/haptics';
import { PressableScale } from '@/components/ui/PressableScale';
import { hasFirebaseConfig } from '@/services/firebase';
import { useIsRTL } from '@/hooks/useIsRTL';
import { useStaggerEnterStyle } from '@/lib/useStaggerEnterStyle';

type TabKey = 'all' | 'active' | 'delivered';

type DemoStatus =
  | 'awaiting_payment'
  | 'pending'
  | 'pickup'
  | 'cleaning'
  | 'ready'
  | 'delivered'
  | 'cancelled';

type DemoOrder = {
  id: string;
  code: string;
  items: number;
  itemPreview: string;
  total: number;
  date: string;
  status: DemoStatus;
  eta?: string;
};

const DEMO: DemoOrder[] = [
  {
    id: '1',
    code: 'LP45892',
    items: 3,
    itemPreview: 'Premium Thobe · Abaya × 2',
    total: 59,
    date: 'Today, 7:30 PM',
    status: 'cleaning',
    eta: 'Ready tomorrow 11 AM',
  },
  {
    id: '2',
    code: 'LP45891',
    items: 2,
    itemPreview: 'Bedding Set · Pillow covers',
    total: 45,
    date: 'Today, 5:10 PM',
    status: 'pickup',
    eta: 'Driver arriving in 12 min',
  },
  {
    id: '3',
    code: 'LP45890',
    items: 4,
    itemPreview: 'Office shirts × 4',
    total: 36,
    date: 'Yesterday, 9:20 AM',
    status: 'delivered',
  },
  {
    id: '4',
    code: 'LP45889',
    items: 1,
    itemPreview: 'Wool coat — dry clean',
    total: 35,
    date: '23 Apr, 2:00 PM',
    status: 'delivered',
  },
];

export default function OrdersScreen() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { orders: realOrders } = useOrdersState();
  const { refreshOrdersSubscription, retryOutboxSync } = useShoppingActions();
  const { unread } = useNotifications();
  const tabs = useMemo(
    () =>
      [
        { key: 'all' as const, label: t('orders.filterAll') },
        { key: 'active' as const, label: t('orders.tabActive') },
        { key: 'delivered' as const, label: t('orders.tabCompleted') },
      ] as const,
    [t, i18n.language],
  );
  const [active, setActive] = useState<TabKey>('all');
  const [q, setQ] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void hapticLight();
    if (hasFirebaseConfig()) {
      refreshOrdersSubscription();
      void retryOutboxSync({ silent: true });
    }
    setTimeout(() => {
      setRefreshing(false);
      void hapticSuccess();
    }, 420);
  }, [refreshOrdersSubscription, retryOutboxSync]);

  const orders = useMemo<DemoOrder[]>(() => {
    if (realOrders.length > 0) {
      const locale = i18n.language === 'ar' ? 'ar-SA' : undefined;
      return realOrders.map((o) => {
        const status: DemoStatus =
          o.status === 'awaiting_payment'
            ? 'awaiting_payment'
            : o.status === 'delivered'
              ? 'delivered'
              : o.status === 'cancelled'
                ? 'cancelled'
                : o.status === 'processing'
                  ? 'cleaning'
                  : o.status === 'ready'
                    ? 'ready'
                    : 'pending';
        const itemCount = o.lines.reduce((n, l) => n + l.quantity, 0);
        const preview = o.lines
          .slice(0, 2)
          .map((l) => `${l.titleText}${l.quantity > 1 ? ` × ${l.quantity}` : ''}`)
          .join(' · ');
        const eta =
          status === 'delivered' || status === 'cancelled'
            ? undefined
            : status === 'awaiting_payment'
              ? t('orders.etaAwaitingPayment')
              : status === 'pending'
                ? o.etaMinutes != null
                  ? t('orders.etaDriverArriving', { minutes: o.etaMinutes })
                  : o.driverUid
                    ? t('orders.etaDriverOnWay')
                    : t('orders.etaLookingDriver')
                : status === 'cleaning'
                  ? t('orders.etaCleaning')
                  : status === 'ready'
                    ? t('orders.etaOutDelivery')
                    : undefined;
        return {
          id: o.id,
          code: o.id.slice(-5).toUpperCase(),
          items: itemCount,
          itemPreview: preview || t('orders.orderPreviewFallback'),
          total: o.total,
          date: new Date(o.createdAt).toLocaleString(locale),
          status,
          eta,
        };
      });
    }
    return DEMO;
  }, [realOrders, t, i18n.language]);

  const isClosed = (s: DemoStatus) => s === 'delivered' || s === 'cancelled';
  const filtered = orders.filter((o) => {
    const okTab =
      active === 'all'
        ? true
        : active === 'delivered'
          ? isClosed(o.status)
          : !isClosed(o.status);
    const okQ =
      !q ||
      o.code.includes(q.toUpperCase()) ||
      o.itemPreview.toLowerCase().includes(q.toLowerCase());
    return okTab && okQ;
  });

  const counts = useMemo(
    () => ({
      all: orders.length,
      active: orders.filter((o) => !isClosed(o.status)).length,
      delivered: orders.filter((o) => isClosed(o.status)).length,
    }),
    [orders],
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      {/* Header */}
      <View
        style={{
          paddingTop: insets.top + 8,
          paddingBottom: 14,
          paddingHorizontal: 18,
          backgroundColor: '#fff',
          borderBottomLeftRadius: 28,
          borderBottomRightRadius: 28,
          shadowColor: '#240454',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.04,
          shadowRadius: 14,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 26, fontWeight: '800', color: '#1D1D1F', letterSpacing: -0.6 }}>
              {t('orders.title')}
            </Text>
            <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 1 }}>
              {counts.active > 0
                ? t('orders.subtitleActive', { active: counts.active, completed: counts.delivered })
                : t('orders.subtitleCompletedOnly', { completed: counts.delivered })}
            </Text>
          </View>
          <PressableScale
            onPress={() => {
              void hapticLight();
              router.push('/notifications');
            }}
            scaleTo={0.92}
            accessibilityRole="button"
            accessibilityLabel={t('orders.notificationsA11y')}
            style={{
              width: 42,
              height: 42,
              borderRadius: 14,
              backgroundColor: '#F5F1FC',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Bell size={18} weight="regular" color={colors.primary} />
            {unread > 0 ? (
              <View
                style={{
                  position: 'absolute',
                  top: 6,
                  right: 6,
                  width: 10,
                  height: 10,
                  borderRadius: 5,
                  backgroundColor: '#FF3B30',
                  borderWidth: 2,
                  borderColor: '#fff',
                }}
              />
            ) : null}
          </PressableScale>
        </View>

        {/* Search */}
        <View
          style={{
            marginTop: 14,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            paddingHorizontal: 14,
            height: 46,
            borderRadius: 16,
            backgroundColor: '#F8F7FB',
          }}
        >
          <MagnifyingGlass size={18} weight="bold" color="#9CA3AF" />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={t('orders.searchPlaceholder')}
            placeholderTextColor="#9CA3AF"
            returnKeyType="search"
            accessibilityLabel={t('orders.searchA11y')}
            clearButtonMode="never"
            style={{
              flex: 1,
              fontSize: 14,
              color: '#1D1D1F',
              fontWeight: '600',
              letterSpacing: 0,
            }}
          />
          {q ? (
            <Pressable
              onPress={() => setQ('')}
              accessibilityRole="button"
              accessibilityLabel={t('orders.clearSearchA11y')}
            >
              <X size={16} weight="bold" color="#9CA3AF" />
            </Pressable>
          ) : null}
        </View>

        {/* Tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, marginTop: 14 }}
        >
          {tabs.map((tab) => {
            const isActive = active === tab.key;
            const count = counts[tab.key];
            return (
              <PressableScale
                key={tab.key}
                onPress={() => setActive(tab.key)}
                scaleTo={0.96}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  borderRadius: 14,
                  backgroundColor: isActive ? colors.primary : '#F8F7FB',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '800',
                    color: isActive ? '#fff' : '#1D1D1F',
                  }}
                >
                  {tab.label}
                </Text>
                <View
                  style={{
                    minWidth: 22,
                    height: 18,
                    paddingHorizontal: 6,
                    borderRadius: 9,
                    backgroundColor: isActive ? 'rgba(255,255,255,0.25)' : '#fff',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: '800',
                      color: isActive ? '#fff' : '#1D1D1F',
                    }}
                  >
                    {count}
                  </Text>
                </View>
              </PressableScale>
            );
          })}
        </ScrollView>
      </View>

      {/* List */}
      <FlatList
        data={filtered}
        keyExtractor={(o) => o.id}
        contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 16, paddingBottom: 220 }}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        renderItem={({ item, index }) => <OrderCard o={item} index={index} />}
        ListEmptyComponent={<EmptyOrders status={active} />}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
      />
    </View>
  );
}

/* -------- Order Card -------- */

const STATUS_VISUAL: Record<
  DemoStatus,
  { bg: string; fg: string; icon: React.ReactNode; live?: boolean }
> = {
  awaiting_payment: {
    bg: '#FFFBEB',
    fg: '#D97706',
    icon: <CreditCard size={12} weight="fill" color="#D97706" />,
    live: true,
  },
  pending: { bg: '#F3F4F6', fg: '#6B7280', icon: <ClockCountdown size={12} weight="fill" color="#6B7280" /> },
  pickup: { bg: '#FFF4E5', fg: '#FF9500', icon: <Package size={12} weight="fill" color="#FF9500" />, live: true },
  cleaning: { bg: '#EDE6F9', fg: '#240454', icon: <Drop size={12} weight="fill" color="#240454" />, live: true },
  ready: { bg: '#DBEAFE', fg: '#1D4ED8', icon: <ShoppingBag size={12} weight="fill" color="#1D4ED8" /> },
  delivered: { bg: '#E7F8EE', fg: '#059669', icon: <CheckCircle size={12} weight="fill" color="#059669" /> },
  cancelled: { bg: '#FEE2E2', fg: '#DC2626', icon: <X size={12} weight="bold" color="#DC2626" /> },
};

const BADGE_KEY: Record<DemoStatus, string> = {
  awaiting_payment: 'orders.badgeAwaitingPayment',
  pending: 'orders.badgePending',
  pickup: 'orders.badgePickup',
  cleaning: 'orders.badgeCleaning',
  ready: 'orders.badgeReady',
  delivered: 'orders.badgeDelivered',
  cancelled: 'orders.badgeCancelled',
};

function OrderCard({ o, index }: { o: DemoOrder; index: number }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const isRTL = useIsRTL();
  const enterStyle = useStaggerEnterStyle(index);
  const meta = STATUS_VISUAL[o.status];
  const badgeLabel = t(BADGE_KEY[o.status]);
  const isActive = o.status !== 'delivered' && o.status !== 'cancelled';
  const showChatInFooter = isActive && o.eta && o.status !== 'awaiting_payment';
  const isCancelled = o.status === 'cancelled';

  return (
    <Animated.View style={enterStyle}>
      <PressableScale
        onPress={() =>
          router.push(
            isActive
              ? { pathname: '/tracking', params: { orderId: o.id } }
              : { pathname: '/order-detail', params: { orderId: o.id } },
          )
        }
        scaleTo={0.99}
        style={{
          backgroundColor: '#fff',
          borderRadius: 22,
          padding: 16,
          gap: 12,
          borderWidth: 1,
          borderColor: 'rgba(0,0,0,0.05)',
        }}
      >
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: 16,
            backgroundColor: '#F5F1FC',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <TShirt size={24} weight="fill" color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F' }}>#{o.code}</Text>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                backgroundColor: meta.bg,
                paddingHorizontal: 8,
                paddingVertical: 3,
                borderRadius: 8,
              }}
            >
              {meta.icon}
              <Text style={{ fontSize: 10, color: meta.fg, fontWeight: '800' }}>{badgeLabel}</Text>
              {meta.live ? <LiveDot color={meta.fg} /> : null}
            </View>
          </View>
          <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 4 }} numberOfLines={1}>
            {o.itemPreview}
          </Text>
          <Text style={{ fontSize: 11, color: '#9CA3AF', marginTop: 3 }}>
            {o.items} {o.items === 1 ? t('orders.itemSingular') : t('orders.itemPlural')} · {o.date}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ fontSize: 16, fontWeight: '900', color: '#1D1D1F', letterSpacing: -0.3 }}>
            {o.total}
          </Text>
          <Text style={{ fontSize: 10, color: '#6B7280', fontWeight: '700' }}>SAR</Text>
        </View>
      </View>

      {isActive && o.eta ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            paddingTop: 12,
            borderTopWidth: 1,
            borderTopColor: 'rgba(0,0,0,0.04)',
          }}
        >
          {o.status === 'awaiting_payment' ? (
            <CreditCard size={14} weight="fill" color="#D97706" />
          ) : (
            <ClockCountdown size={14} weight="fill" color={colors.primary} />
          )}
          <Text style={{ flex: 1, fontSize: 12, color: '#1D1D1F', fontWeight: '700' }} numberOfLines={2}>
            {o.eta}
          </Text>
          {showChatInFooter ? (
            <PressableScale
              onPress={(e: any) => {
                e?.stopPropagation?.();
                router.push({ pathname: '/order-chat', params: { orderId: o.id } });
              }}
              scaleTo={0.94}
              style={{
                width: 30,
                height: 30,
                borderRadius: 10,
                backgroundColor: '#F5F1FC',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ChatCircleDots size={14} weight="fill" color={colors.primary} />
            </PressableScale>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text style={{ fontSize: 11, color: colors.primary, fontWeight: '800' }}>{t('orders.track')}</Text>
            {isRTL ? (
              <CaretLeft size={12} weight="bold" color={colors.primary} />
            ) : (
              <CaretRight size={12} weight="bold" color={colors.primary} />
            )}
          </View>
        </View>
      ) : isCancelled ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            paddingTop: 12,
            borderTopWidth: 1,
            borderTopColor: 'rgba(0,0,0,0.04)',
          }}
        >
          <Text style={{ flex: 1, fontSize: 11, color: '#6B7280', fontWeight: '700' }} numberOfLines={1}>
            {t('orders.cancelledFooter')}
          </Text>
          <PressableScale
            onPress={() => router.push({ pathname: '/order-detail', params: { orderId: o.id, action: 'reorder' } })}
            scaleTo={0.96}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderRadius: 12,
              backgroundColor: '#F5F1FC',
            }}
          >
            <ArrowsClockwise size={12} weight="bold" color={colors.primary} />
            <Text style={{ fontSize: 11, color: colors.primary, fontWeight: '800' }}>{t('orders.reorder')}</Text>
          </PressableScale>
        </View>
      ) : o.status === 'delivered' ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            paddingTop: 12,
            borderTopWidth: 1,
            borderTopColor: 'rgba(0,0,0,0.04)',
          }}
        >
          <PressableScale
            onPress={() => router.push({ pathname: '/order-detail', params: { orderId: o.id, action: 'reorder' } })}
            scaleTo={0.96}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderRadius: 12,
              backgroundColor: '#F5F1FC',
            }}
          >
            <ArrowsClockwise size={12} weight="bold" color={colors.primary} />
            <Text style={{ fontSize: 11, color: colors.primary, fontWeight: '800' }}>{t('orders.reorder')}</Text>
          </PressableScale>
          <View style={{ flex: 1 }} />
          <PressableScale
            scaleTo={0.96}
            onPress={() => router.push({ pathname: '/order-detail', params: { orderId: o.id } })}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderRadius: 12,
              backgroundColor: '#F8F7FB',
            }}
          >
            <Receipt size={12} weight="bold" color="#1D1D1F" />
            <Text style={{ fontSize: 11, color: '#1D1D1F', fontWeight: '800' }}>{t('orders.receipt')}</Text>
          </PressableScale>
        </View>
      ) : null}
    </PressableScale>
    </Animated.View>
  );
}

function LiveDot({ color }: { color: string }) {
  const opacity = useSharedValue(1);
  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.25, { duration: 700, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 700, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
    return () => {
      cancelAnimation(opacity);
      opacity.value = 1;
    };
  }, [opacity]);
  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));
  return (
    <Animated.View
      style={[
        {
          width: 6,
          height: 6,
          borderRadius: 3,
          backgroundColor: color,
          marginLeft: 2,
        },
        style,
      ]}
    />
  );
}

/* -------- Empty -------- */

function EmptyOrders({ status }: { status: TabKey }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 40, paddingHorizontal: 24 }}>
      <LinearGradient
        colors={['#F5F1FC', '#FFFFFF']}
        style={{
          width: 120,
          height: 120,
          borderRadius: 36,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 18,
          borderWidth: 1,
          borderColor: 'rgba(36,4,84,0.08)',
        }}
      >
        <ShoppingBag size={56} weight="duotone" color={colors.primary} />
      </LinearGradient>
      <Text style={{ fontSize: 17, fontWeight: '800', color: '#1D1D1F' }}>
        {status === 'delivered' ? t('orders.emptyNoCompleted') : t('orders.emptyNoOrders')}
      </Text>
      <Text style={{ fontSize: 13, color: '#6B7280', marginTop: 6, textAlign: 'center', lineHeight: 18 }}>
        {t('orders.emptyHint')}
      </Text>
      <PressableScale
        onPress={() => router.push('/(tabs)')}
        scaleTo={0.97}
        style={{ marginTop: 18, borderRadius: 16, overflow: 'hidden' }}
      >
        <LinearGradient
          colors={[colors.gradientFrom, colors.gradientTo]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ paddingHorizontal: 20, paddingVertical: 13, flexDirection: 'row', alignItems: 'center', gap: 8 }}
        >
          <Text style={{ color: '#fff', fontSize: 14, fontWeight: '800' }}>{t('orders.browseServices')}</Text>
          <CaretRight size={14} weight="bold" color="#fff" />
        </LinearGradient>
      </PressableScale>
    </View>
  );
}
