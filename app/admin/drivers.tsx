import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';

import { useDriverAuth } from '@/context/DriverAuthContext';
import { hapticLight, hapticSuccess } from '@/lib/haptics';
import { dismissOrFallback, FALLBACK_ADMIN } from '@/lib/navigation';
import { useToast } from '@/context/ToastContext';
import { Card } from '@/components/ui/Card';
import { SafeContainer } from '@/components/layout/SafeContainer';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useIsRTL } from '@/hooks/useIsRTL';
import { useTheme } from '@/context/ThemeContext';

export default function AdminDriversScreen() {
  const { t } = useTranslation();
  const isRTL = useIsRTL();
  const { colors, radius } = useTheme();
  const { showToast } = useToast();
  const {
    pendingDrivers,
    approvedDrivers,
    approveDriver,
    rejectDriver,
    createDriverAccess,
  } = useDriverAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const stats = useMemo(
    () => ({
      pending: pendingDrivers.length,
      approved: approvedDrivers.length,
    }),
    [pendingDrivers.length, approvedDrivers.length],
  );

  const onCreate = async () => {
    if (!name.trim() || !email.trim() || password.trim().length < 6) {
      showToast({
        kind: 'error',
        title: t('admin.driverCreateInvalidTitle') as unknown as string,
        message: t('admin.driverCreateInvalidBody') as unknown as string,
      });
      return;
    }
    const res = await createDriverAccess({ name, email, password });
    if (!res.ok) {
      showToast({
        kind: 'error',
        title: t('driver.existsTitle') as unknown as string,
        message: t('driver.existsBody') as unknown as string,
      });
      return;
    }
    setName('');
    setEmail('');
    setPassword('');
    await hapticSuccess();
    showToast({
      kind: 'success',
      title: t('admin.savedTitle') as unknown as string,
      message: t('admin.savedMessage') as unknown as string,
    });
  };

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
              {t('admin.menuDrivers')}
            </Text>
            <Text style={{ color: colors.textSecondary, marginTop: 2, fontSize: 12, textAlign: isRTL ? 'right' : 'left' }}>
              {t('admin.driverHint', { defaultValue: 'Approve drivers and manage access.' })}
            </Text>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 30 }} showsVerticalScrollIndicator={false}>
        <SectionHeader title={t('admin.driverOverview', { defaultValue: 'Overview' })} subtitle={t('admin.driverOverviewHint', { defaultValue: 'Pending approvals and active drivers.' })} />
        <View style={{ paddingHorizontal: 20 }}>
          <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 10 }}>
            <Card radius={radius.xxl} style={{ flex: 1, padding: 14, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: colors.textPrimary, fontSize: 22, fontWeight: '900' }}>{stats.pending}</Text>
              <Text style={{ color: colors.textSecondary, fontSize: 11, marginTop: 4 }}>{t('admin.driverPending')}</Text>
            </Card>
            <Card radius={radius.xxl} style={{ flex: 1, padding: 14, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: colors.textPrimary, fontSize: 22, fontWeight: '900' }}>{stats.approved}</Text>
              <Text style={{ color: colors.textSecondary, fontSize: 11, marginTop: 4 }}>{t('admin.driverApproved')}</Text>
            </Card>
          </View>
        </View>

        <SectionHeader title={t('admin.driverPending')} subtitle={t('admin.pendingHint', { defaultValue: 'Approve or reject new driver sign-ups.' })} />
        <View style={{ paddingHorizontal: 20, gap: 10 }}>
          {pendingDrivers.length === 0 ? (
            <Card radius={radius.xxl} style={{ padding: 14 }}>
              <Text style={{ color: colors.textSecondary, fontSize: 12, textAlign: isRTL ? 'right' : 'left' }}>
                {t('admin.noPendingDrivers')}
              </Text>
            </Card>
          ) : (
            pendingDrivers.map((d) => (
              <Card key={d.email} radius={radius.xxl} style={{ padding: 14 }}>
                <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: '900', textAlign: isRTL ? 'right' : 'left' }}>
                  {d.name}
                </Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 3, textAlign: isRTL ? 'right' : 'left' }}>
                  {d.email}
                </Text>
                <View style={{ height: 10 }} />
                <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Button
                      label={t('admin.approve')}
                      onPress={() => {
                        void hapticSuccess();
                        approveDriver(d.email);
                        showToast({
                          kind: 'success',
                          title: t('admin.approve') as unknown as string,
                          message: d.email as unknown as string,
                        });
                      }}
                      left={<Ionicons name="checkmark-outline" size={20} color="#fff" />}
                      style={{ height: 48 }}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button
                      variant="secondary"
                      label={t('admin.reject')}
                      onPress={() => {
                        void hapticLight();
                        rejectDriver(d.email);
                        showToast({
                          kind: 'info',
                          title: t('admin.reject') as unknown as string,
                          message: d.email as unknown as string,
                        });
                      }}
                      left={<Ionicons name="close-outline" size={20} color={colors.textPrimary} />}
                      style={{ height: 48 }}
                    />
                  </View>
                </View>
              </Card>
            ))
          )}
        </View>

        <SectionHeader title={t('admin.createDriver')} subtitle={t('admin.createDriverGuide')} />
        <View style={{ paddingHorizontal: 20 }}>
          <Card radius={radius.xxl} style={{ padding: 14 }}>
            <Input label={t('auth.fullName')} value={name} onChangeText={setName} />
            <View style={{ height: 8 }} />
            <Input label={t('auth.email')} value={email} onChangeText={setEmail} autoCapitalize="none" />
            <View style={{ height: 8 }} />
            <Input label={t('auth.password')} value={password} onChangeText={setPassword} secureTextEntry />
            <View style={{ height: 12 }} />
            <Button
              label={t('admin.createAndApprove')}
              onPress={() => {
                void hapticLight();
                void onCreate();
              }}
              left={<Ionicons name="person-add-outline" size={20} color="#fff" />}
            />
          </Card>
        </View>

        <SectionHeader title={t('admin.driverApproved')} subtitle={t('admin.approvedHint', { defaultValue: 'These drivers can sign in.' })} />
        <View style={{ paddingHorizontal: 20, gap: 10 }}>
          {approvedDrivers.length === 0 ? (
            <Card radius={radius.xxl} style={{ padding: 14 }}>
              <Text style={{ color: colors.textSecondary, fontSize: 12, textAlign: isRTL ? 'right' : 'left' }}>
                {t('admin.noApprovedDrivers')}
              </Text>
            </Card>
          ) : (
            approvedDrivers.map((d) => (
              <Card key={d.email} radius={radius.xxl} style={{ padding: 14 }}>
                <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: '900', textAlign: isRTL ? 'right' : 'left' }}>
                  {d.name}
                </Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 3, textAlign: isRTL ? 'right' : 'left' }}>
                  {d.email}
                </Text>
              </Card>
            ))
          )}
        </View>
      </ScrollView>
    </SafeContainer>
  );
}
