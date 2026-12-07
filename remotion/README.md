# Loomi × Remotion (motion exports)

This folder is a **separate Node project** for rendering **MP4 / stills** from React compositions.  
Remotion does **not** run inside the Expo app — use it for **marketing clips, App Store previews, YouTube (e.g. Matt Loui–style B‑roll), or social**.

Brand colors match the mobile app (`#2A2438` primary, `#3D3552` / `#3A324F` gradients). See `src/brand.ts`.

Compositions follow common prompt patterns: **cinematic motion background**, **UI pill with orbiting glows**, **search bar with Montserrat typing** (typo + backspace), plus the vertical **Loomi hero**.

## Setup

```bash
cd remotion
npm install
```

## Remotion Studio (preview)

```bash
npm start
```

Pick any composition from the sidebar (see table below).

## Render MP4s

Individual renders:

| Script | Composition | Output |
|--------|-------------|--------|
| `npm run build` | `LoomiHero` | `out/loomi-hero.mp4` — 1080×1920, 4s |
| `npm run build:bg` | `LoomiMotionBg` | `out/loomi-motion-bg.mp4` — 1920×1080, 10s |
| `npm run build:pill` | `LoomiPillOrbit` | `out/loomi-pill-orbit.mp4` — 1920×1080, 8s |
| `npm run build:type` | `LoomiSearchTyping` | `out/loomi-search-typing.mp4` — 1920×1080 |

Render everything:

```bash
npm run build:all
```

First run may download **Chrome Headless Shell** for Remotion.

## Wire into the Expo app (optional loop)

Remotion still renders **outside** the app. After `npm run build:all`, host `loomi-motion-bg.mp4` (or any export) on HTTPS and set in your app `.env`:

`EXPO_PUBLIC_BRAND_MOTION_VIDEO_URI=https://…/loomi-motion-bg.mp4`

The home screen **`LoomiAmbientHero`** plays this muted, looped clip under a brand scrim; if unset, it uses the same **#2A2438** mesh orbs (Reanimated) so the UI always looks finished.

Repo scripts from the app root:

- `npm run remotion:studio` — open Remotion Studio  
- `npm run remotion:render` — render all clips into `remotion/out/`  
- `npm run remotion:render:hero` — vertical hero only  

## In-app UI (non-Remotion)

For most motion **inside** the app, use **React Native Reanimated** and tokens in `lib/theme.ts`.
