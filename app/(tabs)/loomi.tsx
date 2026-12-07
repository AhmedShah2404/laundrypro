import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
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
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  ArrowLeft,
  ClockCounterClockwise,
  Confetti,
  PaperPlaneTilt,
  ShieldCheck,
  Sparkle,
  TShirt,
} from 'phosphor-react-native';

import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { useConfig } from '@/context/ConfigContext';
import { useOrdersState } from '@/context/ShoppingContext';
import { hapticLight, hapticSuccess } from '@/lib/haptics';
import { dismissOrFallback, FALLBACK_HOME } from '@/lib/navigation';
import { PressableScale } from '@/components/ui/PressableScale';
import { FadeInUp } from '@/components/ui/FadeInUp';
import { firebaseAssistantSuggest } from '@/services/mlFunctions';

type Msg =
  | { id: string; role: 'assistant'; kind: 'greeting'; title: string; text: string }
  | { id: string; role: 'user'; text: string }
  | {
      id: string;
      role: 'assistant';
      kind: 'list';
      intro: string;
      items: string[];
      outro?: string;
      cta?: { primary: string; secondary: string };
    }
  | { id: string; role: 'assistant'; kind: 'simple'; text: string }
  | { id: string; role: 'assistant'; kind: 'typing' };

const SUGGESTIONS = [
  { label: "Where's my order?", emoji: '📦' },
  { label: 'Reorder last order', emoji: '🔁' },
  { label: 'What removes coffee stains?', emoji: '☕' },
];

