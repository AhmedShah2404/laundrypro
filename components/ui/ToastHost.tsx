import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { CheckCircle, Info, WarningCircle, XCircle } from 'phosphor-react-native';

import { useTheme } from '@/context/ThemeContext';
import { useIsRTL } from '@/hooks/useIsRTL';
import { hapticLight } from '@/lib/haptics';

type ToastKind = 'success' | 'error' | 'info' | 'warning';

type Toast = {
  id: string;
  kind: ToastKind;
  title: string;
  actionLabel?: string;
  onAction?: () => void;
};

type ToastContextValue = {
  show: (t: Omit<Toast, 'id'>) => void;
};

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

function iconFor(kind: ToastKind) {
  if (kind === 'success') return CheckCircle;
  if (kind === 'error') return XCircle;
  if (kind === 'warning') return WarningCircle;
  return Info;
}

function borderColor(kind: ToastKind, colors: any) {
  if (kind === 'success') return colors.success;
  if (kind === 'error') return colors.error;
  if (kind === 'warning') return colors.warning;
  return colors.info;
}

export function ToastHost({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const y = useSharedValue(-24);
  const o = useSharedValue(0);

  const hide = useCallback(() => {
    y.value = withTiming(-24, { duration: 220, easing: Easing.out(Easing.cubic) });
    o.value = withTiming(0, { duration: 180 });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 220);
  }, [o, y]);

  const show = useCallback((t: Omit<Toast, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setToast({ ...t, id });
    if (timer.current) clearTimeout(timer.current);
    y.value = -24;
    o.value = 0;
    y.value = withTiming(0, { duration: 320, easing: Easing.out(Easing.cubic) });
    o.value = withTiming(1, { duration: 220 });
    timer.current = setTimeout(() => hide(), 3000);
  }, [hide, o, y]);

  const value = useMemo<ToastContextValue>(() => ({ show }), [show]);
  const anim = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }], opacity: o.value }));

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast ? <ToastView toast={toast} onDismiss={hide} style={anim} /> : null}
    </ToastContext.Provider>
  );
}

function ToastView({
  toast,
  onDismiss,
  style,
}: {
  toast: Toast;
  onDismiss: () => void;
  style: any;
}) {
  const { colors, radius, shadows, typography } = useTheme();
  const isRTL = useIsRTL();
  const Icon = iconFor(toast.kind);
  const accent = borderColor(toast.kind, colors);

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        {
          position: 'absolute',
          left: 16,
          right: 16,
          top: 16,
          borderRadius: radius.md,
        },
        style,
      ]}
    >
      <Pressable
        onPress={() => {
          void hapticLight();
          onDismiss();
        }}
        style={({ pressed }) => [
          {
            backgroundColor: colors.glassBg,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: colors.borderLight,
            paddingVertical: 12,
            paddingHorizontal: 14,
            flexDirection: isRTL ? 'row-reverse' : 'row',
            alignItems: 'center',
            gap: 10,
            borderLeftWidth: 4,
            borderLeftColor: accent,
            opacity: pressed ? 0.92 : 1,
          },
          shadows.md,
        ]}
      >
        <Icon size={18} weight="fill" color={accent} />
        <Text style={[typography.subhead, { color: colors.textPrimary, flex: 1 }]} numberOfLines={2}>
          {toast.title}
        </Text>
        {toast.actionLabel ? (
          <Pressable
            onPress={() => {
              void hapticLight();
              toast.onAction?.();
              onDismiss();
            }}
            style={({ pressed }) => ({
              paddingHorizontal: 10,
              height: 32,
              borderRadius: 16,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: pressed ? colors.primaryGhost : 'transparent',
            })}
          >
            <Text style={[typography.caption1, { color: colors.primary, fontWeight: '700' }]}>{toast.actionLabel}</Text>
          </Pressable>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

export function useToastHost() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToastHost must be used within ToastHost');
  return ctx;
}

