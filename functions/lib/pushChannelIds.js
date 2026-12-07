"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PUSH_CHANNEL = void 0;
/**
 * Must match `PUSH_CHANNEL` in the app (`services/pushChannels.ts`).
 * Use these in Expo Push API messages as `channelId` (Android) and `categoryId` (iOS).
 */
exports.PUSH_CHANNEL = {
    DEFAULT: 'default',
    ORDERS: 'orders',
    PROMO: 'promo',
    DRIVER: 'driver',
};
//# sourceMappingURL=pushChannelIds.js.map