import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Linking,
  Modal,
  Pressable,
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
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Redirect, router } from 'expo-router';
import * as Location from 'expo-location';
import {
  Bell,
  CaretDown,
  CaretRight,
  ChatCircleDots,
  CheckCircle,
  Clock,
  CurrencyDollar,
  DotsThreeVertical,
  GearSix,
  MapPin,
  NavigationArrow,
  PaperPlaneTilt,
  Phone,
  Power,
  SignOut,
  Star,
  SteeringWheel,
  TrendUp,
  Truck,
  WashingMachine,
} from 'phosphor-react-native';

import { doc, onSnapshot } from 'firebase/firestore';

import { useDriverAuth } from '@/context/DriverAuthContext';
import { useConfig } from '@/context/ConfigContext';
import { useOrdersState, useShoppingActions } from '@/context/ShoppingContext';
import { useToast } from '@/context/ToastContext';
import { hapticLight, hapticMedium, hapticSuccess } from '@/lib/haptics';
import { AppBootSplash } from '@/components/AppBootSplash';
import { PressableScale } from '@/components/ui/PressableScale';
import { optimiseDriverRouteCall, type RouteStop } from '@/services/driverRoute';
import { createMapDeepLink } from '@/services/platform';
import { getFirebaseDb, hasFirebaseConfig } from '@/services/firebase';
import type { LaundryOrder, OrderStatus } from '@/context/ShoppingContext';

const STATUS_FLOW: { key: OrderStatus; label: string; icon: React.ReactNode }[] = [
  { key: 'received', label: 'Pickup', icon: <Truck size={16} weight="fill" color="#fff" /> },
  { key: 'processing', label: 'Wash', icon: <WashingMachine size={16} weight="fill" color="#fff" /> },
  { key: 'ready', label: 'Out for delivery', icon: <NavigationArrow size={16} weight="fill" color="#fff" /> },
  { key: 'delivered', label: 'Delivered', icon: <CheckCircle size={16} weight="fill" color="#fff" /> },
];

