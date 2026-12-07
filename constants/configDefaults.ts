import type {
  PosterConfig,
  UiFeatures,
  GarmentDisplayOverride,
  CustomCatalogItem,
  CatalogCategory,
} from '@/types/appConfig';
import type { PilotModules } from '@/types/pilotModules';
import { PILOT_MODULE_KEYS } from '@/types/pilotModules';

export const CONFIG_STORAGE_KEY = 'loomis_app_config_v4';

export const DEFAULT_PILOT_MODULES: PilotModules = PILOT_MODULE_KEYS.reduce(
  (acc, key) => {
    acc[key] = true;
    return acc;
  },
  {} as PilotModules,
);

export const DEFAULT_UI_FEATURES: UiFeatures = {
  urgencyBanner: true,
  freeDeliveryStrip: true,
  offersCarousel: true,
  phaseSections: true,
  storeCatalog: true,
  quickReorder: true,
  quickActions: true,
  loyaltyCard: true,
  orderProgress: true,
  checkoutSummary: true,
  processTracker: true,
  zatcaFooter: true,
  whatsappFab: true,
  bottomCartBar: true,
};

/** Default promotional posters (admin can edit, remove, or add more) */
export function createDefaultPosters(): PosterConfig[] {
  return [
    {
      id: 'poster-default-1',
      titleEn: 'Free Delivery',
      titleAr: 'توصيل مجاني',
      subtitleEn: 'On orders over {{threshold}} SAR',
      subtitleAr: 'للطلبات فوق {{threshold}} ر.س',
      variant: 'primary',
      icon: 'car-outline',
      imageUri: null,
      enabled: true,
      sortOrder: 0,
    },
    {
      id: 'poster-default-2',
      titleEn: 'Weekly Offers',
      titleAr: 'عروض الأسبوع',
      subtitleEn: '30% off Wash & Iron',
      subtitleAr: 'خصم ٣٠٪ على الغسيل والكي',
      variant: 'accent',
      icon: 'pricetag-outline',
      imageUri: null,
      enabled: true,
      sortOrder: 1,
    },
    {
      id: 'poster-default-3',
      titleEn: 'New Customer?',
      titleAr: 'عميل جديد؟',
      subtitleEn: 'First order free',
      subtitleAr: 'أول طلب مجاناً',
      variant: 'primary',
      icon: 'star-outline',
      imageUri: null,
      enabled: true,
      sortOrder: 2,
    },
    {
      id: 'poster-default-4',
      titleEn: 'Special Offer',
      titleAr: 'عرض خاص',
      subtitleEn: '20% off Dry Cleaning',
      subtitleAr: 'خصم ٢٠٪ على التنظيف الجاف',
      variant: 'accent',
      icon: 'gift-outline',
      imageUri: null,
      enabled: true,
      sortOrder: 3,
    },
  ];
}

/** No overrides until admin sets them */
export const EMPTY_GARMENT_OVERRIDES: Record<string, GarmentDisplayOverride> =
  {};

/** Real Loomi catalog (priced in SAR for Wash & Iron). */
type Seed = {
  slug: string;
  titleEn: string;
  titleAr: string;
  basePrice: number;
  category: CatalogCategory;
  icon?: string;
  /** Defaults to all 3 services unless this is set. */
  services?: { washIron?: boolean; iron?: boolean; dryClean?: boolean };
};

