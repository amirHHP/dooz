/**
 * Dooz Two-Sided Pattern Marketplace Types & Fabric Consumption Calculator
 */

export type ProductCategory =
  | 'TOPS_BLOUSES'
  | 'DRESSES'
  | 'OUTERWEAR'
  | 'SKIRTS'
  | 'TROUSERS';

export const CATEGORY_LABELS_FA: Record<ProductCategory, string> = {
  TOPS_BLOUSES: 'شومیز و بلوز',
  DRESSES: 'پیراهن مجلسی و روزمره',
  OUTERWEAR: 'مانتو، پالتو و بارانی',
  SKIRTS: 'دامن',
  TROUSERS: 'شلوار',
};

export type PatternDifficulty =
  | 'BEGINNER'
  | 'INTERMEDIATE'
  | 'ADVANCED'
  | 'MASTER';

export const DIFFICULTY_LABELS_FA: Record<PatternDifficulty, string> = {
  BEGINNER: 'مبتدی',
  INTERMEDIATE: 'متوسط',
  ADVANCED: 'پیشرفته',
  MASTER: 'استادکار',
};

export type FitFeedbackEnum = 'RUNS_SMALL' | 'TRUE_TO_SIZE' | 'RUNS_LARGE';

export const FIT_FEEDBACK_LABELS_FA: Record<FitFeedbackEnum, string> = {
  RUNS_SMALL: 'کوچک‌تر از اندازه (جذب)',
  TRUE_TO_SIZE: 'مطابق اندازه واقعی',
  RUNS_LARGE: 'بزرگ‌تر از اندازه (آزاد)',
};

export type PrintOrderStatus =
  | 'PENDING_PRINT'
  | 'PRINTING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED';

export const PRINT_ORDER_STATUS_LABELS_FA: Record<PrintOrderStatus, string> = {
  PENDING_PRINT: 'در صف چاپ پلاتر',
  PRINTING: 'در حال چاپ و بسته‌بندی',
  SHIPPED: 'ارسال شده با پست پیشتاز',
  DELIVERED: 'تحویل داده شده',
  CANCELLED: 'لغو شده',
};

export type FabricPatternType = 'SOLID' | 'ONE_WAY' | 'VELVET' | 'PLAID' | 'STRIPES';

export interface FabricCalculationParams {
  bodiceLength?: number;
  skirtLength?: number;
  sleeveLength?: number;
  size?: number;
  fabricWidth?: 110 | 150 | number;
  fabricPattern?: FabricPatternType | string;
  allowanceCm?: number;
}

export interface FabricCalculationResult {
  fabricWidth: number;
  fabricPattern: FabricPatternType | string;
  size: number;
  baseLengthCm: number;
  patternMultiplier: number;
  finalLengthCm: number;
  finalMeters: number;
  layoutType: 'PARALLEL' | 'STACKED';
  warning: string | null;
  wastagePercentage: number;
}

/**
 * Deterministic fabric consumption algorithm matching tests/harness/fabric-math.mjs exactly.
 */
export function calculateFabricConsumption(params: FabricCalculationParams = {}): FabricCalculationResult {
  const {
    bodiceLength = 42,
    skirtLength = 65,
    sleeveLength = 60,
    size = 40,
    fabricWidth = 150,
    fabricPattern = 'SOLID',
    allowanceCm = 20,
  } = params;

  // Determine nap / pattern multiplier
  let patternMultiplier = 1.0;
  if (fabricPattern === 'ONE_WAY' || fabricPattern === 'VELVET') {
    patternMultiplier = 1.15; // +15%
  } else if (fabricPattern === 'PLAID' || fabricPattern === 'STRIPES') {
    patternMultiplier = 1.20; // +20%
  }

  // Base lengths in cm
  const isWide = fabricWidth >= 140;
  const isLargeSize = size >= 48;

  let baseLengthCm = 0;
  let layoutType: 'PARALLEL' | 'STACKED' = 'PARALLEL';
  let warning: string | null = null;

  if (isWide) {
    // 150cm roll: front and back panels can generally nest side-by-side
    baseLengthCm = bodiceLength + skirtLength + sleeveLength + allowanceCm;
    if (isLargeSize) {
      baseLengthCm += 15;
    }
  } else {
    // 110cm roll: narrow bolt cannot nest side-by-side
    if (isLargeSize) {
      layoutType = 'STACKED';
      // Front and back panels must be stacked completely vertically
      baseLengthCm = (bodiceLength * 2) + (skirtLength * 2) + sleeveLength + allowanceCm + 15;
      warning = 'نیاز به چیدمان متوالی (Stacked Layout) به دلیل عرض کم پارچه و سایز بالا';
    } else {
      // Moderate size on 110cm: Ratio ~1.55x compared to 150cm roll
      const wideBase = bodiceLength + skirtLength + sleeveLength + allowanceCm;
      baseLengthCm = wideBase * 1.55;
    }
  }

  const finalLengthCm = Math.round(baseLengthCm * patternMultiplier);
  const finalMeters = Math.max(0.5, Number((finalLengthCm / 100).toFixed(2)));

  return {
    fabricWidth,
    fabricPattern,
    size,
    baseLengthCm,
    patternMultiplier,
    finalLengthCm,
    finalMeters,
    layoutType,
    warning,
    wastagePercentage: isWide ? 12 : 18,
  };
}

export interface PatternStepData {
  id: string;
  stepOrder: number;
  title: string;
  description: string;
  illustrationUrl?: string | null;
  technicalDetails?: any;
}

export interface ReviewData {
  id: string;
  userId: string;
  patternId: string;
  rating: number;
  fitFeedback: FitFeedbackEnum | string;
  title?: string | null;
  comment: string;
  createdAt: string | Date;
  user?: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
  isVerifiedPurchase?: boolean;
}

