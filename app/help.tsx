import React, { useMemo, useState } from 'react';
import { LayoutAnimation, Linking, Platform, ScrollView, Text, TextInput, UIManager, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  ArrowLeft,
  CaretDown,
  CaretRight,
  ChatCircleDots,
  EnvelopeSimple,
  Headset,
  MagnifyingGlass,
  Phone,
  Question,
  Truck,
  WhatsappLogo,
} from 'phosphor-react-native';

import { dismissOrFallback, FALLBACK_PROFILE } from '@/lib/navigation';
import { useTheme } from '@/context/ThemeContext';
import { hapticLight } from '@/lib/haptics';
import { PressableScale } from '@/components/ui/PressableScale';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const FAQS: { q: string; a: string; tag: string }[] = [
  {
    q: 'How fast is pickup?',
    a: 'In most of Riyadh we collect in under 25 minutes for the Express slot. Standard slots arrive in your chosen window.',
    tag: 'Pickup',
  },
  {
    q: 'When will I get my laundry back?',
    a: 'Wash & Iron returns the next day after 6 PM by default. Express turnaround is available for an extra fee — pick it on checkout.',
    tag: 'Delivery',
  },
  {
    q: 'How do you handle delicate items?',
    a: "Add a note in the cart's instructions field. Our team flags every fragile, silk, or leather item before processing.",
    tag: 'Care',
  },
  {
    q: 'Can I reschedule my pickup?',
    a: 'Yes — open Tracking and tap "Reschedule" any time up to 30 minutes before the driver arrives.',
    tag: 'Pickup',
  },
  {
    q: 'How do refunds work?',
    a: 'If anything isn\'t right, message us within 48 hours of delivery. We\'ll re-clean for free or refund to your original method.',
    tag: 'Billing',
  },
  {
    q: 'Do you offer corporate pickups?',
    a: "Absolutely — tell us your office, headcount and frequency on WhatsApp and we'll set up a recurring slot.",
    tag: 'Business',
  },
];

