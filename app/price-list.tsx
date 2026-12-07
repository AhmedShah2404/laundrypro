import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  Pressable,
  Modal,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  MagnifyingGlass,
  X,
  Plus,
  ShoppingCart,
  Drop,
  Wind,
  Sparkle,
  CheckCircle,
} from 'phosphor-react-native';

import { useConfig } from '@/context/ConfigContext';
import { useCartState, useShoppingActions } from '@/context/ShoppingContext';
import { useToast } from '@/context/ToastContext';
import { dismissOrFallback, FALLBACK_HOME } from '@/lib/navigation';
import { useTheme } from '@/context/ThemeContext';
import { CATALOG_CATEGORY_LABELS } from '@/constants/configDefaults';
import { useIsRTL } from '@/hooks/useIsRTL';
import { hapticLight, hapticSuccess } from '@/lib/haptics';
import { PressableScale } from '@/components/ui/PressableScale';
import type { CatalogCategory, CustomCatalogItem } from '@/types/appConfig';

const VALID_CATALOG_CATS = new Set<CatalogCategory>([
  'essentials',
  'formal',
  'traditional',
  'bedding',
  'home',
  'accessories',
  'shoes',
  'specialty',
]);

type ServiceTab = 'wi' | 'iron' | 'dc';

const SERVICE_META: Record<ServiceTab, { en: string; ar: string; icon: React.ReactNode; key: 'washIron' | 'iron' | 'dryClean' }> = {
  wi: { en: 'Wash & Iron', ar: 'غسيل وكي', icon: <Drop size={14} weight="fill" color="#fff" />, key: 'washIron' },
  iron: { en: 'Iron only', ar: 'كي فقط', icon: <Wind size={14} weight="fill" color="#fff" />, key: 'iron' },
  dc: { en: 'Dry Clean', ar: 'تنظيف جاف', icon: <Sparkle size={14} weight="fill" color="#fff" />, key: 'dryClean' },
};

