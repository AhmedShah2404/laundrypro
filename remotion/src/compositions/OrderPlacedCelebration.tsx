import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { LOOMI_BRAND } from '../brand';

/** 3s @ 30fps · 1080×1920 — static fallback PNG: assets/motion/order-placed-celebration.png */
export const OrderPlacedCelebration: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = spring({
    frame: frame - 6,
    fps,
    config: { damping: 14, stiffness: 180, mass: 0.6 },
  });

  const titleChars = Math.min(
    'Order Placed!'.length,
    Math.floor(interpolate(frame, [24, 52], [0, 14])),
  );
  const title = 'Order Placed!'.slice(0, Math.max(0, titleChars));
  const strokeSweep = interpolate(frame, [12, 36], [200, 0], { extrapolateRight: 'clamp' });
  const burst = interpolate(frame, [20, 60], [0, 1], { extrapolateRight: 'clamp' });

  const particles = React.useMemo(
    () =>
      Array.from({ length: 32 }).map((_, i) => {
        const angle = (i / 32) * Math.PI * 2;
        return { angle, delay: i * 2 };
      }),
    [],
  );

  return (
    <AbsoluteFill style={{ backgroundColor: LOOMI_BRAND.primary }}>
      <AbsoluteFill
        style={{
          justifyContent: 'center',
          alignItems: 'center',
          transform: `scale(${interpolate(t, [0, 1], [0.6, 1])})`,
        }}
      >
        <svg width={280} height={280} viewBox="0 0 100 100">
          <circle cx={50} cy={50} r={42} stroke="rgba(255,255,255,0.2)" strokeWidth={4} fill="none" />
          <polyline
            points="28,52 46,68 74,38"
            fill="none"
            stroke={LOOMI_BRAND.white}
            strokeWidth={8}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={180}
            strokeDashoffset={strokeSweep}
          />
        </svg>
      </AbsoluteFill>

      {particles.map((p, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: '50%',
            top: '44%',
            width: 12,
            height: 12,
            marginLeft: -6,
            marginTop: -6,
            borderRadius: '50%',
            backgroundColor: LOOMI_BRAND.accentLavender,
            opacity: interpolate(frame - p.delay, [0, 26], [0, 0.9], {
              extrapolateRight: 'clamp',
            }),
            transform: `translate(${Math.cos(p.angle) * 180 * burst}px, ${Math.sin(p.angle) * 180 * burst}px) scale(${0.35 + burst * 0.45})`,
          }}
        />
      ))}

      <AbsoluteFill
        style={{
          justifyContent: 'flex-end',
          alignItems: 'center',
          paddingBottom: '18%',
        }}
      >
        <div
          style={{
            color: LOOMI_BRAND.white,
            fontSize: 64,
            fontWeight: 700,
            letterSpacing: -1,
            fontFamily: '"SF Pro Display", system-ui, sans-serif',
          }}
        >
          {title}
          {frame >= 52 && frame % 54 < 8 ? '_' : ''}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
