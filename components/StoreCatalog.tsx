import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  Image,
  FlatList,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';

import { useConfig } from '@/context/ConfigContext';
import { useCartState, useShoppingActions } from '@/context/ShoppingContext';
import { useIsRTL } from '@/hooks/useIsRTL';
import {
  GARMENTS,
  type Garment,
  type StoreCategoryId,
  serviceLineId,
  isGarmentVisible,
  filterGarmentsByCategory,
  filterGarmentsBySearch,
} from '@/constants/catalog';
import { minMaxPricesForGarment } from '@/lib/pricing';
import { resolveGarmentVisual } from '@/lib/garmentDisplay';
import { ProductServiceModal } from '@/components/ProductServiceModal';
import { colors as themeColors } from '@/constants/Theme';
import type { CustomCatalogItem } from '@/types/appConfig';
import { motion, pressScale } from '@/lib/motion';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { borderRadius } from '@/constants/Theme';
import { hapticLight } from '@/lib/haptics';
import { useToast } from '@/context/ToastContext';
import { useTheme } from '@/context/ThemeContext';
import { HomeSearchField } from '@/components/ui/HomeSearchField';

const BRAND = themeColors.primary;

const CATEGORY_ORDER: StoreCategoryId[] = [
  'all',
  'essentials',
  'formal',
  'bedding',
];

function softShadowStyle() {
  return {
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 3,
  } as const;
}

