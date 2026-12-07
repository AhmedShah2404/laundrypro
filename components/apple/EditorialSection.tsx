import React from 'react';
import { Text, View } from 'react-native';

import { apple } from '@/components/apple/tokens';
import { useIsRTL } from '@/hooks/useIsRTL';

export function EditorialSection({
  title,
  subtitle,
  children,
  inset = 20,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  inset?: number;
}) {
  const isRTL = useIsRTL();
  return (
    <View style={{ paddingTop: 16 }}>
      <View style={{ paddingHorizontal: inset, paddingBottom: 10 }}>
        <Text style={{ ...apple.typography.sectionTitle, color: apple.colors.labelPrimary, textAlign: isRTL ? 'right' : 'left' }}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={{ marginTop: 4, color: apple.colors.labelSecondary, fontSize: 13, lineHeight: 18, textAlign: isRTL ? 'right' : 'left' }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