const SEED_CATALOG: Seed[] = [
  // --- ESSENTIALS (everyday wear) ---
  { slug: 'socks', titleEn: 'Socks', titleAr: 'جوارب', basePrice: 1.5, category: 'essentials', icon: 'walk-outline', services: { dryClean: false } },
  { slug: 'socks-sport', titleEn: 'Socks (sport)', titleAr: 'جوارب رياضية', basePrice: 1.5, category: 'essentials', icon: 'walk-outline', services: { dryClean: false } },
  { slug: 'face-towel', titleEn: 'Face towel', titleAr: 'منشفة وجه', basePrice: 2.17, category: 'home', icon: 'water-outline' },
  { slug: 'undershirt', titleEn: 'Undershirt', titleAr: 'فانيلة داخلية', basePrice: 3, category: 'essentials', icon: 'shirt-outline' },
  { slug: 'serwal', titleEn: 'Serwal', titleAr: 'سروال', basePrice: 3, category: 'essentials', icon: 'body-outline' },
  { slug: 'boxer', titleEn: 'Boxer', titleAr: 'بوكسر', basePrice: 3, category: 'essentials', icon: 'ellipse-outline', services: { dryClean: false } },
  { slug: 'gloves', titleEn: 'Gloves (2 pcs)', titleAr: 'قفازات (قطعتين)', basePrice: 3, category: 'accessories', icon: 'hand-left-outline' },
  { slug: 'underwear', titleEn: 'Underwear', titleAr: 'ملابس داخلية', basePrice: 3, category: 'essentials', icon: 'ellipse-outline', services: { dryClean: false } },
  { slug: 'mask', titleEn: 'Mask', titleAr: 'كمامة', basePrice: 3, category: 'accessories', icon: 'medical-outline', services: { dryClean: false } },
  { slug: 'bra', titleEn: 'Bra', titleAr: 'حمالة صدر', basePrice: 3, category: 'essentials', icon: 'heart-outline' },
  { slug: 'tie', titleEn: 'Tie', titleAr: 'ربطة عنق', basePrice: 4, category: 'formal', icon: 'business-outline' },
  { slug: 'scarf', titleEn: 'Scarf', titleAr: 'وشاح', basePrice: 4, category: 'accessories', icon: 'reorder-three-outline' },
  { slug: 'kids-trouser', titleEn: 'Kids trouser', titleAr: 'بنطال أطفال', basePrice: 4.35, category: 'essentials', icon: 'happy-outline' },
  { slug: 'shirt', titleEn: 'Shirt', titleAr: 'قميص', basePrice: 5, category: 'essentials', icon: 'shirt-outline' },
  { slug: 'pillow-case', titleEn: 'Pillow case', titleAr: 'كيس وسادة', basePrice: 5, category: 'bedding', icon: 'bed-outline' },
  { slug: 'trouser', titleEn: 'Trouser', titleAr: 'بنطال', basePrice: 5, category: 'essentials', icon: 'body-outline' },
  { slug: 'hand-towel', titleEn: 'Hand towel', titleAr: 'منشفة يد', basePrice: 5, category: 'home', icon: 'water-outline' },
  { slug: 'short', titleEn: 'Short', titleAr: 'شورت', basePrice: 5, category: 'essentials', icon: 'cut-outline', services: { dryClean: false } },
  { slug: 'shirt-sport', titleEn: 'Shirt (sport)', titleAr: 'قميص رياضي', basePrice: 5, category: 'essentials', icon: 'shirt-outline', services: { dryClean: false } },
  { slug: 'short-sport', titleEn: 'Short (sport)', titleAr: 'شورت رياضي', basePrice: 5, category: 'essentials', icon: 'basketball-outline', services: { dryClean: false } },
  { slug: 'trouser-sport', titleEn: 'Trouser (sport)', titleAr: 'بنطال رياضي', basePrice: 5, category: 'essentials', icon: 'basketball-outline', services: { dryClean: false } },
  { slug: 'vest', titleEn: 'Vest', titleAr: 'صدرية', basePrice: 5, category: 'essentials', icon: 'shirt-outline' },
  { slug: 'tshirt', titleEn: 'T-shirt', titleAr: 'تي شيرت', basePrice: 5, category: 'essentials', icon: 'shirt-outline' },
  { slug: 'spot-service', titleEn: 'Spot service', titleAr: 'إزالة بقعة', basePrice: 5, category: 'specialty', icon: 'sparkles-outline' },
  { slug: 'kids-shirt', titleEn: 'Kids shirt', titleAr: 'قميص أطفال', basePrice: 5, category: 'essentials', icon: 'happy-outline' },
  { slug: 'bejama', titleEn: 'Bejama', titleAr: 'بيجاما', basePrice: 6, category: 'essentials', icon: 'moon-outline' },
  { slug: 'ladies-trouser', titleEn: 'Ladies trouser', titleAr: 'بنطال نسائي', basePrice: 6, category: 'essentials', icon: 'woman-outline' },
  { slug: 'pakistani-suit', titleEn: 'Pakistani suit', titleAr: 'بدلة باكستانية', basePrice: 8, category: 'formal', icon: 'briefcase-outline' },
  { slug: 'lab-coat', titleEn: 'Lab coat', titleAr: 'معطف مختبر', basePrice: 8, category: 'formal', icon: 'medkit-outline' },
  { slug: 'towel-medium', titleEn: 'Towel (medium)', titleAr: 'منشفة متوسطة', basePrice: 8, category: 'home', icon: 'water-outline' },
  { slug: 'ezar', titleEn: 'Ezar', titleAr: 'إزار', basePrice: 8, category: 'traditional', icon: 'shirt-outline' },
  { slug: 'pullover', titleEn: 'Pullover', titleAr: 'بلوفر', basePrice: 8, category: 'essentials', icon: 'shirt-outline' },
  { slug: 'overall', titleEn: 'Overall', titleAr: 'أوفرول', basePrice: 9, category: 'formal', icon: 'shirt-outline' },
  { slug: 'maryol', titleEn: 'Maryol', titleAr: 'مريول', basePrice: 9, category: 'formal', icon: 'shirt-outline' },
  { slug: 'mop', titleEn: 'Mop', titleAr: 'ممسحة', basePrice: 9, category: 'home', icon: 'brush-outline', services: { dryClean: false } },
  { slug: 'skirt', titleEn: 'Skirt', titleAr: 'تنورة', basePrice: 10, category: 'essentials', icon: 'woman-outline' },
  { slug: 'hoodie', titleEn: 'Hoodie', titleAr: 'هودي', basePrice: 10, category: 'essentials', icon: 'shirt-outline' },
  { slug: 'blouse', titleEn: 'Blouse', titleAr: 'بلوزة', basePrice: 10, category: 'essentials', icon: 'woman-outline' },
  { slug: 'pillow', titleEn: 'Pillow', titleAr: 'وسادة', basePrice: 10, category: 'bedding', icon: 'bed-outline' },
  { slug: 'towel', titleEn: 'Towel', titleAr: 'منشفة', basePrice: 10, category: 'home', icon: 'water-outline' },
  { slug: 'military-suit', titleEn: 'Military suit', titleAr: 'بدلة عسكرية', basePrice: 10, category: 'formal', icon: 'shield-half-outline' },
  { slug: 'ladies-shirt', titleEn: 'Ladies shirt', titleAr: 'قميص نسائي', basePrice: 10, category: 'essentials', icon: 'woman-outline' },
  { slug: 'bed-sheet-small', titleEn: 'Bed sheet (small)', titleAr: 'شرشف صغير', basePrice: 10, category: 'bedding', icon: 'bed-outline' },
  { slug: 'track-suit', titleEn: 'Track suit', titleAr: 'بدلة رياضية', basePrice: 10, category: 'essentials', icon: 'basketball-outline' },
  { slug: 'uniform', titleEn: 'Uniform', titleAr: 'يونيفورم', basePrice: 10, category: 'formal', icon: 'shirt-outline' },
  { slug: 'bath-mat', titleEn: 'Bath mat', titleAr: 'سجادة حمام', basePrice: 10, category: 'home', icon: 'square-outline' },
  { slug: 'bathrobe', titleEn: 'Bathrobe', titleAr: 'روب حمام', basePrice: 11, category: 'essentials', icon: 'shirt-outline' },
  { slug: 'meshlah', titleEn: 'Meshlah', titleAr: 'مشلح', basePrice: 12, category: 'traditional', icon: 'shirt-outline' },
  { slug: 'jacket', titleEn: 'Jacket', titleAr: 'جاكيت', basePrice: 12, category: 'essentials', icon: 'briefcase-outline' },
  { slug: 'infant-bodysuit', titleEn: 'Infant bodysuit', titleAr: 'لباس رضيع', basePrice: 12, category: 'essentials', icon: 'happy-outline' },
  { slug: 'military-jacket', titleEn: 'Military jacket', titleAr: 'جاكيت عسكري', basePrice: 12, category: 'formal', icon: 'shield-half-outline' },
  { slug: 'bed-sheet-big', titleEn: 'Bed sheet (big)', titleAr: 'شرشف كبير', basePrice: 15, category: 'bedding', icon: 'bed-outline' },
  { slug: 'curtain', titleEn: 'Curtain', titleAr: 'ستارة', basePrice: 15, category: 'home', icon: 'grid-outline' },
  { slug: 'coat', titleEn: 'Coat', titleAr: 'معطف', basePrice: 15, category: 'formal', icon: 'briefcase-outline' },
  { slug: 'table-cover', titleEn: 'Table cover', titleAr: 'غطاء طاولة', basePrice: 15, category: 'home', icon: 'square-outline' },
  { slug: 'seat-cover-big', titleEn: 'Seat cover (big)', titleAr: 'غطاء مقعد كبير', basePrice: 15, category: 'home', icon: 'square-outline' },
  { slug: 'abaya', titleEn: 'Abaya', titleAr: 'عباية', basePrice: 17, category: 'traditional', icon: 'woman-outline' },
  { slug: 'mens-suit-2pc', titleEn: "Men's suit (2 pcs)", titleAr: 'بدلة رجالي (قطعتين)', basePrice: 17, category: 'formal', icon: 'briefcase-outline' },
  { slug: 'special-carpet', titleEn: 'Special carpet (1m²)', titleAr: 'سجادة خاصة (1 م²)', basePrice: 17.39, category: 'home', icon: 'square-outline', services: { iron: false } },
  { slug: 'overcoat', titleEn: 'Overcoat', titleAr: 'معطف طويل', basePrice: 20, category: 'formal', icon: 'briefcase-outline' },
  { slug: 'dress', titleEn: 'Dress', titleAr: 'فستان', basePrice: 20, category: 'formal', icon: 'woman-outline' },
  { slug: 'kids-dress', titleEn: 'Kids dress', titleAr: 'فستان أطفال', basePrice: 20, category: 'essentials', icon: 'happy-outline' },
  { slug: 'fur', titleEn: 'Fur', titleAr: 'فرو', basePrice: 20, category: 'specialty', icon: 'snow-outline' },
  { slug: 'duvet-cover', titleEn: 'Duvet cover', titleAr: 'غطاء لحاف', basePrice: 20, category: 'bedding', icon: 'bed-outline' },
  { slug: 'bed-cover-single', titleEn: 'Bed cover (single)', titleAr: 'غطاء سرير مفرد', basePrice: 20, category: 'bedding', icon: 'bed-outline' },
  { slug: 'sleep-dress', titleEn: 'Sleep dress', titleAr: 'فستان نوم', basePrice: 20, category: 'essentials', icon: 'moon-outline' },
  { slug: 'women-suit', titleEn: 'Women suit', titleAr: 'بدلة نسائية', basePrice: 22, category: 'formal', icon: 'woman-outline' },
  { slug: 'blanket-small', titleEn: 'Blanket (small)', titleAr: 'بطانية صغيرة', basePrice: 25, category: 'bedding', icon: 'bed-outline' },
  { slug: 'bed-cover-queen', titleEn: 'Bed cover (queen)', titleAr: 'غطاء سرير كوين', basePrice: 25, category: 'bedding', icon: 'bed-outline' },
  { slug: 'bag', titleEn: 'Bag', titleAr: 'حقيبة', basePrice: 28, category: 'accessories', icon: 'briefcase-outline', services: { iron: false } },
  { slug: 'shoes', titleEn: 'Shoes', titleAr: 'حذاء', basePrice: 28, category: 'shoes', icon: 'footsteps-outline', services: { iron: false } },
  { slug: 'shoes-sport', titleEn: 'Shoes (sport)', titleAr: 'حذاء رياضي', basePrice: 28, category: 'shoes', icon: 'footsteps-outline', services: { iron: false } },
  { slug: 'duvet', titleEn: 'Duvet', titleAr: 'لحاف', basePrice: 28, category: 'bedding', icon: 'bed-outline' },
  { slug: 'blanket-big', titleEn: 'Blanket (big)', titleAr: 'بطانية كبيرة', basePrice: 30, category: 'bedding', icon: 'bed-outline' },
  { slug: 'mattress-small', titleEn: 'Mattress (small)', titleAr: 'مرتبة صغيرة', basePrice: 30, category: 'bedding', icon: 'bed-outline', services: { iron: false } },
  { slug: 'bed-cover-king', titleEn: 'Bed cover (king)', titleAr: 'غطاء سرير كينج', basePrice: 35, category: 'bedding', icon: 'bed-outline' },
  { slug: 'mattress-medium', titleEn: 'Mattress (medium)', titleAr: 'مرتبة متوسطة', basePrice: 40, category: 'bedding', icon: 'bed-outline', services: { iron: false } },
  { slug: 'felt', titleEn: 'Felt', titleAr: 'لباد', basePrice: 40, category: 'home', icon: 'square-outline' },
  { slug: 'mattress-big', titleEn: 'Mattress (big)', titleAr: 'مرتبة كبيرة', basePrice: 50, category: 'bedding', icon: 'bed-outline', services: { iron: false } },
  { slug: 'night-dress', titleEn: 'Night dress', titleAr: 'فستان سهرة', basePrice: 55, category: 'specialty', icon: 'star-outline' },
  { slug: 'crystal-dress', titleEn: 'Crystal dress', titleAr: 'فستان كريستال', basePrice: 65, category: 'specialty', icon: 'diamond-outline' },
  { slug: 'wedding-dress', titleEn: 'Wedding dress', titleAr: 'فستان زفاف', basePrice: 200, category: 'specialty', icon: 'heart-outline' },

  // --- TRADITIONAL (thobe family — keyed at price tiers from screenshots) ---
  { slug: 'taqia', titleEn: 'Taqia', titleAr: 'طاقية', basePrice: 1.74, category: 'traditional', icon: 'ellipse-outline' },
  { slug: 'cap', titleEn: 'Cap', titleAr: 'كاب', basePrice: 2.61, category: 'accessories', icon: 'ellipse-outline' },
  { slug: 'thobe-small', titleEn: 'Thobe (small)', titleAr: 'ثوب صغير', basePrice: 4.35, category: 'traditional', icon: 'shirt-outline' },
  { slug: 'shummagh', titleEn: 'Shummagh / Gutrah', titleAr: 'شماغ / غترة', basePrice: 5, category: 'traditional', icon: 'shirt-outline' },
  { slug: 'thobe', titleEn: 'Thobe', titleAr: 'ثوب', basePrice: 5, category: 'traditional', icon: 'shirt-outline' },
  { slug: 'ihram', titleEn: 'Ihram', titleAr: 'إحرام', basePrice: 5, category: 'traditional', icon: 'shirt-outline' },
  { slug: 'thobe-winter-small', titleEn: 'Thobe winter (small)', titleAr: 'ثوب شتوي صغير', basePrice: 5, category: 'traditional', icon: 'shirt-outline' },
  { slug: 'thobe-winter', titleEn: 'Thobe (winter)', titleAr: 'ثوب شتوي', basePrice: 6, category: 'traditional', icon: 'shirt-outline' },
  { slug: 'niqab-hijab', titleEn: 'Niqab / Hijab', titleAr: 'نقاب / حجاب', basePrice: 6, category: 'traditional', icon: 'woman-outline' },
  { slug: 'thobe-color', titleEn: 'Thobe (colored)', titleAr: 'ثوب ملون', basePrice: 6, category: 'traditional', icon: 'shirt-outline' },
  { slug: 'seat-cover-small', titleEn: 'Seat cover (small)', titleAr: 'غطاء مقعد صغير', basePrice: 7, category: 'home', icon: 'square-outline' },
  { slug: 'winter-ghotrah', titleEn: 'Winter ghotrah', titleAr: 'غترة شتوية', basePrice: 7, category: 'traditional', icon: 'shirt-outline' },
  { slug: 'prayer-rug', titleEn: 'Prayer rug', titleAr: 'سجادة صلاة', basePrice: 8, category: 'home', icon: 'square-outline' },
  { slug: 'carpet', titleEn: 'Carpet (1m²)', titleAr: 'سجادة (1 م²)', basePrice: 10, category: 'home', icon: 'square-outline', services: { iron: false } },
];

