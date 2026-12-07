# LoomiLaundry Integrations Setup

This project now includes safe scaffolding for:

- Email/password auth
- Google / Apple auth buttons
- AWS endpoint health check
- Google Maps deep-link support
- AI assistant API calls

## 1) Configure `app.json` extras

Set these keys under `expo.extra`:

- `googleWebClientId`
- `googleIosClientId`
- `googleAndroidClientId`
- `appleClientId`
- `awsRegion`
- `awsGraphqlEndpoint`
- `awsApiKey`
- `googleMapsApiKey`
- `aiEndpoint`
- `aiApiKey`
- `aiModel` (optional, defaults to `gpt-4o-mini`)

If a key is missing, the app fails gracefully and shows a clear status in Admin > Integrations.

## 2) Auth providers

Current status:

- Email/password works locally (AsyncStorage + SecureStore session).
- Google/Apple buttons are wired to config checks and safe fallbacks.

Production next step:

- Replace placeholder flow in `context/AuthContext.tsx` with provider SDK token exchange.

Where to get keys:

- Google OAuth (Android/iOS/Web client IDs):
  - [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
  - Create OAuth client IDs for iOS, Android, and Web.
- Apple Sign In:
  - [Apple Developer - Identifiers](https://developer.apple.com/account/resources/identifiers/list)
  - Create Service ID and enable "Sign in with Apple".
  - Use your Service ID as `appleClientId`.

## 3) AWS

Admin > Integrations can run AWS health against GraphQL endpoint.

Expected:

- Valid endpoint URL
- Valid API key
- GraphQL service responds to a lightweight request

## 4) Maps

Orders screen can open driver coordinates in Google Maps when location is available.

## 5) AI Assistant

`app/assistant.tsx` calls `askAi()` in `services/platform.ts`.

Supported endpoint contracts:

1. OpenAI compatible:
   - `aiEndpoint`: `https://api.openai.com/v1/chat/completions`
   - `aiApiKey`: your OpenAI API key
   - `aiModel`: e.g. `gpt-4o-mini`

2. Anthropic:
   - `aiEndpoint`: `https://api.anthropic.com/v1/messages`
   - `aiApiKey`: your Anthropic API key
   - `aiModel`: e.g. `claude-3-5-haiku-latest`

3. Custom backend:
   - POST JSON body: `{ "prompt": "..." }`
   - Response JSON: `{ "answer": "..." }` (or `{ "message": "..." }`)

## 6) Known production endpoints (copy/paste)

- OpenAI chat completions:
  - `https://api.openai.com/v1/chat/completions`
- Anthropic messages:
  - `https://api.anthropic.com/v1/messages`
- Google user info:
  - `https://www.googleapis.com/oauth2/v2/userinfo`
- Google Maps search deep link:
  - `https://www.google.com/maps/search/?api=1&query=<lat>,<lng>`

## 7) AWS endpoint examples

- AWS AppSync GraphQL endpoint format:
  - `https://<api-id>.appsync-api.<region>.amazonaws.com/graphql`
- API key:
  - AppSync Console > your API > API keys

## 8) Google / Apple sign-in (production)

- Set `googleWebClientId`, `googleIosClientId`, and `googleAndroidClientId` in `app.json` → `expo.extra`.
- The app verifies Google ID tokens with Google’s tokeninfo endpoint and checks `aud` against those client IDs.
- Apple identity tokens are checked client-side (issuer + expiry) before Firebase `signInWithCredential`; Firebase still validates server-side.

## 9) Push notification channels

The app registers Android channels and iOS categories on launch (see `services/pushChannels.ts`). For **remote** notifications, set:

- **Android:** `channelId` to one of: `default`, `orders`, `promo`, `driver` (match `PUSH_CHANNEL` in code).
- **iOS:** `categoryIdentifier` to the same string when you want actionable categories (e.g. `orders`).

Expo Push API: set top-level **`channelId`** and **`categoryId`** on each message (see `functions/src`).

## 10) Cloud Functions (deploy & Stripe)

This repo is wired to GCP/Firebase project **`laundrypro-loomis-ahmed`** (see `app.json` → `expo.extra.*` and `.firebaserc`). A **Firebase Web app** (“LaundryPro Web”) is registered; client SDK fields (`firebaseApiKey`, `firebaseAuthDomain`, `firebaseStorageBucket`, `firebaseMessagingSenderId`, `firebaseAppId`) are filled from that app’s config.

In [Firebase Authentication](https://console.firebase.google.com/project/laundrypro-loomis-ahmed/authentication/providers), enable at least **Email/Password** (and any social providers you use).

1. **Billing (required for Functions deploy):** Firebase **Cloud Functions** deployment uses **Cloud Build**, which needs the **Blaze (pay-as-you-go)** plan. In the [Firebase console usage / plan](https://console.firebase.google.com/project/laundrypro-loomis-ahmed/usage/details) page, upgrade the project and add a billing account. You still get generous free tiers; you are not charged unless usage exceeds them.
2. **New GCP project:** In [Google Cloud Console](https://console.cloud.google.com/) select that project, open **APIs & Services → Library**, and enable **Service Usage API** if prompted. The Firebase CLI usually enables **Cloud Functions**, **Cloud Build**, and **Artifact Registry** during deploy once billing is on.
3. **Firebase console:** Open [Firebase console](https://console.firebase.google.com/) → **Add project** → **Use an existing Google Cloud project** → choose `laundrypro-loomis-ahmed` (needed for a full Firebase project and the console).
4. One-time CLI login: `npx firebase login` (and `gcloud auth login` if you enable APIs manually).
5. Set Stripe for **deployed** functions (pick one):
   - **Config (classic):** `firebase functions:config:set stripe.secret_key="sk_..."` then redeploy, or
   - **Env:** set `STRIPE_SECRET_KEY` in the Google Cloud Console for each function (1st gen).
6. **Firestore (no Blaze required):** `npm run deploy:firestore` — deploys `firestore.rules` and `firestore.indexes.json` (includes the customer `orders` query index).
7. **Functions (Blaze required):** `npm run deploy:functions` — builds `functions/` and runs `firebase deploy --only functions`.
8. **Quick status:** `npm run firebase:doctor` — billing on/off, `.env` emulator flag, command reminders.

See `functions/.env.example` for local emulator notes. Do not commit `functions/.runtimeconfig.json`.

## 11) Local Firebase emulators (develop without Blaze)

Use this while Cloud Functions deploy is blocked or for offline work.

**Java:** The Firestore emulator needs **JDK 21+** (Firebase CLI requirement). On macOS: `brew install openjdk@21`. The `firebase:emulators` script prepends Homebrew’s `openjdk@21` `bin` to `PATH`.

**Opt-in (recommended):** `app.json` keeps **`useFirebaseEmulators`: `false`**. **`app.config.js`** turns emulators on when:

- `EXPO_PUBLIC_USE_FIREBASE_EMULATORS=true`, or
- `USE_FIREBASE_EMULATORS=true`

Copy **`.env.example`** → **`.env`** for local work, or use the npm scripts below (they set the env var for that shell only).

1. Terminal A: `npm run firebase:emulators` — Auth **9099**, Firestore **8080**, Functions **5001**, Emulator UI **4000**.
2. Terminal B: `npm run start:firebase-emulators` or `npm run start:firebase-emulators:dev-client` (or any `expo start` with the env var set). Use **`EXPO_PUBLIC_FIREBASE_EMULATOR_HOST`** = your Mac’s LAN IP for a **physical device**; simulators can use **`127.0.0.1`**.
3. The app connects via `services/firebase.ts` (only when **`__DEV__`** and the flag above is true).
4. **Stripe** in emulated Functions: set `STRIPE_SECRET_KEY` in `functions/.env` or the shell if you test payment callables.

EAS / production builds: do **not** set `EXPO_PUBLIC_USE_FIREBASE_EMULATORS` (or set it `false`). The `__DEV__` guard also prevents emulator wiring in release builds.

