import React, { useEffect, useMemo, useState } from 'react';
import { Alert, View, Text, Image, ScrollView, Linking, Share } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Bell,
  Camera,
  CaretRight,
  Crown,
  CreditCard,
  Gear,
  Gift,
  Globe,
  ListBullets,
  MapPin,
  Question,
  ShareNetwork,
  ShieldCheck,
  SignOut,
  Sparkle,
  Star,
  Translate,
  UsersThree,
  Wallet,
  Repeat,
  Heart,
  Buildings,
  Eyedropper,
} from 'phosphor-react-native';

import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { useOrdersState } from '@/context/ShoppingContext';
import { useToast } from '@/context/ToastContext';
import { hapticLight, hapticMedium } from '@/lib/haptics';
import { PressableScale } from '@/components/ui/PressableScale';
import { persistAppLanguage } from '@/services/i18n';
import { BADGE_CATALOG, type BadgeId, computePlayerStats, computeUnlockedBadges } from '@/lib/milestones';

const SUPPORT_PHONE = '+966500000001';
const SUPPORT_WHATSAPP = '966500000001';

type Tier = { name: string; min: number; perk: string };
const TIERS: Tier[] = [
  { name: 'Silver', min: 0, perk: '5% off pickups' },
  { name: 'Gold', min: 5, perk: 'Free delivery weekends' },
  { name: 'Platinum', min: 15, perk: 'Priority pickup, 10% off' },
  { name: 'Diamond', min: 30, perk: 'Concierge service' },
];

const AVATAR_KEY = 'laundrypro.profileAvatar.v1';
const NOTIF_KEY = 'laundrypro.notifications.enabled.v1';

