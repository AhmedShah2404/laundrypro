import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView, Linking } from 'react-native';
import { Link, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, ArrowRight, Sparkle, ShieldCheck } from 'phosphor-react-native';

import { useAuth } from '@/context/AuthContext';
import { useIsRTL } from '@/hooks/useIsRTL';
import { useToast } from '@/context/ToastContext';
import { hapticLight } from '@/lib/haptics';
import { dismissOrFallback, FALLBACK_SIGN_IN } from '@/lib/navigation';
import { getStoredReferralCode } from '@/lib/referral';
import { useTheme } from '@/context/ThemeContext';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { PressableScale } from '@/components/ui/PressableScale';

export default function SignUpScreen() {
  const { t } = useTranslation();
  const isRTL = useIsRTL();
  const { colors } = useTheme();
  const { signUp } = useAuth();
  const { showToast } = useToast();
  const insets = useSafeAreaInsets();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [touched, setTouched] = useState(false);
  const [invite, setInvite] = useState<string | null>(null);

  useEffect(() => {
    void getStoredReferralCode().then((c) => {
      if (c) setInvite(c);
    });
  }, []);

  const passwordStrength = scorePassword(password);

  const onSignUp = async () => {
    void hapticLight();
    setTouched(true);
    if (password.trim().length < 6) {
      showToast({
        kind: 'error',
        title: t('auth.passwordTooShortTitle', { defaultValue: 'Password too short' }) as unknown as string,
        message: t('auth.passwordTooShortBody', { defaultValue: 'Use at least 6 characters.' }) as unknown as string,
      });
      return;
    }
    if (password !== confirmPassword) {
      showToast({
        kind: 'error',
        title: 'Passwords do not match',
        message: 'Please re-type the same password in both fields.',
      });
      return;
    }
    setLoading(true);
    try {
      const result = await signUp(fullName, email, password);
      if (!result.ok) {
        showToast({
          kind: 'error',
          title: t('auth.signUpErrorTitle', { defaultValue: 'Could not create account' }) as unknown as string,
          message: result.message,
        });
        return;
      }
      router.replace('/(tabs)');
    } finally {
      setLoading(false);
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
            <ArrowLeft size={18} weight="bold" color="#fff" mirrored={isRTL} />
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
            <Sparkle size={20} weight="fill" color="#fff" />
          </View>
          <View>
            <Text style={{ color: '#fff', fontSize: 18, fontWeight: '800', letterSpacing: -0.4 }}>
              Loomi
            </Text>
            <Text style={{ color: 'rgba(255,255,255,0.78)', fontSize: 11, fontWeight: '600' }}>
              Premium laundry, on demand
            </Text>
          </View>
        </View>

        <Text style={{ color: '#fff', fontSize: 28, fontWeight: '800', marginTop: 28, letterSpacing: -0.6 }}>
          Create your account
        </Text>
        <Text style={{ color: 'rgba(255,255,255,0.78)', fontSize: 13, marginTop: 6, lineHeight: 19 }}>
          Schedule your first pickup in under 60 seconds. We'll save your address and preferences.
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
            backgroundColor: '#fff',
            borderRadius: 28,
            paddingHorizontal: 22,
            paddingTop: 26,
            paddingBottom: 22,
            gap: 14,
            shadowColor: '#240454',
            shadowOffset: { width: 0, height: 12 },
            shadowOpacity: 0.10,
            shadowRadius: 28,
            elevation: 10,
          }}
        >
          {invite ? (
            <View
              style={{
                backgroundColor: '#F5F1FC',
                borderRadius: 16,
                paddingVertical: 10,
                paddingHorizontal: 14,
                marginBottom: 4,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '800', color: colors.primary }}>INVITE ATTACHED</Text>
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#1D1D1F', marginTop: 4 }}>
                Referral perks apply at checkout — code {invite}
              </Text>
            </View>
          ) : null}
          <Input
            label="Full name"
            value={fullName}
            onChangeText={setFullName}
            autoCapitalize="words"
            returnKeyType="next"
            placeholder="Your full name"
            error={touched && !fullName.trim() ? 'Name is required' : undefined}
          />
          <Input
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            returnKeyType="next"
            placeholder="you@email.com"
            error={touched && !email.trim() ? 'Email is required' : undefined}
          />
          <View>
            <Input
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              returnKeyType="next"
              placeholder="At least 6 characters"
              error={touched && password.trim().length < 6 ? 'Use at least 6 characters' : undefined}
            />
            {password.length > 0 ? <StrengthMeter score={passwordStrength} /> : null}
          </View>
          <Input
            label="Confirm password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry
            returnKeyType="done"
            placeholder="Re-type password"
            error={
              touched && confirmPassword && confirmPassword !== password
                ? 'Passwords do not match'
                : undefined
            }
          />

          <View style={{ marginTop: 6 }}>
            <Button
              label={loading ? 'Creating account…' : 'Create account'}
              variant="gradient"
              loading={loading}
              disabled={
                !fullName.trim() ||
                !email.trim() ||
                !password.trim() ||
                !confirmPassword.trim()
              }
              onPress={onSignUp}
              right={<ArrowRight size={16} weight="bold" color="#fff" />}
            />
          </View>
        </View>

        {/* Trust strip */}
        <View
          style={{
            marginTop: 18,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            paddingHorizontal: 6,
          }}
        >
          <ShieldCheck size={18} weight="fill" color={colors.primary} />
          <Text style={{ flex: 1, color: '#6B7280', fontSize: 11, lineHeight: 16 }}>
            We use bank-grade encryption. Your details never leave Loomi.
          </Text>
        </View>

        <View style={{ marginTop: 22, flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
          <Text style={{ fontSize: 13, color: '#6B7280' }}>Already have an account?</Text>
          <Link href="/(auth)/sign-in" asChild>
            <Pressable onPress={() => void hapticLight()}>
              <Text style={{ fontSize: 13, color: colors.primary, fontWeight: '800' }}>
                Sign in
              </Text>
            </Pressable>
          </Link>
        </View>

        <Text
          style={{
            fontSize: 10,
            color: '#9CA3AF',
            textAlign: 'center',
            marginTop: 22,
            lineHeight: 14,
            paddingHorizontal: 12,
          }}
        >
          By creating an account you agree to Loomi's{' '}
          <Text
            onPress={() => Linking.openURL('https://loomi.example.com/terms').catch(() => undefined)}
            style={{ color: '#240454', fontWeight: '700', textDecorationLine: 'underline' }}
          >
            Terms of Service
          </Text>{' '}
          and{' '}
          <Text
            onPress={() => Linking.openURL('https://loomi.example.com/privacy').catch(() => undefined)}
            style={{ color: '#240454', fontWeight: '700', textDecorationLine: 'underline' }}
          >
            Privacy Policy
          </Text>
          .
        </Text>
      </ScrollView>
    </View>
  );
}

function scorePassword(p: string): 0 | 1 | 2 | 3 | 4 {
  if (!p) return 0;
  let s = 0;
  if (p.length >= 6) s++;
  if (p.length >= 10) s++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
  return Math.min(4, s) as 0 | 1 | 2 | 3 | 4;
}

function StrengthMeter({ score }: { score: 0 | 1 | 2 | 3 | 4 }) {
  const labels = ['Too weak', 'Weak', 'Okay', 'Strong', 'Excellent'];
  const colors = ['#EF4444', '#EF4444', '#F59E0B', '#10B981', '#10B981'];
  return (
    <View style={{ marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ flex: 1, flexDirection: 'row', gap: 4 }}>
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            style={{
              flex: 1,
              height: 4,
              borderRadius: 2,
              backgroundColor: i < score ? colors[score] : '#E5E7EB',
            }}
          />
        ))}
      </View>
      <Text style={{ fontSize: 10, fontWeight: '700', color: colors[score] }}>{labels[score]}</Text>
    </View>
  );
}
