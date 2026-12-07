export type StoreStatus = 'open' | 'closed' | 'maintenance';

/** Checkout pickup window templates (`HH:mm` 24h, store-local). */
export type CheckoutTimeSlot = {
  id: string;
  startTime: string;
  endTime: string;
  /** If omitted or empty → applies every weekday. Uses JS Sunday=0..Saturday=6. */
  daysOfWeek?: number[];
  enabled?: boolean;
};

/** Store pickup hours for ASAP window copy (same day parsing). */
export type StorePickupHours = {
  open: string;
  close: string;
};

export type HomeFeatureKey =
  | 'urgencyBanner'
  | 'freeDeliveryStrip'
  | 'offersCarousel'
  | 'phaseSections'
  | 'storeCatalog'
  | 'quickReorder'
  | 'quickActions'
  | 'loyaltyCard'
  | 'orderProgress'
  | 'checkoutSummary'
  | 'processTracker'
  | 'zatcaFooter'
  | 'whatsappFab'
  | 'bottomCartBar';

export type UiFeatures = Record<HomeFeatureKey, boolean>;

/** Admin-editable display for catalog garments */
export type GarmentDisplayOverride = {
  hidden?: boolean;
  /** Ionicons glyph name (e.g. shirt-outline) */
  icon?: string;
  /** Remote https URL or local file:// from image picker */
  imageUri?: string | null;
};

export type CatalogCategory =
  | 'essentials'
  | 'formal'
  | 'traditional'
  | 'bedding'
  | 'home'
  | 'accessories'
  | 'shoes'
  | 'specialty';

export type ServiceAvailability = {
  washIron: boolean;
  iron: boolean;
  dryClean: boolean;
};

export type CustomCatalogItem = {
  id: string;
  titleEn: string;
  titleAr: string;
  subtitleEn?: string;
  subtitleAr?: string;
  icon?: string;
  imageUri?: string | null;
  /** Wash & Iron base price (in SAR). Iron and Dry Clean derived via multipliers. */
  basePrice: number;
  enabled: boolean;
  /** Optional category for grouping in the price list. */
  category?: CatalogCategory;
  /** Which services this garment can be processed in. Defaults to all true. */
  services?: ServiceAvailability;
};

/** Promotional carousel / poster */
export type PosterConfig = {
  id: string;
  titleEn: string;
  titleAr: string;
  subtitleEn?: string;
  subtitleAr?: string;
  variant: 'primary' | 'accent';
  icon?: string;
  imageUri?: string | null;
  enabled: boolean;
  sortOrder: number;
};
