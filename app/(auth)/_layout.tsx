import { Redirect, Stack, useSegments } from 'expo-router';
import { devAllowUnauthenticatedHome, devBypassLoginUi } from '@/lib/devFlags';

export default function AuthLayout() {
  const segments = useSegments();
  const path = segments.join('/');
  const onAuthScreen =
    path.includes('sign-in') || path.includes('sign-up') || path.includes('forgot-password');
  // Bypass normally skips auth — but we must allow sign-in when auto-login fails (see tabs layout timeout).
  if ((devBypassLoginUi() || devAllowUnauthenticatedHome()) && !onAuthScreen) {
    return <Redirect href="/(tabs)" />;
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