export interface MarketplacePattern {
  id: string;
  creatorId: string;
  title: string;
  slug: string;
  description: string;
  category: ProductCategory | string;
  baseBlock?: string | null;
  draftingMethod: 'MULLER' | 'METRIC' | 'GRLAWEIN' | string;
  fitType: 'TIGHT' | 'CLASSIC' | 'LOOSE' | string;
  difficulty: PatternDifficulty | string;
  price: number; // In Toman (0 = Free)
  coverImage: string;
  galleryImages: string[];
  technicalFlatFront: string;
  technicalFlatBack: string;
  fabricRequirements?: any;
  attachmentType?: string;
  parametricConfig?: any;
  blueprintPdfUrl?: string | null;
  printEnabled?: boolean;
  printAddonPrice?: number;
  supportedSizes?: string[];
  hasSeamAllowance?: boolean;
  fileFormats?: string[];
  a4PdfUrl?: string | null;
  a0PdfUrl?: string | null;
  dxfFileUrl?: string | null;
  previewSheetUrl?: string | null;
  isVerified?: boolean;
  isPublished?: boolean;
  salesCount?: number;
  createdAt?: string | Date;
  updatedAt?: string | Date;
  creator?: {
    id: string;
    name?: string | null;
    email?: string | null;
    bio?: string | null;
  };
  steps?: PatternStepData[];
  reviews?: ReviewData[];
  _count?: {
    reviews?: number;
    purchases?: number;
  };
}

export interface PrintOrderData {
  id: string;
  userId: string;
  patternId: string;
  purchaseId?: string | null;
  selectedSizes: string[];
  paperFormat: string;
  recipientName: string;
  recipientPhone: string;
  province: string;
  city: string;
  address: string;
  postalCode: string;
  printCost: number;
  shippingCost: number;
  totalPaid: number;
  status: PrintOrderStatus;
  trackingCode?: string | null;
  createdAt: string | Date;
  updatedAt?: string | Date;
  pattern?: Partial<MarketplacePattern>;
}

export interface CustomPatternRequestData {
  id: string;
  requesterId: string;
  title: string;
  description: string;
  referenceImageUrl?: string | null;
  budgetToman: number;
  preferredFormat: string;
  aiSummary?: any;
  status: string;
  createdAt: string | Date;
  updatedAt?: string | Date;
}

export interface MarketplaceFilterQuery {
  category?: string;
  method?: string;
  difficulty?: string;
  fitType?: string;
  size?: string;
  isFree?: boolean;
  maxPrice?: number;
  q?: string;
}

