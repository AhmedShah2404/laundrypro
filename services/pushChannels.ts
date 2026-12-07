/**
 * Android notification channels + iOS categories.
 * Remote pushes should set Expo Push API fields `channelId` (Android) and `categoryId` (both
 * platforms) to these ids so alerts use the channels/categories registered here.
 */

import { Platform } from 'react-native';

export const PUSH_CHANNEL = {
  DEFAULT: 'default',
  ORDERS: 'orders',
  PROMO: 'promo',
  DRIVER: 'driver',
} as const;

export type PushChannelId = (typeof PUSH_CHANNEL)[keyof typeof PUSH_CHANNEL];

/** Map in-app notification kinds to push channel / category ids. */
export function channelIdForKind(kind: 'order' | 'promo' | 'driver' | 'system'): PushChannelId {
  switch (kind) {
    case 'order':
      return PUSH_CHANNEL.ORDERS;
    case 'promo':
      return PUSH_CHANNEL.PROMO;
    case 'driver':
      return PUSH_CHANNEL.DRIVER;
    default:
      return PUSH_CHANNEL.DEFAULT;
  }
}

export async function ensurePushChannelsAndCategories(): Promise<void> {
  try {
    const Notifications = await import('expo-notifications');

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(PUSH_CHANNEL.DEFAULT, {
        name: 'General',
        importance: Notifications.AndroidImportance.DEFAULT,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#240454',
      });
      await Notifications.setNotificationChannelAsync(PUSH_CHANNEL.ORDERS, {
        name: 'Orders & pickups',
        description: 'Status, ETAs, and driver assignment',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#240454',
        sound: 'default',
      });
      await Notifications.setNotificationChannelAsync(PUSH_CHANNEL.PROMO, {
        name: 'Offers & perks',
        description: 'Discounts and promotions',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
      await Notifications.setNotificationChannelAsync(PUSH_CHANNEL.DRIVER, {
        name: 'Driver',
        description: 'Driver messages and arrival updates',
        importance: Notifications.AndroidImportance.HIGH,
        sound: 'default',
      });
    }

    if (Platform.OS === 'ios') {
      await Notifications.setNotificationCategoryAsync(PUSH_CHANNEL.ORDERS, [
        {
          identifier: 'TRACK_ORDER',
          buttonTitle: 'Track',
          options: { opensAppToForeground: true },
        },
        {
          identifier: 'OPEN_RECEIPT',
          buttonTitle: 'Receipt',
          options: { opensAppToForeground: true },
        },
      ]);
      await Notifications.setNotificationCategoryAsync(PUSH_CHANNEL.PROMO, []);
      await Notifications.setNotificationCategoryAsync(PUSH_CHANNEL.DRIVER, [
        {
          identifier: 'OPEN_CHAT',
          buttonTitle: 'Open',
          options: { opensAppToForeground: true },
        },
      ]);
    }
  } catch {
    // Missing entitlements / simulator — ignore
  }
}
