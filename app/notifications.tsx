import React, { useMemo } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  ArrowLeft,
  BellSlash,
  CheckCircle,
  Gift,
  Package,
  Sparkle,
  Trash,
  Truck,
  Wrench,
} from 'phosphor-react-native';

import { dismissOrFallback, FALLBACK_HOME } from '@/lib/navigation';
import { useTheme } from '@/context/ThemeContext';
import { useNotifications, type AppNotification } from '@/context/NotificationsContext';
import { useToast } from '@/context/ToastContext';
import { hapticLight, hapticSuccess } from '@/lib/haptics';
import { PressableScale } from '@/components/ui/PressableScale';

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(ts).toLocaleDateString();
}

const KIND_META: Record<
  AppNotification['kind'],
  { tint: string; bg: string; Icon: React.ComponentType<{ size: number; color: string; weight: 'fill' }> }
> = {
  order: { tint: '#240454', bg: '#F5F1FC', Icon: Package },
  promo: { tint: '#FF6B6B', bg: '#FFE9E9', Icon: Gift },
  driver: { tint: '#0EA5E9', bg: '#E0F2FE', Icon: Truck },
  system: { tint: '#6B7280', bg: '#F3F4F6', Icon: Sparkle },
};

export default function NotificationsScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { notifications, markAllRead, markRead, remove, clearAll, unread } = useNotifications();
  const { showToast } = useToast();

  const grouped = useMemo(() => {
    const today: AppNotification[] = [];
    const earlier: AppNotification[] = [];
    const dayMs = 24 * 60 * 60 * 1000;
    notifications.forEach((n) => {
      if (Date.now() - n.createdAt < dayMs) today.push(n);
      else earlier.push(n);
    });
    return { today, earlier };
  }, [notifications]);

  const onTap = (n: AppNotification) => {
    void hapticLight();
    if (!n.read) markRead(n.id);
    if (n.href) {
      router.push({ pathname: n.href as never, params: n.params as never });
    }
  };

  const onClearAll = () => {
    if (!notifications.length) return;
    void hapticSuccess();
    clearAll();
    showToast({ kind: 'info', title: 'Inbox cleared', message: 'You\'re all caught up.' });
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#FAFAFB' }}>
      <LinearGradient
        colors={[colors.gradientFrom, colors.gradientTo]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          paddingTop: insets.top + 12,
          paddingBottom: 28,
          paddingHorizontal: 18,
          borderBottomLeftRadius: 32,
          borderBottomRightRadius: 32,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <PressableScale
            onPress={() => dismissOrFallback(FALLBACK_HOME)}
            scaleTo={0.92}
            style={iconBtn}
          >
            <ArrowLeft size={18} weight="bold" color="#fff" />
          </PressableScale>
          <View style={{ flex: 1 }}>
            <Text style={kicker}>INBOX</Text>
            <Text style={title}>Notifications</Text>
          </View>
          {notifications.length > 0 ? (
            <PressableScale onPress={onClearAll} scaleTo={0.92} style={iconBtn} haptic="medium">
              <Trash size={16} weight="fill" color="#fff" />
            </PressableScale>
          ) : null}
        </View>

        {unread > 0 ? (
          <View
            style={{
              marginTop: 18,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingVertical: 12,
              paddingHorizontal: 14,
              borderRadius: 18,
              backgroundColor: 'rgba(255,255,255,0.16)',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.22)',
            }}
          >
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>
              {unread} unread {unread === 1 ? 'message' : 'messages'}
            </Text>
            <PressableScale onPress={() => { void hapticLight(); markAllRead(); }} scaleTo={0.96}>
              <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>
                Mark all read
              </Text>
            </PressableScale>
          </View>
        ) : null}
      </LinearGradient>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 18, paddingBottom: insets.bottom + 28 }}
      >
        {notifications.length === 0 ? (
          <EmptyState />
        ) : (
          <>
            {grouped.today.length > 0 ? (
              <Section label="Today" colors={colors}>
                {grouped.today.map((n) => (
                  <NotificationRow key={n.id} n={n} onTap={onTap} onRemove={remove} />
                ))}
              </Section>
            ) : null}
            {grouped.earlier.length > 0 ? (
              <Section label="Earlier" colors={colors}>
                {grouped.earlier.map((n) => (
                  <NotificationRow key={n.id} n={n} onTap={onTap} onRemove={remove} />
                ))}
              </Section>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function Section({
  label,
  colors,
  children,
}: {
  label: string;
  colors: { primary: string };
  children: React.ReactNode;
}) {
  return (
    <View style={{ marginTop: 8 }}>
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
      <View style={{ gap: 10 }}>{children}</View>
    </View>
  );
}

function NotificationRow({
  n,
  onTap,
  onRemove,
}: {
  n: AppNotification;
  onTap: (n: AppNotification) => void;
  onRemove: (id: string) => void;
}) {
  const meta = KIND_META[n.kind];
  const Icon = meta.Icon;
  return (
    <PressableScale
      onPress={() => onTap(n)}
      scaleTo={0.99}
      style={{
        padding: 14,
        borderRadius: 22,
        backgroundColor: '#fff',
        borderWidth: n.read ? 1 : 0,
        borderColor: 'rgba(0,0,0,0.05)',
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        shadowColor: '#240454',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: n.read ? 0 : 0.06,
        shadowRadius: 14,
        elevation: n.read ? 0 : 2,
      }}
    >
      <View
        style={{
          width: 42,
          height: 42,
          borderRadius: 14,
          backgroundColor: meta.bg,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon size={20} color={meta.tint} weight="fill" />
      </View>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D1D1F', flex: 1 }} numberOfLines={1}>
            {n.title}
          </Text>
          {!n.read ? (
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: meta.tint }} />
          ) : null}
        </View>
        <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 3, lineHeight: 17 }} numberOfLines={3}>
          {n.message}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
          <Text style={{ fontSize: 11, fontWeight: '700', color: '#9CA3AF' }}>{timeAgo(n.createdAt)}</Text>
          <PressableScale
            onPress={() => {
              void hapticLight();
              onRemove(n.id);
            }}
            scaleTo={0.92}
            haptic="light"
            style={{ paddingHorizontal: 8, paddingVertical: 4 }}
          >
            <Text style={{ fontSize: 11, fontWeight: '700', color: '#9CA3AF' }}>Dismiss</Text>
          </PressableScale>
        </View>
      </View>
    </PressableScale>
  );
}

function EmptyState() {
  return (
    <View
      style={{
        marginTop: 32,
        alignItems: 'center',
        backgroundColor: '#fff',
        padding: 28,
        borderRadius: 28,
      }}
    >
      <View
        style={{
          width: 72,
          height: 72,
          borderRadius: 24,
          backgroundColor: '#F5F1FC',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <BellSlash size={32} weight="duotone" color="#240454" />
      </View>
      <Text style={{ fontSize: 18, fontWeight: '800', color: '#1D1D1F', marginTop: 16 }}>
        You're all caught up
      </Text>
      <Text style={{ fontSize: 13, color: '#6B7280', marginTop: 6, textAlign: 'center', lineHeight: 19 }}>
        We'll ping you here whenever your laundry hits a milestone or a fresh deal lands.
      </Text>
      <PressableScale
        onPress={() => router.push('/offers')}
        scaleTo={0.97}
        haptic="medium"
        style={{
          marginTop: 18,
          paddingHorizontal: 18,
          paddingVertical: 12,
          borderRadius: 16,
          backgroundColor: '#240454',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <Wrench size={14} weight="fill" color="#fff" />
        <Text style={{ color: '#fff', fontWeight: '800' }}>Browse current offers</Text>
        <CheckCircle size={14} weight="fill" color="rgba(255,255,255,0.6)" />
      </PressableScale>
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

const title = {
  color: '#fff',
  fontSize: 22,
  fontWeight: '800' as const,
  marginTop: 2,
  letterSpacing: -0.4,
};
