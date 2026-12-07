# LaundryPro payments server (Stripe + checkout)

This service creates Stripe PaymentIntents and runs **card checkout**: Firestore orders in `awaiting_payment`, PaymentIntents with metadata, webhook + confirm to finalize to `received`. **Do not put Stripe secret keys in the app** — only in this server.

## Deploy (recommended): Render

- Connect this repo in Render
- Use the included `server/render.yaml`
- Set environment variables:
  - `STRIPE_SECRET_KEY` = `sk_live_...` (or `sk_test_...`)
  - `STRIPE_WEBHOOK_SECRET` = signing secret from Stripe Dashboard → Developers → Webhooks (required for production finalization)
  - `FIREBASE_SERVICE_ACCOUNT_JSON` = full JSON of a Firebase service account with Firestore access (single-line env value)
  - `CORS_ORIGINS` = comma-separated list of allowed origins (optional; can be blank)

After deploy, Render will give you a URL like:
- `https://laundrypro-payments.onrender.com`

Use that in the app as:
- `expo.extra.paymentsBackendUrl`

### Stripe webhook

1. In Stripe Dashboard, add endpoint: `https://<your-host>/webhooks/stripe`
2. Events: at least `payment_intent.succeeded`
3. Copy the **Signing secret** into `STRIPE_WEBHOOK_SECRET`

For local development, use [Stripe CLI](https://stripe.com/docs/stripe-cli): `stripe listen --forward-to localhost:4242/webhooks/stripe` and set `STRIPE_WEBHOOK_SECRET` to the CLI’s webhook secret.

## Local dev

```bash
cd server
cp .env.example .env
# set STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET (CLI), FIREBASE_SERVICE_ACCOUNT_JSON
npm install
npm run dev
```

Health check:
- `GET /health` (includes `firebase: true` when Admin initialized)

Legacy mobile sheet helper:
- `POST /payments/create-payment-intent`

Production card flow (Firebase ID token as `Authorization: Bearer <token>`):
- `POST /checkout/create-card-order` — body: cart lines, delivery, phone, promo, tip; creates Firestore order + PI
- `POST /checkout/confirm-payment` — body: `{ "orderId" }`; idempotent finalize when PI succeeded

Optional:
- `PRICING_FIRESTORE_PATH` — Firestore document for server-side price overrides (see `src/pricing.js`)

