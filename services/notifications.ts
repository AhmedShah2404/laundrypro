import { Platform } from 'react-native';
import { doc, setDoc } from 'firebase/firestore';

import { getFirebaseAuth, getFirebaseDb, hasFirebaseConfig } from '@/services/firebase';
import { ensurePushChannelsAndCategories } from '@/services/pushChannels';

async function getNotificationsModule() {
  // Lazy import so missing entitlements / native registration can't crash app startup.
  const Notifications = await import('expo-notifications');
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
  return Notifications;
}

async function isPhysicalDevice(): Promise<boolean> {
  try {
    const Device = await import('expo-device');
    return Boolean(Device.isDevice);
  } catch {
    return false;
  }
}

export async function registerForPushNotificationsAsync(): Promise<string | null> {
  if (!(await isPhysicalDevice())) return null;

  try {
    const Notifications = await getNotificationsModule();
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== 'granted') return null;

    await ensurePushChannelsAndCategories();

    // On iOS this can throw if APS/keychain entitlements are missing in the current build.
    const token = await Notifications.getExpoPushTokenAsync();
    return token.data ?? null;
  } catch {
    // Do not crash the app for missing entitlements; just skip push registration.
    return null;
  }
}

export async function upsertMyPushToken(params: { role: 'customer' | 'driver'; token: string }): Promise<void> {
  if (!hasFirebaseConfig()) return;
  const uid = getFirebaseAuth().currentUser?.uid;
  if (!uid) return;
  const db = getFirebaseDb();
  const col = params.role === 'driver' ? 'drivers' : 'users';
  await setDoc(
    doc(db, col, uid),
    {
      expoPushToken: params.token,
      pushPlatform: Platform.OS,
      pushUpdatedAt: Date.now(),
    },
    { merge: true },
  );
}

export type NotificationOpenPayload = {
  data: unknown;
  /** e.g. `TRACK_ORDER`, `OPEN_CHAT`, or `expo.modules.notifications.actions.DEFAULT` when the user taps the notification body */
  actionIdentifier: string;
};

export function listenForNotificationResponses(onOpen: (payload: NotificationOpenPayload) => void): () => void {
  let sub: { remove: () => void } | null = null;
  void (async () => {
    try {
      if (!(await isPhysicalDevice())) return;
      const Notifications = await getNotificationsModule();
      sub = Notifications.addNotificationResponseReceivedListener((resp) => {
        onOpen({
          data: resp.notification.request.content.data,
          actionIdentifier: resp.actionIdentifier,
        });
      });
    } catch {
      // ignore
    }
  })();
  return () => sub?.remove?.();
}

