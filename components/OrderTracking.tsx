import React from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { Card } from '@/components/ui/Card';
import { useTheme } from '@/context/ThemeContext';
import { useIsRTL } from '@/hooks/useIsRTL';

export type DriverCoordinates = {
  latitude: number;
  longitude: number;
};

export type OrderTrackingProps = {
  driverLocation?: DriverCoordinates | null;
  etaMinutes?: number | null;
  orderRef?: string;
};

export function OrderTracking({ driverLocation, etaMinutes, orderRef }: OrderTrackingProps) {
  const { t } = useTranslation();
  const isRTL = useIsRTL();
  const { colors, radius } = useTheme();
  const hasLive = driverLocation != null;

  return (
    <Card radius={radius.xxl} style={{ padding: 14, marginTop: 12 }}>
      <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
        <View
          style={{
            width: 42,
            height: 42,
            borderRadius: 18,
            backgroundColor: hasLive ? colors.primary : colors.backgroundTertiary,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name={hasLive ? 'navigate-outline' : 'time-outline'} size={18} color={hasLive ? '#fff' : colors.textPrimary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: '900', textAlign: isRTL ? 'right' : 'left' }}>
            {t('tracking.title', { defaultValue: 'Live tracking' })}
          </Text>
          {orderRef ? (
            <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2, textAlign: isRTL ? 'right' : 'left' }}>
              {orderRef}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={{ height: 12 }} />
      {!hasLive ? (
        <Text style={{ color: colors.textSecondary, fontSize: 12, lineHeight: 16, textAlign: isRTL ? 'right' : 'left' }}>
          {t('tracking.waitingGps', { defaultValue: 'Waiting for driver GPS…' })}
        </Text>
      ) : (
        <View style={{ gap: 6 }}>
          <Text style={{ color: colors.textSecondary, fontSize: 12, textAlign: isRTL ? 'right' : 'left' }}>
            {t('tracking.liveCoords', {
              lat: driverLocation.latitude.toFixed(5),
              lng: driverLocation.longitude.toFixed(5),
            })}
          </Text>
          {etaMinutes != null ? (
            <Text style={{ color: colors.primary, fontSize: 14, fontWeight: '900', textAlign: isRTL ? 'right' : 'left' }}>
              {t('tracking.etaMinutes', { minutes: etaMinutes })}
            </Text>
          ) : null}
          <Text style={{ color: colors.textTertiary, fontSize: 11, textAlign: isRTL ? 'right' : 'left' }}>
            {t('tracking.tapOpenMapHint', { defaultValue: 'Tap “Open map” to view the live route.' })}
          </Text>
        </View>
      )}
    </Card>
  );
}
