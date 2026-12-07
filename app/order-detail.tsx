import React, { useMemo, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  Linking,
  Share,
  Alert,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  interpolate,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import {
  AppleLogo,
  ArrowLeft,
  ArrowsClockwise,
  ChatCircleDots,
  CheckCircle,
  ClockCountdown,
  Copy,
  CreditCard,
  Drop,
  HandCoins,
  ListBullets,
  MapPin,
  Phone,
  Receipt as ReceiptIcon,
  ShareNetwork,
  ShieldCheck,
  Star,
  TShirt,
  Wind,
} from 'phosphor-react-native';
import * as Clipboard from 'expo-clipboard';

import { useTheme } from '@/context/ThemeContext';
import { useConfig } from '@/context/ConfigContext';
import { useOrdersState, useShoppingActions } from '@/context/ShoppingContext';
import { useToast } from '@/context/ToastContext';
import { hapticSuccess } from '@/lib/haptics';
import { PressableScale } from '@/components/ui/PressableScale';
import { getInitials, maskPhone, useDriverProfile } from '@/lib/driver';
import { dismissOrFallback, FALLBACK_ORDERS } from '@/lib/navigation';
import { buildGarmentProgressFromLines } from '@/lib/orderGarmentStages';

const STEPS = [
  { key: 'received', label: 'Order placed', icon: ReceiptIcon },
  { key: 'processing', label: 'In our facility', icon: Drop },
  { key: 'ready', label: 'Ready for delivery', icon: ShieldCheck },
  { key: 'delivered', label: 'Delivered', icon: CheckCircle },
] as const;

export default function OrderDetailScreen() {
  const { colors } = useTheme();
  const { config } = useConfig();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ orderId?: string; action?: string }>();
  const { orders } = useOrdersState();
  const { addToCart } = useShoppingActions();
  const { showToast } = useToast();

  // Only resolve by exact id; if missing show empty state instead of wrong receipt.
  const order = useMemo(
    () => (params.orderId ? orders.find((o) => o.id === params.orderId) ?? null : null),
    [orders, params.orderId],
  );

  const garmentRows = useMemo(() => {
    if (!order || !config.pilotModules.garmentTracking) return [];
    return order.garmentProgress?.length ? order.garmentProgress : buildGarmentProgressFromLines(order.lines);
  }, [order, config.pilotModules.garmentTracking]);

  const driver = useDriverProfile(order?.driverUid);
  const driverAssigned = Boolean(order?.driverUid && driver);

  const reorderFiredRef = useRef(false);

  const fadeIn = useSharedValue(0);

  React.useEffect(() => {
    if (!order) return;
    fadeIn.value = 0;
    fadeIn.value = withTiming(1, { duration: 350 });
  }, [fadeIn, order?.id]);

  const cardFadeStyle = useAnimatedStyle(() => ({
    opacity: fadeIn.value,
    transform: [{ translateY: interpolate(fadeIn.value, [0, 1], [10, 0]) }],
  }));

  if (!order) {
    return (
      <View style={{ flex: 1, backgroundColor: '#FAFAFB', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <ReceiptIcon size={48} weight="duotone" color={colors.primary} />
        <Text style={{ fontSize: 16, fontWeight: '800', color: '#1D1D1F', marginTop: 12 }}>
          No order found
        </Text>
        <Text style={{ marginTop: 6, color: '#6B7280', fontSize: 12, textAlign: 'center' }}>
          Place an order first to see your receipt here.
        </Text>
        <PressableScale
          onPress={() => router.replace('/(tabs)' as never)}
          scaleTo={0.97}
          style={{ marginTop: 18, borderRadius: 14, overflow: 'hidden' }}
        >
          <LinearGradient
            colors={[colors.gradientFrom, colors.gradientTo]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ paddingHorizontal: 22, paddingVertical: 12 }}
          >
            <Text style={{ color: '#fff', fontWeight: '800' }}>Browse services</Text>
          </LinearGradient>
        </PressableScale>
      </View>
    );
  }

  const isCancelled = order.status === 'cancelled';
  const isAwaitingPayment = order.status === 'awaiting_payment';
  const stepIdx = isAwaitingPayment
    ? -1
    : Math.max(
        0,
        STEPS.findIndex((s) => s.key === order.status),
      );

  const itemsCount = order.lines.reduce((s, l) => s + l.quantity, 0);
  const code = order.id.slice(-6).toUpperCase();
  const placed = new Date(order.createdAt);
  const placedStr = placed.toLocaleString();
  const tip = order.driverTip ?? 0;
  const total = order.total;
  const taxesIncluded = Math.round(((order.subtotal + order.deliveryFee) * 0.15) / 1.15 * 100) / 100;
  const vatAmount = Math.round((order.subtotal + order.deliveryFee - (order.subtotal + order.deliveryFee) / 1.15) * 100) / 100;
  const taxableNet = Math.round(((order.subtotal + order.deliveryFee) / 1.15) * 100) / 100;
  const isActive = !isCancelled && order.status !== 'delivered' && !isAwaitingPayment;

  const onCopy = async () => {
    await Clipboard.setStringAsync(code);
    void hapticSuccess();
    showToast({ kind: 'success', title: 'Copied', message: `Order #${code} copied` });
  };

  const onShare = async () => {
    try {
      const lines = order.lines
        .map((l) => `• ${l.titleText ?? l.titleKey ?? l.garmentKey} × ${l.quantity}`)
        .join('\n');
      await Share.share({
        message: `Loomi Receipt · Order #${code}\n${lines}\n\nTotal: ${total.toFixed(2)} SAR\n${placedStr}`,
      });
    } catch {}
  };

  const onCallDriver = async () => {
    if (!driver?.phone) {
      Alert.alert(
        'Driver not assigned yet',
        'Once a driver accepts your order, you can call them right from here.',
      );
      return;
    }
    const url = `tel:${driver.phone}`;
    const ok = await Linking.canOpenURL(url);
    if (!ok) return Alert.alert('Calling unavailable', maskPhone(driver.phone));
    void Linking.openURL(url);
  };

  const onChatDriver = () => {
    router.push({ pathname: '/order-chat', params: { orderId: order.id } });
  };

  const onReorder = React.useCallback(() => {
    order.lines.forEach((l) => {
      addToCart({
        serviceId: l.serviceId,
        garmentKey: l.garmentKey,
        titleKey: l.titleKey,
        titleText: l.titleText,
        subtitleKey: l.subtitleKey,
        subtitleText: l.subtitleText,
        unitPrice: l.unitPrice,
        quantity: l.quantity,
      });
    });
    void hapticSuccess();
    showToast({
      kind: 'success',
      title: 'Added to cart',
      message: `${itemsCount} items re-added`,
    });
    router.push('/(tabs)/cart' as never);
  }, [order, addToCart, itemsCount, showToast]);

  // Handle ?action=reorder deep link (fired once per visit).
  React.useEffect(() => {
    if (params.action === 'reorder' && !reorderFiredRef.current && order) {
      reorderFiredRef.current = true;
      onReorder();
    }
  }, [params.action, order, onReorder]);

  const onSupport = () => {
    Alert.alert('Help with order', `Reach Loomi about #${code}`, [
      { text: 'WhatsApp', onPress: () => Linking.openURL(`https://wa.me/966500000001?text=Hi%20Loomi%20-%20order%20%23${code}`) },
      { text: 'Call support', onPress: () => Linking.openURL('tel:+966500000001') },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };


  const paymentLabel =
    order.paymentMethod === 'cash'
      ? 'Cash on pickup'
      : order.paymentMethod === 'apple'
        ? 'Apple Pay'
        : 'Card · Mada/Visa';
  const PaymentIcon =
    order.paymentMethod === 'cash' ? HandCoins : order.paymentMethod === 'apple' ? AppleLogo : CreditCard;

  return (
    <View style={{ flex: 1, backgroundColor: '#F7F7FB' }}>
      <LinearGradient
        colors={[colors.gradientFrom, colors.gradientTo]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          paddingTop: insets.top + 12,
          paddingBottom: 70,
          paddingHorizontal: 18,
          borderBottomLeftRadius: 36,
          borderBottomRightRadius: 36,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <PressableScale
            onPress={() => dismissOrFallback(FALLBACK_ORDERS)}
            scaleTo={0.9}
            style={{
              width: 38,
              height: 38,
              borderRadius: 19,
              backgroundColor: 'rgba(255,255,255,0.18)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ArrowLeft size={18} weight="bold" color="#fff" />
          </PressableScale>
          <Text style={{ flex: 1, color: '#fff', fontSize: 17, fontWeight: '800' }}>
            Receipt
          </Text>
          <PressableScale
            onPress={onShare}
            scaleTo={0.9}
            style={{
              width: 38,
              height: 38,
              borderRadius: 19,
              backgroundColor: 'rgba(255,255,255,0.18)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ShareNetwork size={18} weight="bold" color="#fff" />
          </PressableScale>
        </View>

        <View style={{ alignItems: 'center', marginTop: 18 }}>
          <Text style={{ color: 'rgba(255,255,255,0.78)', fontSize: 11, fontWeight: '700', letterSpacing: 0.4 }}>
            ORDER NUMBER
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 }}>
            <Text style={{ color: '#fff', fontSize: 26, fontWeight: '900', letterSpacing: 1.5 }}>
              #{code}
            </Text>
            <PressableScale
              onPress={onCopy}
              scaleTo={0.9}
              haptic="success"
              style={{
                width: 30,
                height: 30,
                borderRadius: 10,
                backgroundColor: 'rgba(255,255,255,0.18)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Copy size={14} weight="bold" color="#fff" />
            </PressableScale>
          </View>
          <Text style={{ color: 'rgba(255,255,255,0.78)', fontSize: 11, marginTop: 6 }}>
            Placed {placedStr}
          </Text>
        </View>
      </LinearGradient>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 160 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Status / progress card */}
        <Animated.View
          style={[
            {
            marginTop: -42,
            backgroundColor: '#fff',
            borderRadius: 24,
            padding: 18,
            shadowColor: '#240454',
            shadowOffset: { width: 0, height: 12 },
            shadowOpacity: 0.1,
            shadowRadius: 24,
            elevation: 8,
            },
            cardFadeStyle,
          ]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 14,
                backgroundColor: isCancelled
                  ? '#FEE2E2'
                  : isAwaitingPayment
                    ? '#FFFBEB'
                    : isActive
                      ? '#F5F1FC'
                      : '#ECFDF5',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {isCancelled ? (
                <ReceiptIcon size={22} weight="fill" color="#EF4444" />
              ) : isAwaitingPayment ? (
                <CreditCard size={22} weight="fill" color="#D97706" />
              ) : isActive ? (
                <ClockCountdown size={22} weight="fill" color={colors.primary} />
              ) : (
                <CheckCircle size={22} weight="fill" color="#10B981" />
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 11, color: '#6B7280', fontWeight: '700', letterSpacing: 0.4 }}>
                STATUS
              </Text>
              <Text style={{ fontSize: 16, fontWeight: '800', color: '#1D1D1F', marginTop: 1 }}>
                {isCancelled
                  ? 'Cancelled'
                  : isAwaitingPayment
                    ? 'Payment pending'
                    : STEPS[stepIdx]?.label ?? 'In progress'}
              </Text>
            </View>
            {isAwaitingPayment ? (
              <PressableScale
                onPress={() => router.push({ pathname: '/tracking', params: { orderId: order.id } })}
                scaleTo={0.95}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 12,
                  backgroundColor: '#F59E0B',
                }}
              >
                <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>Status</Text>
              </PressableScale>
            ) : isActive ? (
              <PressableScale
                onPress={() => router.push({ pathname: '/tracking', params: { orderId: order.id } })}
                scaleTo={0.95}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 12,
                  backgroundColor: colors.primary,
                }}
              >
                <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>Track live</Text>
              </PressableScale>
            ) : !isCancelled ? (
              <PressableScale
                onPress={() => router.push({ pathname: '/rate-order', params: { orderId: order.id } })}
                scaleTo={0.95}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 12,
                  backgroundColor: '#F5F1FC',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <Star size={12} weight="fill" color="#FFC11F" />
                <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '800' }}>Rate</Text>
              </PressableScale>
            ) : null}
          </View>

          {isCancelled ? (
            <View
              style={{
                marginTop: 14,
                padding: 12,
                borderRadius: 14,
                backgroundColor: '#FEF2F2',
                borderWidth: 1,
                borderColor: '#FEE2E2',
              }}
            >
              <Text style={{ fontSize: 12, color: '#991B1B', fontWeight: '700' }}>
                Order cancelled
              </Text>
              <Text style={{ fontSize: 11, color: '#7F1D1D', marginTop: 2, lineHeight: 15 }}>
                No payment was taken. If you were charged, the refund will appear in your statement within 24 hours.
              </Text>
            </View>
          ) : isAwaitingPayment ? (
            <View
              style={{
                marginTop: 14,
                padding: 12,
                borderRadius: 14,
                backgroundColor: '#FFFBEB',
                borderWidth: 1,
                borderColor: '#FDE68A',
              }}
            >
              <Text style={{ fontSize: 12, color: '#92400E', fontWeight: '700' }}>
                Confirming payment
              </Text>
              <Text style={{ fontSize: 11, color: '#78350F', marginTop: 2, lineHeight: 15 }}>
                Your bank is authorizing the charge. This usually finishes within a minute. Pull to refresh on My
                orders if the status does not update.
              </Text>
            </View>
          ) : (
            <View style={{ marginTop: 16, gap: 14 }}>
              {STEPS.map((s, i) => {
                const Icon = s.icon;
                const done = i <= stepIdx;
                const active = i === stepIdx;
                return (
                  <View key={s.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 15,
                        backgroundColor: done ? colors.primary : '#F1F0F5',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Icon size={14} weight={done ? 'fill' : 'bold'} color={done ? '#fff' : '#9CA3AF'} />
                    </View>
                    <Text
                      style={{
                        flex: 1,
                        fontSize: 13,
                        fontWeight: active ? '900' : '700',
                        color: done ? '#1D1D1F' : '#9CA3AF',
                      }}
                    >
                      {s.label}
                    </Text>
                    {done ? (
                      <CheckCircle size={14} weight="fill" color="#10B981" />
                    ) : null}
                  </View>
                );
              })}
            </View>
          )}
        </Animated.View>

        {/* Driver card — only render when there's an actual driver assigned */}
        {isActive && driverAssigned && driver ? (
          <View
            style={{
              marginTop: 12,
              backgroundColor: '#fff',
              borderRadius: 22,
              padding: 16,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              borderWidth: 1,
              borderColor: 'rgba(0,0,0,0.05)',
            }}
          >
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 16,
                backgroundColor: colors.primary,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ color: '#fff', fontWeight: '900', fontSize: 16 }}>{getInitials(driver.name)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 11, color: '#6B7280', fontWeight: '700', letterSpacing: 0.4 }}>
                YOUR DRIVER
              </Text>
              <Text style={{ fontSize: 14, color: '#1D1D1F', fontWeight: '800', marginTop: 1 }}>
                {driver.name}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                {driver.rating != null ? (
                  <>
                    <Star size={11} weight="fill" color="#FFC11F" />
                    <Text style={{ fontSize: 11, fontWeight: '700', color: '#1D1D1F' }}>
                      {driver.rating.toFixed(1)}
                    </Text>
                    {driver.vehicle ? <Text style={{ fontSize: 11, color: '#6B7280' }}>· {driver.vehicle}</Text> : null}
                  </>
                ) : driver.vehicle ? (
                  <Text style={{ fontSize: 11, color: '#6B7280' }}>{driver.vehicle}</Text>
                ) : (
                  <Text style={{ fontSize: 11, color: '#6B7280' }}>Loomi-verified driver</Text>
                )}
              </View>
            </View>
            <PressableScale
              onPress={onCallDriver}
              haptic="medium"
              scaleTo={0.9}
              style={{
                width: 38,
                height: 38,
                borderRadius: 13,
                backgroundColor: driver.phone ? '#ECFDF5' : '#F1F0F5',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: driver.phone ? 1 : 0.5,
              }}
            >
              <Phone size={16} weight="fill" color={driver.phone ? '#10B981' : '#9CA3AF'} />
            </PressableScale>
            <PressableScale
              onPress={onChatDriver}
              scaleTo={0.9}
              style={{
                width: 38,
                height: 38,
                borderRadius: 13,
                backgroundColor: '#F5F1FC',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ChatCircleDots size={16} weight="fill" color={colors.primary} />
            </PressableScale>
          </View>
        ) : null}

        {/* Address */}
        {order.deliveryLocation || order.customerPhone ? (
          <View
            style={{
              marginTop: 12,
              backgroundColor: '#fff',
              borderRadius: 22,
              padding: 16,
              gap: 14,
              borderWidth: 1,
              borderColor: 'rgba(0,0,0,0.05)',
            }}
          >
            {order.deliveryLocation ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 14,
                    backgroundColor: '#F5F1FC',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <MapPin size={18} weight="fill" color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 11, color: '#6B7280', fontWeight: '700', letterSpacing: 0.4 }}>
                    PICKUP / DROP
                  </Text>
                  <Text style={{ fontSize: 13, color: '#1D1D1F', fontWeight: '700', marginTop: 2 }} numberOfLines={2}>
                    {order.deliveryLocation.label ?? 'Saved address'}
                  </Text>
                </View>
              </View>
            ) : null}
            {order.customerPhone ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 14,
                    backgroundColor: '#F5F1FC',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Phone size={18} weight="fill" color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 11, color: '#6B7280', fontWeight: '700', letterSpacing: 0.4 }}>
                    CONTACT
                  </Text>
                  <Text style={{ fontSize: 13, color: '#1D1D1F', fontWeight: '700', marginTop: 2 }}>
                    {order.customerPhone}
                  </Text>
                </View>
              </View>
            ) : null}
            {order.pickupWindow ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 14,
                    backgroundColor: '#F5F1FC',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Wind size={18} weight="fill" color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 11, color: '#6B7280', fontWeight: '700', letterSpacing: 0.4 }}>
                    PICKUP WINDOW
                  </Text>
                  <Text style={{ fontSize: 13, color: '#1D1D1F', fontWeight: '700', marginTop: 2 }}>
                    {order.pickupWindow}
                  </Text>
                </View>
              </View>
            ) : null}
            {order.customerInstructions ? (
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 14,
                    backgroundColor: '#F5F1FC',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginTop: 2,
                  }}
                >
                  <ListBullets size={18} weight="bold" color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 11, color: '#6B7280', fontWeight: '700', letterSpacing: 0.4 }}>
                    INSTRUCTIONS
                  </Text>
                  <Text style={{ fontSize: 12, color: '#1D1D1F', fontWeight: '600', marginTop: 2, lineHeight: 17 }}>
                    {order.customerInstructions}
                  </Text>
                </View>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Items */}
        <View style={{ marginTop: 12, backgroundColor: '#fff', borderRadius: 22, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(0,0,0,0.05)' }}>
          <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 }}>
            <Text style={{ fontSize: 11, color: '#6B7280', fontWeight: '700', letterSpacing: 0.4 }}>
              ITEMS · {itemsCount}
            </Text>
          </View>
          {order.lines.map((l, i) => (
            <View
              key={l.id}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingVertical: 12,
                paddingHorizontal: 16,
                borderTopWidth: i === 0 ? 0 : 1,
                borderTopColor: 'rgba(0,0,0,0.04)',
              }}
            >
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 12,
                  backgroundColor: '#F5F1FC',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginRight: 12,
                }}
              >
                <TShirt size={18} weight="fill" color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#1D1D1F' }} numberOfLines={1}>
                  {l.titleText ?? l.titleKey ?? l.garmentKey}
                </Text>
                {l.subtitleText ? (
                  <Text style={{ fontSize: 11, color: '#9CA3AF', marginTop: 2 }} numberOfLines={1}>
                    {l.subtitleText}
                  </Text>
                ) : null}
              </View>
              <Text style={{ fontSize: 12, color: '#6B7280', fontWeight: '700', marginRight: 10 }}>
                × {l.quantity}
              </Text>
              <Text style={{ fontSize: 13, fontWeight: '800', color: '#1D1D1F' }}>
                {(l.unitPrice * l.quantity).toFixed(2)} SAR
              </Text>
            </View>
          ))}
        </View>

        {garmentRows.length ? (
          <View
            style={{
              marginTop: 12,
              backgroundColor: '#fff',
              borderRadius: 22,
              overflow: 'hidden',
              borderWidth: 1,
              borderColor: 'rgba(0,0,0,0.05)',
            }}
          >
            <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 }}>
              <Text style={{ fontSize: 11, color: '#6B7280', fontWeight: '700', letterSpacing: 0.4 }}>
                GARMENT TRACKING
              </Text>
            </View>
            {garmentRows.slice(0, 8).map((g, gi) => (
              <View
                key={g.lineId}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingVertical: 12,
                  paddingHorizontal: 16,
                  borderTopWidth: gi === 0 ? 0 : 1,
                  borderTopColor: 'rgba(0,0,0,0.04)',
                }}
              >
                <TShirt size={18} weight="fill" color={colors.primary} style={{ marginRight: 12 }} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: '#1D1D1F' }} numberOfLines={1}>
                    {g.title}
                  </Text>
                  <Text style={{ fontSize: 11, color: '#6B7280', marginTop: 2 }}>{g.stageLabel}</Text>
                </View>
                <View
                  style={{
                    paddingHorizontal: 8,
                    paddingVertical: 4,
                    borderRadius: 10,
                    backgroundColor: '#F5F1FC',
                  }}
                >
                  <Text style={{ fontSize: 10, fontWeight: '900', color: colors.primary, textTransform: 'uppercase' }}>
                    {g.stage}
                  </Text>
                </View>
              </View>
            ))}
            {garmentRows.length > 8 ? (
              <Text style={{ padding: 12, fontSize: 11, color: '#9CA3AF', textAlign: 'center' }}>
                +{garmentRows.length - 8} more pieces in production
              </Text>
            ) : null}
          </View>
        ) : null}

        {/* Totals */}
        <View
          style={{
            marginTop: 12,
            backgroundColor: '#fff',
            borderRadius: 22,
            padding: 16,
            borderWidth: 1,
            borderColor: 'rgba(0,0,0,0.05)',
          }}
        >
          <Row label="Subtotal" value={`${order.subtotal.toFixed(2)} SAR`} />
          <Row
            label="Delivery"
            value={order.deliveryFee === 0 ? 'FREE' : `${order.deliveryFee.toFixed(2)} SAR`}
            valueAccent={order.deliveryFee === 0 ? '#10B981' : undefined}
          />
          {tip > 0 ? <Row label="Driver tip" value={`${tip.toFixed(2)} SAR`} /> : null}
          {order.promoCode ? (
            <Row
              label={`Promo (${order.promoCode})`}
              value={`Applied`}
              valueAccent="#10B981"
            />
          ) : null}
          {config.pilotModules.vatReceipts ? (
            <>
              <Row label="Taxable goods (exc. VAT)" value={`${taxableNet.toFixed(2)} SAR`} />
              <Row label="VAT 15%" value={`${vatAmount.toFixed(2)} SAR`} />
            </>
          ) : (
            <Text style={{ fontSize: 10, color: '#9CA3AF', marginTop: 6 }}>
              Includes 15% VAT ({taxesIncluded.toFixed(2)} SAR) · ZATCA-registered
            </Text>
          )}
          {config.pilotModules.corpBilling && order.corporateBilling ? (
            <View
              style={{
                marginTop: 10,
                padding: 12,
                borderRadius: 14,
                backgroundColor: '#F5F3FF',
                borderWidth: 1,
                borderColor: '#DDD6FE',
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '900', color: '#4C1D95' }}>Corporate billing</Text>
              <Text style={{ fontSize: 11, color: '#5B21B6', marginTop: 4, lineHeight: 16 }}>
                Invoice & PO emailed after fulfillment. Settlement follows your contract slab.
              </Text>
            </View>
          ) : null}
          <View style={{ height: 1, backgroundColor: 'rgba(0,0,0,0.06)', marginVertical: 12 }} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontSize: 14, fontWeight: '900', color: '#1D1D1F' }}>
              {isCancelled ? 'Order total' : 'Total paid'}
            </Text>
            <Text style={{ fontSize: 22, fontWeight: '900', color: '#1D1D1F', letterSpacing: -0.5 }}>
              {total.toFixed(2)} <Text style={{ fontSize: 12, color: '#6B7280', fontWeight: '700' }}>SAR</Text>
            </Text>
          </View>
        </View>

        {/* Payment method */}
        <View
          style={{
            marginTop: 12,
            backgroundColor: '#fff',
            borderRadius: 22,
            padding: 14,
            borderWidth: 1,
            borderColor: 'rgba(0,0,0,0.05)',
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
              backgroundColor: '#F5F1FC',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <PaymentIcon size={18} weight="fill" color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 11, color: '#6B7280', fontWeight: '700', letterSpacing: 0.4 }}>
              PAYMENT
            </Text>
            <Text style={{ fontSize: 13, color: '#1D1D1F', fontWeight: '800', marginTop: 2 }}>
              {paymentLabel}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            {isCancelled ? (
              <>
                <ReceiptIcon size={14} weight="bold" color="#EF4444" />
                <Text style={{ fontSize: 11, color: '#EF4444', fontWeight: '800' }}>Refund pending</Text>
              </>
            ) : (
              <>
                <CheckCircle size={14} weight="fill" color="#10B981" />
                <Text style={{ fontSize: 11, color: '#10B981', fontWeight: '800' }}>Paid</Text>
              </>
            )}
          </View>
        </View>

        {/* Actions */}
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
          <PressableScale
            onPress={onReorder}
            scaleTo={0.97}
            haptic="success"
            style={{ flex: 1, borderRadius: 18, overflow: 'hidden' }}
          >
            <LinearGradient
              colors={[colors.gradientFrom, colors.gradientTo]}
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
              <ArrowsClockwise size={16} weight="bold" color="#fff" />
              <Text style={{ color: '#fff', fontSize: 13, fontWeight: '800' }}>Re-order</Text>
            </LinearGradient>
          </PressableScale>
          <PressableScale
            onPress={onSupport}
            scaleTo={0.97}
            style={{
              paddingHorizontal: 14,
              borderRadius: 18,
              backgroundColor: '#fff',
              borderWidth: 1,
              borderColor: 'rgba(0,0,0,0.06)',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <Phone size={14} weight="bold" color="#1D1D1F" />
            <Text style={{ color: '#1D1D1F', fontSize: 13, fontWeight: '800' }}>Help</Text>
          </PressableScale>
          <PressableScale
            onPress={onShare}
            scaleTo={0.97}
            style={{
              paddingHorizontal: 14,
              borderRadius: 18,
              backgroundColor: '#fff',
              borderWidth: 1,
              borderColor: 'rgba(0,0,0,0.06)',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <ShareNetwork size={14} weight="bold" color="#1D1D1F" />
            <Text style={{ color: '#1D1D1F', fontSize: 13, fontWeight: '800' }}>Share</Text>
          </PressableScale>
        </View>

        {/* ZATCA strip */}
        <Text style={{ marginTop: 18, textAlign: 'center', color: '#9CA3AF', fontSize: 10, letterSpacing: 0.4, fontWeight: '700' }}>
          LOOMI · VAT 310123456700003 · *Total includes VAT*
        </Text>
      </ScrollView>
    </View>
  );
}

function Row({ label, value, valueAccent }: { label: string; value: string; valueAccent?: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
      <Text style={{ fontSize: 13, color: '#6B7280' }}>{label}</Text>
      <Text style={{ fontSize: 13, color: valueAccent ?? '#1D1D1F', fontWeight: '700' }}>{value}</Text>
    </View>
  );
}
