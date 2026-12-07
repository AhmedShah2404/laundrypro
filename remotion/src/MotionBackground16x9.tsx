import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { LOOMI_BRAND } from './brand';

/**
 * 16:9 cinematic studio background — slow mesh drift + film grain (no reference image).
 * Inspired by “premium motion background” prompts; palette locked to Loomi brand.
 */
export const MotionBackground16x9: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const t = interpolate(frame, [0, durationInFrames], [0, 1]);
  const breathe = Math.sin((frame / durationInFrames) * Math.PI * 2) * 0.5 + 0.5;

  const x1 = interpolate(t, [0, 1], [12, 62]);
  const y1 = interpolate(t, [0, 1], [18, 8]);
  const x2 = interpolate(t, [0, 1], [75, 28]);
  const y2 = interpolate(t, [0, 1], [72, 42]);

  const grainFreq = 0.62 + breathe * 0.06 + Math.sin(frame / 47) * 0.02;
  const vignette = interpolate(frame, [0, 45], [0.35, 0.12], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: LOOMI_BRAND.primaryDark,
        overflow: 'hidden',
      }}
    >
      {/* Slow multi-stop mesh — soft pastel / cinematic */}
      <AbsoluteFill
        style={{
          background: `
            radial-gradient(ellipse 80% 60% at ${x1}% ${y1}%, rgba(107, 90, 140, 0.45) 0%, transparent 55%),
            radial-gradient(ellipse 70% 55% at ${x2}% ${y2}%, rgba(58, 50, 79, 0.55) 0%, transparent 50%),
            radial-gradient(ellipse 90% 80% at 50% 100%, rgba(42, 36, 56, 0.95) 0%, ${LOOMI_BRAND.primary} 45%, ${LOOMI_BRAND.gradientTo} 100%)
          `,
        }}
      />
      {/* Subtle moving highlight */}
      <div
        style={{
          position: 'absolute',
          inset: '-15%',
          background: `radial-gradient(circle at ${50 + Math.sin(frame / 80) * 8}% ${45 + Math.cos(frame / 110) * 6}%, rgba(255,255,255,${0.06 + breathe * 0.04}) 0%, transparent 42%)`,
          opacity: 0.85,
        }}
      />
      {/* Film grain / texture overlay */}
      <AbsoluteFill style={{ opacity: 0.11, mixBlendMode: 'overlay' }}>
        <svg width="100%" height="100%" style={{ display: 'block' }}>
          <defs>
            <filter id="grain" x="0" y="0" width="100%" height="100%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency={`${grainFreq} ${grainFreq}`}
                numOctaves={4}
                seed="2"
                result="noise"
              />
              <feColorMatrix type="saturate" values="0" in="noise" result="mono" />
              <feComponentTransfer in="mono" result="contrasty">
                <feFuncA type="discrete" tableValues="0 0.5 1" />
              </feComponentTransfer>
            </filter>
          </defs>
          <rect width="100%" height="100%" filter="url(#grain)" fill="white" />
        </svg>
      </AbsoluteFill>
      {/* Vignette in + premium edge darkening */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 72% 68% at 50% 45%, transparent 35%, rgba(0,0,0,${vignette}) 100%)`,
          pointerEvents: 'none',
        }}
      />
    </AbsoluteFill>
  );
};
