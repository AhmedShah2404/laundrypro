import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { LOOMI_BRAND } from './brand';

/**
 * Vertical hero (9:16) — Apple-inspired glass headline on brand gradient.
 * Preview: `npm start` from /remotion. Export MP4: `npm run build`.
 */
export const LoomiHero: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const entrance = spring({
    frame,
    fps,
    config: { damping: 26, mass: 0.8, stiffness: 120 },
  });

  const opacity = interpolate(entrance, [0, 1], [0, 1]);
  const translateY = interpolate(entrance, [0, 1], [32, 0]);
  const shimmer = interpolate(frame % 90, [0, 90], [0.08, 0.18]);

  const orb = interpolate(frame, [0, 120], [0, 1], { extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(155deg, ${LOOMI_BRAND.primary} 0%, ${LOOMI_BRAND.gradientTo} 52%, ${LOOMI_BRAND.primaryLight} 100%)`,
      }}
    >
      {/* Soft glass orb — reads like iOS banner */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '18%',
          width: 540,
          height: 540,
          marginLeft: -270,
          borderRadius: '50%',
          background: `radial-gradient(circle at 30% 30%, rgba(255,255,255,${shimmer}) 0%, rgba(255,255,255,0.02) 55%, transparent 70%)`,
          filter: 'blur(2px)',
          opacity: 0.85,
          transform: `scale(${1 + orb * 0.04})`,
        }}
      />
      <AbsoluteFill
        style={{
          justifyContent: 'center',
          alignItems: 'center',
          padding: 80,
          opacity,
          transform: `translateY(${translateY}px)`,
        }}
      >
        <div
          style={{
            padding: '36px 44px',
            borderRadius: 32,
            backgroundColor: 'rgba(255,255,255,0.09)',
            border: '1px solid rgba(255,255,255,0.16)',
            boxShadow: '0 24px 80px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.2)',
            backdropFilter: 'blur(24px)',
            maxWidth: 880,
            textAlign: 'center',
          }}
        >
          <div
            style={{
              fontSize: 28,
              fontWeight: 600,
              letterSpacing: '0.2em',
              textTransform: 'uppercase',
              color: 'rgba(255,255,255,0.55)',
              fontFamily:
                '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", system-ui, sans-serif',
            }}
          >
            Loomi Laundry
          </div>
          <div
            style={{
              marginTop: 28,
              fontSize: 72,
              fontWeight: 700,
              letterSpacing: '-0.03em',
              lineHeight: 1.05,
              color: LOOMI_BRAND.white,
              fontFamily:
                '-apple-system, BlinkMacSystemFont, "SF Pro Display", system-ui, sans-serif',
            }}
          >
            Premium care,
            <br />
            <span style={{ color: 'rgba(255,255,255,0.88)' }}>picked up at your door.</span>
          </div>
          <div
            style={{
              marginTop: 36,
              fontSize: 34,
              fontWeight: 500,
              color: 'rgba(255,255,255,0.65)',
              fontFamily:
                '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif',
            }}
          >
            Al Khobar · Riyadh corridors · Same-day routes
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
