/**
 * Must match `PUSH_CHANNEL` in the app (`services/pushChannels.ts`).
 * Use these in Expo Push API messages as `channelId` (Android) and `categoryId` (iOS).
 */
export const PUSH_CHANNEL = {
  DEFAULT: 'default',
  ORDERS: 'orders',
  PROMO: 'promo',
  DRIVER: 'driver',
} as const;
