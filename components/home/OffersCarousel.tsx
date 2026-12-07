import React, { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  NativeSyntheticEvent,
  NativeScrollEvent,
  Dimensions,
  Image,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '@/context/ThemeContext';
import {
  useConfig,
  formatPosterSubtitle,
} from '@/context/ConfigContext';
import { useIsRTL } from '@/hooks/useIsRTL';
import { colors as themeColors } from '@/constants/Theme';
import type { PosterConfig } from '@/types/appConfig';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useToast } from '@/context/ToastContext';
import { router } from 'expo-router';
import { hapticLight } from '@/lib/haptics';

const BRAND = themeColors.primary;
const ACCENT = themeColors.accent;
const { width: SCREEN_W } = Dimensions.get('window');
const CARD_W = Math.min(260, SCREEN_W - 56);

/** Legacy fallback when no posters enabled in config */
const LEGACY_KEYS: {
  titleKey: string;
  subtitleKey: string;
  variant: 'primary' | 'accent';
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    titleKey: 'home.freeDelivery',
    subtitleKey: 'home.freeDeliveryDesc',
    variant: 'primary',
    icon: 'car-outline',
  },
  {
    titleKey: 'home.weeklyOffers',
    subtitleKey: 'home.weeklyOffersDesc',
    variant: 'accent',
    icon: 'pricetag-outline',
  },
  {
    titleKey: 'home.newCustomer',
    subtitleKey: 'home.newCustomerDesc',
    variant: 'primary',
    icon: 'star-outline',
  },
  {
    titleKey: 'home.specialOffer',
    subtitleKey: 'home.specialOfferDesc',
    variant: 'accent',
    icon: 'gift-outline',
  },
];

function safeIcon(name?: string | null): keyof typeof Ionicons.glyphMap {
  if (!name) return 'pricetag-outline';
  return name as keyof typeof Ionicons.glyphMap;
}

