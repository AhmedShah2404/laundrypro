import type { Ionicons } from '@expo/vector-icons';

import type { GarmentPriceKey, PhaseConfig } from '@/context/ConfigContext';

/** How the item will be processed — chosen after picking a garment */
export type ServiceKind = 'wf' | 'wi' | 'dc';

export type CatalogFacet = 'essentials' | 'formal' | 'bedding';

export type StoreCategoryId =
  | 'all'
  | 'essentials'
  | 'formal'
  | 'bedding';

/** One row per garment in the shop (not per service). */
export type Garment = {
  id: GarmentPriceKey;
  titleKey: string;
  garmentKey: GarmentPriceKey;
  facet: CatalogFacet;
  icon: keyof typeof Ionicons.glyphMap;
  phase?: keyof PhaseConfig;
};

const ESSENTIALS: GarmentPriceKey[] = [
  'tshirt',
  'polo',
  'trousers',
  'kids',
  'underwear',
  'shorts',
  'dress',
  'jacket',
  'sports',
];

const FORMAL: GarmentPriceKey[] = ['thobe', 'abaya'];

const BEDDING: GarmentPriceKey[] = ['duvet', 'beddingSet', 'curtains'];

const iconFor: Record<GarmentPriceKey, keyof typeof Ionicons.glyphMap> = {
  tshirt: 'shirt-outline',
  polo: 'shirt-outline',
  trousers: 'body-outline',
  kids: 'happy-outline',
  underwear: 'ellipse-outline',
  shorts: 'cut-outline',
  dress: 'woman-outline',
  jacket: 'briefcase-outline',
  sports: 'basketball-outline',
  thobe: 'person-outline',
  abaya: 'woman-outline',
  duvet: 'bed-outline',
  beddingSet: 'layers-outline',
  curtains: 'grid-outline',
};

function makeGarment(
  g: GarmentPriceKey,
  facet: CatalogFacet,
  phase?: keyof PhaseConfig,
): Garment {
  return {
    id: g,
    titleKey: `catalog.${g}`,
    garmentKey: g,
    facet,
    icon: iconFor[g],
    phase,
  };
}

function buildGarments(): Garment[] {
  const out: Garment[] = [];
  for (const g of ESSENTIALS) {
    out.push(makeGarment(g, 'essentials'));
  }
  for (const g of FORMAL) {
    out.push(makeGarment(g, 'formal', 'isPhase3Active'));
  }
  for (const g of BEDDING) {
    out.push(makeGarment(g, 'bedding', 'isPhase2Active'));
  }
  return out;
}

export const GARMENTS: Garment[] = buildGarments();

export function isGarmentVisible(g: Garment, phases: PhaseConfig): boolean {
  if (g.phase && !phases[g.phase]) return false;
  return true;
}

export function filterGarmentsByCategory(
  items: Garment[],
  category: StoreCategoryId,
): Garment[] {
  if (category === 'all') return items;
  return items.filter((i) => i.facet === category);
}

export function filterGarmentsBySearch(
  items: Garment[],
  query: string,
  t: (k: string) => string,
): Garment[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  return items.filter((i) => {
    const title = t(i.titleKey).toLowerCase();
    return title.includes(q) || i.id.toLowerCase().includes(q);
  });
}

/** Stable cart line id: wf:tshirt, wi:abaya, dc:duvet */
export function serviceLineId(
  kind: ServiceKind,
  garmentKey: string,
): string {
  return `${kind}:${garmentKey}`;
}