export default function HelpScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return FAQS;
    return FAQS.filter((f) => f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q));
  }, [query]);

  const open = (key: string) => {
    void hapticLight();
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpenId((prev) => (prev === key ? null : key));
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
            <Text style={kicker}>HELP CENTER</Text>
            <Text style={titleStyle}>How can we help?</Text>
          </View>
        </View>

        <View
          style={{
            marginTop: 18,
            backgroundColor: 'rgba(255,255,255,0.16)',
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.22)',
            borderRadius: 16,
            paddingHorizontal: 14,
            paddingVertical: 10,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <MagnifyingGlass size={16} weight="bold" color="rgba(255,255,255,0.85)" />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search articles, e.g. 'refund'"
            placeholderTextColor="rgba(255,255,255,0.7)"
            style={{ flex: 1, color: '#fff', fontSize: 14, fontWeight: '600', paddingVertical: 4 }}
          />
        </View>
      </LinearGradient>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 32 }}
      >
        <View style={{ marginTop: -22, gap: 10 }}>
          <ContactCard
            tint="#16A34A"
            bg="#DCFCE7"
            icon={<WhatsappLogo size={20} weight="fill" color="#16A34A" />}
            title="WhatsApp"
            sub="Avg reply 2 min · 24/7"
            onPress={() => Linking.openURL('https://wa.me/966500000000').catch(() => undefined)}
          />
          <ContactCard
            tint="#0EA5E9"
            bg="#E0F2FE"
            icon={<ChatCircleDots size={20} weight="fill" color="#0EA5E9" />}
            title="Live chat"
            sub="With a Loomi human in-app"
            onPress={() => router.push('/assistant')}
          />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <ContactCard
              tint="#240454"
              bg="#F5F1FC"
              icon={<Phone size={20} weight="fill" color="#240454" />}
              title="Call"
              sub="9am — 11pm"
              onPress={() => Linking.openURL('tel:+966500000000').catch(() => undefined)}
              compact
            />
            <ContactCard
              tint="#FF6B6B"
              bg="#FFE9E9"
              icon={<EnvelopeSimple size={20} weight="fill" color="#FF6B6B" />}
              title="Email"
              sub="Reply in 4 hr"
              onPress={() => Linking.openURL('mailto:hi@loomi.example').catch(() => undefined)}
              compact
            />
          </View>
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
            POPULAR QUESTIONS
          </Text>
          <View style={{ gap: 10 }}>
            {filtered.length === 0 ? (
              <View style={{ padding: 22, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center' }}>
                <Question size={28} weight="duotone" color="#240454" />
                <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F', marginTop: 10 }}>
                  Nothing matches "{query}"
                </Text>
                <Text style={{ fontSize: 12, color: '#6B7280', textAlign: 'center', marginTop: 6 }}>
                  Try WhatsApp — we usually answer in under 2 minutes.
                </Text>
              </View>
            ) : (
              filtered.map((f) => {
                const isOpen = openId === f.q;
                return (
                  <PressableScale
                    key={f.q}
                    onPress={() => open(f.q)}
                    scaleTo={0.99}
                    style={{ borderRadius: 22, backgroundColor: '#fff', overflow: 'hidden' }}
                  >
                    <View
                      style={{
                        padding: 14,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 12,
                      }}
                    >
                      <View
                        style={{
                          paddingHorizontal: 8,
                          paddingVertical: 4,
                          backgroundColor: '#F5F1FC',
                          borderRadius: 8,
                        }}
                      >
                        <Text style={{ fontSize: 9, fontWeight: '800', color: '#240454', letterSpacing: 0.4 }}>
                          {f.tag.toUpperCase()}
                        </Text>
                      </View>
                      <Text style={{ flex: 1, fontSize: 14, fontWeight: '700', color: '#1D1D1F' }}>
                        {f.q}
                      </Text>
                      {isOpen ? (
                        <CaretDown size={14} weight="bold" color="#9CA3AF" />
                      ) : (
                        <CaretRight size={14} weight="bold" color="#9CA3AF" />
                      )}
                    </View>
                    {isOpen ? (
                      <Text
                        style={{
                          paddingHorizontal: 14,
                          paddingBottom: 14,
                          fontSize: 13,
                          color: '#4B5563',
                          lineHeight: 19,
                        }}
                      >
                        {f.a}
                      </Text>
                    ) : null}
                  </PressableScale>
                );
              })
            )}
          </View>
        </View>

        <View
          style={{
            marginTop: 22,
            padding: 16,
            borderRadius: 22,
            backgroundColor: '#1D1D1F',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <View
            style={{
              width: 46,
              height: 46,
              borderRadius: 14,
              backgroundColor: 'rgba(255,255,255,0.12)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Headset size={20} weight="fill" color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#fff', fontSize: 14, fontWeight: '800' }}>Still need a human?</Text>
            <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 12, marginTop: 2, lineHeight: 17 }}>
              We're 80 strong in Riyadh — drivers, washers, and a small Loomi care squad.
            </Text>
          </View>
          <PressableScale
            onPress={() => router.push('/tracking')}
            scaleTo={0.95}
            haptic="medium"
            style={{
              paddingHorizontal: 12,
              paddingVertical: 10,
              borderRadius: 12,
              backgroundColor: '#fff',
            }}
          >
            <Truck size={14} weight="fill" color="#1D1D1F" />
          </PressableScale>
        </View>
      </ScrollView>
    </View>
  );
}

function ContactCard({
  tint,
  bg,
  icon,
  title,
  sub,
  onPress,
  compact,
}: {
  tint: string;
  bg: string;
  icon: React.ReactNode;
  title: string;
  sub: string;
  onPress: () => void;
  compact?: boolean;
}) {
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.97}
      haptic="medium"
      style={{
        flex: compact ? 1 : undefined,
        backgroundColor: '#fff',
        padding: 14,
        borderRadius: 22,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        shadowColor: tint,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.08,
        shadowRadius: 16,
        elevation: 3,
      }}
    >
      <View
        style={{
          width: 42,
          height: 42,
          borderRadius: 14,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {icon}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F' }}>{title}</Text>
        <Text style={{ fontSize: 11, color: '#6B7280', marginTop: 2 }}>{sub}</Text>
      </View>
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
