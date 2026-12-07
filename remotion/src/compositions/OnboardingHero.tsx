import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { LOOMI_BRAND } from '../brand';

/** 6s loop @ 30fps · 1080×1920 — fallback: assets/motion/onboarding-hero.png */
export const OnboardingHero: React.FC = () => {
  const frame = useCurrentFrame();
  const loop = frame % 180;
  const orbit = interpolate(loop, [0, 180], [0, Math.PI * 2]);
  const markOpacity = interpolate(frame, [60, 90], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const icons = [
    { emoji: '🧺', rx: 0.28, ry: 0.2, spd: 1 },
    { emoji: '🥼', rx: 0.32, ry: 0.24, spd: -0.85 },
    { emoji: '👗', rx: 0.22, ry: 0.18, spd: 1.15 },
    { emoji: '👔', rx: 0.26, ry: 0.22, spd: -1 },
  ];

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 50% 38%, ${LOOMI_BRAND.primary} 0%, ${LOOMI_BRAND.primaryDark} 70%)`,
      }}
    >
      {icons.map((it, idx) => {
        const ox = Math.cos(orbit * it.spd + idx) * it.rx * 100;
        const oy = Math.sin(orbit * it.spd * 0.8 + idx * 1.2) * it.ry * 100;
        return (
          <div
            key={idx}
            style={{
              position: 'absolute',
              left: '50%',
              top: '42%',
              fontSize: 120 + idx * 10,
              transform: `translate(calc(${ox}vw - 50%), calc(${oy}vh - 50%))`,
              opacity: 0.92,
              filter: 'drop-shadow(0 12px 40px rgba(0,0,0,0.35))',
            }}
          >
            {it.emoji}
          </div>
        );
      })}

      <AbsoluteFill
        style={{
          justifyContent: 'flex-end',
          alignItems: 'center',
          paddingBottom: '26%',
          opacity: markOpacity,
        }}
      >
        <div
          style={{
            color: LOOMI_BRAND.white,
            fontSize: 92,
            fontWeight: 700,
            letterSpacing: -2,
            fontFamily: '"SF Pro Display", system-ui, sans-serif',
          }}
        >
          Loomi
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
