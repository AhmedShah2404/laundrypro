import Constants from 'expo-constants';

export type AppExtra = {
  stripePublishableKey?: string;
  paymentsBackendUrl?: string;
  merchantCountryCode?: string;
  applePayMerchantId?: string;
};

export function extra(): AppExtra {
  return (Constants.expoConfig?.extra as AppExtra | undefined) ?? {};
}

export function hasStripeConfig(): boolean {
  const e = extra();
  return Boolean(e.stripePublishableKey?.trim()) && Boolean(e.paymentsBackendUrl?.trim());
}

export function getStripePublishableKey(): string {
  return extra().stripePublishableKey?.trim() ?? '';
}

export function merchantCountryCode(): string {
  const c = extra().merchantCountryCode?.trim() ?? 'SA';
  return c.length === 2 ? c.toUpperCase() : 'SA';
}

export function applePayMerchantId(): string {
  return extra().applePayMerchantId?.trim() ?? '';
}

export function backendUrl(): string {
  const b = extra().paymentsBackendUrl?.trim() ?? '';
  return b.replace(/\/+$/, '');
}
