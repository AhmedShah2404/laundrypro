import React, { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Platform,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { BrandMotionVideo } from '@/components/home/LoomiAmbientHeroVideo';
import { useTheme } from '@/context/ThemeContext';
import { useIsRTL } from '@/hooks/useIsRTL';
import { getBrandMotionVideoUri } from '@/lib/getBrandMotionVideoUri';

type Props = {
  title: string;
  subtitle: string;
  /** Extra bottom padding inside card */
  contentStyle?: ViewStyle;
};

const FALLBACK_DARK = '#1E1A28';

/**
 * Apple-style branded hero: optional Remotion-exported MP4 (EXPO_PUBLIC_BRAND_MOTION_VIDEO_URI)
 * or in-app animated mesh (always) so the experience works offline without a bundled asset.
 */
export function LoomiAmbientHero({ title, subtitle, contentStyle }: Props) {
  const { colors, typography, shadows } = useTheme();
  const rtl = useIsRTL();
  const phase = useSharedValue(0);
  const phase2 = useSharedValue(0);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const videoUri = getBrandMotionVideoUri();

  useEffect(() => {
    setVideoFailed(false);
  }, [videoUri]);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => setReduceMotion(!!v))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v) => setReduceMotion(!!v));
    return () => (sub as unknown as { remove?: () => void })?.remove?.();
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      phase.value = 0;
      phase2.value = 0;
      return;
    }
    phase.value = withRepeat(withTiming(1, { duration: 11000, easing: Easing.linear }), -1, false);
    phase2.value = withRepeat(withTiming(1, { duration: 15000, easing: Easing.linear }), -1, false);
  }, [phase, phase2, reduceMotion]);

  const orbA = useAnimatedStyle(() => {
    const t = phase.value * Math.PI * 2;
    return {
      transform: [{ translateX: Math.cos(t) * 56 }, { translateY: Math.sin(t) * 38 }],
      opacity: 0.55,
    };
  });

  const orbB = useAnimatedStyle(() => {
    const t = Math.PI + phase2.value * Math.PI * 2;
    return {
      transform: [{ translateX: Math.cos(t) * 48 }, { translateY: Math.sin(t) * 42 }],
      opacity: 0.42,
    };
  });

  const showVideo = Boolean(
    videoUri &&
      !videoFailed &&
      (videoUri.startsWith('http') || videoUri.startsWith('https') || videoUri.startsWith('file:')),
  );

  const gradientEnd = colors.primaryDark ?? FALLBACK_DARK;

  return (
    <View
      style={[
        {
          borderRadius: 28,
          overflow: 'hidden',
          minHeight: 186,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: 'rgba(255,255,255,0.14)',
        },
        shadows.md,
      ]}
      accessibilityLabel={`${title}. ${subtitle}`}
    >
      {/* Base mesh (always — grounds branded look even with video) */}
      <LinearGradient
        colors={[colors.gradientFrom, colors.gradientTo, gradientEnd]}
        locations={[0, 0.45, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFillObject}
      />

      {showVideo && videoUri ? (
        <BrandMotionVideo uri={videoUri} onError={() => setVideoFailed(true)} />
      ) : null}

      {/* Scrims */}
      <LinearGradient
        colors={['rgba(20,16,28,0.2)', 'rgba(10,8,16,0.78)']}
        locations={[0, 1]}
        style={StyleSheet.absoluteFillObject}
        pointerEvents="none"
      />

      {!showVideo && !reduceMotion ? (
        <>
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                width: 200,
                height: 200,
                borderRadius: 100,
                left: '12%',
                top: '8%',
                backgroundColor: 'rgba(255,255,255,0.10)',
              },
              orbA,
            ]}
          />
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                width: 160,
                height: 160,
                borderRadius: 80,
                right: '8%',
                bottom: '4%',
                backgroundColor: 'rgba(140,110,200,0.18)',
              },
              orbB,
            ]}
          />
        </>
      ) : null}

      {Platform.OS === 'web' ? (
        <View style={[StyleSheet.absoluteFillObject, { backgroundColor: 'rgba(0,0,0,0.08)' }]} pointerEvents="none" />
      ) : (
        <BlurView
          intensity={Platform.OS === 'ios' ? 18 : 14}
          tint="dark"
          style={[StyleSheet.absoluteFillObject, { opacity: Platform.OS === 'ios' ? 0.28 : 0.24 }]}
        />
      )}

      <View
        style={[
          {
            width: '100%',
            paddingHorizontal: 22,
            paddingTop: 22,
            paddingBottom: 20,
            alignItems: rtl ? 'flex-end' : 'flex-start',
            zIndex: 1,
          },
          contentStyle,
        ]}
      >
        <Text
          style={[
            typography.title2,
            {
              color: '#FFFFFF',
              fontWeight: '700',
              letterSpacing: rtl ? 0 : undefined,
              textAlign: rtl ? 'right' : 'left',
              alignSelf: 'stretch',
              textShadowColor: 'rgba(0,0,0,0.45)',
              textShadowOffset: { width: 0, height: 1 },
              textShadowRadius: 10,
            },
          ]}
        >
          {title}
        </Text>
        <Text
          style={[
            typography.subhead,
            {
              marginTop: 8,
              color: 'rgba(255,255,255,0.76)',
              lineHeight: 22,
              textAlign: rtl ? 'right' : 'left',
              alignSelf: 'stretch',
              maxWidth: '98%',
            },
          ]}
        >
          {subtitle}
        </Text>
      </View>
    </View>
  );
}
