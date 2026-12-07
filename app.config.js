/**
 * Dynamic Expo config. Keeps `app.json` as the source of truth; overlays `extra` from env
 * so emulator mode is opt-in (not committed as default).
 *
 * @param {{ config: import('@expo/config').ExpoConfig }} ctx
 */
module.exports = ({ config }) => {
  const useEmu =
    process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS === 'true' ||
    process.env.USE_FIREBASE_EMULATORS === 'true';
  const emuHost =
    process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST?.trim() ||
    config.extra?.firebaseEmulatorHost ||
    '127.0.0.1';

  const devAutoLogin =
    process.env.EXPO_PUBLIC_DEV_AUTO_LOGIN === 'true' ||
    process.env.EXPO_PUBLIC_DEV_AUTO_LOGIN === '1';

  const devBypassLoginUi =
    process.env.EXPO_PUBLIC_DEV_BYPASS_LOGIN_UI === 'true' ||
    process.env.EXPO_PUBLIC_DEV_BYPASS_LOGIN_UI === '1';

  const devGuestHome =
    process.env.EXPO_PUBLIC_DEV_GUEST_HOME === 'true' ||
    process.env.EXPO_PUBLIC_DEV_GUEST_HOME === '1';

  return {
    ...config,
    extra: {
      ...config.extra,
      useFirebaseEmulators: useEmu,
      firebaseEmulatorHost: emuHost,
      /** Used only when `__DEV__` is true (see AuthContext). */
      devAutoLogin,
      devAutoLoginEmail: process.env.EXPO_PUBLIC_DEV_AUTO_LOGIN_EMAIL?.trim() ?? '',
      devAutoLoginPassword: process.env.EXPO_PUBLIC_DEV_AUTO_LOGIN_PASSWORD ?? '',
      /** Used only when `__DEV__` is true — skip sign-in screens (see lib/devFlags). */
      devBypassLoginUi,
      /** Used only when `__DEV__` is true — open app without Firebase sign-in (see lib/devFlags). */
      devGuestHome,
      /** Optional URL (http(s) or file) to a looping MP4 (e.g. Remotion `LoomiMotionBg` export) behind the home hero. */
      brandMotionVideoUri: process.env.EXPO_PUBLIC_BRAND_MOTION_VIDEO_URI?.trim() ?? '',
    },
  };
};
