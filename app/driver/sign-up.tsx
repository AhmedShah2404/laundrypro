import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Link, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  Eye,
  EyeSlash,
  EnvelopeSimple,
  IdentificationCard,
  Lock,
  ShieldCheck,
  SteeringWheel,
  User,
} from 'phosphor-react-native';

import { dismissOrFallback, FALLBACK_DRIVER_SIGN_IN } from '@/lib/navigation';
import { useDriverAuth } from '@/context/DriverAuthContext';
import { useToast } from '@/context/ToastContext';
import { useTheme } from '@/context/ThemeContext';
import { hapticLight, hapticSuccess } from '@/lib/haptics';
import { PressableScale } from '@/components/ui/PressableScale';

export default function DriverSignUpScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { signUp } = useDriverAuth();
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);

  const score = useMemo(() => {
    let s = 0;
    if (password.length >= 6) s++;
    if (password.length >= 10) s++;
    if (/[A-Z]/.test(password)) s++;
    if (/[0-9]/.test(password)) s++;
    if (/[^A-Za-z0-9]/.test(password)) s++;
    return Math.min(s, 4);
  }, [password]);

  const strengthLabel = ['Too short', 'Weak', 'Okay', 'Strong', 'Excellent'][score] ?? 'Weak';
  const strengthColor = ['#EF4444', '#F59E0B', '#FACC15', '#10B981', '#10B981'][score] ?? '#EF4444';

  const onSubmit = async () => {
    void hapticLight();
    setTouched(true);
    if (!name.trim() || !email.trim()) return;
    if (password.trim().length < 6) {
      showToast({
        kind: 'error',
        title: t('auth.passwordTooShortTitle') as unknown as string,
        message: t('auth.passwordTooShortBody') as unknown as string,
      });
      return;
    }
    setBusy(true);
    try {
      const ok = await signUp(name, email, password);
      if (!ok) {
        showToast({
          kind: 'error',
          title: t('auth.existsTitle') as unknown as string,
          message: t('auth.existsBody') as unknown as string,
        });
        return;
      }
      void hapticSuccess();
      showToast({
        kind: 'success',
        title: t('driver.pendingTitle') as unknown as string,
        message: t('driver.pendingBody') as unknown as string,
      });
      router.replace('/driver/sign-in');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#FAFAFB' }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
        >
          {/* Hero */}
          <LinearGradient
            colors={['#1F2937', '#374151']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              paddingTop: insets.top + 12,
              paddingBottom: 70,
              paddingHorizontal: 18,
              borderBottomLeftRadius: 36,
              borderBottomRightRadius: 36,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <PressableScale
                onPress={() => dismissOrFallback(FALLBACK_DRIVER_SIGN_IN)}
                scaleTo={0.92}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 14,
                  backgroundColor: 'rgba(255,255,255,0.14)',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.2)',
                }}
              >
                <ArrowLeft size={18} weight="bold" color="#fff" />
              </PressableScale>
              <Text style={{ flex: 1, color: '#fff', fontSize: 14, fontWeight: '700' }}>Driver application</Text>
            </View>

            <View style={{ alignItems: 'center', marginTop: 18 }}>
              <View
                style={{
                  width: 70,
                  height: 70,
                  borderRadius: 22,
                  backgroundColor: 'rgba(255,255,255,0.14)',
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.22)',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 12,
                }}
              >
                <SteeringWheel size={32} weight="fill" color="#FACC15" />
              </View>
              <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', letterSpacing: -0.4 }}>
                Drive with Loomi
              </Text>
              <Text
                style={{
                  color: 'rgba(255,255,255,0.74)',
                  fontSize: 13,
                  marginTop: 6,
                  textAlign: 'center',
                  lineHeight: 19,
                  paddingHorizontal: 18,
                }}
              >
                Set your own hours and earn weekly. Approval typically within 24 hours.
              </Text>
            </View>

            {/* Perks */}
            <View
              style={{
                marginTop: 18,
                flexDirection: 'row',
                gap: 8,
              }}
            >
              {[
                { label: 'Weekly pay' },
                { label: 'Flexible hours' },
                { label: 'Fuel bonus' },
              ].map((p) => (
                <View
                  key={p.label}
                  style={{
                    flex: 1,
                    paddingVertical: 8,
                    borderRadius: 12,
                    backgroundColor: 'rgba(255,255,255,0.12)',
                    borderWidth: 1,
                    borderColor: 'rgba(255,255,255,0.18)',
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>{p.label}</Text>
                </View>
              ))}
            </View>
          </LinearGradient>

          {/* Floating card */}
          <View
            style={{
              marginHorizontal: 18,
              marginTop: -50,
              backgroundColor: '#fff',
              borderRadius: 28,
              padding: 22,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 12 },
              shadowOpacity: 0.1,
              shadowRadius: 28,
              elevation: 10,
            }}
          >
            <Field
              icon={<User size={18} weight="regular" color="#6B7280" />}
              label="Full name"
              value={name}
              onChangeText={setName}
              placeholder="Mohammed Al-Otaibi"
              autoCapitalize="words"
              error={touched && !name.trim() ? 'Name required' : undefined}
            />
            <View style={{ height: 14 }} />
            <Field
              icon={<EnvelopeSimple size={18} weight="regular" color="#6B7280" />}
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="you@email.com"
              keyboardType="email-address"
              autoCapitalize="none"
              error={touched && !email.trim() ? 'Email required' : undefined}
            />
            <View style={{ height: 14 }} />
            <Field
              icon={<Lock size={18} weight="regular" color="#6B7280" />}
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="At least 6 characters"
              secureTextEntry={!showPassword}
              error={touched && password.trim().length < 6 ? 'Min 6 characters' : undefined}
              right={
                <PressableScale
                  onPress={() => setShowPassword((v) => !v)}
                  scaleTo={0.9}
                  style={{ padding: 6 }}
                >
                  {showPassword ? (
                    <EyeSlash size={18} weight="regular" color="#6B7280" />
                  ) : (
                    <Eye size={18} weight="regular" color="#6B7280" />
                  )}
                </PressableScale>
              }
            />

            {/* Strength meter */}
            {password.length > 0 ? (
              <View style={{ marginTop: 10 }}>
                <View style={{ flexDirection: 'row', gap: 4 }}>
                  {[0, 1, 2, 3].map((i) => (
                    <View
                      key={i}
                      style={{
                        flex: 1,
                        height: 4,
                        borderRadius: 2,
                        backgroundColor: i < score ? strengthColor : '#E5E7EB',
                      }}
                    />
                  ))}
                </View>
                <Text style={{ marginTop: 6, fontSize: 11, color: strengthColor, fontWeight: '800' }}>
                  {strengthLabel}
                </Text>
              </View>
            ) : null}

            <View style={{ height: 22 }} />
            <PressableScale
              onPress={onSubmit}
              scaleTo={0.98}
              haptic="medium"
              disabled={busy || !name.trim() || !email.trim() || !password.trim()}
              style={{
                borderRadius: 18,
                overflow: 'hidden',
                opacity: !name.trim() || !email.trim() || !password.trim() ? 0.5 : 1,
              }}
            >
              <LinearGradient
                colors={['#1F2937', '#374151']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                  paddingVertical: 16,
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexDirection: 'row',
                  gap: 8,
                }}
              >
                <Text style={{ color: '#fff', fontSize: 14, fontWeight: '800' }}>
                  {busy ? 'Submitting…' : 'Apply to drive'}
                </Text>
                {!busy ? <ArrowRight size={16} weight="bold" color="#fff" /> : null}
              </LinearGradient>
            </PressableScale>

            <View
              style={{
                marginTop: 14,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                justifyContent: 'center',
              }}
            >
              <ShieldCheck size={12} weight="fill" color="#10B981" />
              <Text style={{ fontSize: 11, color: '#6B7280', fontWeight: '700' }}>
                We verify all driver applicants
              </Text>
            </View>
          </View>

          <View
            style={{
              marginTop: 22,
              marginHorizontal: 18,
              flexDirection: 'row',
              justifyContent: 'center',
              gap: 6,
            }}
          >
            <Text style={{ color: '#6B7280', fontSize: 13, fontWeight: '600' }}>Already a driver?</Text>
            <Link href="/driver/sign-in" asChild>
              <PressableScale scaleTo={0.96}>
                <Text style={{ color: '#1F2937', fontSize: 13, fontWeight: '800' }}>Sign in</Text>
              </PressableScale>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function Field({
  icon,
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  keyboardType,
  autoCapitalize,
  error,
  right,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  keyboardType?: 'email-address' | 'default';
  autoCapitalize?: 'none' | 'words' | 'sentences';
  error?: string;
  right?: React.ReactNode;
}) {
  return (
    <View>
      <Text style={{ fontSize: 11, color: '#6B7280', fontWeight: '800', letterSpacing: 0.4, marginBottom: 6 }}>
        {label.toUpperCase()}
      </Text>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          backgroundColor: '#F8F7FB',
          borderWidth: 1,
          borderColor: error ? '#EF4444' : 'rgba(0,0,0,0.06)',
          borderRadius: 16,
          paddingHorizontal: 14,
          paddingVertical: 12,
        }}
      >
        {icon}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#9CA3AF"
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          style={{ flex: 1, fontSize: 14, color: '#1D1D1F', fontWeight: '600', paddingVertical: 0 }}
        />
        {right}
      </View>
      {error ? (
        <Text style={{ marginTop: 4, fontSize: 11, color: '#EF4444', fontWeight: '700' }}>{error}</Text>
      ) : null}
    </View>
  );
}