export default function ProfileScreen() {
  const { colors } = useTheme();
  const { user, signOut } = useAuth();
  const insets = useSafeAreaInsets();
  const { orders } = useOrdersState();
  const { i18n, t } = useTranslation();
  const { showToast } = useToast();

  const [notifOn, setNotifOn] = useState(true);
  const [lang, setLang] = useState<'EN' | 'AR'>(i18n.language?.startsWith('ar') ? 'AR' : 'EN');
  const [avatarUri, setAvatarUri] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const [a, n] = await Promise.all([
          AsyncStorage.getItem(AVATAR_KEY),
          AsyncStorage.getItem(NOTIF_KEY),
        ]);
        if (a) setAvatarUri(a);
        if (n != null) setNotifOn(n === '1');
      } catch {
        // ignore
      }
    })();
  }, []);

  const persistNotif = async (next: boolean) => {
    setNotifOn(next);
    try {
      await AsyncStorage.setItem(NOTIF_KEY, next ? '1' : '0');
    } catch {
      // ignore
    }
  };

  const pickAvatar = async () => {
    void hapticLight();
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showToast({ kind: 'error', title: 'Permission needed', message: 'Allow photo access to update your avatar.' });
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      const uri = result.assets[0].uri;
      setAvatarUri(uri);
      try {
        await AsyncStorage.setItem(AVATAR_KEY, uri);
      } catch {
        // ignore
      }
      showToast({ kind: 'success', title: 'Photo updated', message: 'Looking sharp!' });
    }
  };

  const changeLanguage = async (next: 'EN' | 'AR') => {
    setLang(next);
    try {
      const lng = next === 'AR' ? 'ar' : 'en';
      await i18n.changeLanguage(lng);
      await persistAppLanguage(lng);
      showToast({
        kind: 'success',
        title: next === 'AR' ? 'تم تغيير اللغة' : 'Language updated',
        message: next === 'AR' ? 'العربية' : 'English',
      });
    } catch {
      // ignore
    }
  };

  const totalOrders = orders.length;
  const tierIdx = useMemo(() => {
    let i = 0;
    for (let k = TIERS.length - 1; k >= 0; k--) {
      if (totalOrders >= TIERS[k].min) {
        i = k;
        break;
      }
    }
    return i;
  }, [totalOrders]);
  const tier = TIERS[tierIdx];
  const nextTier = TIERS[tierIdx + 1];
  const tierProgress = nextTier
    ? Math.min(1, (totalOrders - tier.min) / (nextTier.min - tier.min))
    : 1;
  const ordersToNext = nextTier ? Math.max(0, nextTier.min - totalOrders) : 0;

  const lifetimeSpend = useMemo(
    () => orders.reduce((s, o) => s + (o.total ?? 0), 0),
    [orders],
  );
  const points = Math.floor(lifetimeSpend);
  const walletBalance = 35;
  const couponsActive = 3;

  const badgesUnlocked = useMemo(() => computeUnlockedBadges(orders), [orders]);
  const badgeUnlockIds = useMemo(() => new Set(badgesUnlocked.map((b) => b.id)), [badgesUnlocked]);

  const onSupport = () => {
    Alert.alert('Loomi support', 'How can we reach you?', [
      { text: 'WhatsApp', onPress: () => Linking.openURL(`https://wa.me/${SUPPORT_WHATSAPP}?text=Hi%20Loomi%20%E2%80%94%20I%20need%20help`) },
      { text: 'Call', onPress: () => Linking.openURL(`tel:${SUPPORT_PHONE}`) },
      { text: 'Email', onPress: () => Linking.openURL('mailto:hello@loomi.app') },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const onShareLoomi = async () => {
    try {
      await Share.share({
        message: 'I love using Loomi for laundry pickup. Try it: https://loomi.app — use code LOOMI25 for 25 SAR off',
      });
    } catch {}
  };

  const onShareAchievementStats = async () => {
    try {
      void hapticLight();
      const stats = computePlayerStats(orders);
      const msg = t('player.shareMessage', {
        delivered: stats.deliveredCount,
        badges: badgesUnlocked.length,
        totalBadges: BADGE_CATALOG.length,
        water: stats.waterLitersEstimate,
      });
      await Share.share({ message: msg });
      showToast({
        kind: 'success',
        title: t('player.profileShareStats'),
        message: t('player.profileShareToast'),
      });
    } catch {
      // user dismissed sheet
    }
  };

  const onLanguagePress = () => {
    Alert.alert('Choose language', undefined, [
      { text: 'English', onPress: () => changeLanguage('EN') },
      { text: 'العربية', onPress: () => changeLanguage('AR') },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const onPrivacy = () => {
    Linking.openURL('https://loomi.app/privacy').catch(() =>
      Alert.alert('Privacy & security', 'Read our policy at loomi.app/privacy'),
    );
  };

  const rawName = user?.fullName?.trim();
  const name = rawName && rawName.length > 1 ? rawName : 'Ahmed Alharbi';
  const email = user?.email || 'ahmed.alharbi@email.com';
  const initials = name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const onSignOut = () => {
    void hapticMedium();
    Alert.alert('Sign out?', 'You can sign back in anytime.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: () => {
          void signOut().then(() => router.replace('/(auth)/sign-in'));
        },
      },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 200 }}
      >
        {/* Identity hero */}
        <LinearGradient
          colors={[colors.gradientFrom, colors.gradientTo]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            paddingTop: insets.top + 16,
            paddingBottom: 36,
            paddingHorizontal: 20,
            borderBottomLeftRadius: 32,
            borderBottomRightRadius: 32,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ position: 'relative' }}>
              <View
                style={{
                  width: 68,
                  height: 68,
                  borderRadius: 24,
                  backgroundColor: 'rgba(255,255,255,0.18)',
                  borderWidth: 2,
                  borderColor: 'rgba(255,255,255,0.32)',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                }}
              >
                {avatarUri ? (
                  <Image source={{ uri: avatarUri }} style={{ width: 64, height: 64, borderRadius: 22 }} />
                ) : (
                  <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800' }}>{initials}</Text>
                )}
              </View>
              <PressableScale
                onPress={pickAvatar}
                scaleTo={0.88}
                style={{
                  position: 'absolute',
                  right: -2,
                  bottom: -2,
                  width: 26,
                  height: 26,
                  borderRadius: 13,
                  backgroundColor: '#fff',
                  alignItems: 'center',
                  justifyContent: 'center',
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: 0.18,
                  shadowRadius: 4,
                }}
              >
                <Camera size={14} weight="fill" color={colors.primary} />
              </PressableScale>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#fff', fontSize: 19, fontWeight: '800', letterSpacing: -0.4 }}>
                {name}
              </Text>
              <Text style={{ color: 'rgba(255,255,255,0.78)', fontSize: 12, marginTop: 2 }}>
                {email}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6 }}>
                <Crown size={11} weight="fill" color="#FFD466" />
                <Text style={{ color: '#FFD466', fontSize: 11, fontWeight: '800' }}>
                  Loomi {tier.name} · {totalOrders} order{totalOrders === 1 ? '' : 's'}
                </Text>
              </View>
            </View>
          </View>

          {/* Wallet + Loyalty inline */}
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 22 }}>
            <StatTile
              icon={<Wallet size={18} weight="fill" color="#fff" />}
              label="Wallet"
              value={String(walletBalance)}
              unit="SAR"
              onPress={() => router.push('/wallet')}
            />
            <StatTile
              icon={<Star size={18} weight="fill" color="#FFD466" />}
              label="Points"
              value={String(points)}
              unit="pts"
              onPress={() => router.push('/wallet')}
            />
            <StatTile
              icon={<Gift size={18} weight="fill" color="#fff" />}
              label="Coupons"
              value={String(couponsActive)}
              unit="active"
              onPress={() => router.push('/offers')}
            />
          </View>

          {/* Loyalty progress */}
          <View
            style={{
              marginTop: 14,
              backgroundColor: 'rgba(255,255,255,0.12)',
              borderRadius: 16,
              padding: 14,
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.18)',
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Crown size={14} weight="fill" color="#FFD466" />
              <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800', flex: 1 }}>
                {nextTier
                  ? `${ordersToNext} order${ordersToNext === 1 ? '' : 's'} to ${nextTier.name}`
                  : `Top tier — ${tier.perk}`}
              </Text>
              <Text style={{ color: 'rgba(255,255,255,0.78)', fontSize: 11, fontWeight: '700' }}>
                {Math.round(tierProgress * 100)}%
              </Text>
            </View>
            <View
              style={{
                marginTop: 10,
                height: 6,
                borderRadius: 3,
                backgroundColor: 'rgba(0,0,0,0.18)',
                overflow: 'hidden',
              }}
            >
              <View
                style={{
                  width: `${tierProgress * 100}%`,
                  height: '100%',
                  backgroundColor: '#FFD466',
                  borderRadius: 3,
                }}
              />
            </View>
            <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 10, fontWeight: '700', marginTop: 8 }}>
              Current perk · {tier.perk}
            </Text>
          </View>
        </LinearGradient>

        {/* Quick actions row */}
        <View
          style={{
            marginTop: -22,
            marginHorizontal: 18,
            backgroundColor: '#fff',
            borderRadius: 24,
            padding: 14,
            flexDirection: 'row',
            shadowColor: '#240454',
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.08,
            shadowRadius: 22,
            elevation: 6,
          }}
        >
          <QuickAction
            icon={<Sparkle size={18} weight="fill" color={colors.primary} />}
            label="Refer & earn"
            sub="25 SAR"
            onPress={() => router.push('/gift')}
          />
          <Sep />
          <QuickAction
            icon={<Gift size={18} weight="fill" color="#FF9500" />}
            label="Offers"
            sub="3 active"
            onPress={() => router.push('/offers')}
          />
          <Sep />
          <QuickAction
            icon={<Question size={18} weight="fill" color="#10B981" />}
            label="Support"
            sub="24/7"
            onPress={() => router.push('/help')}
          />
        </View>

        <Section title={t('player.profileShelfTitle')}>
          <View style={{ padding: 14, gap: 12 }}>
            <Text style={{ fontSize: 12, fontWeight: '600', color: '#6B7280', lineHeight: 18 }}>
              {t('player.profileShelfSub', { unlocked: badgesUnlocked.length, total: BADGE_CATALOG.length })}
            </Text>
            <Text style={{ fontSize: 11, fontWeight: '600', color: '#9CA3AF', lineHeight: 15 }}>
              {t('player.profileShelfHint')}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 10, paddingVertical: 6 }}
            >
              {BADGE_CATALOG.map((b) => {
                const unlocked = badgeUnlockIds.has(b.id as BadgeId);
                return (
                  <View
                    key={b.id}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                      paddingHorizontal: 12,
                      paddingVertical: 10,
                      borderRadius: 16,
                      backgroundColor: unlocked ? '#F5F1FC' : '#FAFAFB',
                      borderWidth: 1,
                      borderColor: unlocked ? 'rgba(36,4,84,0.1)' : 'rgba(0,0,0,0.06)',
                      maxWidth: 210,
                    }}
                  >
                    <Text style={{ fontSize: 18 }}>{unlocked ? b.emoji : '🔒'}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 12, fontWeight: '800', color: '#111827' }} numberOfLines={1}>
                        {unlocked ? b.title : '???'}
                      </Text>
                      <Text style={{ fontSize: 10, fontWeight: '600', color: '#6B7280' }} numberOfLines={2}>
                        {unlocked ? b.subtitle : t('player.badgeLockedHint')}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
            <PressableScale
              onPress={() => void onShareAchievementStats()}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                backgroundColor: colors.primary,
                borderRadius: 16,
                paddingVertical: 12,
              }}
            >
              <ShareNetwork size={18} weight="fill" color="#fff" />
              <Text style={{ color: '#fff', fontWeight: '900', fontSize: 13 }}>{t('player.profileShareStats')}</Text>
            </PressableScale>
          </View>
        </Section>

        <Section title="Pilot programs">
          <Row
            icon={<Repeat size={18} weight="fill" color={colors.primary} />}
            label="Subscriptions"
            sub="Recurring shirts & duvet refresh"
            onPress={() => router.push('/subscriptions')}
          />
          <RowDivider />
          <Row
            icon={<Heart size={18} weight="fill" color={colors.primary} />}
            label="Saved bundles"
            sub="Wishlist / my usual order"
            onPress={() => router.push('/wishlist')}
          />
          <RowDivider />
          <Row
            icon={<Buildings size={18} weight="fill" color={colors.primary} />}
            label="Uniform templates"
            sub="SMB bulk SKU paste"
            onPress={() => router.push('/order-templates')}
          />
          <RowDivider />
          <Row
            icon={<Eyedropper size={18} weight="fill" color={colors.primary} />}
            label="Stain assistant"
            sub="Photo + fabric triage · AI labs"
            onPress={() => router.push('/stain-helper')}
          />
        </Section>

        {/* Catalog group */}
        <Section title="Browse">
          <Row
            icon={<ListBullets size={18} weight="fill" color={colors.primary} />}
            label="Price list"
            sub="See every item · admin-managed"
            onPress={() => router.push('/price-list')}
          />
        </Section>

        {/* Account group */}
        <Section title="Account">
          <Row
            icon={<MapPin size={18} weight="fill" color={colors.primary} />}
            label="Saved addresses"
            sub="Home, Work and more"
            onPress={() => router.push('/addresses')}
          />
          <RowDivider />
          <Row
            icon={<CreditCard size={18} weight="fill" color={colors.primary} />}
            label="Payment methods"
            sub="Cards · Apple Pay · Cash"
            onPress={() => router.push('/payment-methods')}
          />
          <RowDivider />
          <Row
            icon={<Wallet size={18} weight="fill" color={colors.primary} />}
            label="Loomi Wallet"
            sub={`${walletBalance} SAR balance · ${points} pts`}
            onPress={() => router.push('/wallet')}
          />
          <RowDivider />
          <Row
            icon={<Bell size={18} weight="fill" color={colors.primary} />}
            label="Notifications"
            sub={notifOn ? 'Tap to open inbox · push on' : 'Tap to open inbox · push off'}
            right={
              <PressableScale
                onPress={() => {
                  void hapticLight();
                  void persistNotif(!notifOn);
                }}
                scaleTo={0.92}
              >
                <Toggle on={notifOn} />
              </PressableScale>
            }
            onPress={() => router.push('/notifications')}
          />
          <RowDivider />
          <Row
            icon={<Gear size={18} weight="fill" color={colors.primary} />}
            label="Settings"
            sub="Account, security, delete"
            onPress={() => router.push('/settings')}
          />
        </Section>

        {/* Preferences group */}
        <Section title="Preferences">
          <Row
            icon={<Translate size={18} weight="fill" color={colors.primary} />}
            label="Language"
            right={<Pill text={lang === 'EN' ? 'English' : 'العربية'} />}
            onPress={onLanguagePress}
          />
          <RowDivider />
          <Row
            icon={<Globe size={18} weight="fill" color={colors.primary} />}
            label="Service area"
            right={<Pill text="Riyadh" />}
            onPress={() => router.push('/location')}
          />
        </Section>

        {/* About group */}
        <Section title="About Loomi">
          <Row
            icon={<UsersThree size={18} weight="fill" color={colors.primary} />}
            label="Refer friends"
            sub="Get 25 SAR per friend"
            right={
              <View
                style={{
                  backgroundColor: colors.primary,
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: 10,
                }}
              >
                <Text style={{ color: '#fff', fontSize: 10, fontWeight: '800' }}>+25 SAR</Text>
              </View>
            }
            onPress={() => router.push('/gift')}
          />
          <RowDivider />
          <Row
            icon={<ShareNetwork size={18} weight="fill" color={colors.primary} />}
            label="Share Loomi"
            onPress={onShareLoomi}
          />
          <RowDivider />
          <Row
            icon={<ShieldCheck size={18} weight="fill" color={colors.primary} />}
            label="Privacy & security"
            onPress={onPrivacy}
          />
          <RowDivider />
          <Row
            icon={<Question size={18} weight="fill" color={colors.primary} />}
            label="Help center"
            sub="FAQs, contact, refund requests"
            onPress={() => router.push('/help')}
          />
        </Section>

        {/* Sign out */}
        <PressableScale
          onPress={onSignOut}
          scaleTo={0.98}
          haptic="medium"
          style={{
            marginHorizontal: 18,
            marginTop: 14,
            paddingVertical: 16,
            borderRadius: 22,
            backgroundColor: '#fff',
            borderWidth: 1,
            borderColor: 'rgba(239,68,68,0.18)',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          <SignOut size={18} weight="bold" color="#EF4444" />
          <Text style={{ color: '#EF4444', fontSize: 14, fontWeight: '800' }}>Sign out</Text>
        </PressableScale>

        {/* ZATCA-compliant footer */}
        <View style={{ paddingHorizontal: 24, marginTop: 18, alignItems: 'center', gap: 4 }}>
          <Text style={{ fontSize: 10, color: '#9CA3AF', fontWeight: '700', letterSpacing: 0.4 }}>
            LOOMI · VAT 310123456700003
          </Text>
          <Text style={{ fontSize: 10, color: '#9CA3AF' }}>v1.0.0 · Made in Riyadh</Text>
        </View>
      </ScrollView>
    </View>
  );
}

