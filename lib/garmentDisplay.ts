import type { Ionicons } from '@expo/vector-icons';

import type { Garment } from '@/constants/catalog';
import type { ConfigState, GarmentPriceKey } from '@/context/ConfigContext';

export type ResolvedGarmentVisual = {
  hidden: boolean;
  icon: keyof typeof Ionicons.glyphMap;
  imageUri: string | null | undefined;
};

const FALLBACK: keyof typeof Ionicons.glyphMap = 'shirt-outline';

function coerceIcon(
  name: string | undefined,
  fallback: keyof typeof Ionicons.glyphMap,
): keyof typeof Ionicons.glyphMap {
  if (!name || typeof name !== 'string') return fallback;
  return name as keyof typeof Ionicons.glyphMap;
}

export function resolveGarmentVisual(
  garment: Garment,
  config: ConfigState,
): ResolvedGarmentVisual {
  const o = config.garmentOverrides[garment.garmentKey as GarmentPriceKey];
  const hidden = o?.hidden === true;
  const imageUri =
    o?.imageUri === undefined ? undefined : o.imageUri || null;
  const icon = coerceIcon(o?.icon, garment.icon);
  return {
    hidden,
    icon: icon ?? FALLBACK,
    imageUri,
  };
}
