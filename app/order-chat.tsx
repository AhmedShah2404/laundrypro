import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import {
  ArrowLeft,
  Camera,
  CheckCircle,
  CheckSquareOffset,
  ChatCircleDots,
  MapPin,
  PaperPlaneRight,
  Phone,
  ShieldCheck,
  Storefront,
} from 'phosphor-react-native';

import { dismissOrFallback, FALLBACK_ORDERS } from '@/lib/navigation';
import { useTheme } from '@/context/ThemeContext';
import { useConfig } from '@/context/ConfigContext';
import { useOrdersState, useShoppingActions } from '@/context/ShoppingContext';
import { PressableScale } from '@/components/ui/PressableScale';
import { hapticLight } from '@/lib/haptics';
import { clampChatMessage } from '@/lib/validation';
import { getInitials, useDriverProfile } from '@/lib/driver';

const DRIVER_QUICK = [
  "I'm here",
  'Building gate code is 1234',
  'Please ring the bell',
  'On my way down',
  'Leave at the door',
];

const SHOP_QUICK = ['Hypoallergenic cycle please', 'Delicate starch on collars', 'See stain photo attached', 'Call before processing'];

type Bubble = {
  id: string;
  sender: 'driver' | 'customer' | 'shop' | 'system';
  text: string;
  createdAt: number;
};

function chatPhotoUri(text: string): string | null {
  const m = text.trim().match(/^\[photo:(.+)\]$/);
  return m?.[1] ?? null;
}

