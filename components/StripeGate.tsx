import React from 'react';
import { NativeModules } from 'react-native';

import { getStripePublishableKey } from '@/services/payments';

export function StripeGate({ children }: { children: React.ReactElement }) {
  const hasNativeModule = Boolean((NativeModules as { StripeSdk?: unknown }).StripeSdk);
  const publishableKey = getStripePublishableKey();
  if (!hasNativeModule || !publishableKey) return <>{children}</>;
  try {
    const { StripeProvider } = require('@stripe/stripe-react-native') as {
      StripeProvider: React.ComponentType<{ publishableKey: string; children: React.ReactElement }>;
    };
    return <StripeProvider publishableKey={publishableKey}>{children}</StripeProvider>;
  } catch {
    return <>{children}</>;
  }
}
