import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Redirect, Stack, usePathname } from 'expo-router';

import { useAdminAuth } from '@/context/AdminAuthContext';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';

/**
 * Staff-only area — separate from the customer (tabs) experience.
 * Open via /admin (PIN). Not linked from the shopper app.
 */
export default function AdminLayout() {
  const pathname = usePathname();
  const { colors } = useTheme();
  const { ready: authReady, isAuthenticated: appAuthed } = useAuth();
  const { ready: adminReady, isAuthenticated: adminAuthed } = useAdminAuth();

  if (!authReady || !adminReady) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!appAuthed) {
    return <Redirect href="/(auth)/sign-in" />;
  }

  if (!adminAuthed && pathname !== '/admin') {
    return <Redirect href="/admin" />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: 'fade',
      }}
    />
  );
}
