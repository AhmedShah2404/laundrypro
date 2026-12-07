<div align="center">

# LaundryPro Al-Khobar · Loomi

**A bilingual (English / Arabic) laundry & dry-cleaning platform with a Gemini-powered AI concierge, computer-vision stain diagnosis and an operations-intelligence layer.**

![React Native](https://img.shields.io/badge/React_Native-Expo-000020?logo=expo&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Firestore_%7C_Functions-FFCA28?logo=firebase&logoColor=black)
![Gemini](https://img.shields.io/badge/Google_Gemini-Text_%2B_Vision-4285F4?logo=googlegemini&logoColor=white)
![Stripe](https://img.shields.io/badge/Stripe-Payments-635BFF?logo=stripe&logoColor=white)
![i18n](https://img.shields.io/badge/i18n-EN_%2F_AR_RTL-2ea44f)

Final-year B.Tech project · Computer Science & Engineering, **Manipal Institute of Technology** (2026)<br/>
Built as an industry project with **NordInfini**, Al-Khobar, Saudi Arabia · published with the company's permission

</div>

---

## 📱 Screenshots

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/01-home.png" width="190" alt="Home" /><br/><sub><b>Home</b> · express pickup, services</sub></td>
    <td align="center"><img src="docs/screenshots/02-ai-concierge.png" width="190" alt="AI concierge" /><br/><sub><b>Loomi AI concierge</b> · stain advice</sub></td>
    <td align="center"><img src="docs/screenshots/03-my-orders.png" width="190" alt="My orders" /><br/><sub><b>My orders</b> · live status, re-order</sub></td>
    <td align="center"><img src="docs/screenshots/04-cart.png" width="190" alt="Cart" /><br/><sub><b>Cart</b> · pickup window, promo codes</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/05-checkout.png" width="190" alt="Checkout" /><br/><sub><b>Checkout</b> · Mada / Apple Pay / cash</sub></td>
    <td align="center"><img src="docs/screenshots/06-order-tracking.png" width="190" alt="Order tracking" /><br/><sub><b>Order tracking</b> · step-by-step progress</sub></td>
    <td align="center"><img src="docs/screenshots/07-profile-wallet.png" width="190" alt="Profile and wallet" /><br/><sub><b>Profile</b> · wallet, points, coupons</sub></td>
    <td align="center"><img src="docs/screenshots/08-driver-portal.png" width="190" alt="Driver portal" /><br/><sub><b>Driver portal</b> · separate driver sign-in</sub></td>
  </tr>
</table>

## 📄 Project documentation

Final project report and project presentation: **[Google Drive folder](https://drive.google.com/drive/folders/1-OLnmWxZs2qDaxDQLQpYwUjHYJsYyBcY?usp=sharing)**

## 💡 The problem

In Al-Khobar, laundry is still booked mostly by phone: prices are agreed verbally, garments are dropped off in person, and customers call again to ask whether an order is ready. **Loomi** turns this into a mobile-first service with transparent pricing, scheduled pickup and delivery, live order tracking and an AI assistant. It serves three roles: **customers**, **drivers** and **shop admins**.

## ✨ Features

| 👤 Customer | 🚗 Driver | 🛠️ Admin control center |
|---|---|---|
| Catalogue, cart and Stripe checkout | Online/offline status, assigned orders | Live-editable prices, time slots, delivery rules (no redeploy) |
| Pickup scheduling with map-based saved addresses | Optimised stop order with ETAs | Driver approval and user roles |
| Real-time order tracking and push notifications | Delivery status updates | Segment-targeted promo push |
| AI concierge **"Loomi"** in English and Arabic | Ratings | Dynamic-pricing rule toggles |
| Stain scanner: photo → diagnosis | | |

## 🧠 AI and ML components

All intelligence runs server-side in **Firebase Cloud Functions** ([`functions/src`](functions/src)).

| Component | How it works | Code |
|---|---|---|
| **Grounded AI concierge** | Each request injects the user's active orders, recent orders and live price catalogue into the system prompt. **Gemini** replies in the user's language and returns **structured JSON actions** (e.g. reorder, track) that the app executes. Guided by a few-shot exemplar set, with a deterministic rules fallback when the model is unavailable. | [`mlGemini.ts`](functions/src/mlGemini.ts), [`assistantFewShot.ts`](functions/src/assistantFewShot.ts), [`assistantFallback.ts`](functions/src/assistantFallback.ts) |
| **Stain scanner (vision)** | The customer photographs a stain; **Gemini Vision** returns strict JSON `{stainType, confidence, recommendedService, driverTip}`. A defensive parser and heuristic fallback handle malformed or low-confidence output. | [`stainAnalyze`](functions/src/index.ts), [`stain-helper.tsx`](app/stain-helper.tsx) |
| **Item recommendations** | Gemini-generated "what to add next" suggestions with a heuristic fallback. | [`recommendNextItems`](functions/src/index.ts) |
| **Reorder prediction** | A daily job computes the **median gap** between a user's recent orders (robust to outliers) and sends a reminder when the next order is due. | [`reorderPredictor.ts`](functions/src/reorderPredictor.ts) |
| **Driver route optimisation** | **Nearest-neighbour TSP heuristic** on Google Distance Matrix road distances, returning ordered stops with ETAs. | [`routeOptimiser.ts`](functions/src/routeOptimiser.ts) |
| **Customer segmentation** | A weekly job assigns behavioural segments used for targeted promotions. | [`segmentation.ts`](functions/src/segmentation.ts) |
| **Dynamic pricing** | Rule-based multipliers (peak, express, demand surge, off-peak), each toggleable by the admin, applied to pre-VAT amounts with 15% Saudi VAT shown at checkout. | [`dynamicPricing.ts`](lib/dynamicPricing.ts) |

## 🏗️ Architecture

```
┌────────────────────────────┐        ┌──────────────────────────────────────┐
│  Mobile app (Expo / RN)    │        │  Firebase                            │
│  • Customer / Driver / Admin│◄──────►│  • Auth  • Firestore (+ rules)       │
│  • EN/AR, full RTL         │        │  • Cloud Functions                   │
│  • ConfigContext (live cfg)│        │     ├─ AI concierge  ─┐              │
└─────────────┬──────────────┘        │     ├─ Stain vision  ─┼─► Gemini API │
              │                       │     ├─ Route optimiser ─► Distance   │
              │                       │     │                     Matrix API │
              │                       │     └─ Scheduled jobs (reorder,      │
              │                       │        segmentation, rating prompts) │
              ▼                       └──────────────────────────────────────┘
┌────────────────────────────┐
│  Payment server (Node.js)  │──► Stripe
│  Docker · Render           │
└────────────────────────────┘
```

## 🧰 Tech stack

- **Mobile:** React Native, Expo, Expo Router, TypeScript, Reanimated, react-native-maps, Expo Notifications
- **Backend:** Firebase Auth, Cloud Firestore with security rules, Cloud Functions (TypeScript)
- **AI:** Google Gemini (text and vision)
- **Payments:** Stripe, Node.js/Express server (Dockerised)
- **Localisation:** English and Arabic with full right-to-left layout

## 📂 Project structure

```
app/          Screens (Expo Router): customer tabs, checkout, tracking, stain helper, driver/, admin/
components/   Reusable UI components
context/      App-wide state, incl. ConfigContext for live-editable business settings
lib/          Domain logic: pricing, dynamic pricing, scheduling, validation
services/     Firebase, auth, Firestore access, Cloud Function clients
functions/    Cloud Functions: AI concierge, stain analysis, route optimiser, scheduled jobs
server/       Node.js Stripe payment server + Dockerfile
locales/      English and Arabic translations
```

## 🚀 Running locally

```bash
npm install
cp .env.example .env          # add your own values
npx expo start

# Cloud Functions
cd functions && npm install
cp .env.example .env          # add your own GEMINI_API_KEY and Stripe test key
```

You'll need your own Firebase project, Gemini API key and Stripe test keys. **No secrets are included in this repository.** Set your own admin PIN in `app.json → expo.extra.adminPin`.

---

<div align="center">

**Ahmed Hussain Shah** · [LinkedIn](https://www.linkedin.com/in/ahmed-hussain-shah/)

</div>