export default function PriceListScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { config } = useConfig();
  const isRTL = useIsRTL();
  const params = useLocalSearchParams<{ tab?: string; cat?: string; q?: string }>();
  const { basketCount, cartSubtotal } = useCartState();
  const { addToCart } = useShoppingActions();
  const { showToast } = useToast();

  const [tab, setTab] = useState<ServiceTab>('wi');
  const [search, setSearch] = useState('');
  const [activeCat, setActiveCat] = useState<CatalogCategory | 'all'>('all');

  useEffect(() => {
    const tParam = typeof params.tab === 'string' ? params.tab : '';
    if (tParam === 'wi' || tParam === 'iron' || tParam === 'dc') {
      setTab(tParam);
    }
    const cParam = typeof params.cat === 'string' ? params.cat : '';
    if (cParam && VALID_CATALOG_CATS.has(cParam as CatalogCategory)) {
      setActiveCat(cParam as CatalogCategory);
    }
    const qParam = typeof params.q === 'string' ? params.q : '';
    if (qParam.trim()) {
      setSearch(qParam.trim());
    }
  }, [params.tab, params.cat, params.q]);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const wiMult = config.washIronMultiplier || 1;
  const dcMult = config.dryCleanMultiplier || 1;

  const priceFor = (item: CustomCatalogItem, t: ServiceTab): number => {
    if (t === 'wi') return item.basePrice;
    if (t === 'iron') return Math.round((item.basePrice / Math.max(wiMult, 0.01)) * 100) / 100;
    return Math.round((item.basePrice * (dcMult / Math.max(wiMult, 0.01))) * 100) / 100;
  };

  const items = useMemo(() => {
    const list = (config.customItems ?? []).filter((i) => i.enabled);
    return list.filter((i) => {
      const svc = i.services ?? { washIron: true, iron: true, dryClean: true };
      const meta = SERVICE_META[tab];
      if (!svc[meta.key]) return false;
      const q = search.trim().toLowerCase();
      if (q) {
        const blob = `${i.titleEn} ${i.titleAr} ${i.id}`.toLowerCase();
        if (!blob.includes(q)) return false;
      }
      if (activeCat !== 'all' && i.category !== activeCat) return false;
      return true;
    });
  }, [config.customItems, tab, search, activeCat]);

  const grouped = useMemo(() => {
    const map: Partial<Record<CatalogCategory, CustomCatalogItem[]>> = {};
    items.forEach((i) => {
      const c = (i.category ?? 'essentials') as CatalogCategory;
      if (!map[c]) map[c] = [];
      map[c]!.push(i);
    });
    Object.values(map).forEach((arr) => arr?.sort((a, b) => a.basePrice - b.basePrice));
    const order: CatalogCategory[] = [
      'essentials',
      'traditional',
      'formal',
      'bedding',
      'home',
      'accessories',
      'shoes',
      'specialty',
    ];
    return order
      .filter((c) => map[c] && map[c]!.length > 0)
      .map((c) => ({ key: c, items: map[c]! }));
  }, [items]);

  const categoryChips = useMemo(() => {
    const present = new Set<CatalogCategory>();
    (config.customItems ?? []).forEach((i) => i.category && present.add(i.category as CatalogCategory));
    const order: CatalogCategory[] = [
      'essentials',
      'traditional',
      'formal',
      'bedding',
      'home',
      'accessories',
      'shoes',
      'specialty',
    ];
    return order.filter((c) => present.has(c));
  }, [config.customItems]);

  const onAdd = (item: CustomCatalogItem) => {
    const meta = SERVICE_META[tab];
    addToCart({
      serviceId: tab,
      garmentKey: item.id,
      titleText: isRTL ? item.titleAr : item.titleEn,
      subtitleText: isRTL ? meta.ar : meta.en,
      unitPrice: priceFor(item, tab),
      quantity: 1,
    });
    void hapticSuccess();
    setConfirmingId(item.id);
    setTimeout(() => setConfirmingId((prev) => (prev === item.id ? null : prev)), 900);
  };

  const totalItemsCount = items.length;

  return (
    <View style={{ flex: 1, backgroundColor: '#F7F7FB' }}>
      <LinearGradient
        colors={[colors.gradientFrom, colors.gradientTo]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          paddingTop: insets.top + 12,
          paddingBottom: 22,
          paddingHorizontal: 18,
          borderBottomLeftRadius: 32,
          borderBottomRightRadius: 32,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={t('priceList.backA11y')}
            onPress={() => dismissOrFallback(FALLBACK_HOME)}
            scaleTo={0.9}
            style={{
              width: 38,
              height: 38,
              borderRadius: 19,
              backgroundColor: 'rgba(255,255,255,0.18)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ArrowLeft size={18} weight="bold" color="#fff" />
          </PressableScale>
          <View style={{ flex: 1 }}>
            <Text style={{ color: 'rgba(255,255,255,0.78)', fontSize: 11, fontWeight: '700', letterSpacing: 0.4 }}>
              {t('priceList.badge')}
            </Text>
            <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', marginTop: 2, letterSpacing: -0.4 }}>
              {t('priceList.title')}
            </Text>
          </View>
          <View
            style={{
              backgroundColor: 'rgba(255,255,255,0.16)',
              borderRadius: 14,
              paddingHorizontal: 12,
              paddingVertical: 8,
            }}
          >
            <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>
              {t('priceList.itemsCount', { count: totalItemsCount })}
            </Text>
          </View>
        </View>

        <View
          style={{
            marginTop: 18,
            backgroundColor: 'rgba(255,255,255,0.16)',
            borderRadius: 16,
            paddingHorizontal: 14,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.22)',
          }}
        >
          <MagnifyingGlass size={18} weight="bold" color="rgba(255,255,255,0.8)" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={t('priceList.searchPlaceholder')}
            placeholderTextColor="rgba(255,255,255,0.6)"
            returnKeyType="search"
            accessibilityLabel={t('priceList.searchA11y')}
            style={{
              flex: 1,
              color: '#fff',
              fontSize: 14,
              paddingVertical: 12,
            }}
          />
          {search ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.cancel')}
              onPress={() => {
                setSearch('');
                void hapticLight();
              }}
              hitSlop={10}
            >
              <X size={16} weight="bold" color="rgba(255,255,255,0.85)" />
            </Pressable>
          ) : null}
        </View>

        <View
          style={{
            flexDirection: 'row',
            marginTop: 14,
            backgroundColor: 'rgba(0,0,0,0.25)',
            borderRadius: 14,
            padding: 4,
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.12)',
          }}
        >
          {(Object.keys(SERVICE_META) as ServiceTab[]).map((t) => {
            const active = tab === t;
            const meta = SERVICE_META[t];
            return (
              <Pressable
                key={t}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={isRTL ? meta.ar : meta.en}
                onPress={() => {
                  setTab(t);
                  void hapticLight();
                }}
                style={{
                  flex: 1,
                  paddingVertical: 11,
                  paddingHorizontal: 6,
                  borderRadius: 11,
                  backgroundColor: active ? '#FFFFFF' : 'transparent',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text
                  numberOfLines={1}
                  allowFontScaling={false}
                  style={{
                    color: active ? '#240454' : '#FFFFFF',
                    fontSize: 13,
                    fontWeight: '700',
                    letterSpacing: -0.1,
                    lineHeight: 18,
                    textAlign: 'center',
                  }}
                >
                  {meta.en}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </LinearGradient>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 12, gap: 8, alignItems: 'center' }}
      >
        <CategoryChip label={t('orders.filterAll')} active={activeCat === 'all'} onPress={() => setActiveCat('all')} />
        {categoryChips.map((c) => (
          <CategoryChip
            key={c}
            label={CATALOG_CATEGORY_LABELS[c].en}
            active={activeCat === c}
            onPress={() => setActiveCat(c)}
          />
        ))}
      </ScrollView>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 140 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {grouped.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 60 }}>
            <View
              style={{
                width: 78,
                height: 78,
                borderRadius: 26,
                backgroundColor: colors.lavender50,
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 14,
              }}
            >
              <MagnifyingGlass size={32} weight="duotone" color={colors.primary} />
            </View>
            <Text style={{ fontSize: 16, fontWeight: '800', color: '#1D1D1F' }}>{t('priceList.emptyTitle')}</Text>
            <Text style={{ marginTop: 4, color: '#6B7280', fontSize: 12 }}>{t('priceList.emptyHint')}</Text>
          </View>
        ) : null}
        {grouped.map((g) => (
          <View key={g.key} style={{ marginTop: 8 }}>
            <Text
              style={{
                fontSize: 12,
                fontWeight: '900',
                letterSpacing: 0.6,
                color: colors.primary,
                marginBottom: 8,
                marginLeft: 4,
              }}
            >
              {CATALOG_CATEGORY_LABELS[g.key].en.toUpperCase()}
            </Text>
            <View
              style={{
                backgroundColor: '#fff',
                borderRadius: 22,
                overflow: 'hidden',
                borderWidth: 1,
                borderColor: 'rgba(36,4,84,0.06)',
              }}
            >
              {g.items.map((item, idx) => {
                const price = priceFor(item, tab);
                const isLast = idx === g.items.length - 1;
                const isConfirming = confirmingId === item.id;
                return (
                  <PressableScale
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityLabel={t('priceList.addA11y', {
                      name: isRTL ? item.titleAr || item.titleEn : item.titleEn,
                      price: price.toFixed(2),
                    })}
                    onPress={() => onAdd(item)}
                    scaleTo={0.99}
                    haptic="none"
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        paddingVertical: 14,
                        paddingHorizontal: 16,
                        borderBottomWidth: isLast ? 0 : 1,
                        borderBottomColor: 'rgba(0,0,0,0.04)',
                      }}
                    >
                      <View style={{ flex: 1, paddingRight: 12 }}>
                        <Text
                          style={{
                            fontSize: 15,
                            fontWeight: '700',
                            color: '#1D1D1F',
                            letterSpacing: -0.2,
                          }}
                          numberOfLines={1}
                        >
                          {item.titleEn}
                        </Text>
                        {item.titleAr ? (
                          <Text
                            style={{
                              fontSize: 11,
                              color: '#9CA3AF',
                              marginTop: 2,
                            }}
                            numberOfLines={1}
                          >
                            {item.titleAr}
                          </Text>
                        ) : null}
                      </View>
                      <Text
                        style={{
                          fontSize: 15,
                          fontWeight: '800',
                          color: '#1D1D1F',
                          marginRight: 12,
                          minWidth: 64,
                          textAlign: 'right',
                        }}
                      >
                        {price.toFixed(2)} SAR
                      </Text>
                      <View
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 12,
                          backgroundColor: isConfirming ? '#10B981' : colors.primary,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {isConfirming ? (
                          <CheckCircle size={16} weight="fill" color="#fff" />
                        ) : (
                          <Plus size={16} weight="bold" color="#fff" />
                        )}
                      </View>
                    </View>
                  </PressableScale>
                );
              })}
            </View>
          </View>
        ))}

        <Text
          style={{
            marginTop: 18,
            textAlign: 'center',
            color: '#9CA3AF',
            fontSize: 11,
          }}
        >
          {t('priceList.vatNote')}
        </Text>
      </ScrollView>

      {basketCount > 0 ? (
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={t('priceList.viewCartA11y', {
            count: basketCount,
            total: cartSubtotal.toFixed(2),
          })}
          onPress={() => router.push('/(tabs)/cart' as never)}
          scaleTo={0.98}
          haptic="medium"
          style={{
            position: 'absolute',
            left: 16,
            right: 16,
            bottom: insets.bottom + 16,
            borderRadius: 22,
            overflow: 'hidden',
            shadowColor: '#240454',
            shadowOffset: { width: 0, height: 12 },
            shadowOpacity: 0.25,
            shadowRadius: 24,
            elevation: 12,
          }}
        >
          <LinearGradient
            colors={[colors.gradientFrom, colors.gradientTo]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              paddingVertical: 16,
              paddingHorizontal: 20,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <View
              style={{
                width: 30,
                height: 30,
                borderRadius: 15,
                backgroundColor: 'rgba(255,255,255,0.22)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>{basketCount}</Text>
            </View>
            <Text style={{ color: '#fff', fontSize: 15, fontWeight: '800', flex: 1 }}>{t('priceList.viewCart')}</Text>
            <Text style={{ color: '#fff', fontSize: 15, fontWeight: '800' }}>
              {cartSubtotal.toFixed(2)} SAR
            </Text>
            <ShoppingCart size={18} weight="fill" color="#fff" />
          </LinearGradient>
        </PressableScale>
      ) : null}
    </View>
  );
}

function CategoryChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={() => {
        void hapticLight();
        onPress();
      }}
      style={{
        paddingHorizontal: 14,
        paddingVertical: 9,
        borderRadius: 22,
        backgroundColor: active ? '#240454' : '#FFFFFF',
        borderWidth: 1,
        borderColor: active ? '#240454' : 'rgba(0,0,0,0.06)',
        minHeight: 36,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        allowFontScaling={false}
        style={{
          fontSize: 13,
          fontWeight: '700',
          letterSpacing: -0.1,
          lineHeight: 18,
          color: active ? '#FFFFFF' : '#1D1D1F',
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
