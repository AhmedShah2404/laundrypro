import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { CheckCircle } from 'phosphor-react-native';

import { useTheme } from '@/context/ThemeContext';
import { useIsRTL } from '@/hooks/useIsRTL';
import { hapticLight } from '@/lib/haptics';

export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
}) {
  const { colors, typography, radius } = useTheme();
  const isRTL = useIsRTL();

  return (
    <Pressable
      onPress={() => {
        void hapticLight();
        onPress();
      }}
      style={({ pressed }) => ({
        height: 36,
        paddingHorizontal: 16,
        borderRadius: radius.full,
        backgroundColor: selected ? colors.primary : colors.backgroundTertiary,
        flexDirection: isRTL ? 'row-reverse' : 'row',
        alignItems: 'center',
        gap: 8,
        transform: [{ scale: pressed ? 0.96 : 1 }],
      })}
    >
      {selected ? (
        <View>
          <CheckCircle size={16} weight="fill" color="#fff" />
        </View>
      ) : null}
      <Text style={[typography.caption1, { color: selected ? '#fff' : colors.textSecondary, fontWeight: selected ? '700' : '500' }]}>
        {label}
      </Text>
    </Pressable>
  );
}

