import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, I18nManager, Pressable, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { CheckCircle, Info, XCircle } from 'phosphor-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/context/ThemeContext';
import { TOAST_ENTER_MS, TOAST_HOLD_MS, TOAST_LEAVE_MS } from '@/lib/animations';

type ToastKind = 'success' | 'error' | 'info';

type Toast = {
  id: string;
  kind: ToastKind;
  title: string;
  message?: string;
};

type ToastContextValue = {
  showToast: (params: { kind?: ToastKind; title: string; message?: string }) => void;
};

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function IconForKind({ kind, color }: { kind: ToastKind; color: string }) {
  const common = { size: 22, color, weight: 'fill' as const };
  if (kind === 'success') return <CheckCircle {...common} />;
  if (kind === 'error') return <XCircle {...common} />;
  return <Info {...common} />;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<Toast | null>(null);
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(-24);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reduceMotionRef = useRef(false);

  React.useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        if (!cancelled) reduceMotionRef.current = !!v;
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v) => {
      reduceMotionRef.current = !!v;
    });
    return () => {
      cancelled = true;
      (sub as unknown as { remove?: () => void })?.remove?.();
    };
  }, []);

  const clearTimer = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
  };

  const removeToastUi = () => setToast(null);

  const animateOut = () => {
    const instant = reduceMotionRef.current;
    if (instant) {
      opacity.value = 0;
      translateY.value = -24;
      removeToastUi();
      return;
    }
    opacity.value = withTiming(0, { duration: TOAST_LEAVE_MS, easing: Easing.in(Easing.cubic) });
    translateY.value = withTiming(-36, { duration: TOAST_LEAVE_MS, easing: Easing.in(Easing.cubic) }, (done) => {
      if (done) runOnJS(removeToastUi)();
    });
  };

  const hide = useCallback(() => {
    clearTimer();
    cancelAnimation(opacity);
    cancelAnimation(translateY);
    animateOut();
  }, [opacity, translateY]);

  const showToast = useCallback(
    (params: { kind?: ToastKind; title: string; message?: string }) => {
      clearTimer();
      cancelAnimation(opacity);
      cancelAnimation(translateY);

      const t: Toast = { id: newId(), kind: params.kind ?? 'info', title: params.title, message: params.message };
      setToast(t);

      const instant = reduceMotionRef.current;
      if (instant) {
        opacity.value = 1;
        translateY.value = 0;
        timerRef.current = setTimeout(() => {
          removeToastUi();
          opacity.value = 0;
          translateY.value = -24;
        }, TOAST_HOLD_MS);
        return;
      }

      opacity.value = 0;
      translateY.value = -48;
      opacity.value = withTiming(1, { duration: TOAST_ENTER_MS, easing: Easing.out(Easing.cubic) });
      translateY.value = withTiming(0, { duration: TOAST_ENTER_MS, easing: Easing.out(Easing.cubic) });

      timerRef.current = setTimeout(() => hide(), TOAST_HOLD_MS);
    },
    [hide, opacity, translateY],
  );

  const value = useMemo(() => ({ showToast }), [showToast]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast ? (
        <ToastOverlay
          toast={toast}
          topInset={insets.top + 10}
          animStyle={animStyle}
          onDismiss={hide}
        />
      ) : null}
    </ToastContext.Provider>
  );
}

function ToastOverlay({
  toast,
  topInset,
  animStyle,
  onDismiss,
}: {
  toast: Toast;
  topInset: number;
  animStyle: any;
  onDismiss: () => void;
}) {
  const { colors, typography, radii, shadows } = useTheme();

  const accent =
    toast.kind === 'success' ? colors.success : toast.kind === 'error' ? colors.destructive : colors.accent;

  const rowDir = I18nManager.isRTL ? 'row-reverse' : 'row';

  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 20, right: 20, top: topInset, zIndex: 9999 }}>
      <Animated.View style={animStyle}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${toast.title}. Double tap to dismiss.`}
          onPress={onDismiss}
          style={[
            {
              borderRadius: radii.inputField,
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.glassBorderOnGlass,
              paddingVertical: 12,
              paddingHorizontal: 14,
              flexDirection: rowDir,
              alignItems: 'center',
              gap: 12,
              borderStartWidth: 4,
              borderStartColor: accent,
              ...shadows.card,
            },
          ]}
        >
          <IconForKind kind={toast.kind} color={accent} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[typography.body, { color: colors.textPrimary, fontWeight: '600' }]}>{toast.title}</Text>
            {toast.message ? (
              <Text style={[typography.caption, { color: colors.textSecondary }]}>{toast.message}</Text>
            ) : null}
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
