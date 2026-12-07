import { Redirect } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { AppBootSplash } from '@/components/AppBootSplash';
import { devAllowUnauthenticatedHome, devBypassLoginUi } from '@/lib/devFlags';

export default function Index() {
  const { ready, isAuthenticated } = useAuth();
  if (devAllowUnauthenticatedHome() || devBypassLoginUi()) {
    return <Redirect href="/(tabs)" />;
  }
  if (!ready) return <AppBootSplash />;
  return <Redirect href={isAuthenticated ? '/(tabs)' : '/(auth)/sign-in'} />;
}