export function OffersCarousel() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const {
    config: { posters, delivery },
  } = useConfig();
  const isRTL = useIsRTL();
  const scrollRef = useRef<ScrollView>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const { showToast } = useToast();
  const userInteractingRef = useRef(false);
  const autoplayRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const activePosters: PosterConfig[] = useMemo(() => {
    const list = posters
      .filter((p) => p.enabled)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    return list.length > 0 ? list : [];
  }, [posters]);

  const useLegacy = activePosters.length === 0;
  const slideCount = useLegacy ? LEGACY_KEYS.length : activePosters.length;

  const subtitleForLegacy = useCallback(
    (key: string) => {
      if (key === 'home.freeDeliveryDesc') {
        return t(key).replace(
          '20',
          String(delivery.freeDeliveryThreshold),
        );
      }
      return t(key);
    },
    [t, delivery.freeDeliveryThreshold],
  );

  useEffect(() => {
    if (slideCount <= 1) return;
    if (autoplayRef.current) clearInterval(autoplayRef.current);
    autoplayRef.current = setInterval(() => {
      if (userInteractingRef.current) return;
      setActiveIndex((prev) => {
        const next = (prev + 1) % slideCount;
        const offset = next * (CARD_W + 12);
        scrollRef.current?.scrollTo({ x: offset, animated: true });
        return next;
      });
    }, 4500);
    return () => {
      if (autoplayRef.current) clearInterval(autoplayRef.current);
      autoplayRef.current = null;
    };
  }, [slideCount]);

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = Math.abs(e.nativeEvent.contentOffset.x);
    const idx = Math.round(x / (CARD_W + 12));
    setActiveIndex(Math.min(Math.max(0, idx), Math.max(0, slideCount - 1)));
  };

  const ar = i18n.language?.startsWith('ar');

  if (slideCount === 0) {
    return null;
  }

  return (
    <View style={styles.section} accessibilityRole="summary">
      <SectionHeader
        title={t('home.offersTitle')}
        actionLabel={t('home.viewAll')}
        onAction={() => {
          void hapticLight();
          router.push('/offers');
        }}
      />
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onMomentumEnd}
        decelerationRate="fast"
        snapToInterval={CARD_W + 12}
        snapToAlignment="center"
        onTouchStart={() => {
          userInteractingRef.current = true;
        }}
        onTouchEnd={() => {
          userInteractingRef.current = false;
        }}
        onScrollBeginDrag={() => {
          userInteractingRef.current = true;
        }}
        onScrollEndDrag={() => {
          userInteractingRef.current = false;
        }}
        contentContainerStyle={[
          styles.carouselContent,
          { flexDirection: isRTL ? 'row-reverse' : 'row' },
        ]}
      >
        {useLegacy
          ? LEGACY_KEYS.map((offer, idx) => {
              const bg = offer.variant === 'primary' ? BRAND : ACCENT;
              const fg = '#FFFFFF';
              return (
                <View
                  key={`legacy-${idx}`}
                  style={[styles.offerCard, { width: CARD_W, backgroundColor: bg }]}
                >
                  <View style={styles.offerIconWrap}>
                    <Ionicons name={offer.icon} size={26} color={fg} />
                  </View>
                  <View style={styles.offerText}>
                    <Text style={[styles.offerTitle, { color: fg }]}>
                      {t(offer.titleKey)}
                    </Text>
                    <Text style={[styles.offerSub, { color: fg }]}>
                      {subtitleForLegacy(offer.subtitleKey)}
                    </Text>
                  </View>
                </View>
              );
            })
          : activePosters.map((offer) => {
              const bg = offer.variant === 'primary' ? BRAND : ACCENT;
              const fg = '#FFFFFF';
              const title = ar ? offer.titleAr : offer.titleEn;
              const subRaw = ar ? offer.subtitleAr : offer.subtitleEn;
              const sub = subRaw
                ? formatPosterSubtitle(subRaw, delivery.freeDeliveryThreshold)
                : '';
              return (
                <View
                  key={offer.id}
                  style={[styles.offerCard, { width: CARD_W, backgroundColor: bg }]}
                >
                  {offer.imageUri ? (
                    <Image
                      source={{ uri: offer.imageUri }}
                      style={styles.posterThumb}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.offerIconWrap}>
                      <Ionicons
                        name={safeIcon(offer.icon)}
                        size={26}
                        color={fg}
                      />
                    </View>
                  )}
                  <View style={styles.offerText}>
                    <Text style={[styles.offerTitle, { color: fg }]}>{title}</Text>
                    {sub ? (
                      <Text style={[styles.offerSub, { color: fg }]}>{sub}</Text>
                    ) : null}
                  </View>
                </View>
              );
            })}
      </ScrollView>
      <View style={styles.dots}>
        {Array.from({ length: slideCount }).map((_, i) => (
          <Pressable
            key={i}
            onPress={() => {
              setActiveIndex(i);
              scrollRef.current?.scrollTo({
                x: i * (CARD_W + 12),
                animated: true,
              });
            }}
            style={[
              styles.dot,
              i === activeIndex
                ? { width: 24, backgroundColor: BRAND }
                : { backgroundColor: colors.gray300 },
            ]}
            accessibilityLabel={`${t('home.goToOffer')} ${i + 1}`}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    paddingTop: 16,
  },
  carouselContent: {
    paddingHorizontal: 20,
    gap: 12,
    paddingBottom: 4,
  },
  offerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    padding: 20,
    gap: 16,
  },
  offerIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  posterThumb: {
    width: 48,
    height: 48,
    borderRadius: 16,
  },
  offerText: {
    flex: 1,
  },
  offerTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  offerSub: {
    fontSize: 13,
    marginTop: 4,
    opacity: 0.9,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    paddingTop: 12,
  },
  dot: {
    height: 6,
    borderRadius: 3,
    width: 6,
  },
});
