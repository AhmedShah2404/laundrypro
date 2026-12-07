import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { LOOMI_BRAND } from '../brand';

/** 3s loop · 400² transparent — fallback: assets/motion/empty-state-orders.png */
export const EmptyStateOrders: React.FC = () => {
  const frame = useCurrentFrame();
  const cycle = frame % 90;
  const float = interpolate(cycle, [0, 45, 90], [-6, 6, -6]);

  return (
    <AbsoluteFill
      style={{ justifyContent: 'center', alignItems: 'center', backgroundColor: 'transparent' }}
    >
      <div style={{ opacity: 0.95 }}>
        <div
          style={{
            fontSize: 160,
            transform: `translateY(${float}px)`,
            filter: `hue-rotate(12deg) drop-shadow(0 8px 32px ${LOOMI_BRAND.accentLavender}55)`,
          }}
        >
          🧺
        </div>
      </div>
    </AbsoluteFill>
  );
};
