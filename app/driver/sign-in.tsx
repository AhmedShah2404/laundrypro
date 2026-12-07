import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Link, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeSlash,
  EnvelopeSimple,
  Lock,
  ShieldCheck,
  SteeringWheel,
  Truck,
} from 'phosphor-react-native';

import { useDriverAuth } from '@/context/DriverAuthContext';
import { useToast } from '@/context/ToastContext';
import { useTheme } from '@/context/ThemeContext';
import { hapticLight, hapticSuccess } from '@/lib/haptics';
import { PressableScale } from '@/components/ui/PressableScale';

export default function DriverSignInScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { signIn } = useDriverAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);

  const onSubmit = async () => {
    void hapticLight();
    setTouched(true);
    if (!email.trim() || !password.trim()) return;
    setBusy(true);
    try {
      const res = await signIn(email, password);
      if (!res.ok) {
        if (res.reason === 'pending') {
          showToast({
            kind: 'info',
            title: t('driver.pendingTitle') as unknown as string,
            message: t('driver.pendingBody') as unknown as string,
          });
        } else {
          showToast({
            kind: 'error',
            title: t('driver.authErrorTitle') as unknown as string,
            message: t('driver.authErrorBody') as unknown as string,
          });
        }
        return;
      }
      void hapticSuccess();
      router.replace('/driver');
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
              paddingBottom: 80,
              paddingHorizontal: 18,
              borderBottomLeftRadius: 36,
              borderBottomRightRadius: 36,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <PressableScale
                onPress={() => router.replace('/(auth)/sign-in')}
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
              <Text style={{ flex: 1, color: '#fff', fontSize: 14, fontWeight: '700' }}>Driver portal</Text>
            </View>

            <View style={{ alignItems: 'center', marginTop: 24 }}>
              <View
                style={{
                  width: 78,
                  height: 78,
                  borderRadius: 26,
                  backgroundColor: 'rgba(255,255,255,0.14)',
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.22)',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 14,
                }}
              >
                <SteeringWheel size={40} weight="fill" color="#FACC15" />
              </View>
              <Text style={{ color: '#fff', fontSize: 24, fontWeight: '800', letterSpacing: -0.4 }}>
                Welcome back, driver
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
                Sign in to start your route, accept pickups and chat with customers.
              </Text>
            </View>
          </LinearGradient>

          {/* Floating card */}
          <View
            style={{
              marginHorizontal: 18,
              marginTop: -56,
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
              icon={<EnvelopeSimple size={18} weight="regular" color="#6B7280" />}
              label="Driver email"
              value={email}
              onChangeText={setEmail}
              placeholder="you@loomi.driver"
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
              placeholder="••••••••"
              secureTextEntry={!showPassword}
              error={touched && !password.trim() ? 'Password required' : undefined}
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

            <View style={{ height: 22 }} />
            <PressableScale
              onPress={onSubmit}
              scaleTo={0.98}
              haptic="medium"
              disabled={busy || !email.trim() || !password.trim()}
              style={{
                borderRadius: 18,
                overflow: 'hidden',
                opacity: !email.trim() || !password.trim() ? 0.5 : 1,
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
                  {busy ? 'Signing in…' : 'Start your shift'}
                </Text>
                {!busy ? <ArrowRight size={16} weight="bold" color="#fff" /> : null}
              </LinearGradient>
            </PressableScale>

            {/* Trust line */}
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
                Verified Loomi driver platform
              </Text>
            </View>
          </View>

          {/* Sign up CTA */}
          <View
            style={{
              marginTop: 22,
              marginHorizontal: 18,
              flexDirection: 'row',
              justifyContent: 'center',
              gap: 6,
            }}
          >
            <Text style={{ color: '#6B7280', fontSize: 13, fontWeight: '600' }}>
              Want to drive for Loomi?
            </Text>
            <Link href="/driver/sign-up" asChild>
              <PressableScale scaleTo={0.96}>
                <Text style={{ color: '#1F2937', fontSize: 13, fontWeight: '800' }}>Apply now</Text>
              </PressableScale>
            </Link>
          </View>

          <PressableScale
            onPress={() => router.replace('/(auth)/sign-in')}
            scaleTo={0.97}
            style={{
              marginTop: 18,
              marginHorizontal: 18,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              padding: 12,
            }}
          >
            <ArrowLeft size={14} weight="bold" color="#6B7280" />
            <Text style={{ color: '#6B7280', fontSize: 12, fontWeight: '700' }}>
              Back to customer sign in
            </Text>
          </PressableScale>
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
