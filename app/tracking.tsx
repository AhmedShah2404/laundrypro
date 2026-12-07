import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  Share,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import {
  ArrowLeft,
  CaretRight,
  ChatCircleDots,
  Check,
  CheckCircle,
  ClockCountdown,
  Drop,
  House,
  ListBullets,
  MagnifyingGlass,
  MapPin,
  NavigationArrow,
  PaperPlaneTilt,
  Phone,
  Receipt,
  ShareNetwork,
  ShieldCheck,
  ShoppingBag,
  Star,
  TShirt,
  Wind,
  X,
} from 'phosphor-react-native';

import { useTheme } from '@/context/ThemeContext';
import { useOrdersState, useShoppingActions, type LaundryOrder } from '@/context/ShoppingContext';
import { useToast } from '@/context/ToastContext';
import { PressableScale } from '@/components/ui/PressableScale';
import { MapView, Marker, Polyline, Circle } from '@/components/maps/ExpoMap';
import { hapticMedium, hapticSuccess } from '@/lib/haptics';
import { getInitials, maskPhone, useDriverProfile } from '@/lib/driver';
import { dismissOrFallback, FALLBACK_ORDERS } from '@/lib/navigation';

type StepKey = 'placed' | 'confirmed' | 'onway' | 'cleaning' | 'delivered';
type Step = { key: StepKey; label: string; sub: string; time?: string; icon: React.ReactNode };

function statusToStepKey(status?: string): StepKey {
  switch (status) {
    case 'awaiting_payment':
      return 'placed';
    case 'received':
      return 'confirmed';
    case 'processing':
      return 'cleaning';
    case 'ready':
      return 'cleaning';
    case 'delivered':
      return 'delivered';
    default:
      return 'onway';
  }
}

function regionFor(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
) {
  const minLat = Math.min(a.latitude, b.latitude);
  const maxLat = Math.max(a.latitude, b.latitude);
  const minLng = Math.min(a.longitude, b.longitude);
  const maxLng = Math.max(a.longitude, b.longitude);
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max(0.012, (maxLat - minLat) * 2.6),
    longitudeDelta: Math.max(0.012, (maxLng - minLng) * 2.6),
  };
}

