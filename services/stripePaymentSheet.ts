/**
 * Metro resolves to `stripePaymentSheet.native.ts` (iOS/Android) or `stripePaymentSheet.web.ts` (web).
 * This file exists for TypeScript and tooling; it re-exports the web stub as the default module shape.
 */
export { startStripePaymentSheet, startStripePaymentSheetFromSecrets } from './stripePaymentSheet.web';