export const TECHNICAL_FLATS_BY_SLUG: Record<string, { front: string; back: string }> = {
  'classic-tailored-blazer-coat': {
    front: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="100%" height="100%">
      <rect width="400" height="500" fill="#F8FAFC"/>
      <g stroke="#CBD5E1" stroke-width="0.6" opacity="0.5"><line x1="200" y1="20" x2="200" y2="470" stroke-dasharray="6,4"/></g>
      <!-- Sleeves -->
      <path d="M126,92 L78,125 L62,320 L95,326 L116,185 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M274,92 L322,125 L338,320 L305,326 L284,185 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.2" stroke-linejoin="round"/>
      <!-- Cuff buttons -->
      <circle cx="78" cy="306" r="2.2" fill="#0F172A"/><circle cx="80" cy="296" r="2.2" fill="#0F172A"/>
      <circle cx="322" cy="306" r="2.2" fill="#0F172A"/><circle cx="320" cy="296" r="2.2" fill="#0F172A"/>
      <!-- Coat Body -->
      <path d="M162,64 L126,92 L116,185 L126,255 L112,425 L200,425 L200,195 L200,425 L288,425 L274,255 L284,185 L274,92 L238,64 Q200,82 162,64 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Notched English Lapel & Collar -->
      <path d="M162,64 L144,96 L158,108 L142,122 L200,222 L200,195" fill="#F1F5F9" stroke="#0F172A" stroke-width="2" stroke-linejoin="round"/>
      <path d="M238,64 L256,96 L242,108 L258,122 L200,222 L200,195" fill="#F1F5F9" stroke="#0F172A" stroke-width="2" stroke-linejoin="round"/>
      <path d="M162,64 Q200,76 238,64 L232,82 Q200,92 168,82 Z" fill="#E2E8F0" stroke="#0F172A" stroke-width="1.8"/>
      <!-- Center Front Overlap & Buttons -->
      <line x1="208" y1="222" x2="208" y2="425" stroke="#0F172A" stroke-width="1.8"/>
      <line x1="194" y1="222" x2="194" y2="425" stroke="#64748B" stroke-width="1" stroke-dasharray="3,3"/>
      <circle cx="200" cy="242" r="4" fill="#0F172A"/><circle cx="200" cy="285" r="4" fill="#0F172A"/><circle cx="200" cy="328" r="4" fill="#0F172A"/>
      <!-- Princess Seams -->
      <path d="M132,128 Q154,185 152,255 L146,425" fill="none" stroke="#475569" stroke-width="1.5" stroke-dasharray="5,2"/>
      <path d="M268,128 Q246,185 248,255 L254,425" fill="none" stroke="#475569" stroke-width="1.5" stroke-dasharray="5,2"/>
      <!-- Welt Flap Pockets -->
      <rect x="134" y="294" width="38" height="11" rx="1.5" fill="#F8FAFC" stroke="#0F172A" stroke-width="1.8"/>
      <rect x="228" y="294" width="38" height="11" rx="1.5" fill="#F8FAFC" stroke="#0F172A" stroke-width="1.8"/>
    </svg>`,
    back: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="100%" height="100%">
      <rect width="400" height="500" fill="#F8FAFC"/>
      <!-- Back Sleeves with 2-piece seam -->
      <path d="M126,92 L78,125 L62,320 L95,326 L116,185 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M274,92 L322,125 L338,320 L305,326 L284,185 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M98,112 L78,322" fill="none" stroke="#64748B" stroke-width="1.2" stroke-dasharray="4,2"/>
      <path d="M302,112 L322,322" fill="none" stroke="#64748B" stroke-width="1.2" stroke-dasharray="4,2"/>
      <!-- Coat Back Body -->
      <path d="M162,64 Q200,74 238,64 L274,92 L284,185 L274,255 L288,425 L112,425 L126,255 L116,185 L126,92 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Collar Stand Back -->
      <path d="M162,64 Q200,74 238,64 L235,52 Q200,60 165,52 Z" fill="#E2E8F0" stroke="#0F172A" stroke-width="1.8"/>
      <!-- Center Back Seam & Back Vent -->
      <line x1="200" y1="68" x2="200" y2="345" stroke="#0F172A" stroke-width="1.8"/>
      <path d="M200,345 L210,352 L210,425" fill="none" stroke="#0F172A" stroke-width="1.8"/>
      <path d="M200,345 L200,425" fill="none" stroke="#64748B" stroke-width="1.2" stroke-dasharray="3,3"/>
      <!-- Back Princess Seams -->
      <path d="M132,128 Q156,190 154,255 L146,425" fill="none" stroke="#475569" stroke-width="1.5" stroke-dasharray="5,2"/>
      <path d="M268,128 Q244,190 246,255 L254,425" fill="none" stroke="#475569" stroke-width="1.5" stroke-dasharray="5,2"/>
    </svg>`,
  },
  'princess-seam-evening-dress': {
    front: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="100%" height="100%">
      <rect width="400" height="500" fill="#F8FAFC"/>
      <!-- Sculpted Gown Silhouette with Sweetheart Neckline -->
      <path d="M148,58 L166,60 Q200,115 234,60 L252,58 Q246,120 258,155 Q236,190 236,215 L312,445 Q200,470 88,445 L164,215 Q164,190 142,155 Q154,120 148,58 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Princess Seams from Armhole over Bust to Floor Hem -->
      <path d="M148,118 Q174,155 174,192 Q174,260 138,452" fill="none" stroke="#334155" stroke-width="1.8"/>
      <path d="M252,118 Q226,155 226,192 Q226,260 262,452" fill="none" stroke="#334155" stroke-width="1.8"/>
      <!-- Center Front Guideline & Waist Seam Accent -->
      <line x1="200" y1="90" x2="200" y2="458" stroke="#94A3B8" stroke-width="1.1" stroke-dasharray="6,4"/>
      <path d="M164,215 Q200,222 236,215" fill="none" stroke="#64748B" stroke-width="1.2" stroke-dasharray="3,3"/>
      <!-- Hem Topstitch -->
      <path d="M93,436 Q200,460 307,436" fill="none" stroke="#475569" stroke-width="1.2" stroke-dasharray="4,2"/>
    </svg>`,
    back: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="100%" height="100%">
      <rect width="400" height="500" fill="#F8FAFC"/>
      <!-- Back Silhouette with Low V Back -->
      <path d="M148,58 L166,60 L200,145 L234,60 L252,58 Q246,120 258,155 Q236,190 236,215 L312,445 Q200,470 88,445 L164,215 Q164,190 142,155 Q154,120 148,58 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Center Back Seam & Invisible Zipper -->
      <line x1="200" y1="145" x2="200" y2="458" stroke="#0F172A" stroke-width="1.6"/>
      <line x1="200" y1="145" x2="200" y2="305" stroke="#0F172A" stroke-width="3.2" stroke-dasharray="3,3"/>
      <!-- Back Princess Seams -->
      <path d="M150,118 Q174,165 174,215 L142,452" fill="none" stroke="#334155" stroke-width="1.8"/>
      <path d="M250,118 Q226,165 226,215 L258,452" fill="none" stroke="#334155" stroke-width="1.8"/>
      <path d="M93,436 Q200,460 307,436" fill="none" stroke="#475569" stroke-width="1.2" stroke-dasharray="4,2"/>
    </svg>`,
  },
  'bishop-sleeve-blouse': {
    front: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="100%" height="100%">
      <rect width="400" height="500" fill="#F8FAFC"/>
      <!-- Billowing Bishop Sleeves + Tall 6cm Cuffs -->
      <path d="M130,96 Q68,185 72,300 Q88,312 108,300 Q116,220 128,165 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.2" stroke-linejoin="round"/>
      <rect x="72" y="300" width="36" height="32" rx="2" fill="#F1F5F9" stroke="#0F172A" stroke-width="2"/>
      <circle cx="90" cy="310" r="2.2" fill="#0F172A"/><circle cx="90" cy="322" r="2.2" fill="#0F172A"/>
      <path d="M270,96 Q332,185 328,300 Q312,312 292,300 Q284,220 272,165 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.2" stroke-linejoin="round"/>
      <rect x="292" y="300" width="36" height="32" rx="2" fill="#F1F5F9" stroke="#0F172A" stroke-width="2"/>
      <circle cx="310" cy="310" r="2.2" fill="#0F172A"/><circle cx="310" cy="322" r="2.2" fill="#0F172A"/>
      <!-- Gathers at cuff -->
      <path d="M80,290 L82,300 M90,288 L90,300 M100,290 L98,300" stroke="#64748B" stroke-width="1.2"/>
      <path d="M300,290 L302,300 M310,288 L310,300 M320,290 L318,300" stroke="#64748B" stroke-width="1.2"/>
      <!-- Blouse Body -->
      <path d="M168,72 L130,96 L128,165 L136,365 Q200,382 264,365 L272,165 L270,96 L232,72 Q200,90 168,72 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Collar Stand & Pointed Shirt Collar -->
      <path d="M168,72 Q200,88 232,72 L232,88 Q200,102 168,88 Z" fill="#E2E8F0" stroke="#0F172A" stroke-width="1.8"/>
      <path d="M168,72 L154,108 L192,102 L200,88 L208,102 L246,108 L232,72" fill="#F8FAFC" stroke="#0F172A" stroke-width="1.8" stroke-linejoin="round"/>
      <!-- Front Placket & Buttons -->
      <rect x="193" y="94" width="14" height="277" fill="#F8FAFC" stroke="#0F172A" stroke-width="1.4"/>
      <circle cx="200" cy="118" r="2.6" fill="#0F172A"/><circle cx="200" cy="162" r="2.6" fill="#0F172A"/><circle cx="200" cy="206" r="2.6" fill="#0F172A"/><circle cx="200" cy="250" r="2.6" fill="#0F172A"/><circle cx="200" cy="294" r="2.6" fill="#0F172A"/><circle cx="200" cy="338" r="2.6" fill="#0F172A"/>
      <!-- Bust Darts -->
      <line x1="132" y1="188" x2="170" y2="175" stroke="#475569" stroke-width="1.3"/>
      <line x1="268" y1="188" x2="230" y2="175" stroke="#475569" stroke-width="1.3"/>
    </svg>`,
    back: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="100%" height="100%">
      <rect width="400" height="500" fill="#F8FAFC"/>
      <path d="M130,96 Q68,185 72,300 Q88,312 108,300 Q116,220 128,165 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.2" stroke-linejoin="round"/>
      <rect x="72" y="300" width="36" height="32" rx="2" fill="#F1F5F9" stroke="#0F172A" stroke-width="2"/>
      <path d="M270,96 Q332,185 328,300 Q312,312 292,300 Q284,220 272,165 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.2" stroke-linejoin="round"/>
      <rect x="292" y="300" width="36" height="32" rx="2" fill="#F1F5F9" stroke="#0F172A" stroke-width="2"/>
      <!-- Blouse Back Body -->
      <path d="M168,72 Q200,82 232,72 L270,96 L272,165 L264,365 Q200,382 136,365 L128,165 L130,96 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Back Collar Stand -->
      <path d="M168,72 Q200,82 232,72 L229,60 Q200,68 171,60 Z" fill="#E2E8F0" stroke="#0F172A" stroke-width="1.8"/>
      <!-- Shoulder Yoke -->
      <line x1="129" y1="126" x2="271" y2="126" stroke="#0F172A" stroke-width="1.8"/>
      <line x1="129" y1="122" x2="271" y2="122" stroke="#64748B" stroke-width="1" stroke-dasharray="3,2"/>
      <!-- Inverted Box Pleat below yoke -->
      <path d="M192,126 L192,168 M208,126 L208,168 M200,126 L200,260" stroke="#475569" stroke-width="1.4" stroke-dasharray="4,2"/>
    </svg>`,
  },
  'classic-straight-leg-trousers': {
    front: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="100%" height="100%">
      <rect width="400" height="500" fill="#F8FAFC"/>
      <!-- Contoured Waistband -->
      <path d="M126,48 Q200,56 274,48 L274,76 Q200,84 126,76 Z" fill="#F1F5F9" stroke="#0F172A" stroke-width="2.4"/>
      <circle cx="195" cy="62" r="3" fill="#0F172A"/>
      <!-- Belt Loops -->
      <rect x="148" y="47" width="6" height="30" fill="#FFFFFF" stroke="#0F172A" stroke-width="1.3"/>
      <rect x="246" y="47" width="6" height="30" fill="#FFFFFF" stroke="#0F172A" stroke-width="1.3"/>
      <!-- Trouser Legs -->
      <path d="M126,76 Q112,135 112,185 L120,445 L178,445 L194,200 L200,192 L206,200 L222,445 L280,445 L288,185 Q288,135 274,76 Q200,84 126,76 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Front Fly J-Stitch -->
      <path d="M200,79 L200,192 M200,158 Q214,158 214,142 L214,79" fill="none" stroke="#0F172A" stroke-width="1.5" stroke-dasharray="4,2"/>
      <!-- Slanted American Side Pockets -->
      <path d="M142,78 L116,144" fill="none" stroke="#0F172A" stroke-width="1.8"/>
      <path d="M258,78 L284,144" fill="none" stroke="#0F172A" stroke-width="1.8"/>
      <!-- Permanent Crease Lines (خط اتو) -->
      <line x1="154" y1="115" x2="149" y2="445" stroke="#475569" stroke-width="1.3" stroke-dasharray="7,3"/>
      <line x1="246" y1="115" x2="251" y2="445" stroke="#475569" stroke-width="1.3" stroke-dasharray="7,3"/>
      <!-- Hem Topstitch -->
      <line x1="120" y1="436" x2="178" y2="436" stroke="#64748B" stroke-width="1.2" stroke-dasharray="3,2"/>
      <line x1="222" y1="436" x2="280" y2="436" stroke="#64748B" stroke-width="1.2" stroke-dasharray="3,2"/>
    </svg>`,
    back: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="100%" height="100%">
      <rect width="400" height="500" fill="#F8FAFC"/>
      <path d="M126,48 Q200,56 274,48 L274,76 Q200,84 126,76 Z" fill="#F1F5F9" stroke="#0F172A" stroke-width="2.4"/>
      <rect x="148" y="47" width="6" height="30" fill="#FFFFFF" stroke="#0F172A" stroke-width="1.3"/>
      <rect x="246" y="47" width="6" height="30" fill="#FFFFFF" stroke="#0F172A" stroke-width="1.3"/>
      <path d="M126,76 Q112,135 112,185 L120,445 L178,445 L194,200 L200,192 L206,200 L222,445 L280,445 L288,185 Q288,135 274,76 Q200,84 126,76 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Center Back Rise Seam -->
      <line x1="200" y1="79" x2="200" y2="192" stroke="#0F172A" stroke-width="1.8"/>
      <!-- Back Waist Darts -->
      <line x1="162" y1="78" x2="162" y2="116" stroke="#0F172A" stroke-width="1.6"/>
      <line x1="238" y1="78" x2="238" y2="116" stroke="#0F172A" stroke-width="1.6"/>
      <!-- Back Welt Pocket (جیب فیلتابی) -->
      <rect x="220" y="118" width="38" height="6" fill="#E2E8F0" stroke="#0F172A" stroke-width="1.5"/>
      <circle cx="239" cy="121" r="1.8" fill="#0F172A"/>
      <!-- Back Crease Lines -->
      <line x1="154" y1="128" x2="149" y2="445" stroke="#475569" stroke-width="1.3" stroke-dasharray="7,3"/>
      <line x1="246" y1="128" x2="251" y2="445" stroke="#475569" stroke-width="1.3" stroke-dasharray="7,3"/>
    </svg>`,
  },
  'a-line-four-panel-skirt': {
    front: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="100%" height="100%">
      <rect width="400" height="500" fill="#F8FAFC"/>
      <!-- Waistband -->
      <path d="M132,76 Q200,86 268,76 L268,104 Q200,114 132,104 Z" fill="#F1F5F9" stroke="#0F172A" stroke-width="2.4"/>
      <!-- A-Line 4-Panel Body -->
      <path d="M132,104 Q200,114 268,104 L318,408 Q200,432 82,408 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Center Front Seam -->
      <line x1="200" y1="109" x2="200" y2="420" stroke="#0F172A" stroke-width="2"/>
      <!-- Left & Right Panel Seams -->
      <path d="M164,107 Q156,225 134,414" fill="none" stroke="#334155" stroke-width="1.8"/>
      <path d="M236,107 Q244,225 266,414" fill="none" stroke="#334155" stroke-width="1.8"/>
      <!-- Waist Darts -->
      <line x1="164" y1="107" x2="164" y2="152" stroke="#0F172A" stroke-width="1.4"/>
      <line x1="236" y1="107" x2="236" y2="152" stroke="#0F172A" stroke-width="1.4"/>
      <!-- Hem Topstitching -->
      <path d="M85,398 Q200,420 315,398" fill="none" stroke="#475569" stroke-width="1.3" stroke-dasharray="4,2"/>
    </svg>`,
    back: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="100%" height="100%">
      <rect width="400" height="500" fill="#F8FAFC"/>
      <path d="M132,76 Q200,86 268,76 L268,104 Q200,114 132,104 Z" fill="#F1F5F9" stroke="#0F172A" stroke-width="2.4"/>
      <circle cx="200" cy="90" r="2.6" fill="#0F172A"/>
      <path d="M132,104 Q200,114 268,104 L318,408 Q200,432 82,408 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Center Back Seam with Invisible Zipper -->
      <line x1="200" y1="109" x2="200" y2="420" stroke="#0F172A" stroke-width="2"/>
      <line x1="200" y1="109" x2="200" y2="210" stroke="#0F172A" stroke-width="3.2" stroke-dasharray="3,3"/>
      <!-- Back Panel Seams & Darts -->
      <path d="M164,107 Q156,225 134,414" fill="none" stroke="#334155" stroke-width="1.8"/>
      <path d="M236,107 Q244,225 266,414" fill="none" stroke="#334155" stroke-width="1.8"/>
      <path d="M85,398 Q200,420 315,398" fill="none" stroke="#475569" stroke-width="1.3" stroke-dasharray="4,2"/>
    </svg>`,
  },
  'tiered-summer-maxi-dress': {
    front: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="100%" height="100%">
      <rect width="400" height="500" fill="#F8FAFC"/>
      <!-- Boat Neck Kimono Bodice -->
      <path d="M142,64 Q200,78 258,64 L298,118 L278,144 L250,132 L248,176 Q200,184 152,176 L150,132 L122,144 L102,118 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Bodice Darts -->
      <line x1="176" y1="178" x2="184" y2="136" stroke="#475569" stroke-width="1.4"/>
      <line x1="224" y1="178" x2="216" y2="136" stroke="#475569" stroke-width="1.4"/>
      <!-- Tier 1 -->
      <path d="M152,176 Q200,184 248,176 L272,262 Q200,274 128,262 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M156,184 L159,176 M174,186 L176,177 M194,188 L195,179 M214,187 L214,179 M234,185 L232,177" stroke="#64748B" stroke-width="1.2"/>
      <!-- Tier 2 -->
      <path d="M128,262 Q200,274 272,262 L302,354 Q200,368 98,354 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M135,270 L138,262 M162,273 L164,264 M190,275 L191,266 M218,274 L217,265 M246,272 L244,263" stroke="#64748B" stroke-width="1.2"/>
      <!-- Tier 3 -->
      <path d="M98,354 Q200,368 302,354 L336,452 Q200,472 64,452 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M106,363 L110,354 M142,366 L145,357 M182,369 L183,359 M222,368 L220,359 M262,365 L259,356 M290,362 L287,354" stroke="#64748B" stroke-width="1.2"/>
    </svg>`,
    back: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="100%" height="100%">
      <rect width="400" height="500" fill="#F8FAFC"/>
      <path d="M142,64 Q200,74 258,64 L298,118 L278,144 L250,132 L248,176 Q200,184 152,176 L150,132 L122,144 L102,118 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Center Back Keyhole & Seam -->
      <line x1="200" y1="69" x2="200" y2="179" stroke="#0F172A" stroke-width="1.5"/>
      <circle cx="200" cy="74" r="2.2" fill="#0F172A"/>
      <!-- Back Tiers -->
      <path d="M152,176 Q200,184 248,176 L272,262 Q200,274 128,262 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M128,262 Q200,274 272,262 L302,354 Q200,368 98,354 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M98,354 Q200,368 302,354 L336,452 Q200,472 64,452 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.4" stroke-linejoin="round"/>
      <line x1="200" y1="180" x2="200" y2="462" stroke="#94A3B8" stroke-width="1.2" stroke-dasharray="5,4"/>
    </svg>`,
  },
  'casual-trench-coat-raglan': {
    front: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="100%" height="100%">
      <rect width="400" height="500" fill="#F8FAFC"/>
      <!-- Raglan Sleeves & Cuff Straps -->
      <path d="M158,64 Q102,88 84,132 L58,312 L94,318 L118,176 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.2" stroke-linejoin="round"/>
      <rect x="60" y="286" width="36" height="9" fill="#E2E8F0" stroke="#0F172A" stroke-width="1.6"/>
      <path d="M242,64 Q298,88 316,132 L342,312 L306,318 L282,176 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.2" stroke-linejoin="round"/>
      <rect x="304" y="286" width="36" height="9" fill="#E2E8F0" stroke="#0F172A" stroke-width="1.6"/>
      <!-- Trench Body -->
      <path d="M158,64 Q200,78 242,64 L282,176 L296,435 L104,435 L118,176 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Raglan Diagonal Seams -->
      <path d="M158,64 Q138,118 118,176" fill="none" stroke="#0F172A" stroke-width="2"/>
      <path d="M242,64 Q262,118 282,176" fill="none" stroke="#0F172A" stroke-width="2"/>
      <!-- Wide Trench Lapel & Collar -->
      <path d="M158,64 L138,108 L156,120 L144,136 L200,192 L256,136 L244,120 L262,108 L242,64 Q200,82 158,64 Z" fill="#F1F5F9" stroke="#0F172A" stroke-width="1.8" stroke-linejoin="round"/>
      <!-- Right Storm Gun Flap -->
      <path d="M144,136 L118,162 L156,178 L184,158 Z" fill="#F8FAFC" stroke="#0F172A" stroke-width="1.6"/>
      <!-- Double-Breasted 4x2 Buttons & Center Overlap -->
      <line x1="214" y1="184" x2="214" y2="435" stroke="#0F172A" stroke-width="1.6"/>
      <circle cx="174" cy="204" r="3.8" fill="#0F172A"/><circle cx="226" cy="204" r="3.8" fill="#0F172A"/>
      <circle cx="174" cy="264" r="3.8" fill="#0F172A"/><circle cx="226" cy="264" r="3.8" fill="#0F172A"/>
      <circle cx="174" cy="322" r="3.8" fill="#0F172A"/><circle cx="226" cy="322" r="3.8" fill="#0F172A"/>
      <!-- Waist Tie Belt & Buckle -->
      <rect x="112" y="226" width="176" height="18" rx="2" fill="#E2E8F0" stroke="#0F172A" stroke-width="2"/>
      <rect x="184" y="223" width="22" height="24" rx="2" fill="#FFFFFF" stroke="#0F172A" stroke-width="2"/>
      <!-- Angled Welt Pockets -->
      <path d="M126,282 L156,314" stroke="#0F172A" stroke-width="2"/>
      <path d="M274,282 L244,314" stroke="#0F172A" stroke-width="2"/>
    </svg>`,
    back: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="100%" height="100%">
      <rect width="400" height="500" fill="#F8FAFC"/>
      <path d="M158,64 Q102,88 84,132 L58,312 L94,318 L118,176 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M242,64 Q298,88 316,132 L342,312 L306,318 L282,176 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M158,64 Q200,72 242,64 L282,176 L296,435 L104,435 L118,176 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Raglan Diagonal Seams -->
      <path d="M158,64 Q138,118 118,176" fill="none" stroke="#0F172A" stroke-width="2"/>
      <path d="M242,64 Q262,118 282,176" fill="none" stroke="#0F172A" stroke-width="2"/>
      <!-- Back Storm Shield / Rain Yoke (نقاب ضدباران پشت) -->
      <path d="M132,126 Q200,175 268,126 L262,175 Q200,192 138,175 Z" fill="#F1F5F9" stroke="#0F172A" stroke-width="1.8" stroke-linejoin="round"/>
      <!-- Waist Belt & Loops -->
      <rect x="114" y="226" width="172" height="18" fill="#E2E8F0" stroke="#0F172A" stroke-width="2"/>
      <!-- Center Back Seam & Deep Inverted Pleat Vent -->
      <line x1="200" y1="184" x2="200" y2="335" stroke="#0F172A" stroke-width="1.8"/>
      <path d="M200,335 L186,435 M200,335 L214,435" fill="none" stroke="#475569" stroke-width="1.5" stroke-dasharray="4,2"/>
    </svg>`,
  },
  'high-waisted-wide-leg-pants': {
    front: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="100%" height="100%">
      <rect width="400" height="500" fill="#F8FAFC"/>
      <!-- High-Waisted Corset Waistband (5cm wide) -->
      <path d="M130,38 Q200,48 270,38 L272,82 Q200,92 128,82 Z" fill="#F1F5F9" stroke="#0F172A" stroke-width="2.4"/>
      <circle cx="195" cy="52" r="2.8" fill="#0F172A"/><circle cx="195" cy="68" r="2.8" fill="#0F172A"/>
      <!-- Wide Palazzo Flowing Legs -->
      <path d="M128,82 Q112,135 110,190 L98,452 L182,452 L195,204 L200,196 L205,204 L218,452 L302,452 L290,190 Q288,135 272,82 Q200,92 128,82 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Fly J-Stitch -->
      <path d="M200,87 L200,196 M200,164 Q214,164 214,148 L214,87" fill="none" stroke="#0F172A" stroke-width="1.5" stroke-dasharray="4,2"/>
      <!-- Twin Deep Front Pleats (پیلی دوقلو) -->
      <path d="M150,86 L146,162 M162,86 L158,162" stroke="#0F172A" stroke-width="1.8"/>
      <path d="M148,162 L138,452" stroke="#64748B" stroke-width="1.2" stroke-dasharray="6,3"/>
      <path d="M250,86 L254,162 M238,86 L242,162" stroke="#0F172A" stroke-width="1.8"/>
      <path d="M252,162 L262,452" stroke="#64748B" stroke-width="1.2" stroke-dasharray="6,3"/>
      <!-- Deep Blind Hem Stitch -->
      <line x1="99" y1="438" x2="181" y2="438" stroke="#475569" stroke-width="1.2" stroke-dasharray="4,2"/>
      <line x1="219" y1="438" x2="301" y2="438" stroke="#475569" stroke-width="1.2" stroke-dasharray="4,2"/>
    </svg>`,
    back: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="100%" height="100%">
      <rect width="400" height="500" fill="#F8FAFC"/>
      <path d="M130,38 Q200,48 270,38 L272,82 Q200,92 128,82 Z" fill="#F1F5F9" stroke="#0F172A" stroke-width="2.4"/>
      <path d="M128,82 Q112,135 110,190 L98,452 L182,452 L195,204 L200,196 L205,204 L218,452 L302,452 L290,190 Q288,135 272,82 Q200,92 128,82 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Center Back Rise -->
      <line x1="200" y1="43" x2="200" y2="196" stroke="#0F172A" stroke-width="1.8"/>
      <!-- Twin Back Shaping Darts -->
      <line x1="154" y1="86" x2="154" y2="128" stroke="#0F172A" stroke-width="1.6"/>
      <line x1="170" y1="86" x2="170" y2="122" stroke="#0F172A" stroke-width="1.6"/>
      <line x1="246" y1="86" x2="246" y2="128" stroke="#0F172A" stroke-width="1.6"/>
      <line x1="230" y1="86" x2="230" y2="122" stroke="#0F172A" stroke-width="1.6"/>
      <!-- Hem Topstitch -->
      <line x1="99" y1="438" x2="181" y2="438" stroke="#475569" stroke-width="1.2" stroke-dasharray="4,2"/>
      <line x1="219" y1="438" x2="301" y2="438" stroke="#475569" stroke-width="1.2" stroke-dasharray="4,2"/>
    </svg>`,
  },
};

