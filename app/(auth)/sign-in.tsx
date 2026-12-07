import React, { useCallback, useState } from 'react';
import { View, Text, Pressable, Platform, ScrollView, Linking, KeyboardAvoidingView, ActivityIndicator, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { Link, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import * as AppleAuthentication from 'expo-apple-authentication';
import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppleLogo, GoogleLogo, Car, Sparkle } from 'phosphor-react-native';

import { AuthGlassField } from '@/components/auth/AuthGlassField';
import { FadeInDown } from '@/components/ui/FadeInDown';
import { PressableScale } from '@/components/ui/PressableScale';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { useIsRTL } from '@/hooks/useIsRTL';
import { hasAppleAuthConfig, hasGoogleAuthConfig } from '@/services/platform';
import { verifyAppleIdentityToken, verifyGoogleIdToken } from '@/services/authProviders';
import { useToast } from '@/context/ToastContext';
import { hapticLight } from '@/lib/haptics';

WebBrowser.maybeCompleteAuthSession();

export default function SignInScreen() {
  const { t } = useTranslation();
  const { colors, typography, spacing, radii } = useTheme();
  const isRTL = useIsRTL();
  const { ready, isAuthenticated, signIn, signInWithGoogle, signInWithApple, signOut } = useAuth();
  const { showToast } = useToast();

  const extra = (Constants.expoConfig?.extra as
    | {
        googleWebClientId?: string;
        googleIosClientId?: string;
        googleAndroidClientId?: string;
      }
    | undefined) ?? {};

  const [googleRequest, googleResponse, promptGoogle] = Google.useAuthRequest({
    webClientId: extra.googleWebClientId || undefined,
    iosClientId: extra.googleIosClientId || extra.googleWebClientId || 'placeholder-ios-client-id',
    androidClientId:
      extra.googleAndroidClientId || extra.googleWebClientId || 'placeholder-android-client-id',
  });

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [touched, setTouched] = useState(false);

  const shakeX = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shakeX.value }] }));

  const runShake = useCallback(() => {
    shakeX.value = 0;
    shakeX.value = withSequence(
      withTiming(6, { duration: 38 }),
      withTiming(-6, { duration: 38 }),
      withTiming(6, { duration: 38 }),
      withTiming(-6, { duration: 38 }),
      withTiming(6, { duration: 38 }),
      withTiming(0, { duration: 38 }),
    );
  }, [shakeX]);

  const allowDevAuthFallbacks = __DEV__;

  React.useEffect(() => {
    if (!ready) return;
    if (isAuthenticated) {
      router.replace('/(tabs)');
    }
  }, [ready, isAuthenticated]);

  const onSignIn = async () => {
    setTouched(true);
    if (!email.trim() || !password.trim()) {
      runShake();
      return;
    }

    setLoading(true);
    try {
      const result = await signIn(email, password);
      if (!result.ok) {
        runShake();
        showToast({
          kind: 'error',
          title: t('auth.invalidTitle') as unknown as string,
          message: result.message,
        });
        return;
      }
      router.replace('/(tabs)');
    } finally {
      setLoading(false);
    }
  };

  const onGoogle = async () => {
    if (!hasGoogleAuthConfig()) {
      if (!allowDevAuthFallbacks) {
        showToast({
          kind: 'error',
          title: t('auth.socialNotReadyTitle') as unknown as string,
          message: t('auth.socialNotReadyBody') as unknown as string,
        });
        return;
      }
      const ok = await signInWithGoogle({ idToken: 'dev', email: 'google-user@loomi.local', fullName: 'Google User' });
      if (ok) router.replace('/(tabs)');
      return;
    }
    try {
      void hapticLight();
      await promptGoogle();
    } catch {
      if (!allowDevAuthFallbacks) {
        showToast({
          kind: 'error',
          title: t('auth.socialNotReadyTitle') as unknown as string,
          message: t('auth.socialNotReadyBody') as unknown as string,
        });
        return;
      }
      const ok = await signInWithGoogle({ idToken: 'dev', email: 'google-user@loomi.local', fullName: 'Google User' });
      if (ok) router.replace('/(tabs)');
    }
  };

  const onApple = async () => {
    if (Platform.OS !== 'ios' || !hasAppleAuthConfig()) {
      if (!allowDevAuthFallbacks) {
        showToast({
          kind: 'error',
          title: t('auth.socialNotReadyTitle') as unknown as string,
          message: t('auth.socialNotReadyBody') as unknown as string,
        });
        return;
      }
      const ok = await signInWithApple({ identityToken: 'dev', email: 'apple-user@loomi.local', fullName: 'Apple User' });
      if (ok) router.replace('/(tabs)');
      return;
    }
    setLoading(true);
    try {
      void hapticLight();
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        ],
      });
      const fullName = `${credential.fullName?.givenName ?? ''} ${credential.fullName?.familyName ?? ''}`.trim();
      const verified = await verifyAppleIdentityToken(credential.identityToken ?? '');
      if (!verified) {
        showToast({
          kind: 'error',
          title: t('auth.socialNotReadyTitle') as unknown as string,
          message: t('auth.socialNotReadyBody') as unknown as string,
        });
        return;
      }
      const ok = await signInWithApple({
        identityToken: credential.identityToken ?? '',
        nonce: (credential as unknown as { nonce?: string | null }).nonce ?? undefined,
        email: credential.email ?? undefined,
        fullName: fullName || undefined,
      });
      if (!ok) {
        showToast({
          kind: 'error',
          title: t('auth.socialNotReadyTitle') as unknown as string,
          message: t('auth.socialNotReadyBody') as unknown as string,
        });
        return;
      }
      router.replace('/(tabs)');
    } catch {
      showToast({
        kind: 'error',
        title: t('auth.invalidTitle') as unknown as string,
        message: t('auth.invalidBody') as unknown as string,
      });
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    if (googleResponse?.type !== 'success') return;
    void (async () => {
      const idToken = googleResponse.authentication?.idToken ?? '';
      const verified = await verifyGoogleIdToken(idToken);
      if (!verified) {
        showToast({
          kind: 'error',
          title: t('auth.socialNotReadyTitle') as unknown as string,
          message: t('auth.socialNotReadyBody') as unknown as string,
        });
        return;
      }
      let emailVal = 'google-user@loomi.local';
      let fullName = 'Google User';
      const token = googleResponse.authentication?.accessToken;
      if (token) {
        try {
          const profileResp = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (profileResp.ok) {
            const profile = (await profileResp.json()) as { email?: string; name?: string };
            emailVal = profile.email || emailVal;
            fullName = profile.name || fullName;
          }
        } catch {
          // fallback
        }
      }
      const ok = await signInWithGoogle({ idToken, accessToken: token ?? undefined, email: emailVal, fullName });
      if (ok) router.replace('/(tabs)');
    })();
  }, [googleResponse, signInWithGoogle, showToast, t]);

  const insets = useSafeAreaInsets();

  return (
    <LinearGradient
      colors={[colors.primary, colors.authGradientDeep]}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={{ flex: 1 }}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={insets.top}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            flexGrow: 1,
            paddingTop: insets.top + spacing.lg,
            paddingBottom: insets.bottom + spacing.lg,
            paddingHorizontal: spacing.screen,
            justifyContent: 'center',
          }}
        >
          <FadeInDown durationMs={300} translateFrom={40}>
            <Animated.View style={shakeStyle}>
              <BlurView
                intensity={20}
                tint="light"
                experimentalBlurMethod={Platform.OS === 'android' ? 'dimezisBlurView' : undefined}
                style={{
                  borderRadius: radii.squircleCard,
                  overflow: 'hidden',
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.6)',
                }}
              >
                <View
                  style={{
                    padding: spacing.cardPadding,
                    gap: spacing.md - 4,
                    backgroundColor: Platform.OS === 'ios' ? 'rgba(250,250,250,0.78)' : 'rgba(252,252,254,0.94)',
                  }}
                >
                  <View
                    style={{
                      flexDirection: isRTL ? 'row-reverse' : 'row',
                      alignItems: 'center',
                      gap: 12,
                      marginBottom: 4,
                    }}
                  >
                    <View
                      style={{
                        width: 52,
                        height: 52,
                        borderRadius: radii.chip + 10,
                        backgroundColor: 'rgba(36,4,84,0.08)',
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderWidth: 1,
                        borderColor: 'rgba(255,255,255,0.85)',
                      }}
                    >
                      <Sparkle size={28} weight="fill" color={colors.primary} />
                    </View>
                    <Text style={[typography.title, { color: colors.textPrimary, letterSpacing: -0.4 }]}>Loomi</Text>
                  </View>

                  <AuthGlassField
                    presetIcon="mail"
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    returnKeyType="next"
                    placeholder="you@email.com"
                    error={
                      touched && !email.trim()
                        ? (t('auth.emailRequired', { defaultValue: 'Email is required' }) as string)
                        : undefined
                    }
                  />

                  <AuthGlassField
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    returnKeyType="done"
                    placeholder={t('auth.password', { defaultValue: 'Password' }) as string}
                    error={
                      touched && !password.trim()
                        ? (t('auth.passwordRequired', { defaultValue: 'Password is required' }) as string)
                        : undefined
                    }
                  />

                  <PressableScale
                    onPress={onSignIn}
                    disabled={loading}
                    scaleTo={0.97}
                    haptic="medium"
                    style={{
                      marginTop: 4,
                      height: 56,
                      borderRadius: radii.pill,
                      backgroundColor: colors.primary,
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: loading ? 0.85 : 1,
                    }}
                  >
                    {loading ? (
                      <ActivityIndicator color={colors.onPrimary} />
                    ) : (
                      <Text style={[typography.body, { color: colors.onPrimary, fontWeight: '700' }]}>
                        {t('auth.signIn', { defaultValue: 'Sign In' })}
                      </Text>
                    )}
                  </PressableScale>

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: spacing.sm }}>
                    <View style={{ flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(13,13,13,0.12)' }} />
                    <Text style={[typography.caption, { color: colors.textSecondary, letterSpacing: 1.5, fontWeight: '600' }]}>
                      OR CONTINUE WITH
                    </Text>
                    <View style={{ flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(13,13,13,0.12)' }} />
                  </View>

                  <View style={{ gap: 10 }}>
                    <SocialGhostRow label="Apple" icon={<AppleLogo size={22} weight="fill" color={colors.textPrimary} />} onPress={onApple} />
                    <SocialGhostRow
                      label="Google"
                      icon={<GoogleLogo size={22} weight="bold" color={colors.textPrimary} />}
                      onPress={onGoogle}
                      disabled={!googleRequest}
                    />
                  </View>

                  <PressableScale
                    onPress={() => router.push('/(auth)/forgot-password')}
                    haptic="light"
                    scaleTo={0.98}
                    style={{ alignSelf: 'center', paddingVertical: 4, marginTop: 2 }}
                  >
                    <Text style={[typography.caption, { color: colors.accent, fontWeight: '600' }]}>
                      {t('auth.forgotCta', { defaultValue: 'Forgot password?' })}
                    </Text>
                  </PressableScale>
                </View>
              </BlurView>
            </Animated.View>
          </FadeInDown>

          {/* Driver Portal — ghost pill outside glass card */}
          <View style={{ marginTop: spacing.lg }}>
            <PressableScale
              onPress={() => router.push('/driver/sign-in')}
              scaleTo={0.98}
              haptic="light"
              style={{
                flexDirection: isRTL ? 'row-reverse' : 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
                paddingVertical: 14,
                paddingHorizontal: 18,
                borderRadius: radii.pill,
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.42)',
                backgroundColor: 'rgba(255,255,255,0.06)',
              }}
            >
              <Car size={22} weight="regular" color="rgba(255,255,255,0.95)" />
              <Text style={[typography.body, { color: 'rgba(255,255,255,0.95)', fontWeight: '600' }]}>
                {t('auth.driverPortal', { defaultValue: 'Driver Portal' })}
              </Text>
            </PressableScale>
          </View>

          <View style={{ marginTop: spacing.sectionGap - 8, alignItems: 'center', gap: spacing.sm }}>
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
              <Text style={[typography.caption, { color: 'rgba(255,255,255,0.72)' }]}>
                {t('auth.noAccount', { defaultValue: "Don't have an account?" })}
              </Text>
              <Link href="/(auth)/sign-up" asChild>
                <Pressable>
                  <Text style={[typography.caption, { color: colors.accent, fontWeight: '700' }]}>
                    {t('auth.signUp', { defaultValue: 'Sign up' })}
                  </Text>
                </Pressable>
              </Link>
            </View>

            {ready && isAuthenticated ? (
              <PressableScale
                onPress={() => {
                  void hapticLight();
                  void signOut().then(() => router.replace('/(auth)/sign-in'));
                }}
                scaleTo={0.97}
                haptic="light"
                style={{ paddingVertical: 8 }}
              >
                <Text style={[typography.caption, { color: 'rgba(255,255,255,0.45)', fontWeight: '600' }]}>
                  {t('auth.signOut', { defaultValue: 'Sign out of current session' })}
                </Text>
              </PressableScale>
            ) : null}
          </View>

          <Text style={[typography.caption, { color: 'rgba(255,255,255,0.5)', textAlign: 'center', marginTop: spacing.lg, lineHeight: 18 }]}>
            By continuing you agree to Loomi's{' '}
            <Text
              onPress={() => Linking.openURL('https://loomi.example.com/terms').catch(() => undefined)}
              style={{ color: colors.accent, textDecorationLine: 'underline' }}
            >
              Terms of Service
            </Text>{' '}
            and{' '}
            <Text
              onPress={() => Linking.openURL('https://loomi.example.com/privacy').catch(() => undefined)}
              style={{ color: colors.accent, textDecorationLine: 'underline' }}
            >
              Privacy Policy
            </Text>
            .
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

function SocialGhostRow({
  label,
  icon,
  onPress,
  disabled,
}: {
  label: string;
  icon: React.ReactNode;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { typography, radii, colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      scaleTo={0.98}
      haptic="light"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        paddingVertical: 14,
        borderRadius: radii.inputField,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.card,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      {icon}
      <Text style={[typography.body, { fontWeight: '600', color: colors.textPrimary }]}>{label}</Text>
    </PressableScale>
  );
}