/* -------- subcomponents -------- */

function StatTile({
  icon,
  label,
  value,
  unit,
  onPress,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  unit: string;
  onPress?: () => void;
}) {
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.96}
      haptic="light"
      style={{
        flex: 1,
        backgroundColor: 'rgba(255,255,255,0.14)',
        borderRadius: 18,
        padding: 12,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.18)',
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {icon}
        <Text style={{ color: 'rgba(255,255,255,0.78)', fontSize: 11, fontWeight: '700', letterSpacing: 0.3 }}>
          {label.toUpperCase()}
        </Text>
      </View>
      <Text style={{ color: '#fff', fontSize: 20, fontWeight: '900', marginTop: 4, letterSpacing: -0.4 }}>
        {value}
        <Text style={{ fontSize: 10, fontWeight: '700', color: 'rgba(255,255,255,0.7)' }}> {unit}</Text>
      </Text>
    </PressableScale>
  );
}

function QuickAction({
  icon,
  label,
  sub,
  onPress,
}: {
  icon: React.ReactNode;
  label: string;
  sub: string;
  onPress: () => void;
}) {
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.96}
      style={{ flex: 1, alignItems: 'center', paddingHorizontal: 4, gap: 6 }}
    >
      <View
        style={{
          width: 38,
          height: 38,
          borderRadius: 13,
          backgroundColor: '#F8F7FB',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {icon}
      </View>
      <Text
        style={{ fontSize: 11, fontWeight: '800', color: '#1D1D1F', textAlign: 'center' }}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {label}
      </Text>
      <Text
        style={{ fontSize: 9, color: '#9CA3AF', fontWeight: '700', textAlign: 'center' }}
        numberOfLines={1}
      >
        {sub}
      </Text>
    </PressableScale>
  );
}

