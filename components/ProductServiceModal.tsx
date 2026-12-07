import React, { useMemo, useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  ScrollView,
  Platform,
  Alert,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '@/context/ThemeContext';
import { useConfig, isStoreAcceptingOrders } from '@/context/ConfigContext';
import type { Garment, ServiceKind } from '@/constants/catalog';
import { serviceLineId } from '@/constants/catalog';
import {
  priceForGarmentService,
  subtitleKeyForService,
} from '@/lib/pricing';
import { useShopping } from '@/context/ShoppingContext';
import { useIsRTL } from '@/hooks/useIsRTL';
import { hapticLight } from '@/lib/haptics';
import { useToast } from '@/context/ToastContext';
import { Button } from '@/components/ui/Button';

const SERVICE_ORDER: ServiceKind[] = ['wf', 'wi', 'dc'];

type Props = {
  visible: boolean;
  garment: Garment | null;
  onClose: () => void;
};

export function ProductServiceModal({ visible, garment, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { config } = useConfig();
  const canOrder = isStoreAcceptingOrders(config);
  const { addToCart } = useShopping();
  const isRTL = useIsRTL();
  const { showToast } = useToast();

  const [kind, setKind] = useState<ServiceKind>('wf');
  const [qty, setQty] = useState(1);

  useEffect(() => {
    if (visible && garment) {
      setKind('wf');
      setQty(1);
    }
  }, [visible, garment?.garmentKey]);

  const prices = useMemo(() => {
    if (!garment) return null;
    const g = garment.garmentKey;
    return {
      wf: priceForGarmentService(config, g, 'wf'),
      wi: priceForGarmentService(config, g, 'wi'),
      dc: priceForGarmentService(config, g, 'dc'),
    };
  }, [garment, config]);

  const selectedPrice = garment && prices
    ? priceForGarmentService(config, garment.garmentKey, kind)
    : 0;

  const onAddToBasket = () => {
    if (!garment || !prices) return;
    if (!canOrder) {
      const ar = i18n.language?.startsWith('ar');
      const msg =
        config.storeStatus === 'maintenance'
          ? ar
            ? config.maintenanceMessageAr
            : config.maintenanceMessageEn
          : ar
            ? config.closureMessageAr
            : config.closureMessageEn;
      Alert.alert(t('store.orderingPaused'), msg, [{ text: t('common.confirm') }]);
      return;
    }
    const sid = serviceLineId(kind, garment.garmentKey);
    void hapticLight();
    addToCart({
      serviceId: sid,
      garmentKey: garment.garmentKey,
      titleKey: garment.titleKey,
      subtitleKey: subtitleKeyForService(kind),
      unitPrice: selectedPrice,
      quantity: qty,
    });
    showToast({
      kind: 'success',
      title: t('store.addedToBasketTitle', { defaultValue: 'Added to basket' }) as unknown as string,
      message: t('store.itemsInCart', { count: qty }) as unknown as string,
    });
    onClose();
  };

  if (!garment) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { backgroundColor: colors.background }]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={[styles.grabber, { backgroundColor: 'rgba(17,24,39,0.18)' }]} />

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <Text
              style={[
                styles.sheetTitle,
                { color: colors.textPrimary, textAlign: isRTL ? 'right' : 'left' },
              ]}
            >
              {t(garment.titleKey)}
            </Text>
            <Text
              style={[
                styles.sheetHint,
                { color: colors.textSecondary, textAlign: isRTL ? 'right' : 'left' },
              ]}
            >
              {t('product.chooseService')}
            </Text>

            <View style={styles.options}>
              {SERVICE_ORDER.map((k) => {
                const active = kind === k;
                const p =
                  k === 'wf' ? prices!.wf : k === 'wi' ? prices!.wi : prices!.dc;
                const labelKey =
                  k === 'wf'
                    ? 'catalog.serviceWashFold'
                    : k === 'wi'
                      ? 'catalog.serviceWashIron'
                      : 'catalog.serviceDryClean';
                const descKey =
                  k === 'wf'
                    ? 'product.descWashFold'
                    : k === 'wi'
                      ? 'product.descWashIron'
                      : 'product.descDryClean';

                return (
                  <Pressable
                    key={k}
                    onPress={() => setKind(k)}
                    style={({ pressed }) => [
                      styles.optionRow,
                      {
                        borderColor: active ? colors.primary : colors.border,
                        backgroundColor: active ? colors.backgroundTertiary : 'rgba(17,24,39,0.028)',
                        flexDirection: isRTL ? 'row-reverse' : 'row',
                        transform: [{ scale: pressed ? 0.992 : 1 }],
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.radio,
                        {
                          borderColor: active ? colors.primary : colors.textTertiary,
                          backgroundColor: active ? colors.primary : 'transparent',
                        },
                      ]}
                    >
                      {active ? (
                        <Ionicons name="checkmark" size={14} color="#fff" />
                      ) : null}
                    </View>
                    <View style={styles.optionText}>
                      <Text
                        style={[
                          styles.optionTitle,
                          { color: colors.textPrimary, textAlign: isRTL ? 'right' : 'left' },
                        ]}
                      >
                        {t(labelKey)}
                      </Text>
                      <Text
                        style={[
                          styles.optionDesc,
                          { color: colors.textSecondary, textAlign: isRTL ? 'right' : 'left' },
                        ]}
                      >
                        {t(descKey)}
                      </Text>
                    </View>
                    <Text style={[styles.optionPrice, { color: colors.primary }]}>
                      {p.toFixed(2)} SAR
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text
              style={[
                styles.qtyLabel,
                { color: colors.textSecondary, textAlign: isRTL ? 'right' : 'left' },
              ]}
            >
              {t('product.quantity')}
            </Text>
            <View
              style={[
                styles.qtyRow,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              <Pressable
                onPress={() => setQty((q) => Math.max(1, q - 1))}
                style={({ pressed }) => [
                  styles.qtyBtn,
                  { backgroundColor: 'rgba(17,24,39,0.06)', transform: [{ scale: pressed ? 0.96 : 1 }] },
                ]}
              >
                <Ionicons name="remove" size={20} color={colors.textPrimary} />
              </Pressable>
              <Text style={[styles.qtyValue, { color: colors.textPrimary }]}>
                {qty}
              </Text>
              <Pressable
                onPress={() => setQty((q) => Math.min(99, q + 1))}
                style={({ pressed }) => [
                  styles.qtyBtn,
                  { backgroundColor: 'rgba(17,24,39,0.06)', transform: [{ scale: pressed ? 0.96 : 1 }] },
                ]}
              >
                <Ionicons name="add" size={20} color={colors.textPrimary} />
              </Pressable>
            </View>

            <Text style={[styles.lineTotal, { color: colors.textSecondary }]}>
              {t('product.lineTotal', {
                total: (selectedPrice * qty).toFixed(2),
              })}
            </Text>

            <Button
              label={t('product.addToBasket')}
              onPress={onAddToBasket}
              style={{ marginTop: 6 }}
              left={<Ionicons name="bag-add-outline" size={20} color="#fff" />}
            />

            <View style={{ height: 10 }} />
            <Button variant="secondary" label={t('common.cancel')} onPress={onClose} />
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 34 : 24,
    maxHeight: '88%',
  },
  grabber: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  sheetTitle: {
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 6,
  },
  sheetHint: {
    fontSize: 14,
    marginBottom: 16,
    lineHeight: 20,
  },
  options: {
    gap: 10,
    marginBottom: 20,
  },
  optionRow: {
    alignItems: 'center',
    borderWidth: 2,
    borderRadius: 18,
    padding: 14,
    gap: 12,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  optionDesc: {
    fontSize: 12,
    marginTop: 4,
    lineHeight: 16,
  },
  optionPrice: {
    fontSize: 15,
    fontWeight: '800',
  },
  qtyLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  qtyRow: {
    alignItems: 'center',
    gap: 20,
    marginBottom: 8,
  },
  qtyBtn: {
    width: 44,
    height: 44,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyValue: {
    fontSize: 20,
    fontWeight: '800',
    minWidth: 36,
    textAlign: 'center',
  },
  lineTotal: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 16,
    textAlign: 'center',
  },
});
