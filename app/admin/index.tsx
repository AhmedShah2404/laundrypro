import React, { useMemo, useState } from 'react';
import { View, Text, Pressable, ScrollView, TextInput, KeyboardAvoidingView, Platform, Modal } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import {
  List as MenuIcon,
  Bell,
  Briefcase,
  CaretDown,
  CaretRight,
  User as UserIcon,
  ArrowUpRight,
  Image as ImageIcon,
  Lock,
  MegaphoneSimple,
  Plug,
  Sliders,
  Storefront,
  TruckTrailer,
  Wrench,
  Flag,
  Gauge,
  X,
} from 'phosphor-react-native';

import { useTheme } from '@/context/ThemeContext';
import { useAdminAuth } from '@/context/AdminAuthContext';
import { useOrdersState } from '@/context/ShoppingContext';
import { useNotifications } from '@/context/NotificationsContext';
import { SafeContainer } from '@/components/layout/SafeContainer';
import { PressableScale } from '@/components/ui/PressableScale';
import { hapticLight } from '@/lib/haptics';

const DEMO_ROWS = [
  { id: 'LP45892', customer: 'Ahmed Alharbi', items: '2 Items · 20 SAR', date: '24 Apr · 08:15 PM', statusLabel: 'Picked Up', statusBg: '#FFF4E5', statusFg: '#FF9500' },
  { id: 'LP45891', customer: 'Faisal Khan', items: '3 Items · 35 SAR', date: '24 Apr · 07:40 PM', statusLabel: 'In Cleaning', statusBg: '#EDE6F9', statusFg: '#240454' },
  { id: 'LP45890', customer: 'Sara Ali', items: '1 Item · 15 SAR', date: '24 Apr · 06:30 PM', statusLabel: 'Delivered', statusBg: '#E7F8EE', statusFg: '#10B981' },
];

