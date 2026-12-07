import React from 'react';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { apple } from '@/components/apple/tokens';

export function AppleScreen({
  children,
  edges = ['top'],
  style,
}: {
  children: React.ReactNode;
  edges?: Edge[];
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <SafeAreaView style={[{ flex: 1, backgroundColor: apple.colors.surface }, style]} edges={edges}>
      {children}
    </SafeAreaView>
  );
}

export function AppleContent({
  children,
  inset = 20,
  style,
}: {
  children: React.ReactNode;
  inset?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[{ paddingHorizontal: inset }, style]}>{children}</View>;
}

