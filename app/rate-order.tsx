import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, Text, TextInput, View, useWindowDimensions } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { doc, getDoc } from 'firebase/firestore';
import { CheckCircle, Star, X } from 'phosphor-react-native';

import { useOrdersState } from '@/context/ShoppingContext';
import { useToast } from '@/context/ToastContext';
import { dismissOrFallback, FALLBACK_ORDERS } from '@/lib/navigation';
import { PressableScale } from '@/components/ui/PressableScale';
import { submitCustomerOrderRatingCall } from '@/services/orderRatingCallable';
import { getFirebaseDb, hasFirebaseConfig } from '@/services/firebase';
import { hapticHeavy, hapticLight, hapticSuccess } from '@/lib/haptics';
import { logEvent } from '@/lib/logger';

type StarN = 1 | 2 | 3 | 4 | 5;

const TAGS_5 = ['On time', 'Friendly', 'Careful with clothes', 'Professional'];
const TAGS_MID = ['Slightly late', 'Good overall'];
const TAGS_LOW = ['Late', 'Damaged item', 'Unprofessional'];

function tagPoolFor(stars: StarN): string[] {
  if (stars >= 5) return TAGS_5;
  if (stars >= 3) return TAGS_MID;
  return TAGS_LOW;
}

function initialsFrom(name: string): string {
  const p = name.trim().split(/\s+/).filter(Boolean);
  if (!p.length) return 'DR';
  const a = p[0]!.slice(0, 1).toUpperCase();
  const b = p.length > 1 ? p[p.length - 1]!.slice(0, 1).toUpperCase() : '';
  return (a + b).slice(0, 2);
}

