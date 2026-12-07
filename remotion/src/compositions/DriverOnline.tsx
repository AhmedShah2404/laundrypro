import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { LOOMI_BRAND } from '../brand';

/** 2s · 1080×1920 — fallback: assets/motion/driver-online.png */
export const DriverOnline: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const drop = spring({ frame, fps, config: { damping: 14, stiffness: 220 } });
  const y = interpolate(drop, [0, 1], [-280, -40]);

  const ripples = [0, 1, 2].map((i) =>
    interpolate(frame - i * 12, [0, 52], [0.2, 1.6], {
      extrapolateRight: 'clamp',
    }),
  );

  const labelY = interpolate(frame, [38, 58], [40, 0], { extrapolateRight: 'clamp' });
  const labelOp = interpolate(frame, [38, 50], [0, 1], { extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill style={{ backgroundColor: LOOMI_BRAND.primary }}>
      <AbsoluteFill
        style={{
          justifyContent: 'center',
          alignItems: 'center',
          transform: `translateY(${y}px)`,
        }}
      >
        <div style={{ position: 'relative', width: 80, height: 80 }}>
          {ripples.map((scale, idx) => (
            <div
              key={idx}
              style={{
                position: 'absolute',
                left: -40 + 40 - scale * 40,
                top: -40 + 40 - scale * 40,
                width: 80 + scale * 160,
                height: 80 + scale * 160,
                borderRadius: '50%',
                border: `4px solid ${LOOMI_BRAND.accentLavender}`,
                opacity: 0.65 - idx * 0.15,
              }}
            />
          ))}
          <div
            style={{
              fontSize: 72,
              lineHeight: 1,
              textAlign: 'center',
              position: 'relative',
              textShadow: '0 14px 50px rgba(0,0,0,0.45)',
              zIndex: 2,
            }}
          >
            📍
          </div>
        </div>
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          justifyContent: 'flex-end',
          alignItems: 'center',
          paddingBottom: '22%',
          opacity: labelOp,
          transform: `translateY(${labelY}px)`,
        }}
      >
        <div
          style={{
            color: LOOMI_BRAND.white,
            fontSize: 56,
            fontWeight: 700,
            fontFamily: '"SF Pro Display", system-ui, sans-serif',
          }}
        >
          You're Online
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
