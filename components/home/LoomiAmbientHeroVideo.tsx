import React from 'react';
import { Platform, StyleSheet } from 'react-native';

type Props = { uri: string; onError?: () => void };

/**
 * Muted looping background video (native only). Web skips `expo-av` so Metro/web builds stay stable.
 */
export function BrandMotionVideo({ uri, onError }: Props) {
  if (Platform.OS === 'web') {
    return null;
  }

  // Avoid top-level import so web bundles don't eagerly pull native AV.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Video, ResizeMode } = require('expo-av') as typeof import('expo-av');

  return (
    <Video
      source={{ uri }}
      style={StyleSheet.absoluteFillObject}
      resizeMode={ResizeMode.COVER}
      isLooping
      isMuted
      shouldPlay
      useNativeControls={false}
      pointerEvents="none"
      onError={onError}
    />
  );
}
