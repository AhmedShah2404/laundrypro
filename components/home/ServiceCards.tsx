import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/context/ThemeContext';
import { useIsRTL } from '@/hooks/useIsRTL';
import { hapticLight } from '@/lib/haptics';
import { useConfig } from '@/context/ConfigContext';
import { priceForGarmentService } from '@/lib/pricing';
import type { ServiceKind } from '@/constants/catalog';

type ServiceCardModel = {
  id: ServiceKind;
  titleKey: string;
  descKey: string;
  icon: React.ComponentProps<typeof Feather>['name'];
  highlightKeys: Array<'thobe' | 'abaya'>;
};

const SERVICES: ServiceCardModel[] = [
  { id: 'wf', titleKey: 'catalog.serviceWashFold', descKey: 'product.descWashFold', icon: 'droplet', highlightKeys: [] },
  { id: 'wi', titleKey: 'catalog.serviceWashIron', descKey: 'product.descWashIron', icon: 'wind', highlightKeys: ['thobe', 'abaya'] },
  { id: 'dc', titleKey: 'catalog.serviceDryClean', descKey: 'product.descDryClean', icon: 'star', highlightKeys: ['thobe', 'abaya'] },
];

export function ServiceCards({ onJumpToShop }: { onJumpToShop: () => void }) {
  const { t } = useTranslation();
  const { colors, radius, typography } = useTheme();
  const isRTL = useIsRTL();
  const { config } = useConfig();
  const [expanded, setExpanded] = useState<ServiceKind | null>(null);

  const prices = useMemo(() => {
    const thobe = {
      wf: priceForGarmentService(config, 'thobe', 'wf'),
      wi: priceForGarmentService(config, 'thobe', 'wi'),
      dc: priceForGarmentService(config, 'thobe', 'dc'),
    };
    const abaya = {
      wf: priceForGarmentService(config, 'abaya', 'wf'),
      wi: priceForGarmentService(config, 'abaya', 'wi'),
      dc: priceForGarmentService(config, 'abaya', 'dc'),
    };
    return { thobe, abaya };
  }, [config]);

  return (
    <View>
      <View style={{ paddingHorizontal: 20, marginBottom: 8 }}>
        <Text style={[typography.title2, { color: colors.textPrimary, textAlign: isRTL ? 'right' : 'left' }]}>
          {t('home.servicesTitle')}
        </Text>
        <Text style={[typography.subhead, { color: colors.textSecondary, marginTop: 4, textAlign: isRTL ? 'right' : 'left' }]}>
          {t('home.servicesSub', { defaultValue: 'Tap to preview prices. Tap again to browse items.' })}
        </Text>
      </View>
      <View style={{ paddingHorizontal: 20, gap: 10 }}>
        <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 10 }}>
          {SERVICES.slice(0, 2).map((s) => (
            <ServiceCard
              key={s.id}
              model={s}
              expanded={expanded === s.id}
              onToggle={() => {
                void hapticLight();
                setExpanded((prev) => (prev === s.id ? null : s.id));
              }}
              onNavigate={onJumpToShop}
              prices={prices}
            />
          ))}
        </View>
        <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 10 }}>
          {SERVICES.slice(2, 3).map((s) => (
            <ServiceCard
              key={s.id}
              model={s}
              expanded={expanded === s.id}
              onToggle={() => {
                void hapticLight();
                setExpanded((prev) => (prev === s.id ? null : s.id));
              }}
              onNavigate={onJumpToShop}
              prices={prices}
            />
          ))}
          <Pressable
            onPress={() => {
              void hapticLight();
              onJumpToShop();
            }}
            style={({ pressed }) => [
              {
                flex: 1,
                borderRadius: radius.xxl,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.backgroundSecondary,
                padding: 14,
                justifyContent: 'space-between',
                minHeight: 132,
                transform: [{ scale: pressed ? 0.985 : 1 }],
              },
            ]}
          >
            <View style={{ width: 44, height: 44, borderRadius: 18, backgroundColor: colors.backgroundTertiary, alignItems: 'center', justifyContent: 'center' }}>
              <Feather name="grid" size={18} color={colors.primary} />
            </View>
            <View>
              <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: '900', textAlign: isRTL ? 'right' : 'left' }}>
                {t('store.title')}
              </Text>
              <Text style={{ marginTop: 4, color: colors.textSecondary, fontSize: 12, lineHeight: 16, textAlign: isRTL ? 'right' : 'left' }}>
                {t('home.shopHint', { defaultValue: 'Browse all items' })}
              </Text>
            </View>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function ServiceCard({
  model,
  expanded,
  onToggle,
  onNavigate,
  prices,
}: {
  model: ServiceCardModel;
  expanded: boolean;
  onToggle: () => void;
  onNavigate: () => void;
  prices: {
    thobe: Record<ServiceKind, number>;
    abaya: Record<ServiceKind, number>;
  };
}) {
  const { t } = useTranslation();
  const { colors, radius, shadows } = useTheme();
  const isRTL = useIsRTL();

  return (
    <Pressable
      onPress={() => {
        if (expanded) {
          onNavigate();
          return;
        }
        onToggle();
      }}
      style={({ pressed }) => [
        {
          flex: 1,
          borderRadius: radius.xxl,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.background,
          padding: 14,
          justifyContent: 'space-between',
          minHeight: expanded ? 184 : 132,
          transform: [{ scale: pressed ? 0.985 : 1 }],
        },
        shadows.sm,
      ]}
    >
      <View style={{ width: 44, height: 44, borderRadius: 18, backgroundColor: colors.backgroundTertiary, alignItems: 'center', justifyContent: 'center' }}>
        <Feather name={model.icon} size={18} color={colors.primary} />
      </View>

      <View>
        <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: '900', textAlign: isRTL ? 'right' : 'left' }}>
          {t(model.titleKey)}
        </Text>
        <Text style={{ marginTop: 4, color: colors.textSecondary, fontSize: 12, lineHeight: 16, textAlign: isRTL ? 'right' : 'left' }} numberOfLines={expanded ? 3 : 2}>
          {t(model.descKey)}
        </Text>
      </View>

      {expanded ? (
        <View style={{ marginTop: 10, gap: 6 }}>
          <MiniPriceRow label={t('catalog.thobe')} value={`${prices.thobe[model.id].toFixed(2)} SAR`} />
          <MiniPriceRow label={t('catalog.abaya')} value={`${prices.abaya[model.id].toFixed(2)} SAR`} />
          <Text style={{ marginTop: 2, color: colors.textTertiary, fontSize: 11, fontWeight: '700', textAlign: isRTL ? 'right' : 'left' }}>
            {t('home.tapAgainToShop', { defaultValue: 'Tap again to choose items' })}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

function MiniPriceRow({ label, value }: { label: string; value: string }) {
  const isRTL = useIsRTL();
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '700' }}>{label}</Text>
      <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '900' }}>{value}</Text>
    </View>
  );
}

