import React, { useEffect, useState } from 'react';
import { Alert, Linking, ScrollView, Switch, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  Bell,
  CaretRight,
  Cpu,
  Database,
  EnvelopeSimple,
  FingerprintSimple,
  Globe,
  Info,
  Lock,
  Moon,
  Palette,
  ShieldCheck,
  SignOut,
  Sparkle,
  Trash,
  User,
} from 'phosphor-react-native';

import { dismissOrFallback, FALLBACK_PROFILE } from '@/lib/navigation';
import { useTheme } from '@/context/ThemeContext';
import { useConfig } from '@/context/ConfigContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { hapticLight, hapticSuccess } from '@/lib/haptics';
import { PressableScale } from '@/components/ui/PressableScale';
import { persistAppLanguage } from '@/services/i18n';

const KEYS = {
  notif: 'laundrypro.profile.notif',
  haptics: 'laundrypro.settings.haptics',
  bio: 'laundrypro.settings.biometric',
  marketing: 'laundrypro.settings.marketing',
};

export default function SettingsScreen() {
  const { colors } = useTheme();
  const { config } = useConfig();
  const { user, signOut } = useAuth();
  const insets = useSafeAreaInsets();
  const { i18n } = useTranslation();
  const { showToast } = useToast();

  const [notif, setNotif] = useState(true);
  const [haptics, setHaptics] = useState(true);
  const [bio, setBio] = useState(false);
  const [marketing, setMarketing] = useState(true);

  useEffect(() => {
    void (async () => {
      try {
        const [n, h, b, m] = await Promise.all([
          AsyncStorage.getItem(KEYS.notif),
          AsyncStorage.getItem(KEYS.haptics),
          AsyncStorage.getItem(KEYS.bio),
          AsyncStorage.getItem(KEYS.marketing),
        ]);
        if (n != null) setNotif(n === '1');
        if (h != null) setHaptics(h === '1');
        if (b != null) setBio(b === '1');
        if (m != null) setMarketing(m === '1');
      } catch {
        // ignore
      }
    })();
  }, []);

  const persist = async (key: string, val: boolean) => {
    try {
      await AsyncStorage.setItem(key, val ? '1' : '0');
    } catch {
      // ignore
    }
  };

  const onLanguage = async () => {
    void hapticLight();
    const next: 'en' | 'ar' = i18n.language?.startsWith('ar') ? 'en' : 'ar';
    await i18n.changeLanguage(next);
    await persistAppLanguage(next);
    showToast({ kind: 'success', title: 'Language updated', message: next === 'ar' ? 'العربية' : 'English' });
  };

  const onSignOut = () => {
    Alert.alert('Sign out?', 'You will need to sign back in for orders.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          await signOut();
          void hapticSuccess();
          router.replace('/(auth)/sign-in');
        },
      },
    ]);
  };

  const onDelete = () => {
    Alert.alert(
      'Delete account?',
      'This permanently removes your orders, addresses, and saved cards. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete forever',
          style: 'destructive',
          onPress: () => {
            void hapticLight();
            showToast({
              kind: 'info',
              title: 'Request received',
              message: "We'll email you within 24 hours to confirm.",
            });
          },
        },
      ],
    );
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
            <Text style={kicker}>PREFERENCES</Text>
            <Text style={titleStyle}>Settings</Text>
          </View>
        </View>
      </LinearGradient>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 32 }}
      >
        <View
          style={{
            marginTop: -22,
            backgroundColor: '#fff',
            borderRadius: 22,
            padding: 14,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            shadowColor: '#240454',
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.08,
            shadowRadius: 20,
            elevation: 6,
          }}
        >
          <View
            style={{
              width: 46,
              height: 46,
              borderRadius: 14,
              backgroundColor: '#F5F1FC',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <User size={22} weight="fill" color="#240454" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: '800', color: '#1D1D1F' }}>
              {user?.email ?? 'Guest'}
            </Text>
            <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>
              {user ? 'Signed in' : 'Sign in to sync your orders'}
            </Text>
          </View>
        </View>

        <Section colors={colors} label="Account">
          <Row
            icon={<Lock size={18} weight="fill" color="#240454" />}
            label="Change password"
            onPress={() => router.push('/(auth)/forgot-password')}
          />
          <Row
            icon={<EnvelopeSimple size={18} weight="fill" color="#240454" />}
            label="Email"
            value={user?.email ?? 'Not signed in'}
            onPress={() => router.push('/(tabs)/profile')}
          />
          <Row
            icon={<ShieldCheck size={18} weight="fill" color="#240454" />}
            label="Privacy policy"
            onPress={() => Linking.openURL('https://loomi.example.com/privacy').catch(() => undefined)}
          />
          {config.pilotModules.trustLabs ? (
            <Row
              icon={<Database size={18} weight="fill" color="#240454" />}
              label="Data export & deletion"
              onPress={() => router.push('/privacy-requests')}
            />
          ) : null}
        </Section>

        <Section colors={colors} label="Preferences">
          <Toggle
            icon={<Bell size={18} weight="fill" color="#240454" />}
            label="Push notifications"
            sub="Order updates & ETAs"
            value={notif}
            onChange={(v) => {
              setNotif(v);
              void persist(KEYS.notif, v);
            }}
          />
          <Toggle
            icon={<Sparkle size={18} weight="fill" color="#240454" />}
            label="Marketing emails"
            sub="Drops, perks & invites"
            value={marketing}
            onChange={(v) => {
              setMarketing(v);
              void persist(KEYS.marketing, v);
            }}
          />
          <Toggle
            icon={<Moon size={18} weight="fill" color="#240454" />}
            label="Haptic feedback"
            sub="Subtle vibrations on tap"
            value={haptics}
            onChange={(v) => {
              setHaptics(v);
              void persist(KEYS.haptics, v);
            }}
          />
          <Toggle
            icon={<FingerprintSimple size={18} weight="fill" color="#240454" />}
            label="Biometric unlock"
            sub="Use Face ID at app launch"
            value={bio}
            onChange={(v) => {
              setBio(v);
              void persist(KEYS.bio, v);
            }}
          />
          <Row
            icon={<Globe size={18} weight="fill" color="#240454" />}
            label="Language"
            value={i18n.language?.startsWith('ar') ? 'العربية' : 'English'}
            onPress={onLanguage}
          />
        </Section>

        <Section colors={colors} label="About">
          <Row
            icon={<Info size={18} weight="fill" color="#240454" />}
            label="App version"
            value="1.0.0"
            chevron={false}
          />
          <Row
            icon={<Palette size={18} weight="fill" color="#240454" />}
            label="Design & motion"
            onPress={() => router.push('/design-principles' as never)}
          />
          <Row
            icon={<ShieldCheck size={18} weight="fill" color="#240454" />}
            label="Terms of service"
            onPress={() => Linking.openURL('https://loomi.example.com/terms').catch(() => undefined)}
          />
          {config.pilotModules.platformLabs ? (
            <Row
              icon={<Cpu size={18} weight="fill" color="#240454" />}
              label="Platform experiments"
              onPress={() => router.push('/platform-experiments' as never)}
            />
          ) : null}
        </Section>

        <View style={{ marginTop: 18, gap: 10 }}>
          <PressableScale
            onPress={onSignOut}
            scaleTo={0.97}
            haptic="medium"
            style={{
              padding: 16,
              borderRadius: 18,
              backgroundColor: '#fff',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              justifyContent: 'center',
            }}
          >
            <SignOut size={16} weight="fill" color="#1D1D1F" />
            <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F' }}>Sign out</Text>
          </PressableScale>
          <PressableScale
            onPress={onDelete}
            scaleTo={0.97}
            haptic="medium"
            style={{
              padding: 16,
              borderRadius: 18,
              backgroundColor: '#FFE9E9',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              justifyContent: 'center',
            }}
          >
            <Trash size={16} weight="fill" color="#E03131" />
            <Text style={{ fontSize: 14, fontWeight: '800', color: '#E03131' }}>Delete account</Text>
          </PressableScale>
        </View>
        <Text style={{ fontSize: 11, color: '#9CA3AF', marginTop: 14, textAlign: 'center' }}>
          Made with care · Loomi · Riyadh
        </Text>
      </ScrollView>
    </View>
  );
}