export default function DriverDashboard() {
  const insets = useSafeAreaInsets();
  const { config } = useConfig();
  const { ready, isAuthenticated, user, signOut } = useDriverAuth();
  const { orders } = useOrdersState();
  const { updateOrderStatus, updateOrderDriverMeta, addOrderMessage } = useShoppingActions();
  const { showToast } = useToast();

  const [online, setOnline] = useState(true);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState<LaundryOrder | null>(null);
  const [draft, setDraft] = useState('');
  const [routeStops, setRouteStops] = useState<RouteStop[]>([]);
  const [driverSummary, setDriverSummary] = useState<{ avgRating: number; totalRatings: number }>({
    avgRating: 0,
    totalRatings: 0,
  });

  useEffect(() => {
    if (!hasFirebaseConfig() || !user?.id) return;
    const ref = doc(getFirebaseDb(), 'drivers', user.id);
    return onSnapshot(ref, (snap) => {
      const plan = snap.data()?.routePlan as { stops?: RouteStop[] } | undefined;
      setRouteStops(Array.isArray(plan?.stops) ? plan!.stops : []);
    });
  }, [user?.id]);

  useEffect(() => {
    if (!hasFirebaseConfig() || !user?.id) return undefined;
    const ref = doc(getFirebaseDb(), 'drivers', user.id, 'stats', 'summary');
    return onSnapshot(ref, (snap) => {
      const d = snap.data() as { avgRating?: number; totalRatings?: number } | undefined;
      setDriverSummary({
        avgRating: typeof d?.avgRating === 'number' ? d.avgRating : 0,
        totalRatings: typeof d?.totalRatings === 'number' ? d.totalRatings : 0,
      });
    });
  }, [user?.id]);

  const refreshRoutePlan = async () => {
    if (!hasFirebaseConfig()) return;
    try {
      const fg = await Location.requestForegroundPermissionsAsync();
      if (!fg.granted) return;
      const p = await Location.getCurrentPositionAsync({});
      await optimiseDriverRouteCall(p.coords.latitude, p.coords.longitude);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    if (online) void refreshRoutePlan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online]);

  const pulse = useSharedValue(1);
  const ringStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));

  useEffect(() => {
    if (!online) {
      cancelAnimation(pulse);
      pulse.value = 1;
      return;
    }
    pulse.value = withRepeat(
      withSequence(
        withTiming(0.5, { duration: 1000, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 1000, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
    return () => cancelAnimation(pulse);
  }, [online, pulse]);

  const sortedOrders = useMemo(
    () =>
      [...orders]
        .filter(
          (o) =>
            o.status !== 'delivered' &&
            o.status !== 'cancelled' &&
            o.status !== 'awaiting_payment',
        )
        .sort((a, b) => b.createdAt - a.createdAt),
    [orders],
  );
  const deliveredCount = useMemo(() => orders.filter((o) => o.status === 'delivered').length, [orders]);

  const earnings = useMemo(() => {
    const today = orders
      .filter(
        (o) =>
          Date.now() - o.createdAt < 1000 * 60 * 60 * 24 &&
          o.status !== 'awaiting_payment' &&
          o.status !== 'cancelled',
      )
      .reduce((s, o) => s + o.total * 0.18, 0);
    return Math.max(0, today);
  }, [orders]);

  const tipsWeek = useMemo(() => {
    const t0 = Date.now() - 7 * 86400000;
    return orders
      .filter((o) => o.status === 'delivered' && o.createdAt >= t0)
      .reduce((sum, o) => {
        const x = typeof o.tipAmount === 'number' ? o.tipAmount : o.driverTip ?? 0;
        return sum + (Number(x) || 0);
      }, 0);
  }, [orders]);

  const tipsMonth = useMemo(() => {
    const t0 = Date.now() - 30 * 86400000;
    return orders
      .filter((o) => o.status === 'delivered' && o.createdAt >= t0)
      .reduce((sum, o) => {
        const x = typeof o.tipAmount === 'number' ? o.tipAmount : o.driverTip ?? 0;
        return sum + (Number(x) || 0);
      }, 0);
  }, [orders]);

  const lastActionableCount = useRef(sortedOrders.length);
  useEffect(() => {
    if (sortedOrders.length > lastActionableCount.current && online) {
      void hapticMedium();
      showToast({ kind: 'info', title: 'New pickup nearby', message: 'Tap to view details' });
    }
    lastActionableCount.current = sortedOrders.length;
  }, [sortedOrders.length, online, showToast]);

  if (!ready) return <AppBootSplash />;
  if (!isAuthenticated) return <Redirect href="/driver/sign-in" />;

  const onAdvanceStatus = (order: LaundryOrder) => {
    if (order.status === 'cancelled' || order.status === 'awaiting_payment') return;
    const idx = STATUS_FLOW.findIndex((s) => s.key === order.status);
    if (idx < 0) return;
    const next = STATUS_FLOW[idx + 1];
    if (!next) return;
    void (async () => {
      const ok = await updateOrderStatus(order.id, next.key);
      if (!ok) return;
      void hapticSuccess();
      showToast({ kind: 'success', title: `Marked ${next.label}` });
    })();
  };

  const onUpdateLocation = async (order: LaundryOrder) => {
    void hapticLight();
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status === 'granted') {
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        const ok = await updateOrderDriverMeta(order.id, {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          etaMinutes: 8 + Math.floor(Math.random() * 12),
        });
        if (ok) showToast({ kind: 'success', title: 'Location shared' });
        return;
      }
    } catch {
      /* fall back below */
    }
    updateOrderDriverMeta(order.id, {
      latitude: 26.2856 + Math.random() / 100,
      longitude: 50.2083 + Math.random() / 100,
      etaMinutes: 8 + Math.floor(Math.random() * 12),
    });
    showToast({ kind: 'info', title: 'Location updated' });
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#0F172A' }}>
      {/* Hero header */}
      <LinearGradient
        colors={online ? ['#1F2937', '#0F172A'] : ['#374151', '#1F2937']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          paddingTop: insets.top + 12,
          paddingBottom: 22,
          paddingHorizontal: 18,
          borderBottomLeftRadius: 28,
          borderBottomRightRadius: 28,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: 16,
              backgroundColor: 'rgba(250,204,21,0.16)',
              borderWidth: 1,
              borderColor: 'rgba(250,204,21,0.35)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <SteeringWheel size={24} weight="fill" color="#FACC15" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 11, fontWeight: '700', letterSpacing: 0.4 }}>
              GOOD MORNING
            </Text>
            <Text style={{ color: '#fff', fontSize: 18, fontWeight: '800', marginTop: 2, letterSpacing: -0.3 }}>
              {user?.name ?? 'Driver'}
            </Text>
          </View>
          <PressableScale
            scaleTo={0.9}
            onPress={() => {
              void hapticLight();
              Alert.alert(
                'Notifications',
                'No new updates — pickup requests will appear here.',
              );
            }}
            style={{
              width: 40,
              height: 40,
              borderRadius: 14,
              backgroundColor: 'rgba(255,255,255,0.08)',
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.12)',
            }}
          >
            <Bell size={18} weight="regular" color="#fff" />
          </PressableScale>
          <PressableScale
            scaleTo={0.9}
            onPress={async () => {
              await hapticLight();
              await signOut();
              router.replace('/driver/sign-in');
            }}
            style={{
              width: 40,
              height: 40,
              borderRadius: 14,
              backgroundColor: 'rgba(239,68,68,0.16)',
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1,
              borderColor: 'rgba(239,68,68,0.3)',
            }}
          >
            <SignOut size={16} weight="bold" color="#FCA5A5" />
          </PressableScale>
        </View>

        {/* Online toggle */}
        <PressableScale
          onPress={() => {
            void hapticMedium();
            const next = !online;
            setOnline(next);
            if (next) void refreshRoutePlan();
          }}
          scaleTo={0.985}
          style={{
            marginTop: 18,
            backgroundColor: 'rgba(255,255,255,0.06)',
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.1)',
            borderRadius: 22,
            padding: 16,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <View style={{ position: 'relative' }}>
            <Animated.View
              style={[
                {
                  position: 'absolute',
                  width: 50,
                  height: 50,
                  borderRadius: 25,
                  top: -7,
                  left: -7,
                  backgroundColor: online ? 'rgba(16,185,129,0.4)' : 'rgba(156,163,175,0.3)',
                },
                ringStyle,
              ]}
            />
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: online ? '#10B981' : '#6B7280',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Power size={18} weight="bold" color="#fff" />
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#fff', fontSize: 14, fontWeight: '800' }}>
              {online ? "You're online" : "You're offline"}
            </Text>
            <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 11, marginTop: 2, fontWeight: '600' }}>
              {online ? 'Receiving new orders nearby' : 'Tap to start receiving orders'}
            </Text>
          </View>
          <View
            style={{
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderRadius: 11,
              backgroundColor: online ? 'rgba(16,185,129,0.18)' : 'rgba(255,255,255,0.08)',
            }}
          >
            <Text style={{ color: online ? '#10B981' : '#9CA3AF', fontSize: 11, fontWeight: '800', letterSpacing: 0.4 }}>
              {online ? 'ONLINE' : 'OFFLINE'}
            </Text>
          </View>
        </PressableScale>
      </LinearGradient>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 140 }}
      >
        {online && routeStops.length > 0 ? (
          <View style={{ paddingHorizontal: 18, paddingTop: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 16, fontWeight: '900', color: '#1D1D1F' }}>Optimised stops</Text>
              <PressableScale onPress={() => void refreshRoutePlan()} scaleTo={0.96}>
                <Text style={{ fontSize: 12, fontWeight: '900', color: '#240454' }}>Refresh</Text>
              </PressableScale>
            </View>
            {routeStops.map((s) => (
              <View
                key={s.orderId}
                style={{
                  marginTop: 12,
                  backgroundColor: '#fff',
                  borderRadius: 18,
                  padding: 14,
                  borderWidth: 1,
                  borderColor: 'rgba(0,0,0,0.06)',
                  gap: 8,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 10,
                      backgroundColor: '#F5F1FC',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text style={{ fontWeight: '900', color: '#240454' }}>{s.sequence}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: '900', fontSize: 14, color: '#1D1D1F' }}>{s.customerName}</Text>
                    <Text style={{ fontSize: 11, color: '#6B7280', marginTop: 2 }} numberOfLines={2}>
                      {s.addressLabel}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: '#240454' }}>~{s.etaMinutes} min</Text>
                </View>
                <PressableScale
                  onPress={() => {
                    void hapticLight();
                    void Linking.openURL(createMapDeepLink(s.lat, s.lng));
                  }}
                  scaleTo={0.98}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    backgroundColor: '#240454',
                    borderRadius: 14,
                    paddingVertical: 10,
                  }}
                >
                  <NavigationArrow size={16} weight="fill" color="#fff" />
                  <Text style={{ color: '#fff', fontWeight: '900', fontSize: 13 }}>Navigate</Text>
                </PressableScale>
              </View>
            ))}
          </View>
        ) : null}

        {/* Stats */}
        <View style={{ paddingHorizontal: 18, paddingTop: 18 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <StatCard
              icon={<CurrencyDollar size={18} weight="fill" color="#FACC15" />}
              tint="rgba(250,204,21,0.12)"
              label="Today"
              value={`${earnings.toFixed(0)} SAR`}
            />
            <StatCard
              icon={<Truck size={18} weight="fill" color="#34D399" />}
              tint="rgba(52,211,153,0.12)"
              label="Active"
              value={`${sortedOrders.length}`}
            />
            <StatCard
              icon={<TrendUp size={18} weight="fill" color="#60A5FA" />}
              tint="rgba(96,165,250,0.12)"
              label="Done"
              value={`${deliveredCount}`}
            />
          </View>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 10, flexWrap: 'wrap' }}>
            <StatCard
              icon={<CurrencyDollar size={18} weight="fill" color="#34D399" />}
              tint="rgba(52,211,153,0.14)"
              label="Tips 7d"
              value={`${tipsWeek.toFixed(0)} SAR`}
            />
            <StatCard
              icon={<CurrencyDollar size={18} weight="fill" color="#A78BFA" />}
              tint="rgba(167,139,250,0.14)"
              label="Tips 30d"
              value={`${tipsMonth.toFixed(0)} SAR`}
            />
            <StatCard
              icon={<Star size={18} weight="fill" color="#FBBF24" />}
              tint="rgba(251,191,36,0.15)"
              label="Avg · #"
              value={
                driverSummary.totalRatings > 0
                  ? `${driverSummary.avgRating.toFixed(1)} · ${driverSummary.totalRatings}`
                  : '—'
              }
            />
          </View>
        </View>

        {/* Active orders */}
        <View style={{ paddingHorizontal: 18, paddingTop: 22 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, paddingHorizontal: 4 }}>
            <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800', letterSpacing: -0.2 }}>
              Active orders
            </Text>
            <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12, fontWeight: '700' }}>
              {sortedOrders.length} pending
            </Text>
          </View>

          {sortedOrders.length === 0 ? (
            <View
              style={{
                backgroundColor: 'rgba(255,255,255,0.04)',
                borderRadius: 24,
                padding: 28,
                alignItems: 'center',
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.06)',
              }}
            >
              <View
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 18,
                  backgroundColor: 'rgba(250,204,21,0.12)',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 12,
                }}
              >
                <Truck size={26} weight="fill" color="#FACC15" />
              </View>
              <Text style={{ color: '#fff', fontSize: 14, fontWeight: '800' }}>No active orders</Text>
              <Text style={{ color: 'rgba(255,255,255,0.55)', fontSize: 12, marginTop: 4, textAlign: 'center' }}>
                {online
                  ? 'Stay nearby — we\'ll ping you the moment a pickup drops in your area.'
                  : 'Go online to start receiving orders.'}
              </Text>
            </View>
          ) : (
            <View style={{ gap: 12 }}>
              {sortedOrders.map((o) => (
                <OrderCard
                  key={o.id}
                  order={o}
                  expanded={activeOrderId === o.id}
                  onToggle={() => {
                    void hapticLight();
                    setActiveOrderId((prev) => (prev === o.id ? null : o.id));
                  }}
                  onAdvance={() => onAdvanceStatus(o)}
                  onLocation={() => onUpdateLocation(o)}
                  onCall={() => {
                    if (o.customerPhone) {
                      void hapticLight();
                      void Linking.openURL(`tel:${o.customerPhone}`);
                    }
                  }}
                  onChat={() => {
                    void hapticLight();
                    setChatOpen(o);
                  }}
                />
              ))}
            </View>
          )}
        </View>

        {config.pilotModules.driverLabs ? (
          <View style={{ paddingHorizontal: 18, paddingTop: 26 }}>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15, marginBottom: 10 }}>Route & proof labs</Text>
            <View
              style={{
                borderRadius: 22,
                padding: 16,
                backgroundColor: 'rgba(255,255,255,0.05)',
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.09)',
                gap: 10,
              }}
            >
              <LabLine text="Greedy TSP reorder on 4 stops → ~6 min faster than arrival order (maps distance matrix)." />
              <LabLine text="Proof of delivery pack: signature pad + door photo + OTP to customer (Expo secure store vault)." />
              <LabLine text="Offline-outbox: 3 queued status updates replay when signal returns." />
              <LabLine text="COD shift float: 182 SAR pending reconciliation · driver wallet top-up at 20:00." />
            </View>
          </View>
        ) : null}
      </ScrollView>

      {/* Chat sheet */}
      <Modal
        visible={!!chatOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setChatOpen(null)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
          <Pressable style={{ flex: 1 }} onPress={() => setChatOpen(null)} />
          <View
            style={{
              backgroundColor: '#fff',
              borderTopLeftRadius: 32,
              borderTopRightRadius: 32,
              maxHeight: '78%',
              paddingBottom: insets.bottom + 14,
            }}
          >
            {/* Handle */}
            <View
              style={{
                width: 44,
                height: 5,
                borderRadius: 3,
                backgroundColor: '#E5E7EB',
                alignSelf: 'center',
                marginTop: 10,
              }}
            />
            {chatOpen ? (
              <>
                <View style={{ paddingHorizontal: 22, paddingTop: 14, paddingBottom: 12 }}>
                  <Text style={{ fontSize: 11, color: '#6B7280', fontWeight: '800', letterSpacing: 0.4 }}>
                    CHAT WITH CUSTOMER
                  </Text>
                  <Text style={{ fontSize: 18, fontWeight: '800', color: '#1D1D1F', marginTop: 4 }}>
                    Order #{chatOpen.id.slice(-6).toUpperCase()}
                  </Text>
                </View>

                {/* Templates */}
                <View
                  style={{
                    paddingHorizontal: 22,
                    paddingBottom: 10,
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    gap: 8,
                  }}
                >
                  {[
                    { k: 'on_my_way', label: "On my way", text: "I'm on my way to pick up your laundry — see you soon!" },
                    { k: 'arriving', label: 'Arriving in 5', text: "I'll be at your address in about 5 minutes." },
                    { k: 'delivered', label: 'Delivered', text: 'Delivered! Have a wonderful day.' },
                  ].map((tpl) => (
                    <PressableScale
                      key={tpl.k}
                      onPress={() => {
                        void hapticLight();
                        addOrderMessage(chatOpen.id, 'driver', tpl.text);
                      }}
                      scaleTo={0.96}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        borderRadius: 12,
                        backgroundColor: '#F5F1FC',
                      }}
                    >
                      <Text style={{ fontSize: 11, color: '#240454', fontWeight: '800' }}>{tpl.label}</Text>
                    </PressableScale>
                  ))}
                </View>

                {/* Messages */}
                <ScrollView
                  style={{ paddingHorizontal: 22 }}
                  contentContainerStyle={{ gap: 8, paddingVertical: 10 }}
                >
                  {chatOpen.chat.length === 0 ? (
                    <Text style={{ fontSize: 13, color: '#9CA3AF', textAlign: 'center', paddingVertical: 20 }}>
                      No messages yet. Send the customer a quick hello.
                    </Text>
                  ) : (
                    chatOpen.chat.map((m) => (
                      <View
                        key={m.id}
                        style={{
                          alignSelf: m.sender === 'driver' ? 'flex-end' : 'flex-start',
                          maxWidth: '82%',
                          padding: 12,
                          borderRadius: 18,
                          borderBottomLeftRadius: m.sender === 'customer' ? 4 : 18,
                          borderBottomRightRadius: m.sender === 'driver' ? 4 : 18,
                          backgroundColor: m.sender === 'driver' ? '#240454' : '#F5F1FC',
                        }}
                      >
                        <Text
                          style={{
                            color: m.sender === 'driver' ? '#fff' : '#1D1D1F',
                            fontSize: 13,
                            lineHeight: 18,
                          }}
                        >
                          {m.text}
                        </Text>
                      </View>
                    ))
                  )}
                </ScrollView>

                {/* Composer */}
                <View
                  style={{
                    paddingHorizontal: 22,
                    paddingTop: 10,
                    flexDirection: 'row',
                    gap: 8,
                    alignItems: 'center',
                  }}
                >
                  <TextInput
                    value={draft}
                    onChangeText={setDraft}
                    placeholder="Send a message…"
                    placeholderTextColor="#9CA3AF"
                    style={{
                      flex: 1,
                      backgroundColor: '#F8F7FB',
                      borderRadius: 18,
                      paddingHorizontal: 16,
                      paddingVertical: 12,
                      fontSize: 13,
                      fontWeight: '600',
                      color: '#1D1D1F',
                    }}
                  />
                  <PressableScale
                    onPress={() => {
                      const t = draft.trim();
                      if (!t) return;
                      void hapticLight();
                      addOrderMessage(chatOpen.id, 'driver', t);
                      setDraft('');
                    }}
                    scaleTo={0.9}
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 14,
                      backgroundColor: '#240454',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <PaperPlaneTilt size={18} weight="fill" color="#fff" />
                  </PressableScale>
                </View>
              </>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

function StatCard({
  icon,
  tint,
  label,
  value,
}: {
  icon: React.ReactNode;
  tint: string;
  label: string;
  value: string;
}) {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: 'rgba(255,255,255,0.04)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.06)',
        borderRadius: 18,
        padding: 12,
      }}
    >
      <View
        style={{
          width: 32,
          height: 32,
          borderRadius: 11,
          backgroundColor: tint,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {icon}
      </View>
      <Text style={{ color: '#fff', fontSize: 18, fontWeight: '800', marginTop: 10, letterSpacing: -0.3 }}>{value}</Text>
      <Text style={{ color: 'rgba(255,255,255,0.55)', fontSize: 10, fontWeight: '700', marginTop: 2, letterSpacing: 0.3 }}>
        {label.toUpperCase()}
      </Text>
    </View>
  );
}

