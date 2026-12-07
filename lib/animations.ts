/**
 * Shared Reanimated timings & springs — LaundryPro / Loomi motion spec.
 * Use with useSharedValue + useAnimatedStyle; no React Native Animated API.
 */
import type { WithSpringConfig } from 'react-native-reanimated';
import { Easing } from 'react-native-reanimated';

/** Interactive press/release */
export const springPressInteraction: WithSpringConfig = {
  damping: 15,
  stiffness: 200,
};

export const SCALE_PRESS_DEFAULT = 0.96;

/** Screen entry FadeInDown (y +20 → 0, opacity, 280ms easeOut cubic) */
export const ENTRY_SCREEN_MS = 280;
export const ENTRY_TRANSLATE_FROM = 20;
export const entryScreenEasing = Easing.out(Easing.cubic);

/** List stagger: delay = index × 40ms */
export const STAGGER_ITEM_MS = 40;

/** Shimmer sweep cycle */
export const SHIMMER_LOOP_MS = 1200;

/** Toast: slide/fade timings */
export const TOAST_ENTER_MS = 200;
export const TOAST_HOLD_MS = 2800;
export const TOAST_LEAVE_MS = 200;

/** Modal / sheets (default feel) */
export const springSheet: WithSpringConfig = {
  damping: 22,
  stiffness: 260,
};

export function staggerDelayForIndex(index: number): number {
  return Math.max(0, index) * STAGGER_ITEM_MS;
}