function GarmentCard({
  garment,
  onSelect,
  qty,
}: {
  garment: Garment;
  onSelect: (g: Garment) => void;
  qty: number;
}) {
  const { t } = useTranslation();
  const { colors, shadows } = useTheme();
  const { config } = useConfig();
  const visual = resolveGarmentVisual(garment, config);
  const isRTL = useIsRTL();

  const { min, max } = minMaxPricesForGarment(config, garment.garmentKey);
  const fromLabel =
    min === max
      ? `${min.toFixed(2)} SAR`
      : `${t('store.fromPrice', { min: min.toFixed(2) })}`;

  return (
    <Pressable
      onPress={() => onSelect(garment)}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.background,
          borderColor: colors.border,
          ...shadows.sm,
          ...pressScale(pressed, motion.scale.soft),
        },
      ]}
    >
      <View style={styles.cardInner}>
        <View style={[styles.iconWrap, { backgroundColor: `${BRAND}10`, alignSelf: isRTL ? 'flex-end' : 'flex-start' }]}>
          {visual.imageUri ? (
            <Image
              source={{ uri: visual.imageUri }}
              style={styles.garmentImage}
              resizeMode="cover"
            />
          ) : (
            <Ionicons name={visual.icon} size={28} color={BRAND} />
          )}
        </View>
        <Text
          style={[
            styles.cardTitle,
            { color: colors.textPrimary, textAlign: isRTL ? 'right' : 'left' },
          ]}
          numberOfLines={2}
        >
          {t(garment.titleKey)}
        </Text>
        <Text style={[styles.fromRow, { color: colors.primary, textAlign: isRTL ? 'right' : 'left' }]}>
          {fromLabel}
        </Text>
        {qty > 0 ? (
          <View style={[styles.badge, { backgroundColor: colors.primary, position: 'absolute', top: 10, right: isRTL ? undefined : 10, left: isRTL ? 10 : undefined }]}>
            <Text style={styles.badgeText}>{qty}</Text>
          </View>
        ) : null}
      </View>
      <View style={[styles.chooseRow, { borderTopColor: colors.border, flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <Text style={[styles.chooseText, { color: colors.primary, textAlign: isRTL ? 'right' : 'left' }]}>
          {t('store.tapToChoose')}
        </Text>
        <View style={styles.arrowPill}>
          <Ionicons
            name={isRTL ? 'chevron-back' : 'chevron-forward'}
            size={15}
            color={colors.primary}
          />
        </View>
      </View>
    </Pressable>
  );
}

function CustomItemCard({
  item,
  qty,
}: {
  item: CustomCatalogItem;
  qty: number;
}) {
  const { t, i18n } = useTranslation();
  const { colors, shadows } = useTheme();
  const { addToCart } = useShoppingActions();
  const isRTL = useIsRTL();
  const isAr = i18n.language?.startsWith('ar');
  const { showToast } = useToast();

  const label = isAr ? item.titleAr : item.titleEn;
  const subtitle = isAr ? item.subtitleAr : item.subtitleEn;
  const lineKey = `custom:${item.id}`;

  return (
    <Pressable
      onPress={() => {
        void hapticLight();
        addToCart({
          serviceId: serviceLineId('wf', lineKey),
          garmentKey: lineKey,
          titleText: label,
          subtitleKey: undefined,
          subtitleText: subtitle,
          unitPrice: item.basePrice,
          quantity: 1,
        });
        showToast({
          kind: 'success',
          title: t('store.addedToBasketTitle', { defaultValue: 'Added to basket' }) as unknown as string,
          message: label as unknown as string,
        });
      }}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.background,
          borderColor: colors.border,
          ...shadows.sm,
          ...pressScale(pressed, motion.scale.soft),
        },
      ]}
    >
      <View
        style={[
          styles.cardInner,
          { flexDirection: isRTL ? 'row-reverse' : 'row' },
        ]}
      >
        <View style={[styles.iconWrap, { backgroundColor: `${BRAND}10` }]}>
          {item.imageUri ? (
            <Image source={{ uri: item.imageUri }} style={styles.garmentImage} />
          ) : (
            <Ionicons
              name={(item.icon || 'shirt-outline') as keyof typeof Ionicons.glyphMap}
              size={28}
              color={BRAND}
            />
          )}
        </View>
        <View style={styles.cardBody}>
          <Text
            style={[
              styles.cardTitle,
              { color: colors.textPrimary, textAlign: isRTL ? 'right' : 'left' },
            ]}
            numberOfLines={2}
          >
            {label}
          </Text>
          {subtitle ? (
            <Text style={[styles.perHint, { color: colors.textSecondary }]} numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
          <Text style={[styles.fromRow, { color: colors.primary }]}>
            {item.basePrice.toFixed(2)} SAR
            <Text style={[styles.perHint, { color: colors.textSecondary }]}>
              {' '}
              · {t('store.perPieceShort')}
            </Text>
          </Text>
        </View>
        {qty > 0 ? (
          <View style={[styles.badge, { backgroundColor: colors.primary }]}>
            <Text style={styles.badgeText}>{qty}</Text>
          </View>
        ) : null}
      </View>
      <View style={[styles.chooseRow, { borderTopColor: colors.border, flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <Text style={[styles.chooseText, { color: colors.primary }]}>
          {t('store.add')}
        </Text>
        <View style={styles.arrowPill}>
          <Ionicons name="add" size={15} color={colors.primary} />
        </View>
      </View>
    </Pressable>
  );
}

export function StoreCatalog({ initialSearch }: { initialSearch?: string }) {
  const { t } = useTranslation();
  const { colors, radius, typography } = useTheme();
  const { config } = useConfig();
  const { addToCart } = useShoppingActions();
  const { cart } = useCartState();
  const { phases } = config;
  const isRTL = useIsRTL();
  const { showToast } = useToast();

  const [category, setCategory] = useState<StoreCategoryId>('all');
  const [search, setSearch] = useState(initialSearch ?? '');
  const [modalGarment, setModalGarment] = useState<Garment | null>(null);
  const [firstPaintDone, setFirstPaintDone] = useState(false);

  useEffect(() => {
    if (typeof initialSearch !== 'string') return;
    setSearch(initialSearch);
  }, [initialSearch]);

  const qtyByGarmentKey = useMemo(() => {
    const map: Record<string, number> = {};
    for (const line of cart) {
      map[line.garmentKey] = (map[line.garmentKey] ?? 0) + line.quantity;
    }
    return map;
  }, [cart]);

  const items = useMemo(() => {
    let list = GARMENTS.filter((g) => isGarmentVisible(g, phases));
    list = list.filter((g) => !resolveGarmentVisual(g, config).hidden);
    list = filterGarmentsByCategory(list, category);
    list = filterGarmentsBySearch(list, search, t);
    return list;
  }, [phases, category, search, t, config]);

  const customItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = (config.customItems ?? []).filter((i) => i.enabled);
    if (!q) return list;
    return list.filter((i) => {
      const a = i.titleEn.toLowerCase().includes(q);
      const b = i.titleAr.toLowerCase().includes(q);
      const c = (i.subtitleEn ?? '').toLowerCase().includes(q);
      const d = (i.subtitleAr ?? '').toLowerCase().includes(q);
      return a || b || c || d;
    });
  }, [config.customItems, search]);

  const quickAddItems = useMemo(
    () =>
      GARMENTS.filter((g) => isGarmentVisible(g, phases))
        .filter((g) => !resolveGarmentVisual(g, config).hidden)
        .slice(0, 5),
    [config, phases],
  );

  const gridData = useMemo(
    () => [
      ...items.map((g) => ({ type: 'garment' as const, key: `g:${g.id}`, garment: g })),
      ...customItems.map((i) => ({ type: 'custom' as const, key: `c:${i.id}`, item: i })),
    ],
    [items, customItems],
  );

  return (
    <View style={styles.section}>
      <View style={{ paddingHorizontal: 20, marginBottom: 8 }}>
        <Text style={[typography.title2, { color: colors.textPrimary, textAlign: isRTL ? 'right' : 'left' }]}>{t('store.title')}</Text>
        <Text style={[typography.subhead, { color: colors.textSecondary, marginTop: 4, textAlign: isRTL ? 'right' : 'left' }]}>
          {t('store.subtitle')}
        </Text>
      </View>
      <View style={{ paddingHorizontal: 20, paddingBottom: 10 }}>
        <Card radius={radius.xxl} style={[styles.trustRow, { backgroundColor: colors.backgroundTertiary }]}>
          <Ionicons name="shield-checkmark" size={16} color={colors.primary} />
          <Text style={[styles.trustText, { color: colors.textPrimary }]}>{t('store.trustLine')}</Text>
        </Card>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[
          styles.quickAddRow,
          { flexDirection: isRTL ? 'row-reverse' : 'row' },
        ]}
      >
        {quickAddItems.map((g) => (
          <Pressable
            key={`quick-${g.id}`}
            onPress={() => {
              void hapticLight();
              addToCart({
                serviceId: serviceLineId('wf', g.garmentKey),
                garmentKey: g.garmentKey,
                titleKey: g.titleKey,
                subtitleKey: 'catalog.serviceWashFold',
                unitPrice: minMaxPricesForGarment(config, g.garmentKey).min,
                quantity: 1,
              });
              showToast({
                kind: 'success',
                title: t('store.addedToBasketTitle', { defaultValue: 'Added to basket' }) as unknown as string,
                message: t(g.titleKey) as unknown as string,
              });
            }}
            style={({ pressed }) => [
              styles.quickAddChip,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
                ...pressScale(pressed, motion.scale.crisp),
              },
            ]}
          >
            <Ionicons name="add-circle-outline" size={14} color={colors.primary} />
            <Text style={[styles.quickAddText, { color: colors.textPrimary }]} numberOfLines={1}>
              {t(g.titleKey)}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={{ paddingHorizontal: 20, marginBottom: 10 }}>
        <HomeSearchField value={search} onChangeText={setSearch} placeholder={t('store.searchPlaceholder')} />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[
          styles.chipsContent,
          { flexDirection: isRTL ? 'row-reverse' : 'row' },
        ]}
      >
        {CATEGORY_ORDER.map((id) => {
          const active = category === id;
          const labelKey = `store.categories.${id}` as const;
          return (
            <Pressable
              key={id}
              onPress={() => setCategory(id)}
              style={({ pressed }) => [
                styles.chip,
                {
                  backgroundColor: active ? colors.primary : colors.backgroundTertiary,
                  borderColor: active ? colors.primary : colors.border,
                  ...pressScale(pressed, motion.scale.crisp),
                },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  { color: active ? '#fff' : colors.textPrimary },
                ]}
              >
                {t(labelKey)}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {!firstPaintDone ? (
        <View style={{ paddingHorizontal: 20, marginTop: 2 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Skeleton height={160} radius={radius.xxl} style={{ flex: 1 }} />
            <Skeleton height={160} radius={radius.xxl} style={{ flex: 1 }} />
          </View>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
            <Skeleton height={160} radius={radius.xxl} style={{ flex: 1 }} />
            <Skeleton height={160} radius={radius.xxl} style={{ flex: 1 }} />
          </View>
        </View>
      ) : null}

      <FlatList
        data={gridData}
        keyExtractor={(x) => x.key}
        numColumns={2}
        scrollEnabled={false}
        columnWrapperStyle={{ gap: 10 }}
        contentContainerStyle={{ gap: 10, paddingBottom: 2 }}
        onLayout={() => {
          // first paint skeleton; helps perceived performance
          if (!firstPaintDone) setFirstPaintDone(true);
        }}
        renderItem={({ item }) => {
          if (item.type === 'garment') {
            const g = item.garment;
            return (
              <View style={styles.gridCell}>
                <GarmentCard
                  garment={g}
                  onSelect={setModalGarment}
                  qty={qtyByGarmentKey[g.garmentKey] ?? 0}
                />
              </View>
            );
          }
          const it = item.item;
          const lineKey = `custom:${it.id}`;
          return (
            <View style={styles.gridCell}>
              <CustomItemCard item={it} qty={qtyByGarmentKey[lineKey] ?? 0} />
            </View>
          );
        }}
      />

      {items.length === 0 && customItems.length === 0 ? (
        <Text
          style={[
            styles.emptySearch,
            { color: colors.textSecondary, textAlign: 'center' },
          ]}
        >
          {t('store.noResults')}
        </Text>
      ) : null}

      <ProductServiceModal
        visible={modalGarment != null}
        garment={modalGarment}
        onClose={() => setModalGarment(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    paddingTop: 8,
  },
  storeTitle: {
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 6,
    letterSpacing: -0.3,
  },
  storeSubtitle: {
    fontSize: 14,
    marginBottom: 10,
    lineHeight: 20,
  },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  trustText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
  },
  quickAddRow: {
    gap: 8,
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  quickAddChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  quickAddText: {
    fontSize: 12,
    fontWeight: '700',
    maxWidth: 110,
  },
  chipsContent: {
    gap: 8,
    paddingHorizontal: 20,
    paddingBottom: 12,
    paddingRight: 4,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  gridCell: {
    flex: 1,
    paddingHorizontal: 20,
  },
  card: {
    borderRadius: borderRadius.squircle,
    borderWidth: 1,
    marginBottom: 2,
    overflow: 'hidden',
  },
  cardInner: {
    padding: 12,
    minHeight: 124,
    justifyContent: 'space-between',
    gap: 6,
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  garmentImage: {
    width: 52,
    height: 52,
    borderRadius: 16,
  },
  cardBody: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 18,
  },
  fromRow: {
    fontSize: 13,
    fontWeight: '800',
    marginTop: 2,
  },
  perHint: {
    fontSize: 11,
    fontWeight: '500',
  },
  badge: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
  },
  chooseRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  arrowPill: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(36,4,84,0.09)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chooseText: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptySearch: {
    paddingVertical: 24,
    fontSize: 14,
  },
});
