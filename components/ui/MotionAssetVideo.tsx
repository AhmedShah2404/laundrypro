import React, { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Image,
  Platform,
  type ImageSourcePropType,
  StyleSheet,
  View,
  type ImageStyle,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { ResizeMode, Video } from 'expo-av';

type Props = {
  /** Resolved require() URI or `{ uri }` remote */
  videoSource?: { uri: string } | number;
  fallbackSource?: ImageSourcePropType;
  style?: ViewStyle;
  resizeMode?: 'contain' | 'cover' | 'stretch';
};

/**
 * Plays bundled MP4 with static image fallback when video fails or reduce-motion is enabled.
 */
export function MotionAssetVideo({
  videoSource,
  fallbackSource,
  style,
  resizeMode = 'contain',
}: Props) {
  const [reduceMotion, setReduceMotion] = useState(false);
  const [videoError, setVideoError] = useState(false);

  const avResizeMode =
    resizeMode === 'cover' ? ResizeMode.COVER : resizeMode === 'stretch' ? ResizeMode.STRETCH : ResizeMode.CONTAIN;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', setReduceMotion);
    return () => (sub as { remove?: () => void })?.remove?.();
  }, []);

  const showFallback = reduceMotion || videoError || !videoSource || Platform.OS === 'web';

  if (showFallback && fallbackSource) {
    return (
      <Image
        accessibilityIgnoresInvertColors
        source={fallbackSource}
        style={[StyleSheet.absoluteFillObject, style] as StyleProp<ImageStyle>}
        resizeMode="contain"
      />
    );
  }

  if (showFallback) {
    return <View style={style} />;
  }

  return (
    <Video
      source={typeof videoSource === 'number' ? videoSource : videoSource}
      style={[StyleSheet.absoluteFill, style]}
      resizeMode={avResizeMode}
      isLooping
      shouldPlay
      isMuted
      onError={() => setVideoError(true)}
    />
  );
}