export default function OrderChatScreen() {
  const { colors } = useTheme();
  const { config } = useConfig();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ orderId?: string }>();
  const { orders } = useOrdersState();
  const { addOrderMessage } = useShoppingActions();

  const order = useMemo(
    () => (params.orderId ? orders.find((o) => o.id === params.orderId) : undefined),
    [params.orderId, orders],
  );

  const pilotShop = config.pilotModules.shopChatMedia;
  const [thread, setThread] = useState<'driver' | 'shop'>('driver');

  const driverProfile = useDriverProfile(order?.driverUid);
  const driverAssigned = Boolean(order?.driverUid && driverProfile);
  const driverName = driverProfile?.name ?? 'Driver';
  const driverInitials = getInitials(driverProfile?.name);
  const driverPhone = driverProfile?.phone ?? null;

  const orderCode = order ? order.id.slice(-6).toUpperCase() : '';

  const [text, setText] = useState('');
  const listRef = useRef<FlatList>(null);

  const messages = useMemo<Bubble[]>(() => {
    if (!order) return [];
    const introText =
      pilotShop && thread === 'shop'
        ? `Shop team · Order #${orderCode} — send stain photos; human tailors confirm before processing.`
        : driverAssigned
          ? `Connected to ${driverName.split(' ')[0]} · Order #${orderCode}`
          : `Order #${orderCode} · waiting for driver assignment`;
    const intro: Bubble = {
      id: `sys-${thread}`,
      sender: 'system',
      text: introText,
      createdAt: order.createdAt - 1000,
    };
    const persisted: Bubble[] = (order.chat ?? []).map((m) => ({
      id: m.id,
      sender: m.sender === 'shop' ? 'shop' : m.sender === 'customer' ? 'customer' : 'driver',
      text: m.text,
      createdAt: m.createdAt,
    }));
    return [intro, ...persisted].sort((a, b) => a.createdAt - b.createdAt);
  }, [order, driverAssigned, driverName, orderCode, pilotShop, thread]);

  useEffect(() => {
    const id = setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 60);
    return () => clearTimeout(id);
  }, [messages.length]);

  const send = async (raw?: string) => {
    if (!order) return;
    const body = clampChatMessage(raw ?? text);
    if (!body) return;
    const ok = await addOrderMessage(order.id, 'customer', body);
    if (!ok) return;
    setText('');
    void hapticLight();
  };

  const onPickPhoto = async () => {
    if (!order || !pilotShop) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Allow photo access to attach stain images.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.75,
      allowsMultipleSelection: false,
    });
    if (res.canceled || !res.assets[0]?.uri) return;
    const uri = res.assets[0].uri;
    await send(`[photo:${uri}]`);
  };

  const onCall = async () => {
    if (pilotShop && thread === 'shop') {
      Alert.alert('Call the shop?', undefined, [
        { text: 'WhatsApp stains desk', onPress: () => Linking.openURL(`https://wa.me/966500000001?text=Order%23${orderCode}%20photos`) },
        { text: 'Dial support', onPress: () => Linking.openURL('tel:+966500000001') },
        { text: 'Cancel', style: 'cancel' },
      ]);
      return;
    }
    if (!driverPhone) {
      Alert.alert(
        'Driver not assigned yet',
        'Once a driver accepts your order, you can call them right from here.',
      );
      return;
    }
    const url = `tel:${driverPhone}`;
    const ok = await Linking.canOpenURL(url);
    if (!ok) return;
    void Linking.openURL(url);
  };

  const onShareLocation = () => {
    if (!order) return;
    const loc = order.deliveryLocation;
    if (!loc) {
      Alert.alert('No address on file', 'Add your pickup address first to share it.');
      return;
    }
    const body = `My pickup pin: https://maps.google.com/?q=${loc.latitude},${loc.longitude}`;
    send(body);
  };

  if (!order) {
    return (
      <View style={{ flex: 1, backgroundColor: '#F4F2F8', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <ChatCircleDots size={42} weight="duotone" color={colors.primary} />
        <Text style={{ fontSize: 16, fontWeight: '800', color: '#1D1D1F', marginTop: 12 }}>
          No active conversation
        </Text>
        <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 6, textAlign: 'center' }}>
          Open chat from My orders once you place a pickup.
        </Text>
        <PressableScale
          onPress={() => router.push('/(tabs)/orders' as never)}
          scaleTo={0.97}
          style={{
            marginTop: 18,
            paddingHorizontal: 18,
            paddingVertical: 12,
            borderRadius: 14,
            backgroundColor: colors.primary,
          }}
        >
          <Text style={{ color: '#fff', fontWeight: '800' }}>Go to my orders</Text>
        </PressableScale>
      </View>
    );
  }

  const composerLocked = thread === 'driver' && !driverAssigned;
  const canSend = !composerLocked && text.trim().length > 0;
  const quickPool = pilotShop && thread === 'shop' ? SHOP_QUICK : DRIVER_QUICK;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1, backgroundColor: '#F4F2F8' }}
      keyboardVerticalOffset={0}
    >
      {/* Header */}
      <View
        style={{
          paddingTop: insets.top + 8,
          paddingHorizontal: 14,
          paddingBottom: 10,
          backgroundColor: '#FFFFFFEE',
          borderBottomWidth: 1,
          borderBottomColor: 'rgba(0,0,0,0.05)',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <PressableScale onPress={() => dismissOrFallback(FALLBACK_ORDERS)} scaleTo={0.9}>
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ArrowLeft size={20} weight="bold" color="#1D1D1F" />
          </View>
        </PressableScale>

        <PressableScale
          scaleTo={0.99}
          onPress={() => router.push({ pathname: '/tracking', params: { orderId: order.id } })}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}
        >
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: thread === 'shop' ? '#EEF2FF' : driverAssigned ? colors.primary : '#E5E7EB',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {thread === 'shop' ? (
              <Storefront size={18} weight="fill" color="#4F46E5" />
            ) : (
              <Text style={{ color: driverAssigned ? '#fff' : '#9CA3AF', fontWeight: '900', fontSize: 14 }}>
                {driverAssigned ? driverInitials : '?'}
              </Text>
            )}
            {driverAssigned && thread === 'driver' ? (
              <View
                style={{
                  position: 'absolute',
                  bottom: -1,
                  right: -1,
                  width: 12,
                  height: 12,
                  borderRadius: 6,
                  backgroundColor: '#10B981',
                  borderWidth: 2,
                  borderColor: '#fff',
                }}
              />
            ) : null}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: '800', color: '#1D1D1F' }} numberOfLines={1}>
              {thread === 'shop' ? 'Loomi shop floor' : driverAssigned ? driverName : 'Awaiting driver'}
            </Text>
            <Text
              style={{
                fontSize: 11,
                marginTop: 1,
                fontWeight: '700',
                color: thread === 'shop' ? '#4F46E5' : driverAssigned ? '#10B981' : '#9CA3AF',
              }}
            >
              {thread === 'shop' ? 'Care team · stain desk' : driverAssigned ? 'Online · Driver' : 'Looking for a nearby driver'}
            </Text>
          </View>
        </PressableScale>

        <PressableScale onPress={onCall} scaleTo={0.9} haptic="medium">
          <View
            style={{
              width: 38,
              height: 38,
              borderRadius: 19,
              backgroundColor: thread === 'shop' || driverPhone ? '#ECFDF5' : '#F1F0F5',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: thread === 'shop' || driverPhone ? 1 : 0.5,
            }}
          >
            <Phone size={16} weight="fill" color={thread === 'shop' || driverPhone ? '#10B981' : '#9CA3AF'} />
          </View>
        </PressableScale>
      </View>

      {pilotShop ? (
        <View style={{ flexDirection: 'row', paddingHorizontal: 12, paddingTop: 8, gap: 8 }}>
          {(['driver', 'shop'] as const).map((t) => {
            const active = thread === t;
            return (
              <PressableScale
                key={t}
                onPress={() => {
                  void hapticLight();
                  setThread(t);
                }}
                scaleTo={0.97}
                style={{
                  flex: 1,
                  paddingVertical: 10,
                  borderRadius: 16,
                  backgroundColor: active ? colors.primary : '#fff',
                  borderWidth: 1,
                  borderColor: active ? colors.primary : 'rgba(0,0,0,0.06)',
                  alignItems: 'center',
                }}
              >
                <Text style={{ fontWeight: '900', fontSize: 12, color: active ? '#fff' : '#1D1D1F' }}>
                  {t === 'driver' ? 'Driver' : 'Shop'}
                </Text>
              </PressableScale>
            );
          })}
        </View>
      ) : null}

      <View style={{ paddingHorizontal: 16, paddingTop: 10 }}>
        <View
          style={{
            alignSelf: 'flex-start',
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderRadius: 12,
            backgroundColor: '#fff',
            borderWidth: 1,
            borderColor: 'rgba(0,0,0,0.05)',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <CheckSquareOffset size={11} weight="fill" color={colors.primary} />
          <Text style={{ fontSize: 10, color: '#1D1D1F', fontWeight: '800', letterSpacing: 0.4 }}>
            ORDER #{orderCode}
          </Text>
        </View>
      </View>

      {messages.length <= 1 ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 }}>
          <View
            style={{
              width: 70,
              height: 70,
              borderRadius: 24,
              backgroundColor: '#fff',
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1,
              borderColor: 'rgba(0,0,0,0.05)',
            }}
          >
            <ShieldCheck size={32} weight="duotone" color={colors.primary} />
          </View>
          <Text style={{ fontSize: 15, fontWeight: '800', color: '#1D1D1F', marginTop: 14 }}>
            Your conversation starts here
          </Text>
          <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 6, textAlign: 'center', lineHeight: 17 }}>
            {composerLocked && thread === 'driver'
              ? 'Once a driver accepts your order, you can ping them instantly from this tab.'
              : thread === 'shop'
                ? 'Attach close-ups of stains or care labels — the shop verifies before detergent touches fabric.'
                : `${driverName.split(' ')[0]} will reply as soon as they are free.`}
          </Text>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{
            paddingHorizontal: 12,
            paddingTop: 12,
            paddingBottom: 12,
            gap: 4,
          }}
          renderItem={({ item, index }) => {
            const prev = messages[index - 1];
            const showTime =
              !prev ||
              prev.sender !== item.sender ||
              item.createdAt - prev.createdAt > 5 * 60_000;
            if (item.sender === 'system') {
              return (
                <View style={{ alignItems: 'center', marginVertical: 10 }}>
                  <View
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 5,
                      borderRadius: 12,
                      backgroundColor: 'rgba(0,0,0,0.05)',
                    }}
                  >
                    <Text style={{ fontSize: 11, color: '#6B7280', fontWeight: '700' }}>{item.text}</Text>
                  </View>
                </View>
              );
            }
            const isMe = item.sender === 'customer';
            const incomingBg =
              item.sender === 'shop' ? '#EEF2FF' : '#fff';
            const fgIncoming =
              item.sender === 'shop' ? '#312E81' : '#1D1D1F';
            const borderForIncoming =
              item.sender === 'driver' ? 'rgba(59,130,246,0.35)' : 'rgba(0,0,0,0.05)';
            return (
              <ChatBubble
                text={item.text}
                isMe={isMe}
                time={item.createdAt}
                showTime={showTime}
                primary={isMe ? colors.primary : incomingBg}
                fg={isMe ? '#fff' : fgIncoming}
                borderColor={isMe ? 'transparent' : borderForIncoming}
                label={item.sender === 'shop' ? 'Shop' : item.sender === 'driver' ? 'Driver' : undefined}
              />
            );
          }}
        />
      )}

      {!composerLocked ? (
        <ScrollView
          horizontal
          keyboardShouldPersistTaps="handled"
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 12, gap: 8, paddingBottom: 8 }}
        >
          {quickPool.map((q) => (
            <PressableScale key={q} onPress={() => send(q)} scaleTo={0.96}>
              <View
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 14,
                  backgroundColor: '#fff',
                  borderWidth: 1,
                  borderColor: 'rgba(0,0,0,0.05)',
                  maxWidth: 220,
                }}
              >
                <Text style={{ fontSize: 12, color: '#1D1D1F', fontWeight: '700' }} numberOfLines={2}>
                  {q}
                </Text>
              </View>
            </PressableScale>
          ))}
        </ScrollView>
      ) : null}

      <View
        style={{
          paddingHorizontal: 10,
          paddingTop: 6,
          paddingBottom: insets.bottom + 8,
          backgroundColor: '#FFFFFFEE',
          borderTopWidth: 1,
          borderTopColor: 'rgba(0,0,0,0.05)',
          flexDirection: 'row',
          alignItems: 'flex-end',
          gap: 8,
        }}
      >
        <Pressable
          onPress={onShareLocation}
          disabled={composerLocked}
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: composerLocked ? '#F1F0F5' : '#F5F1FC',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 2,
            opacity: composerLocked ? 0.5 : 1,
          }}
        >
          <MapPin size={18} weight="fill" color={composerLocked ? '#9CA3AF' : colors.primary} />
        </Pressable>

        {pilotShop && thread === 'shop' && !composerLocked ? (
          <Pressable
            onPress={() => void onPickPhoto()}
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: '#EEF2FF',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 2,
            }}
          >
            <Camera size={18} weight="fill" color="#4F46E5" />
          </Pressable>
        ) : null}

        <View
          style={{
            flex: 1,
            minHeight: 40,
            borderRadius: 22,
            backgroundColor: '#fff',
            borderWidth: 1,
            borderColor: 'rgba(0,0,0,0.06)',
            paddingHorizontal: 14,
            paddingTop: 8,
            paddingBottom: 8,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            opacity: composerLocked ? 0.6 : 1,
          }}
        >
          <TextInput
            value={text}
            onChangeText={setText}
            editable={!composerLocked}
            placeholder={
              composerLocked ? 'Driver chat opens after assignment' : thread === 'shop' ? 'Message the shop floor' : 'Message driver'
            }
            placeholderTextColor="#9CA3AF"
            multiline
            style={{
              flex: 1,
              fontSize: 14,
              color: '#1D1D1F',
              maxHeight: 100,
              paddingTop: Platform.OS === 'ios' ? 4 : 0,
            }}
            onSubmitEditing={() => send()}
          />
        </View>

        <PressableScale onPress={() => send()} scaleTo={0.9} haptic="medium" disabled={!canSend}>
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: canSend ? colors.primary : '#E5E7EB',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <PaperPlaneRight size={18} weight="fill" color="#fff" />
          </View>
        </PressableScale>
      </View>
    </KeyboardAvoidingView>
  );
}

