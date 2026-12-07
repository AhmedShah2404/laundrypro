import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  ReactNode,
} from 'react';

import {
  DEFAULT_UI_FEATURES,
  DEFAULT_PILOT_MODULES,
  createDefaultPosters,
  EMPTY_GARMENT_OVERRIDES,
  createDefaultCustomItems,
} from '@/constants/configDefaults';
import { DEFAULT_CHECKOUT_TIME_SLOTS, DEFAULT_STORE_PICKUP_HOURS } from '@/constants/pickupScheduleDefaults';
import { loadPersistedConfig, persistConfig } from '@/lib/configPersistence';
import type {
  StoreStatus,
  UiFeatures,
  PosterConfig,
  GarmentDisplayOverride,
  CustomCatalogItem,
  CheckoutTimeSlot,
  StorePickupHours,
} from '@/types/appConfig';
import type { PilotModules } from '@/types/pilotModules';
import { hasFirebaseConfig } from '@/services/firebase';
import { subscribeRemotePilotConfig } from '@/services/remoteConfigFirestore';

export type PhaseConfig = {
  isPhase1Active: boolean;
  isPhase2Active: boolean;
  isPhase3Active: boolean;
  isPhase4Active: boolean;
};

export const GARMENT_PRICE_KEYS = [
  'tshirt',
  'polo',
  'trousers',
  'kids',
  'underwear',
  'shorts',
  'dress',
  'jacket',
  'sports',
  'thobe',
  'abaya',
  'duvet',
  'beddingSet',
  'curtains',
] as const;

export type GarmentPriceKey = (typeof GARMENT_PRICE_KEYS)[number];

export type PriceList = Record<GarmentPriceKey, number>;

export type DeliveryConfig = {
  freeDeliveryThreshold: number;
  deliveryFee: number;
};

export type GarmentOverridesMap = Partial<
  Record<GarmentPriceKey, GarmentDisplayOverride>
>;

export type ConfigState = {
  storeStatus: StoreStatus;
  closureMessageEn: string;
  closureMessageAr: string;
  maintenanceMessageEn: string;
  maintenanceMessageAr: string;
  uiFeatures: UiFeatures;
  posters: PosterConfig[];
  customItems: CustomCatalogItem[];
  garmentOverrides: GarmentOverridesMap;
  phases: PhaseConfig;
  prices: PriceList;
  washIronMultiplier: number;
  dryCleanMultiplier: number;
  delivery: DeliveryConfig;
  /** Roadmap feature gates surfaced in-app and from admin tooling. */
  pilotModules: PilotModules;
  /** Enabled pickup templates for scheduled checkout (`HH:mm`). */
  timeSlots: CheckoutTimeSlot[];
  /** Store open window for ASAP pickup estimation. */
  storePickupHours: StorePickupHours;
};

type ConfigUpdate = Partial<ConfigState> & {
  phases?: Partial<PhaseConfig>;
  prices?: Partial<PriceList>;
  delivery?: Partial<DeliveryConfig>;
  uiFeatures?: Partial<UiFeatures>;
  garmentOverrides?: Partial<GarmentOverridesMap>;
  pilotModules?: Partial<PilotModules>;
  timeSlots?: CheckoutTimeSlot[];
  storePickupHours?: Partial<StorePickupHours>;
};

export type ConfigContextValue = {
  config: ConfigState;
  updateConfig: (update: ConfigUpdate) => void;
  replacePosters: (posters: PosterConfig[]) => void;
  replaceCustomItems: (items: CustomCatalogItem[]) => void;
  resetToDefaults: () => void;
  hydrated: boolean;
  /** Last time remote pilot flags synced from Firestore `config/global` (ms), if available. */
  remotePilotSyncedAt: number | null;
};

const defaultPrices: PriceList = {
  tshirt: 3,
  polo: 3,
  trousers: 4,
  kids: 2,
  underwear: 2,
  shorts: 3,
  dress: 5,
  jacket: 6,
  sports: 4,
  thobe: 6,
  abaya: 8,
  duvet: 20,
  beddingSet: 15,
  curtains: 25,
};

