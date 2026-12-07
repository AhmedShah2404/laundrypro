import React, { useMemo } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { GlassSurface } from '@/components/ui/GlassSurface';
import { hapticLight } from '@/lib/haptics';
import { useIsRTL } from '@/hooks/useIsRTL';
import { useTheme } from '@/context/ThemeContext';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'] as const;

export function NumberPadSheet({
  visible,
  title,
  value,
  suffix,
  allowDecimal = false,
  onChange,
  onClose,
}: {
  visible: boolean;
  title: string;
  value: string;
  suffix?: string;
  allowDecimal?: boolean;
  onChange: (next: string) => void;
  onClose: () => void;
}) {
  const { colors, radius } = useTheme();
  const isRTL = useIsRTL();
  const display = useMemo(() => (value.trim().length ? value : '0'), [value]);

  const append = (k: string) => {
    if (k === '.' && !allowDecimal) return;
    if (k === '.' && display.includes('.')) return;
    const next = display === '0' && k !== '.' ? k : `${display}${k}`;
    onChange(next);
  };

  const backspace = () => {
    if (!display.length || display === '0') return;
    const next = display.slice(0, -1);
    onChange(next.length ? next : '0');
  };

  const clear = () => onChange('0');

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.25)' }} onPress={onClose} />
      <GlassSurface
        intensity={85}
        tint="light"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          borderTopLeftRadius: 26,
          borderTopRightRadius: 26,
          paddingTop: 10,
          paddingBottom: 18,
          paddingHorizontal: 16,
        }}
      >
        <View style={{ alignItems: 'center' }}>
          <View style={{ width: 46, height: 5, borderRadius: 999, backgroundColor: 'rgba(17,24,39,0.18)' }} />
        </View>

        <View style={{ marginTop: 12, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable
            onPress={() => {
              void hapticLight();
              onClose();
            }}
            style={({ pressed }) => [
              {
                width: 40,
                height: 40,
                borderRadius: 16,
                backgroundColor: colors.primaryGhost,
                alignItems: 'center',
                justifyContent: 'center',
                transform: [{ scale: pressed ? 0.96 : 1 }],
              },
            ]}
          >
            <Ionicons name="close" size={18} color={colors.textPrimary} />
          </Pressable>

          <View style={{ flex: 1, paddingHorizontal: 10 }}>
            <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '800', textAlign: 'center' }} numberOfLines={1}>
              {title}
            </Text>
            <Text style={{ color: colors.textPrimary, fontSize: 28, fontWeight: '900', textAlign: 'center', marginTop: 6 }} numberOfLines={1}>
              {display}
              {suffix ? <Text style={{ color: colors.textTertiary, fontSize: 14, fontWeight: '900' }}> {suffix}</Text> : null}
            </Text>
          </View>

          <Pressable
            onPress={() => {
              void hapticLight();
              clear();
            }}
            style={({ pressed }) => [
              {
                height: 40,
                paddingHorizontal: 12,
                borderRadius: 16,
                backgroundColor: colors.primaryGhost,
                alignItems: 'center',
                justifyContent: 'center',
                transform: [{ scale: pressed ? 0.96 : 1 }],
              },
            ]}
          >
            <Text style={{ color: colors.textPrimary, fontSize: 12, fontWeight: '900' }}>Clear</Text>
          </Pressable>
        </View>

        <View style={{ marginTop: 14, gap: 10 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {KEYS.slice(0, 3).map((k) => (
              <PadKey key={k} label={k} onPress={() => append(k)} disabled={k === '.' && !allowDecimal} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {KEYS.slice(3, 6).map((k) => (
              <PadKey key={k} label={k} onPress={() => append(k)} disabled={k === '.' && !allowDecimal} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {KEYS.slice(6, 9).map((k) => (
              <PadKey key={k} label={k} onPress={() => append(k)} disabled={k === '.' && !allowDecimal} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {KEYS.slice(9, 11).map((k) => (
              <PadKey
                key={k}
                label={k}
                onPress={() => append(k)}
                disabled={k === '.' && (!allowDecimal || display.includes('.'))}
              />
            ))}
            <Pressable
              onPress={() => {
                void hapticLight();
                backspace();
              }}
              style={({ pressed }) => [
                {
                  flex: 1,
                  height: 56,
                  borderRadius: 18,
                  backgroundColor: colors.primary,
                  alignItems: 'center',
                  justifyContent: 'center',
                  transform: [{ scale: pressed ? 0.98 : 1 }],
                },
              ]}
            >
              <Ionicons name="backspace-outline" size={18} color="#fff" />
            </Pressable>
          </View>
        </View>
      </GlassSurface>
    </Modal>
  );
}

function PadKey({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      disabled={disabled}
      onPress={() => {
        void hapticLight();
        onPress();
      }}
      style={({ pressed }) => [
        {
          flex: 1,
          height: 56,
          borderRadius: 18,
          backgroundColor: disabled ? 'rgba(17,24,39,0.04)' : colors.primaryGhost,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: disabled ? 0.6 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ]}
    >
      <Text style={{ color: colors.textPrimary, fontSize: 20, fontWeight: '900' }}>{label}</Text>
    </Pressable>
  );
}