export default function LoomiScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { config } = useConfig();
  const { orders } = useOrdersState();
  const firstName = user?.fullName?.split(/\s+/)[0] ?? 'there';

  const greetingSeed = useMemo<Msg[]>(
    () => [
      {
        id: 'greet',
        role: 'assistant',
        kind: 'greeting',
        title: `Hi ${firstName}`,
        text:
          "I'm Loomi — tracking, care tips, pricing from your catalog snapshot, or quick reorder help. What's on your mind?",
      },
    ],
    [firstName],
  );

  const [messages, setMessages] = useState<Msg[]>(() => []);
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 0) return greetingSeed;
      if (prev.length === 1 && prev[0].id === 'greet') return greetingSeed;
      return prev;
    });
  }, [greetingSeed]);

  const [input, setInput] = useState('');
  const scrollRef = useRef<ScrollView>(null);

  const assistantContext = useMemo(
    () => {
      const active = orders
        .filter((o) => o.status !== 'delivered' && o.status !== 'cancelled')
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 8);
      const recent = [...orders].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5);
      const catalogSample = (config.customItems ?? [])
        .filter((i) => i.enabled)
        .slice(0, 45)
        .map((i) => ({
          id: i.id,
          titleEn: i.titleEn,
          titleAr: i.titleAr,
          basePrice: i.basePrice,
          category: i.category,
          services: i.services ?? {},
        }));
      return {
        userName: user?.fullName ?? firstName,
        activeOrdersJSON: JSON.stringify(
          active.map((o) => ({
            id: o.id,
            status: o.status,
            etaMinutes: o.etaMinutes ?? null,
            total: o.total,
            preview: o.lines.slice(0, 4).map((l) => `${l.titleText} ×${l.quantity}`),
          })),
        ),
        recentOrdersJSON: JSON.stringify(
          recent.map((o) => ({ id: o.id, status: o.status, total: o.total, createdAt: o.createdAt })),
        ),
        storeStatus: `${config.storeStatus}`,
        catalogSummaryJSON: JSON.stringify({
          multiplierWi: config.washIronMultiplier,
          multiplierDc: config.dryCleanMultiplier,
          items: catalogSample,
        }),
      };
    },
    [orders, config, user?.fullName, firstName],
  );

  // Online status pulse
  const dotPulse = useSharedValue(1);
  const dotStyle = useAnimatedStyle(() => ({ opacity: dotPulse.value }));
  useEffect(() => {
    dotPulse.value = withRepeat(
      withSequence(
        withTiming(0.4, { duration: 900, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 900, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
    return () => cancelAnimation(dotPulse);
  }, [dotPulse]);

  const send = async (text?: string) => {
    const value = (text ?? input).trim();
    if (!value) return;
    void hapticLight();
    const userMsg: Msg = { id: `u-${Date.now()}`, role: 'user', text: value };
    const typing: Msg = { id: `t-${Date.now()}`, role: 'assistant', kind: 'typing' };
    setMessages((prev) => [...prev, userMsg, typing]);
    setInput('');
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);

    let reply = pickReply(value);
    try {
      const cloud = await firebaseAssistantSuggest(value, assistantContext);
      if (cloud?.reply?.trim()) reply = cloud.reply.trim();
      const act = cloud?.assistantAction;
      const oid = cloud?.assistantOrderId?.trim();
      if (act === 'track' && oid) {
        setTimeout(() => router.push({ pathname: '/tracking', params: { orderId: oid } }), 380);
      } else if (act === 'reorder' && oid) {
        setTimeout(() => router.push({ pathname: '/reorder', params: { lastOrderId: oid } }), 380);
      }
    } catch {
      // scripted fallback stays
    }

    void hapticSuccess();
    setMessages((prev) =>
      prev.filter((m) => !(m.role === 'assistant' && (m as { kind?: string }).kind === 'typing')).concat({
        id: `a-${Date.now()}`,
        role: 'assistant',
        kind: 'simple',
        text: reply,
      }),
    );
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      {/* Header */}
      <View
        style={{
          paddingTop: insets.top + 6,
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
          <PressableScale
            onPress={() => dismissOrFallback(FALLBACK_HOME)}
            scaleTo={0.92}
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

          <LinearGradient
            colors={[colors.gradientFrom, colors.gradientTo]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              width: 44,
              height: 44,
              borderRadius: 14,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Sparkle size={22} weight="fill" color="#fff" />
          </LinearGradient>

          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: '#1D1D1F', letterSpacing: -0.3 }}>
              Loomi assistant
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
              <Animated.View
                style={[
                  {
                    width: 7,
                    height: 7,
                    borderRadius: 3.5,
                    backgroundColor: '#10B981',
                  },
                  dotStyle,
                ]}
              />
              <Text style={{ fontSize: 11, color: '#10B981', fontWeight: '800' }}>Online · replies in seconds</Text>
            </View>
          </View>
          <PressableScale
            scaleTo={0.92}
            onPress={() => {
              void hapticLight();
              setMessages(greetingSeed);
            }}
            style={{
              width: 40,
              height: 40,
              borderRadius: 14,
              backgroundColor: '#F5F1FC',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ClockCounterClockwise size={18} weight="regular" color={colors.primary} />
          </PressableScale>
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 0}
      >
        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingTop: 18,
            paddingBottom: 20,
            gap: 12,
          }}
        >
          {messages.map((m) => (
            <Bubble key={m.id} m={m} onChip={(t) => void send(t)} />
          ))}
        </ScrollView>

        {/* Composer */}
        <View
          style={{
            paddingHorizontal: 14,
            paddingTop: 10,
            paddingBottom: 130,
            backgroundColor: '#fff',
            borderTopWidth: 1,
            borderTopColor: 'rgba(0,0,0,0.05)',
          }}
        >
          {/* Suggestions */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingHorizontal: 4, paddingBottom: 10 }}
          >
            {SUGGESTIONS.map((s) => (
              <PressableScale
                key={s.label}
                onPress={() => void send(s.label)}
                scaleTo={0.96}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 14,
                  paddingVertical: 9,
                  borderRadius: 16,
                  backgroundColor: '#F5F1FC',
                }}
              >
                <Text style={{ fontSize: 14 }}>{s.emoji}</Text>
                <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '800' }}>
                  {s.label}
                </Text>
              </PressableScale>
            ))}
          </ScrollView>

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: '#F8F7FB',
              borderRadius: 26,
              paddingLeft: 18,
              paddingRight: 6,
              height: 52,
              gap: 8,
            }}
          >
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder="Ask Loomi anything…"
              placeholderTextColor="#9CA3AF"
              onSubmitEditing={() => send()}
              returnKeyType="send"
              style={{
                flex: 1,
                fontSize: 14,
                color: '#1D1D1F',
                fontWeight: '600',
                letterSpacing: 0,
              }}
            />
            <PressableScale
              onPress={() => void send()}
              scaleTo={0.9}
              haptic="success"
              disabled={!input.trim()}
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                overflow: 'hidden',
                opacity: input.trim() ? 1 : 0.5,
              }}
            >
              <LinearGradient
                colors={[colors.gradientFrom, colors.gradientTo]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
              >
                <PaperPlaneTilt size={18} weight="fill" color="#fff" />
              </LinearGradient>
            </PressableScale>
          </View>

          {/* Trust micro-line */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8, justifyContent: 'center' }}>
            <ShieldCheck size={11} weight="fill" color="#9CA3AF" />
            <Text style={{ fontSize: 10, color: '#9CA3AF', fontWeight: '700' }}>
              Loomi never reads your personal info
            </Text>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

