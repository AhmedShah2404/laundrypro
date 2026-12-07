import { NativeModules } from 'react-native';

import { createPaymentIntentForSheet } from './payments';
import { applePayMerchantId, merchantCountryCode } from './paymentsConfig';

function loadStripeNative():
  | {
      initPaymentSheet: (opts: Record<string, unknown>) => Promise<{ error?: { message: string } }>;
      presentPaymentSheet: () => Promise<{ error?: { message: string } }>;
    }
  | { ok: false; error: string } {
  if (!(NativeModules as { StripeSdk?: unknown }).StripeSdk) {
    return { ok: false, error: 'Stripe native module is missing in this build.' };
  }
  try {
    return require('@stripe/stripe-react-native');
  } catch {
    return { ok: false, error: 'Stripe library is not available in this build.' };
  }
}

/** Server-issued PaymentIntent (create-card-order) — preferred for production. */
export async function startStripePaymentSheetFromSecrets(params: {
  paymentIntentClientSecret: string;
  customerId: string;
  customerEphemeralKeySecret: string;
}): Promise<{ ok: boolean; error?: string }> {
  const stripe = loadStripeNative();
  if (!('initPaymentSheet' in stripe)) return stripe;

  const init = await stripe.initPaymentSheet({
    merchantDisplayName: 'LaundryPro',
    paymentIntentClientSecret: params.paymentIntentClientSecret,
    customerId: params.customerId,
    customerEphemeralKeySecret: params.customerEphemeralKeySecret,
    allowsDelayedPaymentMethods: true,
    applePay: applePayMerchantId()
      ? { merchantCountryCode: merchantCountryCode() }
      : undefined,
    googlePay: {
      merchantCountryCode: merchantCountryCode(),
      testEnv: __DEV__,
    },
  });
  if (init.error) {
    return { ok: false, error: init.error.message };
  }

  const present = await stripe.presentPaymentSheet();
  if (present.error) {
    return { ok: false, error: present.error.message };
  }

  return { ok: true };
}

export async function startStripePaymentSheet(params: {
  amountSar: number;
  orderId?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const intent = await createPaymentIntentForSheet(params);
  if (!intent.ok) return intent;

  const stripe = loadStripeNative();
  if (!('initPaymentSheet' in stripe)) return stripe;

  const init = await stripe.initPaymentSheet({
    merchantDisplayName: 'LaundryPro',
    paymentIntentClientSecret: intent.paymentIntentClientSecret,
    customerId: intent.customerId,
    customerEphemeralKeySecret: intent.customerEphemeralKeySecret,
    allowsDelayedPaymentMethods: true,
    applePay: intent.applePay,
    googlePay: intent.googlePay,
  });
  if (init.error) {
    return { ok: false, error: init.error.message };
  }

  const present = await stripe.presentPaymentSheet();
  if (present.error) {
    return { ok: false, error: present.error.message };
  }

  return { ok: true };
}
