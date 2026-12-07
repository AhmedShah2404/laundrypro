import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Clears legacy local auth/session artifacts from earlier iterations.
 * This does NOT change Firebase passwords; it only resets local device state.
 */
export async function clearLocalAuthArtifacts(): Promise<void> {
  const secureKeys = [
    'loomis_admin_session_v1',
    'loomi_auth_session_v1',
    'loomi_driver_session_v1',
  ];
  await Promise.all(
    secureKeys.map(async (k) => {
      try {
        await SecureStore.deleteItemAsync(k);
      } catch {
        // ignore
      }
    }),
  );

  const storageKeys = [
    'loomi_auth_users_v1',
    'loomi_driver_users_v1',
    'laundrypro.payments',
  ];
  await Promise.all(
    storageKeys.map(async (k) => {
      try {
        await AsyncStorage.removeItem(k);
      } catch {
        // ignore
      }
    }),
  );
}