function Bubble({ m, onChip }: { m: Msg; onChip: (text: string) => void }) {
  const { colors } = useTheme();

  if (m.role === 'assistant' && m.kind === 'greeting') {
    return (
      <LinearGradient
        colors={[colors.gradientFrom, colors.gradientTo]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          borderRadius: 22,
          borderBottomLeftRadius: 6,
          padding: 18,
          alignSelf: 'flex-start',
          maxWidth: '88%',
          shadowColor: '#240454',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.18,
          shadowRadius: 12,
        }}
      >
        <Text style={{ color: '#fff', fontSize: 18, fontWeight: '800', marginBottom: 6 }}>
          {m.title}
        </Text>
        <Text style={{ color: 'rgba(255,255,255,0.92)', fontSize: 14, lineHeight: 20 }}>{m.text}</Text>
      </LinearGradient>
    );
  }

  if (m.role === 'user') {
    return (
      <View
        style={{
          alignSelf: 'flex-end',
          maxWidth: '82%',
          backgroundColor: '#240454',
          padding: 14,
          borderRadius: 20,
          borderBottomRightRadius: 6,
        }}
      >
        <Text style={{ color: '#fff', fontSize: 14, lineHeight: 20, fontWeight: '600' }}>{m.text}</Text>
      </View>
    );
  }

  if (m.role === 'assistant' && m.kind === 'typing') {
    return (
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-end',
          gap: 8,
          alignSelf: 'flex-start',
        }}
      >
        <Avatar />
        <View
          style={{
            backgroundColor: '#fff',
            paddingHorizontal: 16,
            paddingVertical: 12,
            borderRadius: 20,
            borderBottomLeftRadius: 6,
            borderWidth: 1,
            borderColor: 'rgba(0,0,0,0.05)',
          }}
        >
          <TypingDots />
        </View>
      </View>
    );
  }

  if (m.role === 'assistant' && m.kind === 'simple') {
    return (
      <FadeInUp delay={0} style={{ alignSelf: 'flex-start', maxWidth: '88%' }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
          <Avatar />
          <View style={{ flex: 1, gap: 8 }}>
            <View
              style={{
                backgroundColor: '#fff',
                padding: 14,
                borderRadius: 20,
                borderBottomLeftRadius: 6,
                borderWidth: 1,
                borderColor: 'rgba(0,0,0,0.05)',
              }}
            >
              <Text style={{ color: '#1D1D1F', fontSize: 14, lineHeight: 20 }}>{m.text}</Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 6, paddingRight: 4 }}
            >
              {SUGGESTIONS.map((s) => (
                <PressableScale
                  key={s.label}
                  onPress={() => onChip(s.label)}
                  scaleTo={0.96}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 5,
                    paddingHorizontal: 11,
                    paddingVertical: 7,
                    borderRadius: 14,
                    backgroundColor: '#F5F1FC',
                  }}
                >
                  <Text style={{ fontSize: 12 }}>{s.emoji}</Text>
                  <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '800' }}>
                    {s.label}
                  </Text>
                </PressableScale>
              ))}
            </ScrollView>
          </View>
        </View>
      </FadeInUp>
    );
  }

  // List
  if (m.role === 'assistant' && m.kind === 'list') {
    return (
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-end',
          gap: 8,
          alignSelf: 'flex-start',
          maxWidth: '92%',
        }}
      >
        <Avatar />
        <View
          style={{
            flex: 1,
            backgroundColor: '#fff',
            padding: 16,
            borderRadius: 22,
            borderBottomLeftRadius: 6,
            borderWidth: 1,
            borderColor: 'rgba(0,0,0,0.05)',
          }}
        >
          <Text style={{ color: '#1D1D1F', fontSize: 14, lineHeight: 20, marginBottom: 10 }}>
            {m.intro}
          </Text>
          <View style={{ gap: 8 }}>
            {m.items.map((it, i) => (
              <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                <View
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 11,
                    backgroundColor: '#F5F1FC',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginTop: 1,
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: colors.primary }}>{i + 1}</Text>
                </View>
                <Text style={{ flex: 1, color: '#1D1D1F', fontSize: 14, lineHeight: 20 }}>{it}</Text>
              </View>
            ))}
          </View>
          {m.outro ? (
            <Text style={{ color: '#1D1D1F', fontSize: 14, lineHeight: 20, marginTop: 14 }}>
              {m.outro}
            </Text>
          ) : null}
          {m.cta ? (
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
              <PressableScale
                onPress={() => router.push('/schedule')}
                scaleTo={0.96}
                haptic="medium"
                style={{ borderRadius: 14, overflow: 'hidden' }}
              >
                <LinearGradient
                  colors={[colors.gradientFrom, colors.gradientTo]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <TShirt size={14} weight="fill" color="#fff" />
                  <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>{m.cta.primary}</Text>
                </LinearGradient>
              </PressableScale>
              <PressableScale
                onPress={() => router.push('/offers')}
                scaleTo={0.96}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  borderRadius: 14,
                  backgroundColor: '#F5F1FC',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Confetti size={14} weight="fill" color={colors.primary} />
                <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '800' }}>{m.cta.secondary}</Text>
              </PressableScale>
            </View>
          ) : null}
        </View>
      </View>
    );
  }

  return null;
}