function Sep() {
  return <View style={{ width: 1, backgroundColor: 'rgba(0,0,0,0.06)', marginVertical: 4 }} />;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ marginTop: 24 }}>
      <Text
        style={{
          fontSize: 11,
          fontWeight: '800',
          color: '#6B7280',
          letterSpacing: 0.5,
          marginHorizontal: 22,
          marginBottom: 8,
        }}
      >
        {title.toUpperCase()}
      </Text>
      <View
        style={{
          marginHorizontal: 18,
          backgroundColor: '#fff',
          borderRadius: 22,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: 'rgba(0,0,0,0.05)',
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
  sub,
  right,
  onPress,
}: {
  icon: React.ReactNode;
  label: string;
  sub?: string;
  right?: React.ReactNode;
  onPress: () => void;
}) {
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.99}
      haptic="light"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 14,
        gap: 12,
      }}
    >
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 12,
          backgroundColor: '#F8F7FB',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {icon}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 14, fontWeight: '700', color: '#1D1D1F' }}>{label}</Text>
        {sub ? <Text style={{ fontSize: 11, color: '#9CA3AF', marginTop: 2 }}>{sub}</Text> : null}
      </View>
      {right ?? <CaretRight size={16} weight="bold" color="#9CA3AF" />}
    </PressableScale>
  );
}

function RowDivider() {
  return <View style={{ height: 1, backgroundColor: 'rgba(0,0,0,0.04)', marginLeft: 62 }} />;
}

function Pill({ text }: { text: string }) {
  return (
    <View
      style={{
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 10,
        backgroundColor: '#F8F7FB',
        marginRight: 4,
      }}
    >
      <Text style={{ fontSize: 11, color: '#1D1D1F', fontWeight: '700' }}>{text}</Text>
    </View>
  );
}

function Toggle({ on }: { on?: boolean }) {
  return (
    <View
      style={{
        width: 38,
        height: 22,
        borderRadius: 11,
        backgroundColor: on ? '#10B981' : '#E5E7EB',
        padding: 2,
        marginRight: 4,
        alignItems: on ? 'flex-end' : 'flex-start',
      }}
    >
      <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: '#fff' }} />
    </View>
  );
}