export default function AdminDashboard() {
  const { colors, spacing, typography } = useTheme();
  const { isAuthenticated, login } = useAdminAuth();
  const { orders } = useOrdersState();
  const { unread } = useNotifications();
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const stats = useMemo(() => {
    const total = orders.length;
    const awaitingPay = orders.filter((o) => o.status === 'awaiting_payment').length;
    const picked = orders.filter((o) => o.status === 'received').length;
    const cleaning = orders.filter((o) => o.status === 'processing' || o.status === 'ready').length;
    const delivered = orders.filter((o) => o.status === 'delivered').length;
    const cancelled = orders.filter((o) => o.status === 'cancelled').length;
    // Revenue: exclude cancelled and unpaid card drafts.
    const revenue = orders
      .filter((o) => o.status !== 'cancelled' && o.status !== 'awaiting_payment')
      .reduce((sum, o) => sum + (o.total ?? 0), 0);
    return { total, awaitingPay, picked, cleaning, delivered, cancelled, revenue };
  }, [orders]);

  const recentOrders = useMemo(() => {
    return [...orders].sort((a, b) => b.createdAt - a.createdAt).slice(0, 6);
  }, [orders]);

  if (!isAuthenticated) {
    return (
      <SafeContainer edges={['top', 'bottom']} style={{ backgroundColor: '#FFFFFF' }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1, paddingHorizontal: spacing.lg, justifyContent: 'center', gap: 18 }}
        >
          <View
            style={{
              alignSelf: 'center',
              width: 56,
              height: 56,
              borderRadius: 18,
              backgroundColor: colors.lavender50,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Lock size={26} weight="fill" color={colors.primary} />
          </View>
          <Text style={{ textAlign: 'center', fontSize: 22, fontWeight: '800', color: '#1D1D1F' }}>
            Admin Portal
          </Text>
          <Text style={{ textAlign: 'center', fontSize: 13, color: '#6B7280', marginTop: -8 }}>
            Enter PIN to continue
          </Text>
          <TextInput
            value={pin}
            onChangeText={setPin}
            placeholder="Enter PIN"
            placeholderTextColor="#9CA3AF"
            secureTextEntry
            keyboardType="number-pad"
            style={{
              backgroundColor: '#F5F1FC',
              borderRadius: 14,
              height: 52,
              paddingHorizontal: 16,
              fontSize: 16,
              color: '#1D1D1F',
              textAlign: 'center',
              letterSpacing: 8,
            }}
          />
          <Pressable
            disabled={loading}
            onPress={async () => {
              void hapticLight();
              setLoading(true);
              try {
                await login(pin);
              } finally {
                setLoading(false);
              }
            }}
            style={{
              backgroundColor: colors.primary,
              height: 52,
              borderRadius: 14,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>
              {loading ? 'Verifying…' : 'Enter'}
            </Text>
          </Pressable>
          <Pressable onPress={() => router.replace('/(tabs)')}>
            <Text style={{ textAlign: 'center', color: colors.primary, fontWeight: '600', fontSize: 13 }}>
              Exit to customer app
            </Text>
          </Pressable>
        </KeyboardAvoidingView>
      </SafeContainer>
    );
  }

  return (
    <SafeContainer edges={['top']} style={{ backgroundColor: '#FFFFFF' }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 120 }}
      >
        {/* Header */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: spacing.md,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <PressableScale
              onPress={() => {
                void hapticLight();
                setMenuOpen(true);
              }}
              scaleTo={0.92}
              haptic="light"
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                backgroundColor: colors.lavender50,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <MenuIcon size={18} weight="bold" color={colors.primary} />
            </PressableScale>
            <Text style={{ fontSize: 17, fontWeight: '800', color: '#1D1D1F' }}>
              LaundryPro Admin
            </Text>
          </View>
          <PressableScale
            onPress={() => {
              void hapticLight();
              router.push('/notifications');
            }}
            scaleTo={0.92}
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: colors.lavender50,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Bell size={18} weight="regular" color={colors.primary} />
            {unread > 0 ? (
              <View
                style={{
                  position: 'absolute',
                  top: 5,
                  right: 5,
                  width: 9,
                  height: 9,
                  borderRadius: 5,
                  backgroundColor: '#FF3B30',
                  borderWidth: 2,
                  borderColor: '#fff',
                }}
              />
            ) : null}
          </PressableScale>
        </View>

        {/* Today filter + date */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: spacing.md,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              backgroundColor: '#F5F1FC',
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: 10,
            }}
          >
            <Text style={{ color: '#1D1D1F', fontSize: 12, fontWeight: '700' }}>Today</Text>
            <CaretDown size={12} weight="bold" color="#1D1D1F" />
          </View>
          <Text style={{ fontSize: 12, color: '#6B7280', fontWeight: '600' }}>24 Apr 2024</Text>
        </View>

        {/* Stat cards */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: spacing.md }}>
          <StatCard n={String(stats.total)} label="Total Orders" trend={stats.total ? '+ live' : 'Awaiting orders'} gradient />
          <StatCard
            n={String(stats.awaitingPay)}
            label="Awaiting payment"
            trend={stats.awaitingPay ? 'Card checkout' : '—'}
          />
          <StatCard n={String(stats.picked)} label="Picked Up" trend={stats.picked ? 'In transit' : '—'} />
          <StatCard n={String(stats.cleaning)} label="In Cleaning" trend={stats.cleaning ? 'Active' : '—'} />
          <StatCard n={String(stats.delivered)} label="Delivered" trend={stats.delivered ? 'Done' : '—'} />
        </View>

        {/* Revenue chart */}
        <View
          style={{
            backgroundColor: '#fff',
            borderRadius: 18,
            padding: 14,
            borderWidth: 1,
            borderColor: 'rgba(0,0,0,0.05)',
            marginBottom: spacing.md,
          }}
        >
          <Text style={{ fontSize: 13, color: '#6B7280', fontWeight: '600' }}>Revenue</Text>
          <Text style={{ fontSize: 24, color: '#1D1D1F', fontWeight: '800', marginTop: 4 }}>
            {stats.revenue.toLocaleString()} <Text style={{ fontSize: 12, color: '#6B7280' }}>SAR</Text>
          </Text>
          <Text style={{ fontSize: 11, color: '#10B981', fontWeight: '700', marginTop: 2 }}>
            {stats.total > 0 ? '↑ live · in-app orders' : 'Awaiting first orders'}
          </Text>
          <MiniChart />
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              marginTop: 6,
            }}
          >
            {['12AM', '6AM', '12PM', '6PM', '12AM'].map((l) => (
              <Text key={l} style={{ fontSize: 10, color: '#9CA3AF' }}>
                {l}
              </Text>
            ))}
          </View>
        </View>

        {/* Recent Orders */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 10,
          }}
        >
          <Text style={{ fontSize: 15, fontWeight: '800', color: '#1D1D1F' }}>Recent Orders</Text>
          <PressableScale onPress={() => router.push('/(tabs)/orders')} scaleTo={0.95}>
            <Text style={{ fontSize: 12, color: colors.primary, fontWeight: '700' }}>View All</Text>
          </PressableScale>
        </View>

        {(recentOrders.length > 0
          ? recentOrders.map((o) => ({
              id: o.id,
              customer: o.customerPhone ?? 'Customer',
              items: `${o.lines.length} item${o.lines.length === 1 ? '' : 's'} · ${o.total.toFixed(0)} SAR`,
              date: new Date(o.createdAt).toLocaleString(undefined, {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              }),
              statusLabel:
                o.status === 'awaiting_payment'
                  ? 'Awaiting pay'
                  : o.status === 'received'
                    ? 'Picked Up'
                    : o.status === 'processing'
                      ? 'In Cleaning'
                      : o.status === 'ready'
                        ? 'Ready'
                        : o.status === 'cancelled'
                          ? 'Cancelled'
                          : 'Delivered',
              statusBg:
                o.status === 'awaiting_payment'
                  ? '#FFFBEB'
                  : o.status === 'received'
                    ? '#FFF4E5'
                    : o.status === 'processing'
                      ? '#EDE6F9'
                      : o.status === 'ready'
                        ? '#E0F2FE'
                        : o.status === 'cancelled'
                          ? '#FEE2E2'
                          : '#E7F8EE',
              statusFg:
                o.status === 'awaiting_payment'
                  ? '#D97706'
                  : o.status === 'received'
                    ? '#FF9500'
                    : o.status === 'processing'
                      ? '#240454'
                      : o.status === 'ready'
                        ? '#0EA5E9'
                        : o.status === 'cancelled'
                          ? '#DC2626'
                          : '#10B981',
            }))
          : DEMO_ROWS
        ).map((r) => (
          <Pressable
            key={r.id}
            onPress={() => router.push({ pathname: '/tracking', params: { orderId: r.id } })}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              padding: 12,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: 'rgba(0,0,0,0.05)',
              backgroundColor: '#fff',
              marginBottom: 10,
            }}
          >
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: colors.lavender50,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <UserIcon size={20} weight="fill" color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <Text style={{ fontSize: 13, fontWeight: '800', color: colors.primary }}>
                  #{r.id}
                </Text>
                <View
                  style={{
                    backgroundColor: r.statusBg,
                    paddingHorizontal: 8,
                    paddingVertical: 3,
                    borderRadius: 8,
                  }}
                >
                  <Text style={{ fontSize: 10, fontWeight: '700', color: r.statusFg }}>
                    {r.statusLabel}
                  </Text>
                </View>
              </View>
              <Text style={{ fontSize: 12, color: '#1D1D1F', fontWeight: '600', marginTop: 3 }}>
                {r.customer}
              </Text>
              <Text style={{ fontSize: 10, color: '#6B7280', marginTop: 2 }}>
                {r.items} · {r.date}
              </Text>
            </View>
            <CaretRight size={16} weight="bold" color="#9CA3AF" />
          </Pressable>
        ))}
      </ScrollView>
      <AdminMenuSheet visible={menuOpen} onClose={() => setMenuOpen(false)} primary={colors.primary} />
    </SafeContainer>
  );
}