function ChatBubble({
  text,
  isMe,
  time,
  showTime,
  primary,
  fg,
  borderColor,
  label,
}: {
  text: string;
  isMe: boolean;
  time: number;
  showTime: boolean;
  primary: string;
  fg: string;
  borderColor: string;
  label?: string;
}) {
  const t = new Date(time).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const uri = chatPhotoUri(text);
  return (
    <View style={{ width: '100%' }}>
      {showTime ? (
        <Text style={{ alignSelf: 'center', color: '#9CA3AF', fontSize: 10, fontWeight: '700', marginVertical: 6 }}>
          {t}
        </Text>
      ) : null}
      {label && !isMe ? (
        <Text style={{ fontSize: 9, fontWeight: '800', color: '#9CA3AF', marginBottom: 4, marginLeft: 4 }}>{label}</Text>
      ) : null}
      <View
        style={{
          alignSelf: isMe ? 'flex-end' : 'flex-start',
          maxWidth: '80%',
          paddingHorizontal: uri ? 6 : 14,
          paddingVertical: uri ? 6 : 9,
          marginVertical: 1,
          borderRadius: 22,
          borderBottomRightRadius: isMe ? 6 : 22,
          borderBottomLeftRadius: isMe ? 22 : 6,
          backgroundColor: primary,
          borderWidth: isMe ? 0 : 1,
          borderColor: isMe ? 'transparent' : borderColor,
          overflow: 'hidden',
        }}
      >
        {uri ? (
          <Image source={{ uri }} style={{ width: 200, height: 160, borderRadius: 18 }} resizeMode="cover" />
        ) : (
          <Text style={{ fontSize: 14, lineHeight: 19, color: fg, fontWeight: '500' }}>{text}</Text>
        )}
      </View>
      {isMe ? (
        <View style={{ alignSelf: 'flex-end', flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 1, marginRight: 6 }}>
          <CheckCircle size={11} weight="fill" color="#9CA3AF" />
          <Text style={{ fontSize: 9, color: '#9CA3AF', fontWeight: '700' }}>Sent</Text>
        </View>
      ) : null}
    </View>
  );
}