export default function TrackingScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ orderId?: string }>();
  const { orders } = useOrdersState();
  const { updateOrderStatus } = useShoppingActions();
  const { showToast } = useToast();

  const realOrder: LaundryOrder | undefined = useMemo(
    () => (params.orderId ? orders.find((o) => o.id === params.orderId) : undefined),
    [params.orderId, orders],
  );

  // No order? Send the user back to their list — don't fabricate a demo.
  useEffect(() => {
    if (params.orderId && orders.length > 0 && !realOrder) {
      router.replace('/(tabs)/orders');
    }
  }, [params.orderId, orders.length, realOrder]);

  const driverProfile = useDriverProfile(realOrder?.driverUid);
  const driverAssigned = Boolean(realOrder?.driverUid && driverProfile);
  const driverName = driverProfile?.name ?? 'Driver';
  const driverInitials = getInitials(driverProfile?.name);
  const driverPhone = driverProfile?.phone ?? null;
  const driverVehicle = driverProfile?.vehicle ?? null;
  const driverRating = driverProfile?.rating ?? null;
  const driverTrips = driverProfile?.trips ?? null;

  const placedTime = realOrder
    ? new Date(realOrder.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : '';

  const STEPS: Step[] = useMemo(() => {
    const placedSub =
      realOrder?.status === 'awaiting_payment'
        ? 'Securing your card payment — usually under a minute'
        : 'We received your order';
    return [
      {
        key: 'placed',
        label: 'Order placed',
        sub: placedSub,
        time: placedTime,
        icon: <Receipt size={16} weight="fill" color="#fff" />,
      },
      {
        key: 'confirmed',
        label: driverAssigned ? 'Driver assigned' : 'Looking for a driver',
        sub: driverAssigned
          ? `${driverName.split(' ')[0]} accepted your order`
          : 'Matching with a nearby Loomi driver',
        icon: <ShieldCheck size={16} weight="fill" color="#fff" />,
      },
      {
        key: 'onway',
        label: 'On the way for pickup',
        sub: driverAssigned
          ? `${driverName.split(' ')[0]} is heading to you`
          : 'Driver will head out shortly',
        icon: <PaperPlaneTilt size={16} weight="fill" color="#fff" />,
      },
      {
        key: 'cleaning',
        label: 'Cleaning in progress',
        sub: 'Wash · press · neatly folded',
        icon: <Drop size={16} weight="fill" color="#fff" />,
      },
      {
        key: 'delivered',
        label: 'Delivered',
        sub: 'Back at your door — fresh & ready',
        icon: <CheckCircle size={16} weight="fill" color="#fff" />,
      },
    ];
  }, [placedTime, driverAssigned, driverName, realOrder?.status]);

  const isCancelled = realOrder?.status === 'cancelled';
  const ACTIVE: StepKey = realOrder ? statusToStepKey(realOrder.status) : 'confirmed';
  const activeIdx = STEPS.findIndex((s) => s.key === ACTIVE);
  const isDelivered = ACTIVE === 'delivered';

  const orderId = realOrder ? realOrder.id.slice(-6).toUpperCase() : '';

  // Real ETA — only show a timer when driver actively reports etaMinutes.
  const reportedEta = realOrder?.etaMinutes ?? null;
  const [etaMinutes, setEtaMinutes] = useState<number | null>(reportedEta);
  useEffect(() => {
    setEtaMinutes(reportedEta);
  }, [reportedEta]);

  // Coordinates: drive from the live order. Don't render driver if no GPS.
  const dropoff = realOrder?.deliveryLocation
    ? { latitude: realOrder.deliveryLocation.latitude, longitude: realOrder.deliveryLocation.longitude }
    : null;
  const driverPos = realOrder?.driverLocation
    ? { latitude: realOrder.driverLocation.latitude, longitude: realOrder.driverLocation.longitude }
    : null;

  const region = useMemo(() => {
    if (driverPos && dropoff) return regionFor(driverPos, dropoff);
    if (dropoff) {
      return { latitude: dropoff.latitude, longitude: dropoff.longitude, latitudeDelta: 0.012, longitudeDelta: 0.012 };
    }
    return { latitude: 24.7136, longitude: 46.6753, latitudeDelta: 0.06, longitudeDelta: 0.06 };
  }, [driverPos?.latitude, driverPos?.longitude, dropoff?.latitude, dropoff?.longitude]);

  const mapRef = useRef<any>(null);
  const allowSmoothRef = useRef(false);
  const svLat = useSharedValue(driverPos?.latitude ?? 0);
  const svLng = useSharedValue(driverPos?.longitude ?? 0);
  const [smoothPos, setSmoothPos] = useState<{ latitude: number; longitude: number } | null>(driverPos);

  const pushSmooth = useCallback((lat: number, lng: number) => {
    if (!allowSmoothRef.current) return;
    setSmoothPos({ latitude: lat, longitude: lng });
  }, []);

  useAnimatedReaction(
    () => ({ lat: svLat.value, lng: svLng.value }),
    (curr) => {
      runOnJS(pushSmooth)(curr.lat, curr.lng);
    },
  );

  useEffect(() => {
    if (!driverPos) {
      allowSmoothRef.current = false;
      cancelAnimation(svLat);
      cancelAnimation(svLng);
      setSmoothPos(null);
      return;
    }
    allowSmoothRef.current = true;
    svLat.value = withTiming(driverPos.latitude, { duration: 1800, easing: Easing.out(Easing.cubic) });
    svLng.value = withTiming(driverPos.longitude, { duration: 1800, easing: Easing.out(Easing.cubic) });
  }, [driverPos?.latitude, driverPos?.longitude, svLat, svLng]);

  const onCall = async () => {
    if (!driverPhone) {
      Alert.alert(
        'Driver not assigned yet',
        'You can call your driver from here as soon as they accept your order.',
      );
      return;
    }
    const url = `tel:${driverPhone}`;
    const ok = await Linking.canOpenURL(url);
    if (!ok) {
      Alert.alert('Calling unavailable', `${maskPhone(driverPhone)}`);
      return;
    }
    void Linking.openURL(url);
  };

  const onChat = () => {
    if (!realOrder) return;
    if (!driverAssigned) {
      Alert.alert(
        'Chat unavailable',
        'Once a driver accepts your order, you can message them right here.',
      );
      return;
    }
    router.push({ pathname: '/order-chat', params: { orderId: realOrder.id } });
  };

  const onShareTracking = async () => {
    if (!realOrder) return;
    try {
      await Share.share({
        message: `Track my Loomi order #${orderId} → https://loomi.app/t/${realOrder.id}`,
      });
    } catch {}
  };

  const onHelp = () => {
    Alert.alert('Need help?', 'How can we reach you?', [
      { text: 'WhatsApp', onPress: () => Linking.openURL(`https://wa.me/966500000001?text=Hi%20Loomi,%20I%20need%20help%20with%20order%20%23${orderId}`) },
      { text: 'Call support', onPress: () => Linking.openURL('tel:+966500000001') },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const onRecenter = () => {
    void hapticMedium();
    if (mapRef.current?.animateToRegion) {
      mapRef.current.animateToRegion(region, 450);
    }
  };

  // Cancel: payment drafts anytime; paid orders only in first 5 min while 'received'.
  const canCancel =
    realOrder &&
    (realOrder.status === 'awaiting_payment' ||
      (realOrder.status === 'received' && Date.now() - realOrder.createdAt < 5 * 60_000));

  const onCancel = () => {
    if (!realOrder) return;
    const isPayPending = realOrder.status === 'awaiting_payment';
    Alert.alert(
      isPayPending ? 'Abandon this checkout?' : 'Cancel this order?',
      isPayPending
        ? 'If your bank has not confirmed payment yet, you will not be charged. You can place the order again from your cart.'
        : 'You can cancel for free in the first 5 minutes. After that, our driver might already be on the way.',
      [
        { text: 'Keep order', style: 'cancel' },
        {
          text: isPayPending ? 'Dismiss draft' : 'Cancel order',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              const ok = await updateOrderStatus(realOrder.id, 'cancelled');
              if (!ok) return;
              void hapticSuccess();
              showToast({
                kind: 'success',
                title: isPayPending ? 'Checkout cleared' : 'Order cancelled',
                message: isPayPending
                  ? `Draft #${orderId} removed.`
                  : `#${orderId} has been cancelled.`,
              });
              router.replace('/(tabs)/orders');
            })();
          },
        },
      ],
    );
  };

  if (!realOrder) {
    return (
      <View style={{ flex: 1, backgroundColor: '#F8F7FB', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <MagnifyingGlass size={36} weight="duotone" color={colors.primary} />
        <Text style={{ fontSize: 16, fontWeight: '800', color: '#1D1D1F', marginTop: 12 }}>Loading your order…</Text>
        <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 6, textAlign: 'center' }}>
          We'll show live tracking as soon as your order is connected.
        </Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#F8F7FB' }}>
      {/* Floating header */}
      <View
        style={{
          position: 'absolute',
          left: 16,
          right: 16,
          top: insets.top + 10,
          zIndex: 20,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <PressableScale
          onPress={() => dismissOrFallback(FALLBACK_ORDERS)}
          scaleTo={0.92}
          style={floatBtn()}
        >
          <ArrowLeft size={18} weight="bold" color="#1D1D1F" />
        </PressableScale>
        <View style={{ flex: 1 }} />
        <PressableScale scaleTo={0.92} onPress={onRecenter} style={floatBtn()}>
          <NavigationArrow size={18} weight="bold" color="#1D1D1F" />
        </PressableScale>
        <PressableScale scaleTo={0.92} onPress={onShareTracking} style={floatBtn()}>
          <ShareNetwork size={18} weight="bold" color="#1D1D1F" />
        </PressableScale>
      </View>

      {/* Map */}
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 380 + insets.top,
          overflow: 'hidden',
          backgroundColor: '#EAF1F8',
        }}
      >
        <MapView
          ref={mapRef}
          style={{ flex: 1 }}
          initialRegion={region}
          showsUserLocation={false}
          showsMyLocationButton={false}
          pitchEnabled={false}
          rotateEnabled={false}
          toolbarEnabled={false}
        >
          {dropoff ? (
            <Circle
              center={dropoff}
              radius={60}
              fillColor="rgba(36,4,84,0.10)"
              strokeColor="rgba(36,4,84,0.4)"
              strokeWidth={1}
            />
          ) : null}
          {smoothPos && dropoff ? (
            <Polyline
              coordinates={[smoothPos, dropoff]}
              strokeColor={colors.primary}
              strokeWidth={4}
              lineDashPattern={[6, 6]}
            />
          ) : null}
          {dropoff ? (
            <Marker coordinate={dropoff} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: '#fff',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 3,
                  borderColor: colors.primary,
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.18,
                  shadowRadius: 8,
                }}
              >
                <House size={20} weight="fill" color={colors.primary} />
              </View>
            </Marker>
          ) : null}
          {smoothPos ? (
            <Marker coordinate={smoothPos} anchor={{ x: 0.5, y: 0.5 }}>
              <View
                style={{
                  width: 50,
                  height: 50,
                  borderRadius: 25,
                  backgroundColor: colors.primary,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 3,
                  borderColor: '#fff',
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.25,
                  shadowRadius: 8,
                }}
              >
                <Text style={{ color: '#fff', fontSize: 13, fontWeight: '900' }}>
                  {driverInitials}
                </Text>
              </View>
            </Marker>
          ) : null}
        </MapView>

        {/* Empty state overlay when there's no driver location yet */}
        {!smoothPos ? (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: insets.top + 70,
              alignSelf: 'center',
              backgroundColor: '#FFFFFFF2',
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 14,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.08,
              shadowRadius: 10,
            }}
          >
            <SearchPulse color={colors.primary} />
            <Text style={{ fontSize: 12, fontWeight: '700', color: '#1D1D1F' }}>
              {driverAssigned ? 'Waiting for driver location…' : 'Looking for a nearby driver'}
            </Text>
          </View>
        ) : null}

        <LinearGradient
          colors={['transparent', '#F8F7FB']}
          style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 80 }}
          pointerEvents="none"
        />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: 320, paddingBottom: insets.bottom + 32 }}
      >
        <View
          style={{
            backgroundColor: '#fff',
            borderTopLeftRadius: 32,
            borderTopRightRadius: 32,
            paddingTop: 8,
            paddingHorizontal: 18,
            paddingBottom: 24,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: -8 },
            shadowOpacity: 0.06,
            shadowRadius: 18,
          }}
        >
          <View
            style={{
              alignSelf: 'center',
              width: 44,
              height: 5,
              borderRadius: 3,
              backgroundColor: '#E5E7EB',
              marginBottom: 14,
            }}
          />

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
            <Receipt size={11} weight="fill" color="#9CA3AF" />
            <Text style={{ fontSize: 11, color: '#9CA3AF', fontWeight: '700', letterSpacing: 0.4 }}>
              ORDER #{orderId}
            </Text>
            <View style={{ flex: 1 }} />
            {canCancel ? (
              <Pressable onPress={onCancel} hitSlop={6}>
                <Text style={{ fontSize: 11, color: '#FF3B30', fontWeight: '800' }}>Cancel order</Text>
              </Pressable>
            ) : null}
          </View>

          {/* Status header */}
          {isCancelled ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingVertical: 4,
              }}
            >
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 14,
                  backgroundColor: '#FEE2E2',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={22} weight="bold" color="#EF4444" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 11, color: '#6B7280', fontWeight: '700', letterSpacing: 0.4 }}>
                  CANCELLED
                </Text>
                <Text style={{ fontSize: 22, fontWeight: '800', color: '#1D1D1F', letterSpacing: -0.5, marginTop: 1 }}>
                  Order cancelled
                </Text>
              </View>
            </View>
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 14,
                  backgroundColor: isDelivered ? '#ECFDF5' : '#F5F1FC',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {isDelivered ? (
                  <CheckCircle size={22} weight="fill" color="#10B981" />
                ) : (
                  <ClockCountdown size={22} weight="fill" color={colors.primary} />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 11, color: '#6B7280', fontWeight: '700', letterSpacing: 0.4 }}>
                  {isDelivered ? 'DELIVERED' : etaMinutes != null ? 'ARRIVING IN' : 'STATUS'}
                </Text>
                <Text style={{ fontSize: 22, fontWeight: '800', color: '#1D1D1F', letterSpacing: -0.5, marginTop: 1 }}>
                  {isDelivered
                    ? 'All done'
                    : etaMinutes != null
                      ? `${etaMinutes} min`
                      : driverAssigned
                        ? 'Driver on the way'
                        : 'Looking for a driver'}
                </Text>
              </View>
              {!isDelivered && smoothPos ? (
                <View
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 10,
                    backgroundColor: '#E7F8EE',
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#10B981' }} />
                  <Text style={{ color: '#059669', fontSize: 10, fontWeight: '800' }}>LIVE</Text>
                </View>
              ) : null}
            </View>
          )}

          {!isCancelled ? (
            <Text style={{ fontSize: 13, color: '#6B7280', marginTop: 8, lineHeight: 19 }}>
              {isDelivered
                ? 'Your laundry has been delivered. Tap "Help" if anything\'s not right.'
                : driverAssigned
                  ? `${driverName.split(' ')[0]} is on the way to pick up your laundry. We'll notify you on every update.`
                  : 'We\'re matching you with the closest available Loomi driver. This usually takes 1–2 minutes.'}
            </Text>
          ) : (
            <Text style={{ fontSize: 13, color: '#6B7280', marginTop: 8, lineHeight: 19 }}>
              No charge will be made. If anything seems off, our support team is here 24/7.
            </Text>
          )}

          {/* Driver card — only when there's a real driver */}
          {driverAssigned ? (
            <View
              style={{
                marginTop: 16,
                backgroundColor: '#F8F7FB',
                borderRadius: 22,
                padding: 14,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <View style={{ position: 'relative' }}>
                <View
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 18,
                    backgroundColor: colors.primary,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ color: '#fff', fontSize: 18, fontWeight: '800' }}>{driverInitials}</Text>
                </View>
                <View
                  style={{
                    position: 'absolute',
                    bottom: -2,
                    right: -2,
                    width: 16,
                    height: 16,
                    borderRadius: 8,
                    backgroundColor: '#10B981',
                    borderWidth: 2,
                    borderColor: '#F8F7FB',
                  }}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: '#1D1D1F' }}>{driverName}</Text>
                {driverRating != null || driverTrips != null ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 }}>
                    {driverRating != null ? (
                      <>
                        <Star size={11} weight="fill" color="#FFC11F" />
                        <Text style={{ fontSize: 11, fontWeight: '800', color: '#1D1D1F' }}>{driverRating.toFixed(1)}</Text>
                      </>
                    ) : null}
                    {driverTrips != null ? (
                      <Text style={{ fontSize: 11, color: '#6B7280' }}>· {driverTrips.toLocaleString()} trips</Text>
                    ) : null}
                  </View>
                ) : (
                  <Text style={{ fontSize: 11, color: '#6B7280', marginTop: 3 }}>Loomi-verified driver</Text>
                )}
                {driverVehicle ? (
                  <Text style={{ fontSize: 11, color: '#6B7280', marginTop: 2 }}>{driverVehicle}</Text>
                ) : null}
              </View>
              <PressableScale
                scaleTo={0.9}
                onPress={onCall}
                haptic="medium"
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 14,
                  backgroundColor: driverPhone ? colors.primary : '#E5E7EB',
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: driverPhone ? 1 : 0.6,
                }}
              >
                <Phone size={16} weight="fill" color="#fff" />
              </PressableScale>
              <PressableScale
                scaleTo={0.9}
                onPress={onChat}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 14,
                  backgroundColor: '#F5F1FC',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <ChatCircleDots size={16} weight="fill" color={colors.primary} />
              </PressableScale>
            </View>
          ) : !isCancelled ? (
            <View
              style={{
                marginTop: 16,
                backgroundColor: '#F8F7FB',
                borderRadius: 22,
                padding: 14,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <View
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 18,
                  backgroundColor: '#EDE6F9',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <SearchPulse color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F' }}>Looking for a driver…</Text>
                <Text style={{ fontSize: 11, color: '#6B7280', marginTop: 2 }}>
                  Usually takes 1–2 minutes. We'll notify you on assignment.
                </Text>
              </View>
            </View>
          ) : null}

          {realOrder.deliveryLocation ? (
            <View
              style={{
                marginTop: 12,
                backgroundColor: '#F8F7FB',
                borderRadius: 22,
                padding: 14,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 14,
                  backgroundColor: '#fff',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <MapPin size={20} weight="fill" color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 11, color: '#6B7280', fontWeight: '700', letterSpacing: 0.4 }}>
                  PICKUP / DROP
                </Text>
                <Text style={{ fontSize: 13, color: '#1D1D1F', fontWeight: '700', marginTop: 2 }} numberOfLines={2}>
                  {realOrder.deliveryLocation.label ?? 'Saved address'}
                </Text>
              </View>
              <PressableScale onPress={() => router.push('/addresses')} scaleTo={0.94}>
                <CaretRight size={16} weight="bold" color="#9CA3AF" />
              </PressableScale>
            </View>
          ) : null}

          {realOrder.customerPhone || realOrder.customerInstructions ? (
            <View
              style={{
                marginTop: 12,
                backgroundColor: '#F8F7FB',
                borderRadius: 22,
                padding: 14,
                gap: 10,
              }}
            >
              {realOrder.customerPhone ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 10,
                      backgroundColor: '#fff',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Phone size={14} weight="fill" color={colors.primary} />
                  </View>
                  <Text style={{ flex: 1, fontSize: 13, color: '#1D1D1F', fontWeight: '700' }}>
                    {realOrder.customerPhone}
                  </Text>
                  <Text style={{ fontSize: 11, color: '#6B7280', fontWeight: '700' }}>Your contact</Text>
                </View>
              ) : null}
              {realOrder.customerInstructions ? (
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                  <View
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 10,
                      backgroundColor: '#fff',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginTop: 2,
                    }}
                  >
                    <ListBullets size={14} weight="bold" color={colors.primary} />
                  </View>
                  <Text style={{ flex: 1, fontSize: 12, color: '#1D1D1F', fontWeight: '600', lineHeight: 17 }}>
                    {realOrder.customerInstructions}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}

          {!isCancelled ? (
            <>
              <Text style={{ fontSize: 12, fontWeight: '800', color: '#6B7280', letterSpacing: 0.4, marginTop: 22, marginBottom: 12 }}>
                ORDER PROGRESS
              </Text>
              <View>
                {STEPS.map((s, i) => (
                  <TimelineStep
                    key={s.key}
                    step={s}
                    isLast={i === STEPS.length - 1}
                    state={i < activeIdx ? 'done' : i === activeIdx ? 'active' : 'pending'}
                    primary={colors.primary}
                  />
                ))}
              </View>
            </>
          ) : null}

          <View
            style={{
              marginTop: 18,
              backgroundColor: '#F8F7FB',
              borderRadius: 22,
              padding: 16,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <Text style={{ fontSize: 12, fontWeight: '800', color: '#6B7280', letterSpacing: 0.4 }}>
                ORDER DETAILS
              </Text>
              <PressableScale
                onPress={() => router.push({ pathname: '/order-detail', params: { orderId: realOrder.id } })}
                scaleTo={0.94}
              >
                <Text style={{ fontSize: 11, color: colors.primary, fontWeight: '800' }}>
                  View receipt →
                </Text>
              </PressableScale>
            </View>
            {realOrder.lines.slice(0, 4).map((l, i) => (
              <React.Fragment key={l.id}>
                {i > 0 ? <Divider /> : null}
                <DetailItem
                  icon={<TShirt size={16} weight="fill" color={colors.primary} />}
                  label={l.titleText ?? l.titleKey ?? l.garmentKey}
                  right={`× ${l.quantity}`}
                />
              </React.Fragment>
            ))}
            {realOrder.lines.length > 4 ? (
              <>
                <Divider />
                <DetailItem
                  icon={<ShoppingBag size={16} weight="fill" color={colors.primary} />}
                  label={`+${realOrder.lines.length - 4} more items`}
                  right=""
                />
              </>
            ) : null}
            {realOrder.pickupWindow ? (
              <>
                <Divider />
                <DetailItem
                  icon={<Wind size={16} weight="fill" color={colors.primary} />}
                  label="Pickup window"
                  right={realOrder.pickupWindow}
                />
              </>
            ) : null}
            <View
              style={{
                marginTop: 12,
                paddingTop: 12,
                borderTopWidth: 1,
                borderTopColor: 'rgba(0,0,0,0.06)',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <Text style={{ fontSize: 13, color: '#1D1D1F', fontWeight: '800' }}>Total</Text>
              <Text style={{ fontSize: 18, color: '#1D1D1F', fontWeight: '900', letterSpacing: -0.4 }}>
                {realOrder.total.toFixed(2)} <Text style={{ fontSize: 11, fontWeight: '700', color: '#6B7280' }}>SAR</Text>
              </Text>
            </View>
          </View>

          {isDelivered ? (
            <PressableScale
              scaleTo={0.99}
              onPress={() => router.push({ pathname: '/rate-order', params: { orderId: realOrder.id } })}
              style={{
                marginTop: 14,
                padding: 16,
                borderRadius: 22,
                backgroundColor: colors.primary,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 14,
                  backgroundColor: 'rgba(255,255,255,0.18)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Star size={20} weight="fill" color="#FFC11F" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: '#fff' }}>Rate this order</Text>
                <Text style={{ fontSize: 11, color: 'rgba(255,255,255,0.78)', marginTop: 1 }}>
                  Help us keep our drivers' 5-star streak
                </Text>
              </View>
              <CaretRight size={16} weight="bold" color="rgba(255,255,255,0.7)" />
            </PressableScale>
          ) : null}

          <PressableScale
            scaleTo={0.99}
            onPress={onHelp}
            style={{
              marginTop: 14,
              padding: 16,
              borderRadius: 22,
              backgroundColor: '#fff',
              borderWidth: 1,
              borderColor: 'rgba(0,0,0,0.06)',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 14,
                backgroundColor: '#FFF4E5',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ShieldCheck size={20} weight="fill" color="#FF9500" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F' }}>Need help?</Text>
              <Text style={{ fontSize: 11, color: '#6B7280', marginTop: 1 }}>
                Reach Loomi support 24/7 — average response under 2 min
              </Text>
            </View>
            <CaretRight size={16} weight="bold" color="#9CA3AF" />
          </PressableScale>
        </View>
      </ScrollView>
    </View>
  );
}

function floatBtn() {
  return {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#240454',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
  } as const;
}

/* ---------- Pulse for "looking for driver" empty state ---------- */
function SearchPulse({ color }: { color: string }) {
  const a = useSharedValue(0);
  useEffect(() => {
    a.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1100, easing: Easing.out(Easing.ease) }),
        withTiming(0, { duration: 0 }),
      ),
      -1,
      false,
    );
    return () => cancelAnimation(a);
  }, [a]);
  const pulseStyle = useAnimatedStyle(() => ({
    opacity: interpolate(a.value, [0, 1], [0.5, 0]),
    transform: [{ scale: interpolate(a.value, [0, 1], [0.4, 1.4]) }],
  }));
  return (
    <View style={{ width: 18, height: 18, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={[
          {
            position: 'absolute',
            width: 18,
            height: 18,
            borderRadius: 9,
            backgroundColor: color,
          },
          pulseStyle,
        ]}
      />
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
    </View>
  );
}

/* ---------- Timeline ---------- */

function TimelineStep({
  step,
  isLast,
  state,
  primary,
}: {
  step: Step;
  isLast: boolean;
  state: 'done' | 'active' | 'pending';
  primary: string;
}) {
  const dotColor = state === 'pending' ? '#E5E7EB' : primary;
  return (
    <View style={{ flexDirection: 'row' }}>
      <View style={{ alignItems: 'center', width: 36 }}>
        <View
          style={{
            width: 32,
            height: 32,
            borderRadius: 16,
            backgroundColor: dotColor,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {state === 'done' ? (
            <Check size={16} weight="bold" color="#fff" />
          ) : state === 'active' ? (
            <View
              style={{
                width: 12,
                height: 12,
                borderRadius: 6,
                backgroundColor: '#fff',
              }}
            />
          ) : (
            step.icon
          )}
        </View>
        {!isLast ? (
          <View
            style={{
              flex: 1,
              width: 2,
              backgroundColor: state === 'done' ? primary : '#E5E7EB',
              marginTop: 4,
              marginBottom: 4,
            }}
          />
        ) : null}
      </View>

      <View style={{ flex: 1, paddingLeft: 12, paddingBottom: isLast ? 0 : 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text
            style={{
              fontSize: 14,
              fontWeight: state === 'pending' ? '600' : '800',
              color: state === 'pending' ? '#9CA3AF' : '#1D1D1F',
            }}
          >
            {step.label}
          </Text>
          {step.time ? (
            <Text style={{ fontSize: 11, color: state === 'pending' ? '#9CA3AF' : '#6B7280', fontWeight: '700' }}>
              {step.time}
            </Text>
          ) : null}
        </View>
        <Text
          style={{
            fontSize: 12,
            color: state === 'pending' ? '#9CA3AF' : '#6B7280',
            marginTop: 3,
            lineHeight: 16,
          }}
        >
          {step.sub}
        </Text>
      </View>
    </View>
  );
}

function DetailItem({ icon, label, right }: { icon: React.ReactNode; label: string; right: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View
        style={{
          width: 30,
          height: 30,
          borderRadius: 10,
          backgroundColor: '#F5F1FC',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {icon}
      </View>
      <Text style={{ flex: 1, fontSize: 13, fontWeight: '700', color: '#1D1D1F' }} numberOfLines={1}>
        {label}
      </Text>
      <Text style={{ fontSize: 12, color: '#6B7280', fontWeight: '700' }}>{right}</Text>
    </View>
  );
}

function Divider() {
  return <View style={{ height: 10 }} />;
}
