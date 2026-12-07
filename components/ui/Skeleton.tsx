import React from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';

import { Shimmer } from '@/components/ui/Shimmer';

export function Skeleton({
  height,
  width,
  radius = 12,
  style,
}: {
  height: number;
  width?: number | `${number}%`;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Shimmer
      height={height}
      width={width ?? '100%'}
      radius={radius}
      style={style}
    />
  );
}
