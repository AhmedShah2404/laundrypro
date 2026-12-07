import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { LOOMI_BRAND } from './brand';

const PILL_W = 960;
const PILL_H = 112;
const ORBIT_PAD = 28;

/**
 * Premium infographic pill — dual glows orbit the outer perimeter (opposite sides).
 * Text-free; brand lavender / plum glows on dark glass.
 */
export const PillOrbitGlow: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  const cx = width / 2;
  const cy = height / 2;
  const rx = PILL_W / 2 + ORBIT_PAD;
  const ry = PILL_H / 2 + ORBIT_PAD;

  const speed = 0.045;
  const a1 = frame * speed;
  const a2 = a1 + Math.PI;

  const x1 = cx + rx * Math.cos(a1);
  const y1 = cy + ry * Math.sin(a1);
  const x2 = cx + rx * Math.cos(a2);
  const y2 = cy + ry * Math.sin(a2);

  const boxIn = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: { damping: 18, stiffness: 120, mass: 0.7 },
  });

  const scale = interpolate(boxIn, [0, 1], [0.94, 1]);
  const glowPulse = 0.85 + 0.15 * Math.sin(frame / 22);

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(165deg, ${LOOMI_BRAND.primaryDark} 0%, ${LOOMI_BRAND.primary} 55%, ${LOOMI_BRAND.gradientTo} 100%)`,
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      {/* Ambient bokeh */}
      <div
        style={{
          position: 'absolute',
          width: 520,
          height: 520,
          left: '50%',
          top: '42%',
          marginLeft: -260,
          marginTop: -260,
          borderRadius: '50%',
          background: 'radial-gradient(circle at 40% 40%, rgba(255,255,255,0.07) 0%, transparent 65%)',
          filter: 'blur(8px)',
        }}
      />

      {/* Orbiting glow A */}
      <div
        style={{
          position: 'absolute',
          left: x1 - 36,
          top: y1 - 36,
          width: 72,
          height: 72,
          borderRadius: 36,
          background: `radial-gradient(circle, ${LOOMI_BRAND.glowLavender} 0%, transparent 70%)`,
          filter: `blur(${18 + glowPulse * 4}px)`,
          opacity: 0.95 * glowPulse,
        }}
      />
      {/* Orbiting glow B — opposite side */}
      <div
        style={{
          position: 'absolute',
          left: x2 - 30,
          top: y2 - 30,
          width: 60,
          height: 60,
          borderRadius: 30,
          background: `radial-gradient(circle, ${LOOMI_BRAND.glowMauve} 0%, transparent 72%)`,
          filter: `blur(${22 + (1 - glowPulse) * 6}px)`,
          opacity: 0.88,
        }}
      />

      {/* Glass pill (no text) */}
      <div
        style={{
          width: PILL_W,
          height: PILL_H,
          borderRadius: PILL_H / 2,
          backgroundColor: 'rgba(255,255,255,0.05)',
          border: '1.5px solid rgba(255,255,255,0.14)',
          boxShadow: `
            inset 0 1px 0 rgba(255,255,255,0.12),
            0 24px 80px rgba(0,0,0,0.35),
            0 0 0 1px rgba(42,36,56,0.4)
          `,
          transform: `scale(${scale})`,
          backdropFilter: 'blur(18px)',
        }}
      />
    </AbsoluteFill>
  );
};