export function buildInitialConfig(): ConfigState {
  return {
    storeStatus: 'open',
    closureMessageEn: 'We are closed right now and are not accepting orders.',
    closureMessageAr: 'المتجر مغلق حالياً ولا يقبل طلبات جديدة.',
    maintenanceMessageEn:
      'We are upgrading our systems. Ordering is paused — please check back soon.',
    maintenanceMessageAr:
      'نقوم بصيانة وتحسين الخدمة. الطلبات متوقفة مؤقتاً — نرجو المعاودة لاحقاً.',
    uiFeatures: { ...DEFAULT_UI_FEATURES },
    posters: createDefaultPosters(),
    customItems: createDefaultCustomItems(),
    garmentOverrides: { ...EMPTY_GARMENT_OVERRIDES },
    phases: {
      isPhase1Active: true,
      isPhase2Active: false,
      isPhase3Active: false,
      isPhase4Active: false,
    },
    prices: { ...defaultPrices },
    washIronMultiplier: 1.65,
    dryCleanMultiplier: 2.4,
    delivery: {
      freeDeliveryThreshold: 20,
      deliveryFee: 3,
    },
    pilotModules: { ...DEFAULT_PILOT_MODULES },
    timeSlots: DEFAULT_CHECKOUT_TIME_SLOTS.map((s) => ({ ...s })),
    storePickupHours: { ...DEFAULT_STORE_PICKUP_HOURS },
  };
}

function mergeConfig(
  base: ConfigState,
  partial: Record<string, unknown> | null,
): ConfigState {
  if (!partial) return base;
  const p = partial as Partial<ConfigState>;
  const next: ConfigState = {
    ...base,
    ...p,
    storeStatus: (p.storeStatus as StoreStatus) ?? base.storeStatus,
    closureMessageEn: (p.closureMessageEn as string) ?? base.closureMessageEn,
    closureMessageAr: (p.closureMessageAr as string) ?? base.closureMessageAr,
    maintenanceMessageEn:
      (p.maintenanceMessageEn as string) ?? base.maintenanceMessageEn,
    maintenanceMessageAr:
      (p.maintenanceMessageAr as string) ?? base.maintenanceMessageAr,
    phases: { ...base.phases, ...p.phases },
    prices: { ...base.prices, ...p.prices },
    delivery: { ...base.delivery, ...p.delivery },
    uiFeatures: {
      ...base.uiFeatures,
      ...(p.uiFeatures ?? {}),
    },
    pilotModules: {
      ...base.pilotModules,
      ...(p.pilotModules ?? {}),
    },
    timeSlots: Array.isArray(p.timeSlots) ? coerceTimeSlots(p.timeSlots) : base.timeSlots,
    storePickupHours: {
      ...base.storePickupHours,
      ...(p.storePickupHours && typeof p.storePickupHours === 'object'
        ? {
            open:
              typeof (p.storePickupHours as StorePickupHours).open === 'string'
                ? String((p.storePickupHours as StorePickupHours).open).slice(0, 5)
                : base.storePickupHours.open,
            close:
              typeof (p.storePickupHours as StorePickupHours).close === 'string'
                ? String((p.storePickupHours as StorePickupHours).close).slice(0, 5)
                : base.storePickupHours.close,
          }
        : {}),
    },
    garmentOverrides: {
      ...base.garmentOverrides,
      ...(p.garmentOverrides ?? {}),
    },
    customItems: Array.isArray(p.customItems)
      ? (p.customItems as CustomCatalogItem[])
      : base.customItems,
    posters: Array.isArray(p.posters) ? (p.posters as PosterConfig[]) : base.posters,
    washIronMultiplier: p.washIronMultiplier ?? base.washIronMultiplier,
    dryCleanMultiplier: p.dryCleanMultiplier ?? base.dryCleanMultiplier,
  };
  return next;
}