function Section({
  label,
  children,
  colors,
}: {
  label: string;
  children: React.ReactNode;
  colors: { primary: string };
}) {
  return (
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
        {label.toUpperCase()}
      </Text>
      <View
        style={{
          backgroundColor: '#fff',
          borderRadius: 22,
          overflow: 'hidden',
        }}
      >
        {children}
      </View>
    </View>
  );
}

function Row({
  icon,
  label,
  value,
  onPress,
  chevron = true,
}: {
  icon: React.ReactNode;
  label: string;
  value?: string;
  onPress?: () => void;
  chevron?: boolean;
}) {
  return (
    <PressableScale
      onPress={onPress ?? (() => undefined)}
      scaleTo={onPress ? 0.99 : 1}
      haptic={onPress ? 'light' : 'none'}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 14,
        paddingVertical: 14,
        borderTopWidth: 1,
        borderTopColor: '#F3F4F6',
      }}
    >
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 11,
          backgroundColor: '#F5F1FC',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {icon}
      </View>
      <Text style={{ fontSize: 14, fontWeight: '700', color: '#1D1D1F', flex: 1 }}>{label}</Text>
      {value ? (
        <Text style={{ fontSize: 12, fontWeight: '700', color: '#6B7280' }}>{value}</Text>
      ) : null}
      {chevron && onPress ? <CaretRight size={14} weight="bold" color="#9CA3AF" /> : null}
    </PressableScale>
  );
}

function Toggle({
  icon,
  label,
  sub,
  value,
  onChange,
}: {
  icon: React.ReactNode;
  label: string;
  sub?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderTopWidth: 1,
        borderTopColor: '#F3F4F6',
      }}
    >
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 11,
          backgroundColor: '#F5F1FC',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {icon}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 14, fontWeight: '700', color: '#1D1D1F' }}>{label}</Text>
        {sub ? <Text style={{ fontSize: 11, color: '#6B7280', marginTop: 1 }}>{sub}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={(v) => {
          void hapticLight();
          onChange(v);
        }}
        trackColor={{ false: '#E5E7EB', true: '#240454' }}
        thumbColor="#fff"
        ios_backgroundColor="#E5E7EB"
      />
    </View>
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
