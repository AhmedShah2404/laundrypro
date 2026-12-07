import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/context/ThemeContext';
import { askAi } from '@/services/platform';
import { useIsRTL } from '@/hooks/useIsRTL';
import { colors as themeColors } from '@/constants/Theme';
import { SafeContainer } from '@/components/layout/SafeContainer';
import { GlassHeader } from '@/components/layout/GlassHeader';
import { dismissOrFallback, FALLBACK_HOME } from '@/lib/navigation';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { hapticLight } from '@/lib/haptics';
import { useConfig } from '@/context/ConfigContext';
import { Microphone } from 'phosphor-react-native';

const BRAND = themeColors.primary;

type Msg = { role: 'user' | 'bot'; text: string };
type Suggestion = { id: string; text: string };

export default function AssistantScreen() {
  const { t } = useTranslation();
  const { colors, spacing, radius, typography } = useTheme();
  const isRTL = useIsRTL();
  const { config } = useConfig();
  const params = useLocalSearchParams<{ seed?: string }>();

  const [messages, setMessages] = useState<Msg[]>([
    { role: 'bot', text: t('assistant.welcome') },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const s = params.seed;
    if (typeof s === 'string' && s.trim().length > 0) {
      setInput(s.trim());
    }
  }, [params.seed]);

  const suggestions: Suggestion[] = [
    { id: 'prices', text: t('assistant.suggestPrices') },
    { id: 'tracking', text: t('assistant.suggestTracking') },
    { id: 'delivery', text: t('assistant.suggestDelivery') },
    { id: 'support', text: t('assistant.suggestSupport') },
  ];

  const send = async () => {
    const q = input.trim();
    if (!q) return;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setLoading(true);
    try {
      const answer = await askAi(q);
      setMessages((prev) => [...prev, { role: 'bot', text: answer }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeContainer>
      <GlassHeader title={t('assistant.title')} onBack={() => dismissOrFallback(FALLBACK_HOME)} />

      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }}>
        <View
          style={{
            borderRadius: 22,
            padding: 16,
            backgroundColor: colors.primary,
            shadowColor: '#240454',
            shadowOpacity: 0.18,
            shadowRadius: 22,
            shadowOffset: { width: 0, height: 12 },
            elevation: 6,
          }}
        >
          <Text style={[typography.title3, { color: '#fff', fontWeight: '800' }]}>
            {t('assistant.heroTitle', { defaultValue: 'Hi!' })}
          </Text>
          <Text style={[typography.subhead, { color: 'rgba(255,255,255,0.82)', marginTop: 6 }]}>
            {t('assistant.heroBody', { defaultValue: "I'm your laundry assistant. How can I help today?" })}
          </Text>
        </View>

        <View style={{ height: 12 }} />

        <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', flexWrap: 'wrap', gap: 10 }}>
          {suggestions.map((s) => (
            <Chip
              key={s.id}
              label={s.text}
              selected={false}
              onPress={() => {
                void hapticLight();
                setInput(s.text);
              }}
            />
          ))}
        </View>

        <View style={{ height: 14 }} />

        <View style={{ gap: 10 }}>
          {messages.map((m, idx) => {
            const mine = m.role === 'user';
            const alignEnd = (mine && !isRTL) || (!mine && isRTL);
            return (
              <Card
                key={`${m.role}-${idx}`}
                radius={radius.xxl}
                style={{
                  alignSelf: alignEnd ? 'flex-end' : 'flex-start',
                  maxWidth: '90%',
                  padding: 12,
                  backgroundColor: mine ? colors.primary : colors.backgroundSecondary,
                  borderColor: mine ? 'transparent' : colors.border,
                }}
              >
                <Text style={[typography.callout, { color: mine ? '#fff' : colors.textPrimary, lineHeight: 20 }]}>
                  {m.text}
                </Text>
              </Card>
            );
          })}
          {loading ? <ActivityIndicator color={BRAND} style={{ marginTop: 6 }} /> : null}
        </View>
      </ScrollView>

      <View style={[styles.inputRow, { backgroundColor: colors.backgroundSecondary, borderColor: colors.border }]}>
        {config.pilotModules.voiceSearch ? (
          <Pressable
            onPress={() => {
              void hapticLight();
              Alert.alert(
                'Voice search (pilot)',
                'We will pipe on-device speech recognition into this composer. For now, try: “Track my last order.”',
                [{ text: 'OK' }],
              );
            }}
            style={{ paddingHorizontal: 6, paddingVertical: 10 }}
            accessibilityLabel="Voice input"
          >
            <Microphone size={22} weight="fill" color={colors.primary} />
          </Pressable>
        ) : null}
        <TextInput
          value={input}
          onChangeText={setInput}
          style={[styles.input, typography.callout, { color: colors.textPrimary, textAlign: isRTL ? 'right' : 'left' }]}
          placeholder={t('assistant.placeholder')}
          placeholderTextColor={colors.textTertiary}
          onSubmitEditing={send}
        />
        <Pressable
          onPress={() => {
            void hapticLight();
            void send();
          }}
          style={({ pressed }) => [
            styles.sendBtn,
            { backgroundColor: colors.primary, transform: [{ scale: pressed ? 0.97 : 1 }] },
          ]}
          accessibilityRole="button"
          accessibilityLabel={t('common.send', { defaultValue: 'Send' })}
        >
          <Ionicons name="send" size={16} color="#fff" />
        </Pressable>
      </View>
    </SafeContainer>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  inputRow: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 12,
    borderWidth: 1,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 12,
    paddingRight: 8,
  },
  input: { flex: 1, paddingVertical: 11 },
  sendBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});

