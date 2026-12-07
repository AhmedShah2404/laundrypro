import { Tabs, Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@/context/AuthContext';
import { devAllowUnauthenticatedHome, devBypassLoginUi } from '@/lib/devFlags';
import { GlassTabBar, type TabKey } from '@/components/layout/GlassTabBar';
import { AppBootSplash } from '@/components/AppBootSplash';

/** After this, fall back to manual sign-in so dev bypass never spins forever. */
const BYPASS_AUTH_WAIT_MS = 12_000;

export default function TabLayout() {
  const { t } = useTranslation();
  const { ready, isAuthenticated } = useAuth();
  const [bypassWaitExceeded, setBypassWaitExceeded] = useState(false);

  useEffect(() => {
    if (devAllowUnauthenticatedHome() || !devBypassLoginUi() || !ready || isAuthenticated) {
      setBypassWaitExceeded(false);
      return;
    }
    const t = setTimeout(() => setBypassWaitExceeded(true), BYPASS_AUTH_WAIT_MS);
    return () => clearTimeout(t);
  }, [ready, isAuthenticated]);

  if (!ready && !devAllowUnauthenticatedHome()) return <AppBootSplash />;
  if (!devBypassLoginUi() && !devAllowUnauthenticatedHome() && !isAuthenticated)
    return <Redirect href="/(auth)/sign-in" />;
  if (devBypassLoginUi() && !devAllowUnauthenticatedHome() && !isAuthenticated) {
    if (bypassWaitExceeded) return <Redirect href="/(auth)/sign-in" />;
    return <AppBootSplash subtitle="Signing in…" />;
  }

  return (
    <Tabs
      tabBar={(props: any) => {
        const idx = props.state.index;
        const routeName = props.state.routes[idx]?.name ?? 'index';
        const active: TabKey =
          routeName === 'index'
            ? 'home'
            : routeName === 'orders'
              ? 'orders'
              : routeName === 'loomi'
                ? 'loomi'
                : routeName === 'profile'
                  ? 'profile'
                  : 'home';
        return (
          <GlassTabBar
            active={active}
            labels={{
              home: t('tabs.home', { defaultValue: 'Home' }),
              orders: t('tabs.orders', { defaultValue: 'Orders' }),
              loomi: t('tabs.loomi', { defaultValue: 'Loomi' }),
              profile: t('tabs.profile', { defaultValue: 'Profile' }),
            }}
            hints={{
              home: t('tabs.homeHint'),
              orders: t('tabs.ordersHint'),
              loomi: t('tabs.loomiHint'),
              profile: t('tabs.profileHint'),
            }}
            onChange={(key) => {
              const name =
                key === 'home'
                  ? 'index'
                  : key === 'orders'
                    ? 'orders'
                    : key === 'loomi'
                      ? 'loomi'
                      : 'profile';
              props.navigation.navigate(name);
            }}
          />
        );
      }}
      screenOptions={{
        headerShown: false,
        tabBarStyle: { display: 'none' },
      }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="orders" />
      <Tabs.Screen name="loomi" />
      <Tabs.Screen name="profile" />
      <Tabs.Screen name="cart" options={{ href: null }} />
    </Tabs>
  );
}
