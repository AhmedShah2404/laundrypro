import 'react-native-gesture-handler';

import { enableScreens } from 'react-native-screens';

import { useEffect, useState } from 'react';
import { Stack, router } from 'expo-router';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';
import { I18nextProvider } from 'react-i18next';
import React from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@/context/ThemeContext';
import { ConfigProvider } from '@/context/ConfigContext';
import { ShoppingProvider } from '@/context/ShoppingContext';
import { AdminAuthProvider } from '@/context/AdminAuthContext';
import { AuthProvider } from '@/context/AuthContext';
import { DriverAuthProvider } from '@/context/DriverAuthContext';
import { LocationProvider } from '@/context/LocationContext';
import { ToastProvider } from '@/context/ToastContext';
import { NotificationsProvider } from '@/context/NotificationsContext';
import { initI18n } from '@/services/i18n';
import i18n from '@/services/i18n';
import { getFirebaseAuth, hasFirebaseConfig } from '@/services/firebase';
import { StripeGate } from '@/components/StripeGate';
import { detectUserMode } from '@/services/db';
import { listenForNotificationResponses, registerForPushNotificationsAsync, upsertMyPushToken } from '@/services/notifications';
import { ensurePushChannelsAndCategories } from '@/services/pushChannels';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { AppBootSplash } from '@/components/AppBootSplash';
import { extractReferralFromUrl, persistReferralCode } from '@/lib/referral';

enableScreens(true);

export default function RootLayout() {
  const [isI18nReady, setIsI18nReady] = useState(false);

  useEffect(() => {
    initI18n().then(() => setIsI18nReady(true));
  }, []);

  useEffect(() => {
    void ensurePushChannelsAndCategories();
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        const initial = await Linking.getInitialURL();
        const r = extractReferralFromUrl(initial);
        if (r) await persistReferralCode(r);
      } catch {
        /* ignore */
      }
    })();
    const sub = Linking.addEventListener('url', ({ url }) => {
      void (async () => {
        const r = extractReferralFromUrl(url);
        if (r) await persistReferralCode(r);
      })();
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!hasFirebaseConfig()) return;
    const auth = getFirebaseAuth();
    const unsub = auth.onAuthStateChanged((u) => {
      if (!u) return;
      void (async () => {
        const token = await registerForPushNotificationsAsync();
        if (!token) return;
        const mode = await detectUserMode(u.uid);
        await upsertMyPushToken({ role: mode, token });
      })();
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!hasFirebaseConfig()) return;
    const off = listenForNotificationResponses(({ data, actionIdentifier }) => {
      const payload = data as {
        orderId?: string;
        kind?: string;
        target?: string;
        screen?: string;
        lastOrderId?: string;
      } | undefined;

      if (payload?.screen === 'rate_order') {
        const oid = typeof payload.orderId === 'string' && payload.orderId.trim() ? payload.orderId.trim() : undefined;
        if (oid) {
          router.push({ pathname: '/rate-order', params: { orderId: oid } } as never);
        } else {
          router.push('/rate-order' as never);
        }
        return;
      }

      if (payload?.screen === 'reorder') {
        const lastOrderId =
          typeof payload.lastOrderId === 'string' && payload.lastOrderId.trim().length > 0
            ? payload.lastOrderId.trim()
            : undefined;
        if (lastOrderId) {
          router.push({ pathname: '/reorder', params: { lastOrderId } } as never);
        } else {
          router.push('/reorder' as never);
        }
        return;
      }

      if (payload?.kind === 'promo') {
        router.push('/offers' as never);
        return;
      }

      const orderId = payload?.orderId;
      if (!orderId) return;

      if (actionIdentifier === 'OPEN_CHAT') {
        router.push({ pathname: '/order-chat', params: { orderId } });
        return;
      }

      if (actionIdentifier === 'OPEN_RECEIPT' || payload?.target === 'receipt') {
        router.push({ pathname: '/order-detail', params: { orderId } });
        return;
      }

      // TRACK_ORDER, default tap, or legacy/unknown actions → tracking
      router.push({ pathname: '/tracking', params: { orderId } });
    });
    return () => off();
  }, []);

  if (!isI18nReady) {
    return (
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <AppBootSplash />
        </SafeAreaProvider>
      </GestureHandlerRootView>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <I18nextProvider i18n={i18n}>
          <StripeGate>
            <AuthProvider>
              <DriverAuthProvider>
                <LocationProvider>
                  <ConfigProvider>
                    <ThemeProvider>
                      <ToastProvider>
                        <ShoppingProvider>
                          <AdminAuthProvider>
                            <NotificationsProvider>
                              <ErrorBoundary>
                                <Stack
                                  screenOptions={{
                                    headerShown: false,
                                    gestureEnabled: true,
                                    animation: 'slide_from_right',
                                    ...(Platform.OS === 'ios'
                                      ? { fullScreenGestureEnabled: true }
                                      : {}),
                                  }}
                                />
                              </ErrorBoundary>
                            </NotificationsProvider>
                          </AdminAuthProvider>
                        </ShoppingProvider>
                      </ToastProvider>
                    </ThemeProvider>
                  </ConfigProvider>
                </LocationProvider>
              </DriverAuthProvider>
            </AuthProvider>
          </StripeGate>
        </I18nextProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