export function createDefaultCustomItems(): CustomCatalogItem[] {
  return SEED_CATALOG.map((s) => ({
    id: `loomi-${s.slug}`,
    titleEn: s.titleEn,
    titleAr: s.titleAr,
    subtitleEn: '',
    subtitleAr: '',
    icon: s.icon ?? 'shirt-outline',
    imageUri: null,
    basePrice: s.basePrice,
    enabled: true,
    category: s.category,
    services: {
      washIron: s.services?.washIron ?? true,
      iron: s.services?.iron ?? true,
      dryClean: s.services?.dryClean ?? true,
    },
  }));
}

export const CATALOG_CATEGORY_LABELS: Record<CatalogCategory, { en: string; ar: string }> = {
  essentials: { en: 'Everyday essentials', ar: 'القطع اليومية' },
  formal: { en: 'Formal & business', ar: 'الرسمي والأعمال' },
  traditional: { en: 'Thobes & traditional', ar: 'الثوب والتراثي' },
  bedding: { en: 'Bedding & sheets', ar: 'المفارش والبطانيات' },
  home: { en: 'Home & linens', ar: 'البيت والمفروشات' },
  accessories: { en: 'Accessories', ar: 'إكسسوارات' },
  shoes: { en: 'Shoes & bags', ar: 'الأحذية والحقائب' },
  specialty: { en: 'Specialty & couture', ar: 'التخصصي والكوتور' },
};
