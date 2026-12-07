import React, { useMemo, useState } from 'react';
import { Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Buildings, FileArrowUp } from 'phosphor-react-native';

import { useTheme } from '@/context/ThemeContext';
import { useConfig } from '@/context/ConfigContext';
import { dismissOrFallback, FALLBACK_PROFILE } from '@/lib/navigation';
import { useToast } from '@/context/ToastContext';
import { hapticLight, hapticSuccess } from '@/lib/haptics';
import { PressableScale } from '@/components/ui/PressableScale';

/** Draft SMB uniform upload — parses simple “SKU,count” CSV-ish lines locally. */
function parseSkuGrid(raw: string): { sku: string; qty: number }[] {
  return raw
    .split(/\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const [sku, qty] = line.split(/[,\t]/).map((p) => p.trim());
      return { sku: sku ?? line, qty: Math.max(1, Number(qty) || 1) };
    });
}

export default function OrderTemplatesScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { config } = useConfig();
  const { showToast } = useToast();
  const pilot = config.pilotModules.smbTemplates;

  const [org, setOrg] = useState('Al Noor Facilities');
  const [grid, setGrid] = useState('uniform_blue_l,120\nuniform_blue_m,80\npolo_white,55');

  const preview = useMemo(() => parseSkuGrid(grid), [grid]);

  if (!pilot) {
    return (
      <View style={{ flex: 1, backgroundColor: '#FAFAFB', paddingTop: insets.top + 20, paddingHorizontal: 22 }}>
        <Text style={{ fontSize: 18, fontWeight: '900' }}>SMB uniform templates</Text>
        <Text style={{ marginTop: 8, color: '#6B7280' }}>
          Unlock “Order templates (SMB)” inside Admin › Pilot roadmap to simulate bulk SKU intake.
        </Text>
        <PressableScale onPress={() => dismissOrFallback(FALLBACK_PROFILE)}>
          <Text style={{ marginTop: 16, color: colors.primary, fontWeight: '800' }}>Back</Text>
        </PressableScale>
      </View>
    );
  }

  const onDryRunImport = () => {
    void hapticSuccess();
    showToast({
      kind: 'success',
      title: 'Draft queued',
      message: `${preview.length} SKU lines staged for dispatcher review`,
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#FAFAFB' }}>
      <LinearGradient
        colors={[colors.gradientFrom, colors.gradientTo]}
        style={{
          paddingTop: insets.top + 14,
          paddingHorizontal: 22,
          paddingBottom: 24,
          borderBottomLeftRadius: 32,
          borderBottomRightRadius: 32,
        }}
      >
        <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '800' }}>B2B TEMPLATES</Text>
        <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', marginTop: 6 }}>Uniform programs</Text>
        <Text style={{ color: 'rgba(255,255,255,0.85)', marginTop: 10, fontSize: 13, lineHeight: 18 }}>
          Paste CSV-style SKUs · ops maps them to catalogue SKUs · generates PO-backed invoice drafts.
        </Text>
      </LinearGradient>

      <ScrollView contentContainerStyle={{ padding: 22, gap: 16, paddingBottom: 140 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            backgroundColor: '#fff',
            padding: 16,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: 'rgba(0,0,0,0.05)',
          }}
        >
          <Buildings size={22} weight="fill" color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 11, fontWeight: '800', color: '#9CA3AF' }}>CORP ACCOUNT</Text>
            <TextInput value={org} onChangeText={setOrg} style={{ marginTop: 4, fontWeight: '900', fontSize: 16, color: '#1D1D1F' }} />
          </View>
        </View>

        <View style={{ backgroundColor: '#fff', borderRadius: 22, padding: 16, borderWidth: 1, borderColor: 'rgba(0,0,0,0.05)' }}>
          <Text style={{ fontWeight: '900', color: '#1D1D1F' }}>Bulk SKU paste</Text>
          <Text style={{ marginTop: 6, color: '#6B7280', fontSize: 12 }}>Each line: sku,count (comma or tab)</Text>
          <TextInput
            multiline
            value={grid}
            onChangeText={setGrid}
            style={{
              marginTop: 12,
              minHeight: 160,
              textAlignVertical: 'top',
              fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
              fontSize: 13,
              color: '#111827',
            }}
          />
        </View>

        <PressableScale
          onPress={() => {
            void hapticLight();
            onDryRunImport();
          }}
          scaleTo={0.98}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            backgroundColor: colors.primary,
            paddingVertical: 14,
            borderRadius: 18,
          }}
        >
          <FileArrowUp size={18} weight="bold" color="#fff" />
          <Text style={{ color: '#fff', fontWeight: '900', fontSize: 15 }}>
            Simulate import ({preview.length} lines)
          </Text>
        </PressableScale>
      </ScrollView>
    </View>
  );
}
