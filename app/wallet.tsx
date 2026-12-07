import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  CaretRight,
  Confetti,
  Crown,
  Plus,
  Tag,
  Wallet as WalletIcon,
} from 'phosphor-react-native';

import { dismissOrFallback, FALLBACK_PROFILE } from '@/lib/navigation';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { hapticLight, hapticSuccess } from '@/lib/haptics';
import { PressableScale } from '@/components/ui/PressableScale';

type Tx = {
  id: string;
  kind: 'credit' | 'debit';
  amount: number;
  title: string;
  sub: string;
  ts: number;
};

const SEED_TX: Tx[] = [
  { id: 's1', kind: 'credit', amount: 25, title: 'Welcome credit', sub: 'Loomi gift', ts: Date.now() - 1000 * 60 * 60 * 6 },
  { id: 's2', kind: 'debit', amount: 18, title: 'Order LP4519', sub: 'Wash & Iron', ts: Date.now() - 1000 * 60 * 60 * 24 },
  { id: 's3', kind: 'credit', amount: 12, title: 'Refer-a-friend bonus', sub: 'Sara joined Loomi', ts: Date.now() - 1000 * 60 * 60 * 48 },
];

const STORAGE_KEY = 'laundrypro.wallet.tx.v1';

function fmtTime(ts: number): string {
  const d = Date.now() - ts;
  const h = Math.floor(d / 3600000);
  if (h < 1) return 'just now';
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export default function WalletScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const [tx, setTx] = useState<Tx[]>(SEED_TX);

  useEffect(() => {
    void (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) setTx(JSON.parse(raw));
      } catch {
        // ignore
      }
    })();
  }, []);

  const balance = useMemo(
    () => tx.reduce((sum, t) => sum + (t.kind === 'credit' ? t.amount : -t.amount), 0),
    [tx],
  );

  const points = useMemo(() => Math.max(0, Math.floor(balance * 4)), [balance]);

  const topUp = (amount: number) => {
    void hapticSuccess();
    const newTx: Tx = {
      id: `t_${Date.now().toString(36)}`,
      kind: 'credit',
      amount,
      title: 'Wallet top-up',
      sub: 'Apple Pay',
      ts: Date.now(),
    };
    setTx((prev) => {
      const next = [newTx, ...prev];
      void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
    showToast({ kind: 'success', title: `${amount} SAR added`, message: 'Use it on your next order.' });
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#FAFAFB' }}>
      <LinearGradient
        colors={[colors.gradientFrom, colors.gradientTo]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          paddingTop: insets.top + 12,
          paddingBottom: 32,
          paddingHorizontal: 18,
          borderBottomLeftRadius: 32,
          borderBottomRightRadius: 32,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <PressableScale onPress={() => dismissOrFallback(FALLBACK_PROFILE)} scaleTo={0.92} style={iconBtn}>
            <ArrowLeft size={18} weight="bold" color="#fff" />
          </PressableScale>
          <View style={{ flex: 1 }}>
            <Text style={kicker}>LOOMI WALLET</Text>
            <Text style={titleStyle}>Your balance</Text>
          </View>
        </View>

        <View style={{ marginTop: 18 }}>
          <Text style={{ color: 'rgba(255,255,255,0.78)', fontSize: 12, fontWeight: '700' }}>BALANCE</Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 4 }}>
            <Text style={{ color: '#fff', fontSize: 38, fontWeight: '800', letterSpacing: -1 }}>
              {balance.toFixed(0)}
            </Text>
            <Text style={{ color: 'rgba(255,255,255,0.78)', fontSize: 14, fontWeight: '700' }}>SAR</Text>
          </View>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              marginTop: 6,
              alignSelf: 'flex-start',
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 10,
              backgroundColor: 'rgba(255,255,255,0.18)',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.22)',
            }}
          >
            <Crown size={12} weight="fill" color="#FFD600" />
            <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>{points} Loomi points</Text>
          </View>
        </View>
      </LinearGradient>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 32 }}
      >
        <View style={{ flexDirection: 'row', gap: 10, marginTop: -22 }}>
          {[25, 50, 100].map((amt) => (
            <PressableScale
              key={amt}
              onPress={() => topUp(amt)}
              scaleTo={0.96}
              haptic="medium"
              style={{
                flex: 1,
                backgroundColor: '#fff',
                borderRadius: 18,
                padding: 12,
                alignItems: 'center',
                shadowColor: '#240454',
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: 0.06,
                shadowRadius: 14,
                elevation: 3,
              }}
            >
              <Plus size={14} weight="bold" color="#240454" />
              <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F', marginTop: 4 }}>
                {amt} SAR
              </Text>
              <Text style={{ fontSize: 10, color: '#6B7280', marginTop: 2 }}>Top up</Text>
            </PressableScale>
          ))}
        </View>

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
          <Quick
            icon={<Tag size={18} weight="fill" color="#FF6B6B" />}
            tint="#FFE9E9"
            label="Coupons"
            onPress={() => router.push('/offers')}
          />
          <Quick
            icon={<Confetti size={18} weight="fill" color="#240454" />}
            tint="#F5F1FC"
            label="Refer & earn"
            onPress={() => {
              void hapticLight();
              showToast({ kind: 'info', title: 'Invite link copied', message: 'Share with friends to earn 25 SAR each.' });
            }}
          />
        </View>

        <View style={{ marginTop: 22 }}>
          <Text
            style={{
              fontSize: 11,
              fontWeight: '800',
              color: colors.primary,
              letterSpacing: 0.4,
              paddingHorizontal: 6,
              marginBottom: 10,
            }}
          >
            ACTIVITY
          </Text>
          {tx.length === 0 ? (
            <View style={{ padding: 22, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center' }}>
              <WalletIcon size={28} weight="duotone" color="#240454" />
              <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F', marginTop: 10 }}>
                No transactions yet
              </Text>
              <Text style={{ fontSize: 12, color: '#6B7280', textAlign: 'center', marginTop: 6 }}>
                Top up or place an order to see activity here.
              </Text>
            </View>
          ) : (
            <View style={{ backgroundColor: '#fff', borderRadius: 22, overflow: 'hidden' }}>
              {tx.map((t, i) => (
                <View
                  key={t.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    paddingHorizontal: 14,
                    paddingVertical: 14,
                    borderTopWidth: i === 0 ? 0 : 1,
                    borderTopColor: '#F3F4F6',
                  }}
                >
                  <View
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 12,
                      backgroundColor: t.kind === 'credit' ? '#DCFCE7' : '#F5F1FC',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {t.kind === 'credit' ? (
                      <ArrowDownLeft size={18} weight="bold" color="#16A34A" />
                    ) : (
                      <ArrowUpRight size={18} weight="bold" color="#240454" />
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: '#1D1D1F' }}>{t.title}</Text>
                    <Text style={{ fontSize: 11, color: '#6B7280', marginTop: 2 }}>
                      {t.sub} · {fmtTime(t.ts)}
                    </Text>
                  </View>
                  <Text
                    style={{
                      fontSize: 14,
                      fontWeight: '800',
                      color: t.kind === 'credit' ? '#16A34A' : '#1D1D1F',
                    }}
                  >
                    {t.kind === 'credit' ? '+' : '−'}
                    {t.amount} SAR
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>

        <PressableScale
          onPress={() => router.push('/payment-methods')}
          scaleTo={0.99}
          haptic="light"
          style={{
            marginTop: 18,
            padding: 16,
            borderRadius: 22,
            backgroundColor: '#fff',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <View
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              backgroundColor: '#F5F1FC',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <WalletIcon size={18} weight="fill" color="#240454" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F' }}>Payment methods</Text>
            <Text style={{ fontSize: 11, color: '#6B7280', marginTop: 2 }}>Apple Pay, cards, COD</Text>
          </View>
          <CaretRight size={14} weight="bold" color="#9CA3AF" />
        </PressableScale>
      </ScrollView>
    </View>
  );
}

function Quick({
  icon,
  tint,
  label,
  onPress,
}: {
  icon: React.ReactNode;
  tint: string;
  label: string;
  onPress: () => void;
}) {
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.97}
      haptic="light"
      style={{
        flex: 1,
        backgroundColor: '#fff',
        borderRadius: 22,
        padding: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
      }}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 13,
          backgroundColor: tint,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {icon}
      </View>
      <Text style={{ flex: 1, fontSize: 13, fontWeight: '800', color: '#1D1D1F' }}>{label}</Text>
      <CaretRight size={14} weight="bold" color="#9CA3AF" />
    </PressableScale>
  );
}

const iconBtn = {
  width: 40,
  height: 40,
  borderRadius: 14,
  backgroundColor: 'rgba(255,255,255,0.16)',
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.22)',
};

const kicker = {
  color: 'rgba(255,255,255,0.78)',
  fontSize: 11,
  fontWeight: '700' as const,
  letterSpacing: 0.4,
};

const titleStyle = {
  color: '#fff',
  fontSize: 22,
  fontWeight: '800' as const,
  marginTop: 2,
  letterSpacing: -0.4,
};
