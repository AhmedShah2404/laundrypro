## LaundryPro security checklist (Firebase-first)

This app is designed so the **frontend is never trusted** for sensitive actions.

### Firestore rules (“RLS” equivalent)

- `firestore.rules` enforces:
  - Customers can only append order chat (no changing totals/status/driverUid) and may cancel `received` → `cancelled`.
  - **Approved drivers** can read unassigned `received` orders (job pool) plus orders assigned to them; customers read only their orders.
  - Drivers can claim an order once, then update GPS/status/chat only.
  - Admin can do everything.
- **`drivers/{uid}` documents** marked `approved: true` are readable by any signed-in user so the customer app can show driver name/phone on active trips. **Do not store secrets there** (keep email/PII in Firebase Auth or a server-only store if you need tighter isolation).

### Stripe / sensitive APIs

- Payments are **server-side**:
  - Use Firebase Functions callable `createPaymentIntent`.
  - Never embed Stripe secret keys in the app.

### Backend rate limits

- Functions include per-user rate limiting for expensive endpoints (PaymentIntent).
- Adjust `rateLimit()` thresholds in `functions/src/index.ts` as you scale.

### App Check (recommended for production)

This repo includes **App Check hooks** in callable functions:

- Enable enforcement via Firebase runtime config:
  - `npx firebase functions:config:set security.enforce_appcheck=true`
- If required and the app doesn’t present App Check tokens, Functions will reject calls.

You must also enable App Check in Firebase console for:
- **Authentication**
- **Firestore**
- **Functions**

For development, use App Check **debug tokens** (Firebase console).

### Billing safety

Enable these in your provider consoles:
- **GCP billing budgets + alerts** (hard budget caps where possible)
- **Stripe** usage alerts + Radar rules
- **Firebase** usage alerts for Firestore reads/writes and Functions invocations