function Avatar() {
  const { colors } = useTheme();
  return (
    <LinearGradient
      colors={[colors.gradientFrom, colors.gradientTo]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{
        width: 30,
        height: 30,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Sparkle size={16} weight="fill" color="#fff" />
    </LinearGradient>
  );
}

function TypingDots() {
  const s0 = useSharedValue(1);
  const s1 = useSharedValue(1);
  const s2 = useSharedValue(1);

  useEffect(() => {
    const bounce = (delay: number) =>
      withRepeat(
        withSequence(
          withDelay(delay, withSpring(1.35, { damping: 8, stiffness: 220 })),
          withSpring(1, { damping: 10, stiffness: 260 }),
          withDelay(120, withTiming(1, { duration: 0 })),
        ),
        -1,
      );
    s0.value = bounce(0);
    s1.value = bounce(110);
    s2.value = bounce(220);
    return () => {
      cancelAnimation(s0);
      cancelAnimation(s1);
      cancelAnimation(s2);
    };
  }, [s0, s1, s2]);

  const a0 = useAnimatedStyle(() => ({ transform: [{ scale: s0.value }] }));
  const a1 = useAnimatedStyle(() => ({ transform: [{ scale: s1.value }] }));
  const a2 = useAnimatedStyle(() => ({ transform: [{ scale: s2.value }] }));

  const base = {
    width: 7 as const,
    height: 7 as const,
    borderRadius: 4 as const,
    backgroundColor: '#9CA3AF',
  };

  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      <Animated.View key={0} style={[base, a0]} />
      <Animated.View key={1} style={[base, a1]} />
      <Animated.View key={2} style={[base, a2]} />
    </View>
  );
}

function pickReply(prompt: string): string {
  const p = prompt.toLowerCase();
  if (p.includes('price') || p.includes('cost') || p.includes('pricing')) {
    return 'Most thobes start at 6 SAR for wash & press. Dry-cleaning premium garments (abayas, suits) starts at 9 SAR. Tap "See pricing" anytime in the home tab for the full menu.';
  }
  if (p.includes('schedule') || p.includes('pickup') || p.includes('book')) {
    return 'I can schedule a pickup for you. Tap the home tab and pick a window — Now, Today 6 PM, or Tomorrow 9 AM. Express pickup arrives in 25 minutes.';
  }
  if (p.includes('offer') || p.includes('promo') || p.includes('coupon') || p.includes('discount')) {
    return 'Today I can offer 20% off your first dry-clean order with code LOOMI20. Want me to apply it to your basket?';
  }
  if (p.includes('stain')) {
    return 'For most stains: blot, never rub. Apply cold water from the back. For oil-based stains, dust with cornstarch first. Bring it to us and we will finish the job — included in the standard wash price.';
  }
  if (p.includes('fabric') || p.includes('care') || p.includes('silk') || p.includes('wool')) {
    return 'Silk and wool need cool water and gentle agitation. We hand-finish all premium fabrics and steam-press by default — no extra charge.';
  }
  return 'Got it! I have logged this. A Loomi specialist will follow up within minutes if you want a human touch — or ask me anything else in the meantime.';
}
