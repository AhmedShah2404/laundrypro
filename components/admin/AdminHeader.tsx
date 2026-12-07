import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useIsRTL } from '@/hooks/useIsRTL';
import { ADM } from '@/constants/adminTheme';

type Props = {
  title: string;
  subtitle?: string;
  showLogout?: boolean;
  onBack: () => void;
  onLogout?: () => void;
  backLabel?: string;
};

export function AdminHeader({
  title,
  subtitle,
  showLogout = false,
  onBack,
  onLogout,
}: Props) {
  const isRTL = useIsRTL();

  return (
    <View
      style={[
        styles.bar,
        { flexDirection: isRTL ? 'row-reverse' : 'row' },
      ]}
    >
      <Pressable
        onPress={onBack}
        style={[styles.btn, { backgroundColor: ADM.card }]}
        accessibilityRole="button"
      >
        <Ionicons
          name={isRTL ? 'chevron-forward' : 'chevron-back'}
          size={22}
          color={ADM.text}
        />
      </Pressable>
      <View style={styles.titleWrap}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {showLogout && onLogout ? (
        <Pressable
          onPress={onLogout}
          style={[styles.btn, { backgroundColor: `${ADM.accent}33` }]}
        >
          <Ionicons name="log-out-outline" size={20} color={ADM.accent} />
        </Pressable>
      ) : (
        <View style={styles.placeholder} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: ADM.border,
  },
  btn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholder: { width: 40, height: 40 },
  titleWrap: { flex: 1, marginHorizontal: 8 },
  title: {
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
    color: ADM.text,
  },
  subtitle: {
    marginTop: 2,
    fontSize: 11,
    textAlign: 'center',
    color: ADM.muted,
  },
});
