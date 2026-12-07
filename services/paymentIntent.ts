import { applePayMerchantId, backendUrl, extra, merchantCountryCode } from './paymentsConfig';

export type PaymentIntentResult =
  | { ok: false; error: string }
  | {
      ok: true;
      paymentIntentClientSecret: string;
      customerId?: string;
      customerEphemeralKeySecret?: string;
      applePay: { merchantCountryCode: string } | undefined;
      googlePay: { merchantCountryCode: string; testEnv: boolean };
    };

export async function createPaymentIntentForSheet(params: {
  amountSar: number;
  orderId?: string;
}): Promise<PaymentIntentResult> {
  const e = extra();
  const publishableKey = e.stripePublishableKey?.trim() ?? '';
  const base = backendUrl();
  if (!publishableKey || !base) {
    return { ok: false, error: 'Stripe is not configured (publishable key / backend url missing).' };
  }

  const resp = await fetch(`${base}/payments/create-payment-intent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      amountSar: params.amountSar,
      orderId: params.orderId ?? null,
    }),
  });
  if (!resp.ok) {
    return { ok: false, error: `Payment backend error: ${resp.status}` };
  }
  const json = (await resp.json()) as {
    paymentIntentClientSecret: string;
    customerId?: string;
    customerEphemeralKeySecret?: string;
  };
  if (!json.paymentIntentClientSecret) {
    return { ok: false, error: 'Payment backend did not return a client secret.' };
  }

  return {
    ok: true,
    paymentIntentClientSecret: json.paymentIntentClientSecret,
    customerId: json.customerId,
    customerEphemeralKeySecret: json.customerEphemeralKeySecret,
    applePay: applePayMerchantId()
      ? {
          merchantCountryCode: merchantCountryCode(),
        }
      : undefined,
    googlePay: {
      merchantCountryCode: merchantCountryCode(),
      testEnv: __DEV__,
    },
  };
}
