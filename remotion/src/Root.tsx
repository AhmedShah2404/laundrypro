import React from 'react';
import { Composition } from 'remotion';
import { LoomiHero } from './LoomiHero';
import { MotionBackground16x9 } from './MotionBackground16x9';
import { PillOrbitGlow } from './PillOrbitGlow';
import { SearchTypingPill } from './SearchTypingPill';
import { SEARCH_TYPING_DURATION_FRAMES } from './typingScript';
import { OrderPlacedCelebration } from './compositions/OrderPlacedCelebration';
import { OnboardingHero } from './compositions/OnboardingHero';
import { DriverOnline } from './compositions/DriverOnline';
import { EmptyStateOrders } from './compositions/EmptyStateOrders';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition id="ORDER_PLACED_CELEBRATION" component={OrderPlacedCelebration} durationInFrames={90} fps={30} width={1080} height={1920} />
      <Composition id="ONBOARDING_HERO" component={OnboardingHero} durationInFrames={180} fps={30} width={1080} height={1920} />
      <Composition id="DRIVER_ONLINE" component={DriverOnline} durationInFrames={60} fps={30} width={1080} height={1920} />
      <Composition id="EMPTY_STATE_ORDERS" component={EmptyStateOrders} durationInFrames={90} fps={30} width={400} height={400} />
      <Composition id="LoomiHero" component={LoomiHero} durationInFrames={120} fps={30} width={1080} height={1920} />
      <Composition id="LoomiMotionBg" component={MotionBackground16x9} durationInFrames={300} fps={30} width={1920} height={1080} />
      <Composition id="LoomiPillOrbit" component={PillOrbitGlow} durationInFrames={240} fps={30} width={1920} height={1080} />
      <Composition
        id="LoomiSearchTyping"
        component={SearchTypingPill}
        durationInFrames={SEARCH_TYPING_DURATION_FRAMES}
        fps={30}
        width={1920}
        height={1080}
      />
    </>
  );
};