function coerceTimeSlots(raw: unknown): CheckoutTimeSlot[] {
  if (!Array.isArray(raw)) return DEFAULT_CHECKOUT_TIME_SLOTS.map((s) => ({ ...s }));
  const out: CheckoutTimeSlot[] = [];
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    const id = typeof r.id === 'string' && r.id ? r.id : `slot_${out.length}`;
    const startTime = typeof r.startTime === 'string' ? r.startTime.slice(0, 5) : '09:00';
    const endTime = typeof r.endTime === 'string' ? r.endTime.slice(0, 5) : '11:00';
    const enabled = r.enabled !== false;
    let daysOfWeek: number[] | undefined;
    if (Array.isArray(r.daysOfWeek)) {
      const d = r.daysOfWeek
        .map((n) => Number(n))
        .filter((n) => Number.isFinite(n) && n >= 0 && n <= 6);
      if (d.length) daysOfWeek = d;
    }
    out.push({
      id,
      startTime,
      endTime,
      ...(daysOfWeek ? { daysOfWeek } : {}),
      enabled,
    });
    if (out.length >= 24) break;
  }
  return out.length ? out : DEFAULT_CHECKOUT_TIME_SLOTS.map((s) => ({ ...s }));
}

export function isStoreAcceptingOrders(config: ConfigState): boolean {
  return config.storeStatus === 'open';
}

const ConfigContext = createContext<ConfigContextValue | undefined>(undefined);

export function ConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<ConfigState>(buildInitialConfig);
  const [hydrated, setHydrated] = useState(false);
  const [remotePilotSyncedAt, setRemotePilotSyncedAt] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const stored = await loadPersistedConfig();
      if (!cancelled && stored) {
        setConfig((prev) => mergeConfig(prev, stored));
      }
      if (!cancelled) setHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated || !hasFirebaseConfig()) return;
    const unsub = subscribeRemotePilotConfig(
      (snap) => {
        setRemotePilotSyncedAt(Date.now());
        if (Object.keys(snap.pilotModulesPartial).length === 0) return;
        setConfig((prev) => {
          const next: ConfigState = {
            ...prev,
            pilotModules: { ...prev.pilotModules, ...snap.pilotModulesPartial },
          };
          persistConfig(next);
          return next;
        });
      },
      () => {
        // ignore transient listener errors — local config continues to apply
      },
    );
    return () => unsub();
  }, [hydrated]);

  const persist = useCallback((next: ConfigState) => {
    void persistConfig(next);
  }, []);

  const updateConfig = useCallback(
    (update: ConfigUpdate) => {
      setConfig((prev) => {
        const next: ConfigState = {
          ...prev,
          ...update,
          phases: { ...prev.phases, ...update.phases },
          prices: { ...prev.prices, ...update.prices },
          delivery: { ...prev.delivery, ...update.delivery },
          uiFeatures: { ...prev.uiFeatures, ...update.uiFeatures },
          pilotModules: { ...prev.pilotModules, ...update.pilotModules },
          garmentOverrides: {
            ...prev.garmentOverrides,
            ...update.garmentOverrides,
          },
          posters: update.posters ?? prev.posters,
          timeSlots: update.timeSlots ?? prev.timeSlots,
          storePickupHours: { ...prev.storePickupHours, ...update.storePickupHours },
          washIronMultiplier:
            update.washIronMultiplier ?? prev.washIronMultiplier,
          dryCleanMultiplier:
            update.dryCleanMultiplier ?? prev.dryCleanMultiplier,
        };
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const replacePosters = useCallback(
    (posters: PosterConfig[]) => {
      setConfig((prev) => {
        const next = { ...prev, posters };
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const replaceCustomItems = useCallback(
    (items: CustomCatalogItem[]) => {
      setConfig((prev) => {
        const next = { ...prev, customItems: items };
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const resetToDefaults = useCallback(() => {
    const fresh = buildInitialConfig();
    setConfig(fresh);
    persist(fresh);
  }, [persist]);

  const value: ConfigContextValue = {
    config,
    updateConfig,
    replacePosters,
    replaceCustomItems,
    resetToDefaults,
    hydrated,
    remotePilotSyncedAt,
  };

  return (
    <ConfigContext.Provider value={value}>{children}</ConfigContext.Provider>
  );
}

export function useConfig(): ConfigContextValue {
  const ctx = useContext(ConfigContext);
  if (!ctx) {
    throw new Error('useConfig must be used within a ConfigProvider');
  }
  return ctx;
}

/** Resolve poster subtitle with free-delivery threshold placeholder */
export function formatPosterSubtitle(
  text: string,
  deliveryThreshold: number,
): string {
  return text.replace(/\{\{threshold\}\}/g, String(deliveryThreshold));
}
