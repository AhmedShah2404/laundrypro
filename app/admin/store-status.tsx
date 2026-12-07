import React, { useState } from 'react';
import { Pressable, Text, View, ScrollView, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { router } from 'expo-router';

import { Card } from '@/components/ui/Card';
import { SafeContainer } from '@/components/layout/SafeContainer';
import { Button } from '@/components/ui/Button';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useConfig } from '@/context/ConfigContext';
import { useIsRTL } from '@/hooks/useIsRTL';
import { hapticLight } from '@/lib/haptics';
import { dismissOrFallback, FALLBACK_ADMIN } from '@/lib/navigation';
import { useTheme } from '@/context/ThemeContext';
import type { StoreStatus } from '@/types/appConfig';

const STATUSES: StoreStatus[] = ['open', 'closed', 'maintenance'];

export default function AdminStoreStatusScreen() {
  const { t } = useTranslation();
  const isRTL = useIsRTL();
  const { colors, radius } = useTheme();
  const { config, updateConfig } = useConfig();

  const [status, setStatus] = useState<StoreStatus>(config.storeStatus);
  const [closureEn, setClosureEn] = useState(config.closureMessageEn);
  const [closureAr, setClosureAr] = useState(config.closureMessageAr);
  const [maintEn, setMaintEn] = useState(config.maintenanceMessageEn);
  const [maintAr, setMaintAr] = useState(config.maintenanceMessageAr);

  const labelFor = (s: StoreStatus) => {
    if (s === 'open') return t('admin.storeOpen');
    if (s === 'closed') return t('admin.storeClosed');
    return t('admin.storeMaintenance');
  };

  const onSave = () => {
    updateConfig({
      storeStatus: status,
      closureMessageEn: closureEn,
      closureMessageAr: closureAr,
      maintenanceMessageEn: maintEn,
      maintenanceMessageAr: maintAr,
    });
  };

  const multiline = (value: string, onChange: (v: string) => void) => (
    <TextInput
      value={value}
      onChangeText={onChange}
      multiline
      placeholderTextColor={colors.textTertiary}
      style={{
        minHeight: 84,
        textAlignVertical: 'top',
        marginTop: 6,
        borderRadius: radius.md,
        paddingHorizontal: 14,
        paddingVertical: 12,
        fontSize: 15,
        color: colors.textPrimary,
        backgroundColor: colors.backgroundTertiary,
        borderWidth: 1,
        borderColor: colors.borderLight,
        textAlign: isRTL ? 'right' : 'left',
      }}
    />
  );

  return (
    <SafeContainer>
      <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>
        <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
          <Pressable
            onPress={() => {
              void hapticLight();
              dismissOrFallback(FALLBACK_ADMIN);
            }}
            style={({ pressed }) => [
              {
                width: 42,
                height: 42,
                borderRadius: 18,
                backgroundColor: colors.primaryGhost,
                alignItems: 'center',
                justifyContent: 'center',
                transform: [{ scale: pressed ? 0.97 : 1 }],
              },
            ]}
          >
            <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={18} color={colors.textPrimary} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.textPrimary, fontSize: 18, fontWeight: '900', textAlign: isRTL ? 'right' : 'left' }}>
              {t('admin.menuStore')}
            </Text>
            <Text style={{ color: colors.textSecondary, marginTop: 2, fontSize: 12, textAlign: isRTL ? 'right' : 'left' }}>
              {t('admin.storeHint')}
            </Text>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 30 }} showsVerticalScrollIndicator={false}>
        <SectionHeader title={t('admin.storeStatus')} subtitle={t('admin.storeStatusHint', { defaultValue: 'Control whether customers can place new orders.' })} />
        <View style={{ paddingHorizontal: 20 }}>
          <Card radius={radius.xxl} style={{ padding: 8 }}>
            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 8 }}>
              {STATUSES.map((s) => {
                const active = status === s;
                return (
                  <Pressable
                    key={s}
                    onPress={() => {
                      void hapticLight();
                      setStatus(s);
                    }}
                    style={({ pressed }) => [
                      {
                        flex: 1,
                        paddingVertical: 12,
                        borderRadius: 18,
                        backgroundColor: active ? colors.primary : colors.primaryGhost,
                        transform: [{ scale: pressed ? 0.98 : 1 }],
                        alignItems: 'center',
                        justifyContent: 'center',
                      },
                    ]}
                  >
                    <Text style={{ color: active ? '#fff' : colors.textPrimary, fontSize: 12, fontWeight: '900' }}>
                      {labelFor(s)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Card>
        </View>

        <SectionHeader title={t('admin.closureMessages')} subtitle={t('admin.closureMessagesHint', { defaultValue: 'Shown when the store is closed.' })} />
        <View style={{ paddingHorizontal: 20, gap: 12 }}>
          <View>
            <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '600' }}>{t('admin.closureEn')}</Text>
            {multiline(closureEn, setClosureEn)}
          </View>
          <View>
            <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '600' }}>{t('admin.closureAr')}</Text>
            {multiline(closureAr, setClosureAr)}
          </View>
        </View>

        <SectionHeader title={t('admin.maintenanceMessages')} subtitle={t('admin.maintenanceMessagesHint', { defaultValue: 'Shown during maintenance windows.' })} />
        <View style={{ paddingHorizontal: 20, gap: 12 }}>
          <View>
            <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '600' }}>{t('admin.maintenanceEn')}</Text>
            {multiline(maintEn, setMaintEn)}
          </View>
          <View>
            <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '600' }}>{t('admin.maintenanceAr')}</Text>
            {multiline(maintAr, setMaintAr)}
          </View>
        </View>

        <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 30 }}>
          <Button
            label={t('admin.saveConfig')}
            onPress={() => {
              void hapticLight();
              onSave();
            }}
            left={<Ionicons name="save-outline" size={20} color="#fff" />}
          />
        </View>
      </ScrollView>
    </SafeContainer>
  );
}