export default function RateOrderScreen() {
  const params = useLocalSearchParams<{ orderId?: string }>();
  const insets = useSafeAreaInsets();
  const { orders } = useOrdersState();
  const { showToast } = useToast();
  const { height } = useWindowDimensions();

  const order = useMemo(
    () => orders.find((o) => o.id === params.orderId) ?? null,
    [orders, params.orderId],
  );

  const [driverName, setDriverName] = useState('Your driver');
  const [stars, setStars] = useState<StarN>(5);
  const [tags, setTags] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (!order?.driverUid || !hasFirebaseConfig()) return;
    let cancelled = false;
    void (async () => {
      try {
        const snap = await getDoc(doc(getFirebaseDb(), 'drivers', order.driverUid!));
        const nm = typeof (snap.data() as { name?: string })?.name === 'string'
          ? String((snap.data() as { name: string }).name).trim()
          : '';
        if (!cancelled && nm) setDriverName(nm);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [order?.driverUid]);

  const slide = useSharedValue(height);
  useEffect(() => {
    slide.value = withSpring(0, { damping: 22, stiffness: 200 });
  }, [slide, height]);

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: slide.value }],
  }));

  const tagPool = useMemo(() => tagPoolFor(stars), [stars]);

  const toggleTag = (tag: string) => {
    void hapticLight();
    setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const onSubmit = async () => {
    if (!order) return;
    if (submitting || sent) return;
    void hapticHeavy();
    setSubmitting(true);
    try {
      const res = await submitCustomerOrderRatingCall({
        orderId: order.id,
        stars,
        tags,
        comment: comment.trim(),
      });
      if (!res.ok) {
        logEvent('warn', 'rating.submit.failed', { message: res.error });
        showToast({
          kind: 'error',
          title: 'Could not send review',
          message: res.error ?? 'Try again in a minute.',
        });
        setSubmitting(false);
        return;
      }
      setSent(true);
      void hapticSuccess();
      slide.value = withTiming(height, { duration: 320 });
      setTimeout(() => setVisible(false), 340);
      setTimeout(() => router.replace('/(tabs)/orders'), 480);
    } finally {
      setSubmitting(false);
    }
  };

  if (!order) {
    return (
      <View style={{ flex: 1, backgroundColor: '#0B0320', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Text style={{ color: '#fff', fontWeight: '800', textAlign: 'center' }}>
          Order not loaded. Pull to refresh Orders, then try again.
        </Text>
      </View>
    );
  }

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={() => dismissOrFallback(FALLBACK_ORDERS)}>
      <View style={{ flex: 1, backgroundColor: 'rgba(14,11,43,0.62)', justifyContent: 'flex-end' }}>
        <Pressable style={{ flex: 1 }} onPress={() => dismissOrFallback(FALLBACK_ORDERS)} />

        <Animated.View
          style={[
            sheetStyle,
            {
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              backgroundColor: '#fff',
              paddingBottom: insets.bottom + 20,
              paddingHorizontal: 20,
              paddingTop: 14,
              minHeight: height * 0.58,
              shadowColor: '#240454',
              shadowOffset: { width: 0, height: -8 },
              shadowOpacity: 0.18,
              shadowRadius: 22,
              elevation: 14,
            },
          ]}
        >
          <View style={{ alignItems: 'center', marginBottom: 10 }}>
            <View style={{ width: 42, height: 5, borderRadius: 3, backgroundColor: '#E5E7EB' }} />
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 18 }}>
            <View
              style={{
                width: 52,
                height: 52,
                borderRadius: 26,
                backgroundColor: '#F5F1FC',
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: 14,
              }}
            >
              <Text style={{ fontSize: 18, fontWeight: '900', color: '#240454' }}>{initialsFrom(driverName)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: '800', color: '#9CA3AF', letterSpacing: 0.4 }}>
                DRIVER
              </Text>
              <Text style={{ fontSize: 20, fontWeight: '900', color: '#1D1D1F', letterSpacing: -0.35 }}>{driverName}</Text>
              <Text style={{ fontSize: 12, color: '#9CA3AF', marginTop: 2 }}>#{order.id.slice(-6).toUpperCase()}</Text>
            </View>
            <PressableScale onPress={() => dismissOrFallback(FALLBACK_ORDERS)} scaleTo={0.92}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 14,
                  backgroundColor: '#F3F4F6',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={18} weight="bold" color="#6B7280" />
              </View>
            </PressableScale>
          </View>

          <Text style={{ fontSize: 22, fontWeight: '900', color: '#1D1D1F', letterSpacing: -0.5, marginBottom: 14 }}>
            How was your delivery?
          </Text>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 18, paddingHorizontal: 2 }}>
            {([1, 2, 3, 4, 5] as StarN[]).map((n) => (
              <AnimatedStar key={n} index={n} filled={stars >= n} onPress={() => setStars(n)} />
            ))}
          </View>

          <Text style={{ fontSize: 12, fontWeight: '900', color: '#6B7280', letterSpacing: 0.35, marginBottom: 10 }}>Quick tags</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
            {tagPool.map((tg) => {
              const on = tags.includes(tg);
              return (
                <PressableScale key={tg} onPress={() => toggleTag(tg)} scaleTo={0.95}>
                  <View
                    style={{
                      paddingHorizontal: 13,
                      paddingVertical: 8,
                      borderRadius: 14,
                      backgroundColor: on ? '#240454' : '#F6F5F9',
                      borderWidth: 1,
                      borderColor: on ? '#240454' : 'transparent',
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: on ? '#fff' : '#1D1D1F' }}>{tg}</Text>
                  </View>
                </PressableScale>
              );
            })}
          </View>

          <Text style={{ fontSize: 12, fontWeight: '900', color: '#6B7280', marginBottom: 8 }}>Anything else?</Text>
          <TextInput
            value={comment}
            onChangeText={setComment}
            placeholder="Optional…"
            placeholderTextColor="#9CA3AF"
            multiline
            style={{
              minHeight: 88,
              backgroundColor: '#F8F8FA',
              borderRadius: 16,
              padding: 14,
              fontSize: 14,
              color: '#1D1D1F',
              textAlignVertical: 'top',
              marginBottom: 18,
            }}
          />

          <View
            style={{
              borderRadius: 18,
              overflow: 'hidden',
              backgroundColor: sent ? '#10B981' : '#240454',
            }}
          >
            <PressableScale
              onPress={() => void onSubmit()}
              disabled={submitting || sent}
              scaleTo={0.97}
              style={{
                flexDirection: 'row',
                justifyContent: 'center',
                alignItems: 'center',
                gap: 10,
                paddingVertical: 16,
              }}
            >
              {sent ? (
                <>
                  <CheckCircle size={22} weight="fill" color="#fff" />
                  <Text style={{ color: '#fff', fontSize: 16, fontWeight: '900' }}>Saved</Text>
                </>
              ) : (
                <>
                  <Star size={18} weight="fill" color="#FFB200" />
                  <Text style={{ color: '#fff', fontSize: 16, fontWeight: '900' }}>{submitting ? 'Sending…' : 'Send Review'}</Text>
                </>
              )}
            </PressableScale>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

function AnimatedStar({
  index,
  filled,
  onPress,
}: {
  index: StarN;
  filled: boolean;
  onPress: () => void;
}) {
  const delay = Math.max(0, (index - 1) * 40);
  const pop = useSharedValue(1);

  useEffect(() => {
    if (!filled) {
      pop.value = 1;
      return;
    }
    pop.value = withDelay(
      delay,
      withSequence(withSpring(1.3, { damping: 11, stiffness: 240 }), withSpring(1, { damping: 12, stiffness: 220 })),
    );
  }, [delay, filled, pop]);

  const sty = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  return (
    <PressableScale
      onPress={() => {
        void hapticLight();
        onPress();
      }}
      scaleTo={0.9}
      style={{ paddingHorizontal: 2 }}
    >
      <Animated.View style={[{ paddingVertical: 2 }, sty]}>
        <Star size={44} weight={filled ? 'fill' : 'regular'} color={filled ? '#FFB200' : '#D1D5DB'} />
      </Animated.View>
    </PressableScale>
  );
}
