import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Share, Text, View } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  ArrowLeft,
  ArrowsClockwise,
  CheckCircle,
  Copy,
  Gift as GiftIcon,
  ShareNetwork,
  Sparkle,
  UsersThree,
} from 'phosphor-react-native';

import { dismissOrFallback, FALLBACK_PROFILE } from '@/lib/navigation';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { hapticLight, hapticSuccess } from '@/lib/haptics';
import { PressableScale } from '@/components/ui/PressableScale';

function makeCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'LOOMI-';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export default function GiftScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const [code, setCode] = useState<string>(() => makeCode());
  const [justCopied, setJustCopied] = useState(false);

  const scaleCard = useSharedValue(1);
  useEffect(() => {
    scaleCard.value = 0.88;
    scaleCard.value = withSpring(1, { damping: 12, stiffness: 200 });
  }, [code, scaleCard]);

  const cardAnim = useAnimatedStyle(() => ({
    transform: [{ scale: scaleCard.value }],
  }));

  const message = useMemo(
    () => `Try Loomi — premium laundry, on demand. Use my code ${code} for 25 SAR off your first order.`,
    [code],
  );

  const onCopy = async () => {
    void hapticSuccess();
    setJustCopied(true);
    try {
      const Clipboard = await import('expo-clipboard');
      await Clipboard.setStringAsync(code);
      showToast({ kind: 'success', title: 'Copied to clipboard', message: code });
    } catch {
      showToast({ kind: 'error', title: 'Copy failed', message: 'Clipboard not available.' });
    }
    setTimeout(() => setJustCopied(false), 1600);
  };

  const onShare = async () => {
    void hapticLight();
    try {
      await Share.share({ message });
    } catch {
      // user cancelled
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#FAFAFB' }}>
      {/* Hero */}
      <LinearGradient
        colors={[colors.gradientFrom, colors.gradientTo]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          paddingTop: insets.top + 12,
          paddingBottom: 60,
          paddingHorizontal: 18,
          borderBottomLeftRadius: 36,
          borderBottomRightRadius: 36,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <PressableScale
            onPress={() => dismissOrFallback(FALLBACK_PROFILE)}
            scaleTo={0.92}
            style={{
              width: 40,
              height: 40,
              borderRadius: 14,
              backgroundColor: 'rgba(255,255,255,0.16)',
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.22)',
            }}
          >
            <ArrowLeft size={18} weight="bold" color="#fff" />
          </PressableScale>
          <Text style={{ flex: 1, color: '#fff', fontSize: 17, fontWeight: '800' }}>Refer & earn</Text>
        </View>

        <View style={{ alignItems: 'center', marginTop: 22 }}>
          <View
            style={{
              width: 84,
              height: 84,
              borderRadius: 28,
              backgroundColor: 'rgba(255,255,255,0.16)',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.24)',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 14,
            }}
          >
            <GiftIcon size={42} weight="fill" color="#fff" />
          </View>
          <Text style={{ color: '#fff', fontSize: 26, fontWeight: '800', letterSpacing: -0.5 }}>
            Give 25 · Get 25
          </Text>
          <Text
            style={{
              color: 'rgba(255,255,255,0.82)',
              fontSize: 13,
              marginTop: 6,
              textAlign: 'center',
              paddingHorizontal: 28,
              lineHeight: 19,
            }}
          >
            Share your code. Friends save 25 SAR on their first order, and you earn 25 SAR Loomi credit.
          </Text>
        </View>
      </LinearGradient>

      <View style={{ paddingHorizontal: 18 }}>
        {/* Code card */}
        <Animated.View
          style={[
            {
            marginTop: -36,
            backgroundColor: '#fff',
            borderRadius: 28,
            padding: 22,
            shadowColor: '#240454',
            shadowOffset: { width: 0, height: 12 },
            shadowOpacity: 0.12,
            shadowRadius: 28,
            elevation: 10,
            },
            cardAnim,
          ]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Sparkle size={14} weight="fill" color={colors.primary} />
            <Text style={{ fontSize: 11, fontWeight: '800', color: '#6B7280', letterSpacing: 0.4 }}>
              YOUR REFERRAL CODE
            </Text>
          </View>
          <View
            style={{
              marginTop: 12,
              padding: 18,
              borderRadius: 20,
              backgroundColor: '#F5F1FC',
              borderWidth: 1,
              borderColor: 'rgba(36,4,84,0.08)',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <Text
              style={{
                flex: 1,
                color: colors.primary,
                fontSize: 24,
                fontWeight: '900',
                letterSpacing: 2,
              }}
              numberOfLines={1}
            >
              {code}
            </Text>
            <PressableScale
              onPress={onCopy}
              scaleTo={0.9}
              haptic="success"
              style={{
                width: 44,
                height: 44,
                borderRadius: 14,
                backgroundColor: justCopied ? '#10B981' : colors.primary,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {justCopied ? (
                <CheckCircle size={20} weight="fill" color="#fff" />
              ) : (
                <Copy size={18} weight="bold" color="#fff" />
              )}
            </PressableScale>
          </View>

          <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
            <PressableScale
              onPress={onShare}
              scaleTo={0.97}
              haptic="medium"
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
                <ShareNetwork size={16} weight="bold" color="#fff" />
                <Text style={{ color: '#fff', fontSize: 13, fontWeight: '800' }}>Share with friends</Text>
              </LinearGradient>
            </PressableScale>
            <PressableScale
              onPress={() => {
                void hapticLight();
                setCode(makeCode());
              }}
              scaleTo={0.94}
              style={{
                width: 50,
                borderRadius: 18,
                backgroundColor: '#F8F7FB',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ArrowsClockwise size={18} weight="bold" color="#1D1D1F" />
            </PressableScale>
          </View>
        </Animated.View>

        {/* How it works */}
        <Text
          style={{
            marginTop: 26,
            marginHorizontal: 6,
            marginBottom: 10,
            fontSize: 11,
            fontWeight: '800',
            color: '#6B7280',
            letterSpacing: 0.5,
          }}
        >
          HOW IT WORKS
        </Text>
        <View
          style={{
            backgroundColor: '#fff',
            borderRadius: 22,
            padding: 16,
            borderWidth: 1,
            borderColor: 'rgba(0,0,0,0.05)',
            gap: 14,
          }}
        >
          <Step n={1} title="Share your code" sub="Send it to friends via WhatsApp, SMS or any app." />
          <Divider />
          <Step n={2} title="They place an order" sub="Friends apply your code at checkout for 25 SAR off." />
          <Divider />
          <Step n={3} title="You earn 25 SAR" sub="Credit auto-applies to your next Loomi order." />
        </View>

        {/* Earnings */}
        <View
          style={{
            marginTop: 18,
            backgroundColor: '#fff',
            borderRadius: 22,
            padding: 16,
            borderWidth: 1,
            borderColor: 'rgba(0,0,0,0.05)',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <View
            style={{
              width: 50,
              height: 50,
              borderRadius: 16,
              backgroundColor: '#F5F1FC',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <UsersThree size={22} weight="fill" color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F' }}>You've earned 75 SAR</Text>
            <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>3 friends joined Loomi via your code</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

function Step({ n, title, sub }: { n: number; title: string; sub: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View
        style={{
          width: 30,
          height: 30,
          borderRadius: 11,
          backgroundColor: '#F5F1FC',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ color: colors.primary, fontSize: 13, fontWeight: '900' }}>{n}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F' }}>{title}</Text>
        <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2, lineHeight: 17 }}>{sub}</Text>
      </View>
    </View>
  );
}

function Divider() {
  return <View style={{ height: 1, backgroundColor: 'rgba(0,0,0,0.04)', marginLeft: 42 }} />;
}
