import React, { useMemo } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  ArrowLeft,
  ArrowRight,
  Basket,
  CheckCircle,
  ClockCounterClockwise,
  ShoppingBag,
  TShirt,
} from 'phosphor-react-native';

import { dismissOrFallback, FALLBACK_HOME } from '@/lib/navigation';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { useOrdersState, useShoppingActions } from '@/context/ShoppingContext';
import { hapticSuccess } from '@/lib/haptics';
import { PressableScale } from '@/components/ui/PressableScale';

export default function ReorderScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const { orders } = useOrdersState();
  const { addToCart } = useShoppingActions();

  const sorted = useMemo(() => [...orders].sort((a, b) => b.createdAt - a.createdAt).slice(0, 12), [orders]);

  return (
    <View style={{ flex: 1, backgroundColor: '#FAFAFB' }}>
      {/* Hero */}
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
          <PressableScale
            onPress={() => dismissOrFallback(FALLBACK_HOME)}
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
          <View style={{ flex: 1 }}>
            <Text style={{ color: 'rgba(255,255,255,0.78)', fontSize: 11, fontWeight: '700', letterSpacing: 0.4 }}>
              QUICK REORDER
            </Text>
            <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', marginTop: 2, letterSpacing: -0.4 }}>
              Refill in one tap
            </Text>
          </View>
        </View>

        <View
          style={{
            marginTop: 14,
            backgroundColor: 'rgba(255,255,255,0.14)',
            borderRadius: 14,
            paddingHorizontal: 12,
            paddingVertical: 10,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.16)',
          }}
        >
          <ClockCounterClockwise size={14} weight="fill" color="#fff" />
          <Text style={{ color: 'rgba(255,255,255,0.92)', fontSize: 12, fontWeight: '700' }}>
            Tap any order to add it back to your basket instantly.
          </Text>
        </View>
      </LinearGradient>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 18, paddingBottom: insets.bottom + 40 }}
      >
        {sorted.length === 0 ? (
          <View
            style={{
              backgroundColor: '#fff',
              borderRadius: 24,
              padding: 28,
              alignItems: 'center',
              borderWidth: 1,
              borderColor: 'rgba(0,0,0,0.05)',
            }}
          >
            <View
              style={{
                width: 60,
                height: 60,
                borderRadius: 20,
                backgroundColor: '#F5F1FC',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 12,
              }}
            >
              <ShoppingBag size={28} weight="fill" color={colors.primary} />
            </View>
            <Text style={{ fontSize: 16, fontWeight: '800', color: '#1D1D1F' }}>No previous orders</Text>
            <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 4, textAlign: 'center' }}>
              Place your first Loomi order — we'll let you reorder it instantly next time.
            </Text>
            <PressableScale
              onPress={() => router.push('/(tabs)' as never)}
              scaleTo={0.97}
              style={{ marginTop: 16, borderRadius: 16, overflow: 'hidden' }}
            >
              <LinearGradient
                colors={[colors.gradientFrom, colors.gradientTo]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ paddingVertical: 12, paddingHorizontal: 22 }}
              >
                <Text style={{ color: '#fff', fontSize: 13, fontWeight: '800' }}>Browse services</Text>
              </LinearGradient>
            </PressableScale>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {sorted.map((o) => {
              const pieces = o.lines.reduce((s, l) => s + l.quantity, 0);
              const date = new Date(o.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
              const summary = o.lines
                .slice(0, 3)
                .map((l) => l.titleText ?? l.titleKey ?? '')
                .filter(Boolean)
                .join(' · ');
              return (
                <PressableScale
                  key={o.id}
                  scaleTo={0.985}
                  haptic="success"
                  onPress={() => {
                    void hapticSuccess();
                    for (const line of o.lines) {
                      addToCart({
                        serviceId: line.serviceId,
                        garmentKey: line.garmentKey,
                        titleKey: line.titleKey,
                        titleText: line.titleText,
                        subtitleKey: line.subtitleKey,
                        subtitleText: line.subtitleText,
                        unitPrice: line.unitPrice,
                        quantity: line.quantity,
                      });
                    }
                    showToast({
                      kind: 'success',
                      title: 'Added to basket',
                      message: `${pieces} items · ${o.total.toFixed(2)} SAR`,
                    });
                    router.push('/(tabs)/cart' as never);
                  }}
                  style={{
                    backgroundColor: '#fff',
                    borderRadius: 22,
                    padding: 16,
                    borderWidth: 1,
                    borderColor: 'rgba(0,0,0,0.05)',
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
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
                      <TShirt size={24} weight="fill" color={colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F' }}>
                          Order #{o.id.slice(-6).toUpperCase()}
                        </Text>
                        <View
                          style={{
                            paddingHorizontal: 6,
                            paddingVertical: 2,
                            borderRadius: 6,
                            backgroundColor: '#F8F7FB',
                          }}
                        >
                          <Text style={{ fontSize: 9, fontWeight: '800', color: '#6B7280', letterSpacing: 0.3 }}>
                            {date.toUpperCase()}
                          </Text>
                        </View>
                      </View>
                      <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 3 }} numberOfLines={1}>
                        {pieces} items · {o.total.toFixed(2)} SAR
                      </Text>
                      {summary ? (
                        <Text style={{ fontSize: 11, color: '#9CA3AF', marginTop: 3 }} numberOfLines={1}>
                          {summary}
                        </Text>
                      ) : null}
                    </View>
                    <View
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 12,
                        backgroundColor: colors.primary,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Basket size={16} weight="fill" color="#fff" />
                    </View>
                  </View>
                </PressableScale>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
