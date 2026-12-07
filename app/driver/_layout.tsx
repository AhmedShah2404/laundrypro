import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Redirect, Stack, usePathname } from 'expo-router';

import { useDriverAuth } from '@/context/DriverAuthContext';
import { colors as themeColors } from '@/constants/Theme';

export default function DriverLayout() {
  const pathname = usePathname();
  const { ready, isAuthenticated } = useDriverAuth();

  // Allow the unauth screens.
  const isDriverAuthRoute =
    pathname === '/driver/sign-in' ||
    pathname === '/driver/sign-up';

  if (!ready) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={themeColors.primary} />
      </View>
    );
  }

  if (!isAuthenticated && !isDriverAuthRoute) {
    return <Redirect href="/driver/sign-in" />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'fade',
      }}
    />
  );
}

