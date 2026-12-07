import React, { useEffect, useRef, useState } from 'react';
import {
  AbsoluteFill,
  cancelRender,
  continueRender,
  delayRender,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { loadFont } from '@remotion/google-fonts/Montserrat';
import { LOOMI_BRAND } from './brand';
import { textAtTypingFrame } from './typingScript';

const montserrat = loadFont('normal', { weights: ['500', '600'], subsets: ['latin'] });

/**
 * Search-bar pill + Montserrat — typing with a typo, backspaces, and corrected "laundry".
 */
export const SearchTypingPill: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const [fontReady, setFontReady] = useState(false);
  const fontHandleDone = useRef(false);

  useEffect(() => {
    if (fontHandleDone.current) return;
    fontHandleDone.current = true;
    const h = delayRender('Montserrat');
    montserrat
      .waitUntilDone()
      .then(() => {
        setFontReady(true);
        continueRender(h);
      })
      .catch((err) => cancelRender(err));
  }, []);

  const text = textAtTypingFrame(frame);
  const cursorOn = interpolate(frame % 40, [0, 20], [1, 0], { extrapolateRight: 'clamp' });
  const fadeUi = interpolate(frame, [0, 18], [0, 1], { extrapolateRight: 'clamp' });
  const showCursor = frame < durationInFrames - 18;

  if (!fontReady) {
    return (
      <AbsoluteFill style={{ backgroundColor: LOOMI_BRAND.primaryDark }} />
    );
  }

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(180deg, ${LOOMI_BRAND.primaryDark} 0%, ${LOOMI_BRAND.primary} 48%, ${LOOMI_BRAND.gradientTo} 100%)`,
        justifyContent: 'center',
        alignItems: 'center',
        fontFamily: montserrat.fontFamily,
      }}
    >
      <div
        style={{
          opacity: fadeUi,
          width: 'min(1120px, 88vw)',
          minHeight: 108,
          borderRadius: 54,
          padding: '28px 44px',
          backgroundColor: 'rgba(255,255,255,0.06)',
          border: '1px solid rgba(255,255,255,0.16)',
          boxShadow:
            'inset 0 1px 0 rgba(255,255,255,0.12), 0 32px 100px rgba(0,0,0,0.38)',
          backdropFilter: 'blur(22px)',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <span
          style={{
            fontSize: 34,
            fontWeight: 500,
            color: 'rgba(255,255,255,0.92)',
            letterSpacing: '-0.02em',
            lineHeight: 1.35,
          }}
        >
          {text}
          {showCursor ? (
            <span style={{ opacity: cursorOn, color: LOOMI_BRAND.glowLavender }}>|</span>
          ) : null}
        </span>
      </div>
      <div
        style={{
          position: 'absolute',
          bottom: 72,
          fontSize: 22,
          fontWeight: 600,
          letterSpacing: '0.14em',
          color: 'rgba(255,255,255,0.38)',
          textTransform: 'uppercase',
        }}
      >
        Loomi
      </div>
    </AbsoluteFill>
  );
};