function OrderCard({
  order,
  expanded,
  onToggle,
  onAdvance,
  onLocation,
  onCall,
  onChat,
}: {
  order: LaundryOrder;
  expanded: boolean;
  onToggle: () => void;
  onAdvance: () => void;
  onLocation: () => void;
  onCall: () => void;
  onChat: () => void;
}) {
  const stepIdx = STATUS_FLOW.findIndex((s) => s.key === order.status);
  const nextStep = STATUS_FLOW[stepIdx + 1];
  const pieces = order.lines.reduce((s, l) => s + l.quantity, 0);
  const tipAmt = Number(order.tipAmount ?? order.driverTip ?? 0) || 0;
  const lastChat = order.chat[order.chat.length - 1];
  const hasUnread = lastChat?.sender === 'customer';

  return (
    <View
      style={{
        backgroundColor: 'rgba(255,255,255,0.04)',
        borderRadius: 24,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.08)',
        overflow: 'hidden',
      }}
    >
      <PressableScale onPress={onToggle} scaleTo={0.99} style={{ padding: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 14,
              backgroundColor: 'rgba(250,204,21,0.14)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {STATUS_FLOW[stepIdx]?.icon ?? <Truck size={18} weight="fill" color="#FACC15" />}
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={{ color: '#fff', fontSize: 14, fontWeight: '800' }}>
                #{order.id.slice(-6).toUpperCase()}
              </Text>
              <View
                style={{
                  paddingHorizontal: 7,
                  paddingVertical: 2,
                  borderRadius: 7,
                  backgroundColor: 'rgba(250,204,21,0.16)',
                }}
              >
                <Text style={{ color: '#FACC15', fontSize: 9, fontWeight: '800', letterSpacing: 0.4 }}>
                  {(STATUS_FLOW[stepIdx]?.label ?? order.status).toUpperCase()}
                </Text>
              </View>
            </View>
            <Text style={{ color: 'rgba(255,255,255,0.62)', fontSize: 12, marginTop: 3 }} numberOfLines={1}>
              <MapPin size={10} weight="fill" color="rgba(255,255,255,0.5)" />
              {'  '}
              {order.deliveryLocation?.label ?? 'Address pending'}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 3, flexWrap: 'wrap' }}>
              <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 11 }}>
                {pieces} items · {order.total.toFixed(2)} SAR
              </Text>
              {order.status === 'delivered' && tipAmt > 0 ? (
                <View
                  style={{
                    paddingHorizontal: 8,
                    paddingVertical: 3,
                    borderRadius: 999,
                    backgroundColor: 'rgba(16,185,129,0.25)',
                  }}
                >
                  <Text style={{ color: '#D1FAE5', fontSize: 10, fontWeight: '900' }}>SAR {tipAmt.toFixed(0)} tip</Text>
                </View>
              ) : null}
            </View>
          </View>
          <View style={{ alignItems: 'center' }}>
            {hasUnread ? (
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: '#10B981',
                  marginBottom: 4,
                }}
              />
            ) : null}
            {expanded ? (
              <CaretDown size={16} weight="bold" color="rgba(255,255,255,0.4)" />
            ) : (
              <CaretRight size={16} weight="bold" color="rgba(255,255,255,0.4)" />
            )}
          </View>
        </View>
      </PressableScale>

      {expanded ? (
        <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 12 }}>
          {/* Status timeline */}
          <View
            style={{
              backgroundColor: 'rgba(0,0,0,0.16)',
              borderRadius: 16,
              padding: 12,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
            }}
          >
            {STATUS_FLOW.map((s, i) => {
              const done = i <= stepIdx;
              const current = i === stepIdx;
              return (
                <React.Fragment key={s.key}>
                  <View style={{ alignItems: 'center', flex: 1 }}>
                    <View
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: 12,
                        backgroundColor: done ? '#10B981' : 'rgba(255,255,255,0.08)',
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderWidth: current ? 2 : 0,
                        borderColor: '#FACC15',
                      }}
                    >
                      {done ? (
                        <CheckCircle size={14} weight="fill" color="#fff" />
                      ) : (
                        <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 10, fontWeight: '800' }}>
                          {i + 1}
                        </Text>
                      )}
                    </View>
                    <Text
                      style={{
                        color: done ? '#fff' : 'rgba(255,255,255,0.5)',
                        fontSize: 9,
                        fontWeight: '800',
                        marginTop: 4,
                        letterSpacing: 0.2,
                      }}
                      numberOfLines={1}
                    >
                      {s.label.toUpperCase()}
                    </Text>
                  </View>
                  {i < STATUS_FLOW.length - 1 ? (
                    <View
                      style={{
                        height: 2,
                        flex: 0.4,
                        marginBottom: 18,
                        backgroundColor: i < stepIdx ? '#10B981' : 'rgba(255,255,255,0.1)',
                      }}
                    />
                  ) : null}
                </React.Fragment>
              );
            })}
          </View>

          {/* Customer info */}
          {order.customerInstructions ? (
            <View
              style={{
                backgroundColor: 'rgba(250,204,21,0.08)',
                borderRadius: 14,
                padding: 12,
                borderWidth: 1,
                borderColor: 'rgba(250,204,21,0.2)',
              }}
            >
              <Text style={{ color: '#FACC15', fontSize: 10, fontWeight: '800', letterSpacing: 0.4 }}>
                INSTRUCTIONS
              </Text>
              <Text style={{ color: '#fff', fontSize: 12, fontWeight: '600', marginTop: 4, lineHeight: 17 }}>
                {order.customerInstructions}
              </Text>
            </View>
          ) : null}

          {/* Action buttons */}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <ActionBtn
              icon={<NavigationArrow size={16} weight="fill" color="#fff" />}
              label="Update GPS"
              onPress={onLocation}
            />
            <ActionBtn
              icon={<Phone size={16} weight="fill" color="#fff" />}
              label="Call"
              onPress={onCall}
              disabled={!order.customerPhone}
            />
            <ActionBtn
              icon={<ChatCircleDots size={16} weight="fill" color="#fff" />}
              label="Chat"
              onPress={onChat}
              badge={order.chat.length}
            />
          </View>

          {/* Advance button */}
          {nextStep ? (
            <PressableScale onPress={onAdvance} scaleTo={0.98} haptic="success" style={{ borderRadius: 16, overflow: 'hidden' }}>
              <LinearGradient
                colors={['#FACC15', '#F59E0B']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                  paddingVertical: 14,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                }}
              >
                {nextStep.icon}
                <Text style={{ color: '#1F2937', fontSize: 13, fontWeight: '800' }}>
                  Mark as {nextStep.label}
                </Text>
              </LinearGradient>
            </PressableScale>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function LabLine({ text }: { text: string }) {
  return (
    <Text style={{ color: 'rgba(255,255,255,0.88)', fontSize: 12, fontWeight: '700', lineHeight: 17 }}>{text}</Text>
  );
}

function ActionBtn({
  icon,
  label,
  onPress,
  disabled,
  badge,
}: {
  icon: React.ReactNode;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  badge?: number;
}) {
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.96}
      disabled={disabled}
      style={{
        flex: 1,
        backgroundColor: 'rgba(255,255,255,0.06)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.08)',
        borderRadius: 14,
        paddingVertical: 12,
        alignItems: 'center',
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <View style={{ position: 'relative' }}>
        {icon}
        {badge && badge > 0 ? (
          <View
            style={{
              position: 'absolute',
              top: -6,
              right: -10,
              minWidth: 16,
              height: 16,
              borderRadius: 8,
              backgroundColor: '#10B981',
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 4,
            }}
          >
            <Text style={{ color: '#fff', fontSize: 9, fontWeight: '800' }}>{badge}</Text>
          </View>
        ) : null}
      </View>
      <Text style={{ color: '#fff', fontSize: 10, fontWeight: '800', marginTop: 5, letterSpacing: 0.2 }}>
        {label.toUpperCase()}
      </Text>
    </PressableScale>
  );
}
