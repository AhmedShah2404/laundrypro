export const motion = {
  duration: {
    press: 100,
    entryDown: 280,
    page: 200,
    fast: 120,
    normal: 180,
    slow: 240,
    shimmer: 1200,
  },
  easing: {
    entry: 'easeOut' as const,
  },
  scale: {
    press: 0.96,
    subtle: 0.995,
    soft: 0.985,
    crisp: 0.97,
  },
  progress: {
    stiffness: 120,
    damping: 14,
  },
} as const;

export function pressScale(pressed: boolean, scale: number): { transform: { scale: number }[] } {
  return { transform: [{ scale: pressed ? scale : 1 }] };
}