const ADMIN_LINKS: { label: string; href: string; sub: string; Icon: React.ComponentType<{ size: number; color: string; weight: 'fill' }> }[] = [
  { label: 'Business profile', href: '/admin/business', sub: 'Hours, contact, brand', Icon: Briefcase },
  { label: 'Catalog & pricing', href: '/admin/catalog-customize', sub: 'Add items, change rates', Icon: Sliders },
  { label: 'Drivers', href: '/admin/drivers', sub: 'Onboard the squad', Icon: TruckTrailer },
  { label: 'Posters & banners', href: '/admin/posters', sub: 'Hero offers on home', Icon: ImageIcon },
  { label: 'Promo push', href: '/admin/promo-push', sub: 'Expo push (batch)', Icon: MegaphoneSimple },
  { label: 'Store status', href: '/admin/store-status', sub: 'Open / paused / busy', Icon: Storefront },
  { label: 'Features & flags', href: '/admin/features', sub: 'Toggle modules', Icon: Wrench },
  { label: 'Pilot roadmap', href: '/admin/pilot-modules', sub: 'Staged CX + ops bets', Icon: Flag },
  { label: 'Ops intelligence', href: '/admin/ops-labs', sub: 'SLA · surge · zones', Icon: Gauge },
  { label: 'Integrations', href: '/admin/integrations', sub: 'Stripe, Firebase, AWS', Icon: Plug },
];

