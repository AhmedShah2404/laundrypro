import type { ConfigState } from '@/context/ConfigContext';
import type { GarmentPriceKey } from '@/context/ConfigContext';
import type { ServiceKind } from '@/constants/catalog';

export function priceForGarmentService(
  config: ConfigState,
  garmentKey: GarmentPriceKey,
  kind: ServiceKind,
): number {
  const base = config.prices[garmentKey];
  if (kind === 'wi') {
    return Math.round(base * config.washIronMultiplier * 100) / 100;
  }
  if (kind === 'dc') {
    return Math.round(base * config.dryCleanMultiplier * 100) / 100;
  }
  return base;
}

export function minMaxPricesForGarment(
  config: ConfigState,
  garmentKey: GarmentPriceKey,
): { min: number; max: number } {
  const wf = priceForGarmentService(config, garmentKey, 'wf');
  const wi = priceForGarmentService(config, garmentKey, 'wi');
  const dc = priceForGarmentService(config, garmentKey, 'dc');
  return {
    min: Math.min(wf, wi, dc),
    max: Math.max(wf, wi, dc),
  };
}

export function subtitleKeyForService(kind: ServiceKind): string {
  if (kind === 'wi') return 'catalog.serviceWashIron';
  if (kind === 'dc') return 'catalog.serviceDryClean';
  return 'catalog.serviceWashFold';
}
