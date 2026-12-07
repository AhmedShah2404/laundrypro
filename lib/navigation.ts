import { router, type Href } from 'expo-router';

/**
 * Pops the navigation stack when possible; otherwise replaces with a safe route
 * so users are never stuck (deep links, tab roots, cold opens).
 */
export function dismissOrFallback(fallback: Href) {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace(fallback);
  }
}

export const FALLBACK_HOME: Href = '/(tabs)';
export const FALLBACK_ORDERS: Href = '/(tabs)/orders';
export const FALLBACK_CART: Href = '/(tabs)/cart';
export const FALLBACK_PROFILE: Href = '/(tabs)/profile';
export const FALLBACK_SIGN_IN: Href = '/(auth)/sign-in';
export const FALLBACK_ADMIN: Href = '/admin';
export const FALLBACK_DRIVER_SIGN_IN: Href = '/driver/sign-in';
