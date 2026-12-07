import { ActivityIndicator, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';

/**
 * Shown while i18n or auth hydrates — avoids a blank frame (common in production builds).
 */
export function AppBootSplash({ subtitle }: { subtitle?: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FAFAFB' }}>
      <StatusBar style="dark" />
      <Text style={{ fontSize: 24, fontWeight: '800', color: '#240454', letterSpacing: -0.5 }}>LaundryPro</Text>
      <ActivityIndicator size="large" color="#240454" style={{ marginTop: 20 }} />
      {subtitle ? (
        <Text style={{ marginTop: 14, fontSize: 13, color: '#6B7280', fontWeight: '600' }}>{subtitle}</Text>
      ) : null}
    </View>
  );
}