function AdminMenuSheet({
  visible,
  onClose,
  primary,
}: {
  visible: boolean;
  onClose: () => void;
  primary: string;
}) {
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(15,15,30,0.45)' }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <View
          style={{
            backgroundColor: '#fff',
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            padding: 22,
            paddingBottom: 36,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 18 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 11, fontWeight: '800', color: primary, letterSpacing: 0.4 }}>
                ADMIN MENU
              </Text>
              <Text style={{ fontSize: 19, fontWeight: '800', color: '#1D1D1F', marginTop: 2 }}>
                Jump into a section
              </Text>
            </View>
            <PressableScale onPress={onClose} scaleTo={0.92} style={{ padding: 6 }}>
              <X size={18} weight="bold" color="#1D1D1F" />
            </PressableScale>
          </View>
          <View style={{ gap: 8 }}>
            {ADMIN_LINKS.map(({ label, href, sub, Icon }) => (
              <PressableScale
                key={href}
                onPress={() => {
                  void hapticLight();
                  onClose();
                  router.push(href as never);
                }}
                scaleTo={0.99}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  padding: 12,
                  borderRadius: 16,
                  backgroundColor: '#F8F7FB',
                }}
              >
                <View
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 12,
                    backgroundColor: '#F5F1FC',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon size={18} weight="fill" color={primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F' }}>{label}</Text>
                  <Text style={{ fontSize: 11, color: '#6B7280', marginTop: 2 }}>{sub}</Text>
                </View>
                <CaretRight size={14} weight="bold" color="#9CA3AF" />
              </PressableScale>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

function StatCard({
  n,
  label,
  trend,
  gradient,
}: {
  n: string;
  label: string;
  trend: string;
  gradient?: boolean;
}) {
  const { colors } = useTheme();
  const body = (
    <>
      <Text
        style={{
          fontSize: 22,
          fontWeight: '800',
          color: gradient ? '#fff' : '#1D1D1F',
        }}
      >
        {n}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
        <ArrowUpRight size={12} weight="bold" color={gradient ? '#9FFFB3' : '#10B981'} />
        <Text
          style={{
            fontSize: 10,
            fontWeight: '700',
            color: gradient ? '#9FFFB3' : '#10B981',
          }}
        >
          {trend}
        </Text>
      </View>
      <Text
        style={{
          fontSize: 11,
          color: gradient ? 'rgba(255,255,255,0.8)' : '#6B7280',
          marginTop: 6,
          fontWeight: '600',
        }}
      >
        {label}
      </Text>
    </>
  );

  if (gradient) {
    return (
      <LinearGradient
        colors={[colors.gradientFrom, colors.gradientTo]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          flexBasis: '48%',
          flexGrow: 1,
          padding: 14,
          borderRadius: 16,
        }}
      >
        {body}
      </LinearGradient>
    );
  }
  return (
    <View
      style={{
        flexBasis: '48%',
        flexGrow: 1,
        padding: 14,
        borderRadius: 16,
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.05)',
      }}
    >
      {body}
    </View>
  );
}

function MiniChart() {
  const { colors } = useTheme();
  const points = [20, 32, 28, 48, 40, 58, 52, 74, 68, 80];
  const max = Math.max(...points);
  return (
    <View
      style={{
        height: 70,
        marginTop: 12,
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: 4,
      }}
    >
      {points.map((p, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            height: `${(p / max) * 100}%`,
            borderRadius: 3,
            backgroundColor: i === points.length - 1 ? colors.primary : colors.lavender100,
          }}
        />
      ))}
    </View>
  );
}
