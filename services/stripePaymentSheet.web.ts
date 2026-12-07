export async function startStripePaymentSheet(_params: {
  amountSar: number;
  orderId?: string;
}): Promise<{ ok: boolean; error?: string }> {
  return { ok: false, error: 'Card payments are available in the iOS / Android app only.' };
}

export async function startStripePaymentSheetFromSecrets(_params: {
  paymentIntentClientSecret: string;
  customerId: string;
  customerEphemeralKeySecret: string;
}): Promise<{ ok: boolean; error?: string }> {
  return { ok: false, error: 'Card payments are available in the iOS / Android app only.' };
}