export const SEEDED_PATTERNS: MarketplacePattern[] = [
  {
    id: 'pat-001',
    creatorId: 'creator-mahsa',
    title: 'مانتو کتی کلاسیک با یقه انگلیسی',
    slug: 'classic-tailored-blazer-coat',
    description: 'مانتو کتی رسمی و مزونی با الگوسازی دقیق به روش مولر آلمان. دارای یقه انگلیسی ایستاده، برش عصایی در پیش و پشت، جیب فیلتابی لبه‌دار و آستین دو تکه کتی فرم‌دار.',
    category: 'OUTERWEAR',
    baseBlock: 'BODICE',
    draftingMethod: 'MULLER',
    fitType: 'CLASSIC',
    difficulty: 'ADVANCED',
    price: 350000,
    coverImage: '/images/patterns/classic-tailored-blazer-coat.svg',
    galleryImages: ['/images/patterns/classic-tailored-blazer-coat.svg'],
    technicalFlatFront: TECHNICAL_FLATS_BY_SLUG['classic-tailored-blazer-coat'].front,
    technicalFlatBack: TECHNICAL_FLATS_BY_SLUG['classic-tailored-blazer-coat'].back,
    printEnabled: true,
    printAddonPrice: 155000,
    supportedSizes: ['36', '38', '40', '42', '44', '46'],
    hasSeamAllowance: true,
    fileFormats: ['A4_PDF', 'A0_PDF', 'SVG', 'DXF'],
    isVerified: true,
    parametricConfig: {
      baseBlock: 'BODICE',
      method: 'MULLER',
      easeOffsets: { bust: 6.0, waist: 5.0, hip: 6.0 },
    },
    creator: {
      id: 'creator-mahsa',
      name: 'مهسا رادمنش',
      bio: 'مدرس طراحی الگو و مدلسازی به روش مولر آلمان',
    },
  },
  {
    id: 'pat-002',
    creatorId: 'creator-mahsa',
    title: 'پیراهن مجلسی برش پرنسسی با دامن فون',
    slug: 'princess-seam-evening-dress',
    description: 'پیراهن مجلسی شیک با برش عصایی (پرنسسی) از حلقه آستین تا خط باسن و امتداد فون ملایم در دامن. مدلسازی شده بر اساس متد متریک برای تنخور جذب و ساعت شنی.',
    category: 'DRESSES',
    baseBlock: 'BODICE',
    draftingMethod: 'METRIC',
    fitType: 'TIGHT',
    difficulty: 'MASTER',
    price: 420000,
    coverImage: '/images/patterns/princess-seam-evening-dress.svg',
    galleryImages: ['/images/patterns/princess-seam-evening-dress.svg'],
    technicalFlatFront: TECHNICAL_FLATS_BY_SLUG['princess-seam-evening-dress'].front,
    technicalFlatBack: TECHNICAL_FLATS_BY_SLUG['princess-seam-evening-dress'].back,
    printEnabled: true,
    printAddonPrice: 160000,
    supportedSizes: ['36', '38', '40', '42', '44', '46'],
    hasSeamAllowance: true,
    fileFormats: ['A4_PDF', 'A0_PDF', 'SVG', 'DXF'],
    isVerified: true,
    parametricConfig: {
      baseBlock: 'BODICE',
      method: 'METRIC',
      easeOffsets: { bust: 1.5, waist: 1.0, hip: 2.0 },
    },
    creator: {
      id: 'creator-mahsa',
      name: 'مهسا رادمنش',
    },
  },
  {
    id: 'pat-003',
    creatorId: 'creator-mahsa',
    title: 'شومیز آستین پفی و یقه شکاری',
    slug: 'bishop-sleeve-blouse',
    description: 'شومیز زنانه با آستین اسقفی (پفی در لبه مچ)، مچ پهن ۶ سانتی‌متری دکمه‌خور، یقه شکاری پایه جدا و پیلی معکوس در پشت.',
    category: 'TOPS_BLOUSES',
    baseBlock: 'SLEEVE',
    draftingMethod: 'METRIC',
    fitType: 'LOOSE',
    difficulty: 'INTERMEDIATE',
    price: 180000,
    coverImage: '/images/patterns/bishop-sleeve-blouse.svg',
    galleryImages: ['/images/patterns/bishop-sleeve-blouse.svg'],
    technicalFlatFront: TECHNICAL_FLATS_BY_SLUG['bishop-sleeve-blouse'].front,
    technicalFlatBack: TECHNICAL_FLATS_BY_SLUG['bishop-sleeve-blouse'].back,
    printEnabled: true,
    printAddonPrice: 110000,
    supportedSizes: ['36', '38', '40', '42', '44', '46'],
    hasSeamAllowance: true,
    fileFormats: ['A4_PDF', 'A0_PDF', 'SVG', 'DXF'],
    isVerified: true,
    parametricConfig: {
      baseBlock: 'SLEEVE',
      method: 'METRIC',
      easeOffsets: { bicep: 8.0, wrist: 14.0 },
    },
    creator: {
      id: 'creator-mahsa',
      name: 'مهسا رادمنش',
    },
  },
  {
    id: 'pat-004',
    creatorId: 'creator-mahsa',
    title: 'شلوار راسته زنانه با خط اتو و جیب فیلتابی',
    slug: 'classic-straight-leg-trousers',
    description: 'شلوار کلاسیک زنانه راسته با فاق استاندارد به متد مولر، خط اتوی دائمی، جیب مورب آمریکایی در پهلو و ساسون‌های متناسب پشت.',
    category: 'TROUSERS',
    baseBlock: 'TROUSER',
    draftingMethod: 'MULLER',
    fitType: 'CLASSIC',
    difficulty: 'INTERMEDIATE',
    price: 220000,
    coverImage: '/images/patterns/classic-straight-leg-trousers.svg',
    galleryImages: ['/images/patterns/classic-straight-leg-trousers.svg'],
    technicalFlatFront: TECHNICAL_FLATS_BY_SLUG['classic-straight-leg-trousers'].front,
    technicalFlatBack: TECHNICAL_FLATS_BY_SLUG['classic-straight-leg-trousers'].back,
    printEnabled: true,
    printAddonPrice: 125000,
    supportedSizes: ['36', '38', '40', '42', '44', '46'],
    hasSeamAllowance: true,
    fileFormats: ['A4_PDF', 'A0_PDF', 'SVG', 'DXF'],
    isVerified: true,
    parametricConfig: {
      baseBlock: 'TROUSER',
      method: 'MULLER',
      easeOffsets: { waist: 2.0, hip: 3.0 },
    },
    creator: {
      id: 'creator-mahsa',
      name: 'مهسا رادمنش',
    },
  },
  {
    id: 'pat-005',
    creatorId: 'creator-mahsa',
    title: 'دامن فون کلاسیک چهار تکه',
    slug: 'a-line-four-panel-skirt',
    description: 'دامن فون ۴ تکه (دو درز پهلو + درز وسط پیش و پشت) مناسب افراد مبتدی. طراحی شده به متد گرلاوین با رسم ساده و تنخور راحت.',
    category: 'SKIRTS',
    baseBlock: 'SKIRT',
    draftingMethod: 'GRLAWEIN',
    fitType: 'CLASSIC',
    difficulty: 'BEGINNER',
    price: 0, // Free
    coverImage: '/images/patterns/a-line-four-panel-skirt.svg',
    galleryImages: ['/images/patterns/a-line-four-panel-skirt.svg'],
    technicalFlatFront: TECHNICAL_FLATS_BY_SLUG['a-line-four-panel-skirt'].front,
    technicalFlatBack: TECHNICAL_FLATS_BY_SLUG['a-line-four-panel-skirt'].back,
    printEnabled: true,
    printAddonPrice: 95000,
    supportedSizes: ['36', '38', '40', '42', '44', '46'],
    hasSeamAllowance: true,
    fileFormats: ['A4_PDF', 'A0_PDF', 'SVG', 'DXF'],
    isVerified: true,
    parametricConfig: {
      baseBlock: 'SKIRT',
      method: 'GRLAWEIN',
      easeOffsets: { waist: 1.5, hip: 3.0 },
    },
    creator: {
      id: 'creator-mahsa',
      name: 'مهسا رادمنش',
    },
  },
  {
    id: 'pat-006',
    creatorId: 'creator-mahsa',
    title: 'پیراهن ماکسی چین‌دار تابستانه با یقه قایقی',
    slug: 'tiered-summer-maxi-dress',
    description: 'پیراهن خنک ساحلی و تابستانه با یقه قایقی کش‌دوزی، آستین کیمونو کوتاه و دامن ۳ طبقه چین‌سوزنی با افت ریزشی زیبا.',
    category: 'DRESSES',
    baseBlock: 'BODICE',
    draftingMethod: 'GRLAWEIN',
    fitType: 'LOOSE',
    difficulty: 'BEGINNER',
    price: 120000,
    coverImage: '/images/patterns/tiered-summer-maxi-dress.svg',
    galleryImages: ['/images/patterns/tiered-summer-maxi-dress.svg'],
    technicalFlatFront: TECHNICAL_FLATS_BY_SLUG['tiered-summer-maxi-dress'].front,
    technicalFlatBack: TECHNICAL_FLATS_BY_SLUG['tiered-summer-maxi-dress'].back,
    printEnabled: true,
    printAddonPrice: 140000,
    supportedSizes: ['36', '38', '40', '42', '44', '46', '48'],
    hasSeamAllowance: true,
    fileFormats: ['A4_PDF', 'A0_PDF', 'SVG', 'DXF'],
    isVerified: true,
    parametricConfig: {
      baseBlock: 'BODICE',
      method: 'GRLAWEIN',
      easeOffsets: { bust: 10.0, waist: 12.0, hip: 14.0 },
    },
    creator: {
      id: 'creator-mahsa',
      name: 'مهسا رادمنش',
    },
  },
  {
    id: 'pat-007',
    creatorId: 'creator-mahsa',
    title: 'بارانی ترنچ کژوال با آستین رگلان و کمربند',
    slug: 'casual-trench-coat-raglan',
    description: 'بارانی ترنچ کژوال با آستین رگلان راحت، جلو دو ردیف دکمه (Double Breasted)، نقاب ضدباران در پشت و مچی بنددار.',
    category: 'OUTERWEAR',
    baseBlock: 'BODICE',
    draftingMethod: 'MULLER',
    fitType: 'LOOSE',
    difficulty: 'ADVANCED',
    price: 390000,
    coverImage: '/images/patterns/casual-trench-coat-raglan.svg',
    galleryImages: ['/images/patterns/casual-trench-coat-raglan.svg'],
    technicalFlatFront: TECHNICAL_FLATS_BY_SLUG['casual-trench-coat-raglan'].front,
    technicalFlatBack: TECHNICAL_FLATS_BY_SLUG['casual-trench-coat-raglan'].back,
    printEnabled: true,
    printAddonPrice: 165000,
    supportedSizes: ['36', '38', '40', '42', '44', '46', '48'],
    hasSeamAllowance: true,
    fileFormats: ['A4_PDF', 'A0_PDF', 'SVG', 'DXF'],
    isVerified: true,
    parametricConfig: {
      baseBlock: 'BODICE',
      method: 'MULLER',
      easeOffsets: { bust: 10.0, waist: 10.0, hip: 12.0 },
    },
    creator: {
      id: 'creator-mahsa',
      name: 'مهسا رادمنش',
    },
  },
  {
    id: 'pat-008',
    creatorId: 'creator-mahsa',
    title: 'شلوار واید لگ فاق بلند با پیلی دوقلو',
    slug: 'high-waisted-wide-leg-pants',
    description: 'شلوار مدرن واید لگ با کمر کرستی پهن ۵ سانتی‌متری، دو پیلی عمیق ۲.۵ سانتی‌متری در پیش و امتداد آزاد و لخت تا لبه دمپا.',
    category: 'TROUSERS',
    baseBlock: 'TROUSER',
    draftingMethod: 'METRIC',
    fitType: 'LOOSE',
    difficulty: 'INTERMEDIATE',
    price: 260000,
    coverImage: '/images/patterns/high-waisted-wide-leg-pants.svg',
    galleryImages: ['/images/patterns/high-waisted-wide-leg-pants.svg'],
    technicalFlatFront: TECHNICAL_FLATS_BY_SLUG['high-waisted-wide-leg-pants'].front,
    technicalFlatBack: TECHNICAL_FLATS_BY_SLUG['high-waisted-wide-leg-pants'].back,
    printEnabled: true,
    printAddonPrice: 130000,
    supportedSizes: ['36', '38', '40', '42', '44', '46'],
    hasSeamAllowance: true,
    fileFormats: ['A4_PDF', 'A0_PDF', 'SVG', 'DXF'],
    isVerified: true,
    parametricConfig: {
      baseBlock: 'TROUSER',
      method: 'METRIC',
      easeOffsets: { waist: 1.5, hip: 6.0 },
    },
    creator: {
      id: 'creator-mahsa',
      name: 'مهسا رادمنش',
    },
  },
];
