import React, { useMemo } from 'react';
import { Image, ScrollView, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import * as Clipboard from 'expo-clipboard';
import {
  ArrowLeft,
  ArrowRight,
  Confetti,
  Crown,
  Lightning,
  Percent,
  Sparkle,
  Tag,
  Truck,
} from 'phosphor-react-native';

import { dismissOrFallback, FALLBACK_HOME } from '@/lib/navigation';
import { useTheme } from '@/context/ThemeContext';
import { useConfig, formatPosterSubtitle } from '@/context/ConfigContext';
import { useToast } from '@/context/ToastContext';
import { hapticSuccess } from '@/lib/haptics';
import { PressableScale } from '@/components/ui/PressableScale';

type Featured = {
  title: string;
  big: string;
  sub: string;
  /** Promo code that gets copied + applied at checkout. */
  code: string;
  grad: readonly [string, string];
  icon: React.ReactNode;
};

const FEATURED: Featured[] = [
  {
    title: 'First order',
    big: '25 SAR off',
    sub: 'New customers · code LOOMI25',
    code: 'WELCOME',
    grad: ['#FF6B6B', '#FF8E53'] as const,
    icon: <Confetti size={22} weight="fill" color="#fff" />,
  },
  {
    title: 'Express',
    big: 'Free pickup',
    sub: 'On orders above 80 SAR',
    code: 'LOOMI10',
    grad: ['#240454', '#4B0082'] as const,
    icon: <Lightning size={22} weight="fill" color="#fff" />,
  },
];

/** Pull a promo code out of free-form copy like "code LOOMI25" → "LOOMI25". */
function extractCode(text: string | undefined | null): string | null {
  if (!text) return null;
  const m = text.match(/\b(?:code\s+)?([A-Z]{4,12}[0-9]{0,3})\b/i);
  return m ? m[1].toUpperCase() : null;
}

const ICON_MAP: Record<string, React.ReactNode> = {
  truck: <Truck size={20} weight="fill" color="#4B0082" />,
  crown: <Crown size={20} weight="fill" color="#4B0082" />,
  percent: <Percent size={20} weight="fill" color="#4B0082" />,
  tag: <Tag size={20} weight="fill" color="#4B0082" />,
  sparkle: <Sparkle size={20} weight="fill" color="#4B0082" />,
};

export default function OffersScreen() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const ar = i18n.language?.startsWith('ar');
  const {
    config: { posters, delivery },
  } = useConfig();

  const active = useMemo(
    () => posters.filter((p) => p.enabled).sort((a, b) => a.sortOrder - b.sortOrder),
    [posters],
  );

  const claim = async (label: string, explicitCode?: string) => {
    const code = explicitCode ?? extractCode(label) ?? 'LOOMI10';
    try {
      await Clipboard.setStringAsync(code);
    } catch {
      // ignore — toast still informs user
    }
    void hapticSuccess();
    showToast({
      kind: 'success',
      title: `${code} copied`,
      message: 'Pasted at checkout — tap to use it now.',
    });
    router.push({ pathname: '/checkout', params: { promo: code } });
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
          paddingBottom: 28,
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
              OFFERS
            </Text>
            <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', marginTop: 2, letterSpacing: -0.4 }}>
              Save more with Loomi
            </Text>
          </View>
        </View>
      </LinearGradient>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
      >
        {/* Featured carousel */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 16, gap: 12 }}
        >
          {FEATURED.map((f) => (
            <PressableScale
              key={f.title}
              onPress={() => claim(f.sub, f.code)}
              scaleTo={0.97}
              style={{
                width: 280,
                borderRadius: 24,
                overflow: 'hidden',
                shadowColor: '#240454',
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.18,
                shadowRadius: 16,
                elevation: 8,
              }}
            >
              <LinearGradient
                colors={f.grad}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ padding: 18, height: 150, justifyContent: 'space-between' }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 12,
                      backgroundColor: 'rgba(255,255,255,0.2)',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderWidth: 1,
                      borderColor: 'rgba(255,255,255,0.24)',
                    }}
                  >
                    {f.icon}
                  </View>
                  <View
                    style={{
                      paddingHorizontal: 9,
                      paddingVertical: 4,
                      borderRadius: 8,
                      backgroundColor: 'rgba(255,255,255,0.2)',
                    }}
                  >
                    <Text style={{ color: '#fff', fontSize: 9, fontWeight: '800', letterSpacing: 0.5 }}>
                      {f.title.toUpperCase()}
                    </Text>
                  </View>
                </View>
                <View>
                  <Text style={{ color: '#fff', fontSize: 26, fontWeight: '800', letterSpacing: -0.5 }}>
                    {f.big}
                  </Text>
                  <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 12, marginTop: 4, fontWeight: '600' }}>
                    {f.sub}
                  </Text>
                </View>
              </LinearGradient>
            </PressableScale>
          ))}
        </ScrollView>

        {/* All offers list */}
        <View style={{ paddingHorizontal: 18, marginTop: 22 }}>
          <Text
            style={{
              fontSize: 11,
              fontWeight: '800',
              color: '#6B7280',
              letterSpacing: 0.5,
              marginBottom: 10,
              paddingHorizontal: 6,
            }}
          >
            ALL OFFERS
          </Text>

          {active.length === 0 ? (
            <View
              style={{
                backgroundColor: '#fff',
                borderRadius: 24,
                padding: 24,
                alignItems: 'center',
                borderWidth: 1,
                borderColor: 'rgba(0,0,0,0.05)',
              }}
            >
              <View
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 18,
                  backgroundColor: '#F5F1FC',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 12,
                }}
              >
                <Tag size={26} weight="fill" color={colors.primary} />
              </View>
              <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F' }}>No offers right now</Text>
              <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 4, textAlign: 'center' }}>
                Check back soon — new promos drop weekly.
              </Text>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              {active.map((p) => {
                const title = ar ? p.titleAr : p.titleEn;
                const subRaw = ar ? p.subtitleAr : p.subtitleEn;
                const sub = subRaw ? formatPosterSubtitle(subRaw, delivery.freeDeliveryThreshold) : '';
                const iconNode = ICON_MAP[(p.icon ?? '').toLowerCase()] ?? (
                  <Tag size={20} weight="fill" color={colors.primary} />
                );
                return (
                  <PressableScale
                    key={p.id}
                    scaleTo={0.985}
                    onPress={() => claim(`${title ?? 'Offer'} ${sub}`)}
                    style={{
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
                    {p.imageUri ? (
                      <Image source={{ uri: p.imageUri }} style={{ width: 50, height: 50, borderRadius: 14 }} />
                    ) : (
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
                        {iconNode}
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F' }}>{title}</Text>
                      {sub ? (
                        <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 3 }} numberOfLines={2}>
                          {sub}
                        </Text>
                      ) : null}
                    </View>
                    <View
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 7,
                        borderRadius: 11,
                        backgroundColor: '#F5F1FC',
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '800' }}>Claim</Text>
                      <ArrowRight size={11} weight="bold" color={colors.primary} />
                    </View>
                  </PressableScale>
                );
              })}
            </View>
          )}

          {/* Refer & earn cross-sell */}
          <PressableScale
            onPress={() => router.push('/gift')}
            scaleTo={0.985}
            style={{
              marginTop: 18,
              borderRadius: 22,
              overflow: 'hidden',
            }}
          >
            <LinearGradient
              colors={['#F5F1FC', '#EDE6F9']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                padding: 16,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 14,
                borderWidth: 1,
                borderColor: 'rgba(36,4,84,0.08)',
                borderRadius: 22,
              }}
            >
              <View
                style={{
                  width: 50,
                  height: 50,
                  borderRadius: 16,
                  backgroundColor: '#fff',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Confetti size={22} weight="fill" color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F' }}>Refer friends, earn 25 SAR</Text>
                <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 3 }}>
                  Get credit every time someone joins with your code.
                </Text>
              </View>
              <ArrowRight size={16} weight="bold" color={colors.primary} />
            </LinearGradient>
          </PressableScale>
        </View>
      </ScrollView>
    </View>
  );
}
