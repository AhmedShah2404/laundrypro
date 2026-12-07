import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Pressable,
  Alert,
  Image,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Switch,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useTranslation } from 'react-i18next';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useConfig } from '@/context/ConfigContext';
import { useIsRTL } from '@/hooks/useIsRTL';
import type { PosterConfig } from '@/types/appConfig';
import { SafeContainer } from '@/components/layout/SafeContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/context/ToastContext';
import { hapticLight } from '@/lib/haptics';
import { dismissOrFallback, FALLBACK_ADMIN } from '@/lib/navigation';
import { GlassSurface } from '@/components/ui/GlassSurface';
import { useTheme } from '@/context/ThemeContext';

function newPosterId(): string {
  return `poster-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function AdminPostersScreen() {
  const { t } = useTranslation();
  const { config, replacePosters } = useConfig();
  const isRTL = useIsRTL();
  const ta: 'left' | 'right' = isRTL ? 'right' : 'left';
  const { showToast } = useToast();
  const { colors, radius } = useTheme();

  const posters = [...config.posters].sort((a, b) => a.sortOrder - b.sortOrder);
  const [editing, setEditing] = useState<PosterConfig | null>(null);

  const persist = (next: PosterConfig[]) => {
    replacePosters(next);
  };

  const addPoster = () => {
    const p: PosterConfig = {
      id: newPosterId(),
      titleEn: 'New offer',
      titleAr: 'عرض جديد',
      subtitleEn: 'Subtitle',
      subtitleAr: 'وصف',
      variant: 'primary',
      icon: 'pricetag-outline',
      imageUri: null,
      enabled: true,
      sortOrder: posters.length,
    };
    persist([...config.posters, p]);
    setEditing(p);
  };

  const remove = (id: string) => {
    Alert.alert(t('admin.deletePosterTitle'), t('admin.deletePosterBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.confirm'),
        style: 'destructive',
        onPress: () => persist(config.posters.filter((p) => p.id !== id)),
      },
    ]);
  };

  const move = (id: string, dir: -1 | 1) => {
    const sorted = [...posters];
    const i = sorted.findIndex((p) => p.id === id);
    if (i < 0) return;
    const j = i + dir;
    if (j < 0 || j >= sorted.length) return;
    [sorted[i], sorted[j]] = [sorted[j], sorted[i]];
    const reordered = sorted.map((p, idx) => ({ ...p, sortOrder: idx }));
    persist(reordered);
  };

  const pickImage = async (id: string) => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showToast({
        kind: 'error',
        title: t('common.error') as unknown as string,
        message: t('admin.photoPermission') as unknown as string,
      });
      return;
    }
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.65,
    });
    if (r.canceled || !r.assets[0]) return;
    const uri = r.assets[0].uri;
    persist(
      config.posters.map((p) =>
        p.id === id ? { ...p, imageUri: uri } : p,
      ),
    );
    setEditing((e) => (e && e.id === id ? { ...e, imageUri: uri } : e));
  };

  const saveEdit = () => {
    if (!editing) return;
    persist(
      config.posters.map((p) => (p.id === editing.id ? editing : p)),
    );
    setEditing(null);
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
            <Text style={{ color: colors.textPrimary, fontSize: 18, fontWeight: '900', textAlign: ta }}>
              {t('admin.menuPosters')}
            </Text>
            <Text style={{ color: colors.textSecondary, marginTop: 2, fontSize: 12, textAlign: ta }}>
              {t('admin.postersHint')}
            </Text>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 30 }} showsVerticalScrollIndicator={false}>
        <View style={{ paddingHorizontal: 20 }}>
          <Button
            label={t('admin.addPoster')}
            onPress={() => {
              void hapticLight();
              addPoster();
            }}
            left={<Ionicons name="add-outline" size={20} color="#fff" />}
          />
        </View>

        <SectionHeader title={t('admin.menuPosters')} subtitle={t('admin.postersHint')} />
          <View style={{ paddingHorizontal: 20, gap: 10 }}>
            {posters.map((p) => (
              <Card key={p.id} radius={radius.xxl} style={{ padding: 14 }}>
                <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 12 }}>
                  {p.imageUri ? (
                    <Image source={{ uri: p.imageUri }} style={styles.thumb} />
                  ) : (
                    <View style={[styles.thumb, { backgroundColor: 'rgba(17,24,39,0.06)', justifyContent: 'center', alignItems: 'center' }]}>
                      <Ionicons name={(p.icon as any) ?? 'pricetag-outline'} size={18} color={colors.textPrimary} />
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: '900', textAlign: ta }} numberOfLines={2}>
                      {p.titleEn} / {p.titleAr}
                    </Text>
                    <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 4, textAlign: ta }}>
                      {p.enabled ? t('admin.posterOn') : t('admin.posterOff')}
                    </Text>
                  </View>
                  <Switch
                    value={p.enabled}
                    onValueChange={(v) => {
                      void hapticLight();
                      persist(config.posters.map((x) => (x.id === p.id ? { ...x, enabled: v } : x)));
                    }}
                    trackColor={{ false: 'rgba(17,24,39,0.12)', true: colors.primary }}
                    thumbColor="#fff"
                  />
                </View>

                <View style={{ height: 10 }} />
                <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 10, flexWrap: 'wrap' }}>
                  <Button
                    variant="secondary"
                    label={t('admin.edit')}
                    onPress={() => {
                      void hapticLight();
                      setEditing(p);
                    }}
                    left={<Ionicons name="create-outline" size={20} color={colors.textPrimary} />}
                    style={{ flex: 1, minWidth: 140, height: 48 }}
                  />
                  <Button
                    variant="secondary"
                    label={t('admin.pickImage')}
                    onPress={() => {
                      void hapticLight();
                      void pickImage(p.id);
                    }}
                    left={<Ionicons name="image-outline" size={20} color={colors.textPrimary} />}
                    style={{ flex: 1, minWidth: 140, height: 48 }}
                  />
                  <Button
                    variant="secondary"
                    label="↑"
                    onPress={() => {
                      void hapticLight();
                      move(p.id, -1);
                    }}
                    left={<Ionicons name="arrow-up-outline" size={20} color={colors.textPrimary} />}
                    style={{ minWidth: 90, height: 48 }}
                  />
                  <Button
                    variant="secondary"
                    label="↓"
                    onPress={() => {
                      void hapticLight();
                      move(p.id, 1);
                    }}
                    left={<Ionicons name="arrow-down-outline" size={20} color={colors.textPrimary} />}
                    style={{ minWidth: 90, height: 48 }}
                  />
                  <Button
                    variant="secondary"
                    label={t('admin.delete')}
                    onPress={() => {
                      void hapticLight();
                      remove(p.id);
                    }}
                    left={<Ionicons name="trash-outline" size={20} color={colors.textPrimary} />}
                    style={{ flex: 1, minWidth: 140, height: 48 }}
                  />
                </View>
              </Card>
            ))}
          </View>
      </ScrollView>

      <Modal visible={editing != null} animationType="slide" transparent onRequestClose={() => setEditing(null)}>
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.modalBox}
          >
            {editing ? (
              <ScrollView keyboardShouldPersistTaps="handled">
                <GlassSurface intensity={85} tint="light" style={[styles.glassInner, { borderColor: colors.border }]}>
                  <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>{t('admin.editPoster')}</Text>
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>titleEn</Text>
                <TextInput
                  value={editing.titleEn}
                  onChangeText={(v) => setEditing({ ...editing, titleEn: v })}
                  style={[styles.input, { borderColor: colors.border, color: colors.textPrimary }]}
                  placeholderTextColor={colors.textTertiary}
                />
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>titleAr</Text>
                <TextInput
                  value={editing.titleAr}
                  onChangeText={(v) => setEditing({ ...editing, titleAr: v })}
                  style={[styles.input, { borderColor: colors.border, color: colors.textPrimary, textAlign: 'right' }]}
                  placeholderTextColor={colors.textTertiary}
                />
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>subtitleEn (use {'{{threshold}}'} for free delivery)</Text>
                <TextInput
                  value={editing.subtitleEn ?? ''}
                  onChangeText={(v) => setEditing({ ...editing, subtitleEn: v })}
                  style={[styles.input, { borderColor: colors.border, color: colors.textPrimary }]}
                  placeholderTextColor={colors.textTertiary}
                />
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>subtitleAr</Text>
                <TextInput
                  value={editing.subtitleAr ?? ''}
                  onChangeText={(v) => setEditing({ ...editing, subtitleAr: v })}
                  style={[styles.input, { borderColor: colors.border, color: colors.textPrimary, textAlign: 'right' }]}
                  placeholderTextColor={colors.textTertiary}
                />
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Ionicons name (if no image)</Text>
                <TextInput
                  value={editing.icon ?? ''}
                  onChangeText={(v) => setEditing({ ...editing, icon: v })}
                  style={[styles.input, { borderColor: colors.border, color: colors.textPrimary }]}
                  placeholder="pricetag-outline"
                  placeholderTextColor={colors.textTertiary}
                />
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>variant</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {(['primary', 'accent'] as const).map((v) => (
                    <Pressable
                      key={v}
                      onPress={() => setEditing({ ...editing, variant: v })}
                      style={[
                        styles.chip,
                        { borderColor: colors.border },
                        editing.variant === v && { borderColor: colors.primary, backgroundColor: 'rgba(36,4,84,0.10)' },
                      ]}
                    >
                      <Text style={{ color: colors.textPrimary, fontWeight: '800' }}>{v}</Text>
                    </Pressable>
                  ))}
                </View>
                <Pressable
                  style={[styles.pickBtn, { borderColor: colors.border }]}
                  onPress={() => {
                    void hapticLight();
                    void pickImage(editing.id);
                  }}
                >
                  <Text style={{ color: colors.textPrimary, fontWeight: '800' }}>{t('admin.pickImage')}</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    void hapticLight();
                    setEditing({ ...editing, imageUri: null });
                  }}
                  style={{ marginTop: 8 }}
                >
                  <Text style={{ color: colors.error, fontWeight: '800' }}>{t('admin.clearImage')}</Text>
                </Pressable>
                <View style={[styles.rowSwitch, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <Text style={{ color: colors.textPrimary, fontWeight: '800' }}>{t('admin.posterEnabled')}</Text>
                  <Switch
                    value={editing.enabled}
                    onValueChange={(v) => setEditing({ ...editing, enabled: v })}
                    trackColor={{ false: 'rgba(17,24,39,0.12)', true: colors.primary }}
                    thumbColor="#fff"
                  />
                </View>
                <View style={{ height: 14 }} />
                <Button
                  label={t('common.save')}
                  onPress={() => {
                    void hapticLight();
                    saveEdit();
                  }}
                  left={<Ionicons name="save-outline" size={20} color="#fff" />}
                />
                <View style={{ height: 10 }} />
                <Button
                  variant="secondary"
                  label={t('common.cancel')}
                  onPress={() => {
                    void hapticLight();
                    setEditing(null);
                  }}
                  left={<Ionicons name="close-outline" size={20} color={colors.textPrimary} />}
                />
                </GlassSurface>
              </ScrollView>
            ) : null}
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </SafeContainer>
  );
}

const styles = StyleSheet.create({
  thumb: { width: 56, height: 56, borderRadius: 12 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalBox: { maxHeight: '92%', padding: 12 },
  glassInner: { borderRadius: 22, padding: 14, borderWidth: 1 },
  modalTitle: { fontSize: 18, fontWeight: '900', marginBottom: 12 },
  fieldLabel: { fontSize: 11, marginTop: 10, marginBottom: 4, fontWeight: '800' },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    backgroundColor: 'rgba(17,24,39,0.035)',
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    backgroundColor: 'rgba(17,24,39,0.035)',
  },
  pickBtn: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    backgroundColor: 'rgba(17,24,39,0.035)',
  },
  rowSwitch: { marginTop: 16, justifyContent: 'space-between', alignItems: 'center' },
});
