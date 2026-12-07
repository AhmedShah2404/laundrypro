import React, { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { useOrdersState, useShoppingActions } from '@/context/ShoppingContext';
import { useTheme } from '@/context/ThemeContext';
import { useIsRTL } from '@/hooks/useIsRTL';
import { hapticLight } from '@/lib/haptics';
import { useToast } from '@/context/ToastContext';

export function QuickReorderStickers() {
  const { t } = useTranslation();
  const { colors, radius, typography } = useTheme();
  const isRTL = useIsRTL();
  const { orders } = useOrdersState();
  const { addToCart } = useShoppingActions();
  const { showToast } = useToast();

  const lastOrders = useMemo(() => [...orders].sort((a, b) => b.createdAt - a.createdAt).slice(0, 3), [orders]);

  if (lastOrders.length === 0) return null;

  return (
    <View>
      <View style={{ paddingHorizontal: 20, marginBottom: 8 }}>
        <Text style={[typography.title2, { color: colors.textPrimary, textAlign: isRTL ? 'right' : 'left' }]}>
          {t('home.quickReorderTitle')}
        </Text>
        <Text style={[typography.subhead, { color: colors.textSecondary, marginTop: 4, textAlign: isRTL ? 'right' : 'left' }]}>
          {t('home.quickReorderHint', { defaultValue: 'Your last orders — tap to refill your basket.' })}
        </Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingBottom: 6,
          gap: 10,
          flexDirection: isRTL ? 'row-reverse' : 'row',
        }}
      >
        {lastOrders.map((o) => {
          const label = `${t('orders.orderLabel')} #${o.id.slice(-6).toUpperCase()}`;
          const pieces = o.lines.reduce((s, l) => s + l.quantity, 0);
          return (
            <Pressable
              key={o.id}
              onPress={() => {
                void hapticLight();
                for (const line of o.lines) {
                  addToCart({
                    serviceId: line.serviceId,
                    garmentKey: line.garmentKey,
                    titleKey: line.titleKey,
                    titleText: line.titleText,
                    subtitleKey: line.subtitleKey,
                    subtitleText: line.subtitleText,
                    unitPrice: line.unitPrice,
                    quantity: line.quantity,
                  });
                }
                showToast({
                  kind: 'success',
                  title: t('store.addedToBasketTitle', { defaultValue: 'Added to basket' }) as unknown as string,
                  message: label as unknown as string,
                });
              }}
              style={({ pressed }) => [
                {
                  width: 240,
                  borderRadius: radius.xxl,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.backgroundSecondary,
                  padding: 14,
                  transform: [{ scale: pressed ? 0.985 : 1 }],
                },
              ]}
            >
              <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: '900', textAlign: isRTL ? 'right' : 'left' }} numberOfLines={1}>
                    {label}
                  </Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 4, textAlign: isRTL ? 'right' : 'left' }} numberOfLines={1}>
                    {pieces} {t('home.basketItems')}
                  </Text>
                </View>
                <View style={{ width: 36, height: 36, borderRadius: 14, backgroundColor: colors.backgroundTertiary, alignItems: 'center', justifyContent: 'center' }}>
                  <Feather name="repeat" size={16} color={colors.primary} />
                </View>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

