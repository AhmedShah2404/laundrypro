import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { router } from 'expo-router';
import { sendPasswordResetEmail } from 'firebase/auth';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, ArrowRight, CheckCircle, EnvelopeSimple, PaperPlaneTilt, Sparkle } from 'phosphor-react-native';

import { useIsRTL } from '@/hooks/useIsRTL';
import { useToast } from '@/context/ToastContext';
import { hapticLight, hapticSuccess } from '@/lib/haptics';
import { getFirebaseAuth, hasFirebaseConfig } from '@/services/firebase';
import { dismissOrFallback, FALLBACK_SIGN_IN } from '@/lib/navigation';
import { useTheme } from '@/context/ThemeContext';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { PressableScale } from '@/components/ui/PressableScale';

export default function ForgotPasswordScreen() {
  const isRTL = useIsRTL();
  const { colors } = useTheme();
  const { showToast } = useToast();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [touched, setTouched] = useState(false);
  const [sent, setSent] = useState(false);

  const sentScale = useSharedValue(0.6);
  const sentOpacity = useSharedValue(0);

  useEffect(() => {
    if (!sent) return;
    sentOpacity.value = 0;
    sentScale.value = 0.6;
    sentOpacity.value = withTiming(1, { duration: 220 });
    sentScale.value = withSpring(1, { damping: 12, stiffness: 220 });
  }, [sent]);

  const sentAnim = useAnimatedStyle(() => ({
    opacity: sentOpacity.value,
    transform: [{ scale: sentScale.value }],
  }));

  const onSend = async () => {
    void hapticLight();
    setTouched(true);
    if (!email.trim()) return;

    const showSuccessState = () => {
      void hapticSuccess();
      setSent(true);
    };

    if (!hasFirebaseConfig()) {
      showSuccessState();
      return;
    }
    setLoading(true);
    try {
      await sendPasswordResetEmail(getFirebaseAuth(), email.trim().toLowerCase());
      showSuccessState();
    } catch {
      showToast({
        kind: 'error',
        title: 'Error',
        message: 'Could not send reset email. Check the address and try again.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <LinearGradient
        colors={[colors.gradientFrom, colors.gradientTo]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          paddingTop: insets.top + 14,
          paddingBottom: 56,
          paddingHorizontal: 20,
          borderBottomLeftRadius: 36,
          borderBottomRightRadius: 36,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <PressableScale
            onPress={() => dismissOrFallback(FALLBACK_SIGN_IN)}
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
            <ArrowLeft size={18} weight="bold" color={colors.onPrimary} mirrored={isRTL} />
          </PressableScale>
          <View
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
            <Sparkle size={20} weight="fill" color={colors.onPrimary} />
          </View>
          <Text style={{ color: colors.onPrimary, fontSize: 18, fontWeight: '800', letterSpacing: -0.4 }}>
            Loomi
          </Text>
        </View>

        <Text style={{ color: colors.onPrimary, fontSize: 28, fontWeight: '800', marginTop: 28, letterSpacing: -0.6 }}>
          {sent ? 'Check your inbox' : 'Reset password'}
        </Text>
        <Text style={{ color: 'rgba(255,255,255,0.78)', fontSize: 13, marginTop: 6, lineHeight: 19 }}>
          {sent
            ? `We sent a secure reset link to ${email.trim().toLowerCase()}. Tap it to set a new password.`
            : "Enter the email you used to sign up. We'll send you a secure link to reset your password."}
        </Text>
      </LinearGradient>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }}
      >
        <View
          style={{
            marginTop: -28,
            backgroundColor: colors.card,
            borderRadius: 28,
            paddingHorizontal: 22,
            paddingTop: 26,
            paddingBottom: 22,
            gap: 14,
            shadowColor: colors.primary,
            shadowOffset: { width: 0, height: 12 },
            shadowOpacity: 0.10,
            shadowRadius: 28,
            elevation: 10,
          }}
        >
          {sent ? (
            <Animated.View style={[{ alignItems: 'center', paddingVertical: 12 }, sentAnim]}>
              <View
                style={{
                  width: 80,
                  height: 80,
                  borderRadius: 28,
                  backgroundColor: '#E7F8EE',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 14,
                }}
              >
                <CheckCircle size={44} weight="fill" color={colors.success} />
              </View>
              <Text style={{ fontSize: 17, fontWeight: '800', color: colors.textPrimary }}>Reset link sent</Text>
              <Text
                style={{
                  fontSize: 12,
                  color: colors.textSecondary,
                  textAlign: 'center',
                  marginTop: 6,
                  lineHeight: 17,
                  paddingHorizontal: 8,
                }}
              >
                Check your inbox (and spam folder). The link expires in 30 minutes.
              </Text>

              <View style={{ width: '100%', marginTop: 18 }}>
                <Button
                  label="Back to sign in"
                  variant="gradient"
                  onPress={() => router.replace('/(auth)/sign-in')}
                  right={<ArrowRight size={16} weight="bold" color={colors.onPrimary} />}
                />
              </View>
              <Pressable
                onPress={() => {
                  void hapticLight();
                  setSent(false);
                  sentOpacity.value = 0;
                  sentScale.value = 0.6;
                }}
                style={{ marginTop: 12, paddingVertical: 6 }}
              >
                <Text style={{ fontSize: 12, color: colors.primary, fontWeight: '700' }}>
                  Didn't get it? Try another email
                </Text>
              </Pressable>
            </Animated.View>
          ) : (
            <>
              <Input
                label="Email"
                left={<EnvelopeSimple size={18} weight="regular" color={colors.textSecondary} />}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                returnKeyType="done"
                placeholder="you@email.com"
                onSubmitEditing={onSend}
                error={touched && !email.trim() ? 'Email is required' : undefined}
              />
              <View style={{ marginTop: 4 }}>
                <Button
                  loading={loading}
                  disabled={!email.trim() || loading}
                  label={loading ? 'Sending…' : 'Send reset link'}
                  variant="gradient"
                  onPress={onSend}
                  right={<PaperPlaneTilt size={16} weight="bold" color={colors.onPrimary} />}
                />
              </View>
            </>
          )}
        </View>
      </ScrollView>
      <View style={{ paddingHorizontal: 20, alignItems: 'center', paddingTop: 8, paddingBottom: insets.bottom }}>
        <PressableScale onPress={() => router.replace('/(auth)/sign-in')} scaleTo={0.98} haptic="light">
          <Text style={{ fontSize: 13, fontWeight: '700', color: colors.primary }}>Back to sign in</Text>
        </PressableScale>
      </View>
    </View>
  );
}
