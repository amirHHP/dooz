import { BlockType, DraftingMethod, FitPreference } from '@/types/drafting';
import { toPersianDigits } from '@/lib/format';

export type StudioMode = 'CUT_READY' | 'EDUCATIONAL';
export type SeamAllowanceValue = 0 | 1 | 1.5 | 2;

export const DEFAULT_STUDIO_MEASUREMENTS: Record<string, number> = {
  bust: 88.0,
  waist: 70.0,
  hip: 94.0,
  hipDepth: 20.0,
  skirtLength: 65.0,
  backLength: 41.0,
  frontLength: 43.5,
  acrossBack: 34.5,
  acrossFront: 32.0,
  neck: 36.0,
  shoulder: 12.5,
  bustHeight: 26.5,
  bustSpan: 18.5,
  sleeveLength: 58.0,
  armCirc: 27.5,
  wristCirc: 16.0,
  trouserLength: 102.0,
  crotchDepth: 26.0,
  kneeWidth: 22.0,
  hemWidth: 20.0,
};

export interface IranianSizePreset {
  size: string;
  labelFa: string;
  summaryFa: string;
  measurements: Record<string, number>;
}

/**
 * Standard Iranian / Müller & Sohn anthropometric size chart (Sizes 36 - 50)
 */
export const IRANIAN_SIZE_PRESETS: IranianSizePreset[] = [
  {
    size: '36',
    labelFa: '۳۶',
    summaryFa: 'سینه ۸۴ · کمر ۶۶ · باسن ۹۰',
    measurements: {
      bust: 84.0,
      waist: 66.0,
      hip: 90.0,
      hipDepth: 19.5,
      skirtLength: 64.0,
      backLength: 40.5,
      frontLength: 42.5,
      acrossBack: 33.5,
      acrossFront: 31.0,
      neck: 35.0,
      shoulder: 12.0,
      bustHeight: 25.5,
      bustSpan: 18.0,
      sleeveLength: 57.5,
      armCirc: 26.5,
      wristCirc: 15.5,
      trouserLength: 101.0,
      crotchDepth: 25.5,
      kneeWidth: 21.5,
      hemWidth: 19.5,
    },
  },
  {
    size: '38',
    labelFa: '۳۸',
    summaryFa: 'سینه ۸۸ · کمر ۷۰ · باسن ۹۴',
    measurements: { ...DEFAULT_STUDIO_MEASUREMENTS },
  },
  {
    size: '40',
    labelFa: '۴۰',
    summaryFa: 'سینه ۹۲ · کمر ۷۴ · باسن ۹۸',
    measurements: {
      bust: 92.0,
      waist: 74.0,
      hip: 98.0,
      hipDepth: 20.5,
      skirtLength: 65.0,
      backLength: 41.5,
      frontLength: 44.5,
      acrossBack: 35.5,
      acrossFront: 33.5,
      neck: 37.0,
      shoulder: 13.0,
      bustHeight: 27.5,
      bustSpan: 19.5,
      sleeveLength: 58.5,
      armCirc: 29.0,
      wristCirc: 16.5,
      trouserLength: 103.0,
      crotchDepth: 26.5,
      kneeWidth: 22.5,
      hemWidth: 20.5,
    },
  },
  {
    size: '42',
    labelFa: '۴۲',
    summaryFa: 'سینه ۹۶ · کمر ۷۸ · باسن ۱۰۲',
    measurements: {
      bust: 96.0,
      waist: 78.0,
      hip: 102.0,
      hipDepth: 21.0,
      skirtLength: 66.0,
      backLength: 42.0,
      frontLength: 45.5,
      acrossBack: 36.5,
      acrossFront: 35.0,
      neck: 38.0,
      shoulder: 13.5,
      bustHeight: 28.5,
      bustSpan: 20.0,
      sleeveLength: 59.0,
      armCirc: 30.5,
      wristCirc: 17.0,
      trouserLength: 104.0,
      crotchDepth: 27.5,
      kneeWidth: 23.5,
      hemWidth: 21.0,
    },
  },
  {
    size: '44',
    labelFa: '۴۴',
    summaryFa: 'سینه ۱۰۰ · کمر ۸۲ · باسن ۱۰۶',
    measurements: {
      bust: 100.0,
      waist: 82.0,
      hip: 106.0,
      hipDepth: 21.5,
      skirtLength: 66.0,
      backLength: 42.5,
      frontLength: 46.5,
      acrossBack: 37.5,
      acrossFront: 36.5,
      neck: 39.0,
      shoulder: 13.5,
      bustHeight: 29.5,
      bustSpan: 21.0,
      sleeveLength: 59.5,
      armCirc: 32.0,
      wristCirc: 17.5,
      trouserLength: 104.0,
      crotchDepth: 28.0,
      kneeWidth: 24.0,
      hemWidth: 21.5,
    },
  },
  {
    size: '46',
    labelFa: '۴۶',
    summaryFa: 'سینه ۱۰۴ · کمر ۸۶ · باسن ۱۱۰',
    measurements: {
      bust: 104.0,
      waist: 86.0,
      hip: 110.0,
      hipDepth: 22.0,
      skirtLength: 67.0,
      backLength: 43.0,
      frontLength: 47.5,
      acrossBack: 38.5,
      acrossFront: 38.0,
      neck: 40.0,
      shoulder: 14.0,
      bustHeight: 30.5,
      bustSpan: 22.0,
      sleeveLength: 60.0,
      armCirc: 33.5,
      wristCirc: 18.0,
      trouserLength: 105.0,
      crotchDepth: 29.0,
      kneeWidth: 25.0,
      hemWidth: 22.5,
    },
  },
  {
    size: '48',
    labelFa: '۴۸',
    summaryFa: 'سینه ۱۱۰ · کمر ۹۲ · باسن ۱۱۶',
    measurements: {
      bust: 110.0,
      waist: 92.0,
      hip: 116.0,
      hipDepth: 22.5,
      skirtLength: 68.0,
      backLength: 43.5,
      frontLength: 49.0,
      acrossBack: 40.0,
      acrossFront: 39.5,
      neck: 41.0,
      shoulder: 14.5,
      bustHeight: 31.5,
      bustSpan: 23.0,
      sleeveLength: 60.5,
      armCirc: 35.5,
      wristCirc: 18.5,
      trouserLength: 106.0,
      crotchDepth: 30.0,
      kneeWidth: 26.0,
      hemWidth: 23.5,
    },
  },
  {
    size: '50',
    labelFa: '۵۰',
    summaryFa: 'سینه ۱۱۶ · کمر ۹۸ · باسن ۱۲۲',
    measurements: {
      bust: 116.0,
      waist: 98.0,
      hip: 122.0,
      hipDepth: 23.0,
      skirtLength: 68.0,
      backLength: 44.0,
      frontLength: 50.5,
      acrossBack: 41.5,
      acrossFront: 41.5,
      neck: 42.0,
      shoulder: 15.0,
      bustHeight: 32.5,
      bustSpan: 24.0,
      sleeveLength: 61.0,
      armCirc: 37.5,
      wristCirc: 19.0,
      trouserLength: 106.0,
      crotchDepth: 31.0,
      kneeWidth: 27.0,
      hemWidth: 24.5,
    },
  },
];

export const BLOCK_OPTIONS: { id: BlockType; label: string; fullLabel: string }[] = [
  { id: 'SKIRT', label: 'دامن', fullLabel: 'دامن پایه' },
  { id: 'BODICE', label: 'بالاتنه', fullLabel: 'بالاتنه ساسون‌دار' },
  { id: 'SLEEVE', label: 'آستین', fullLabel: 'آستین استاندارد' },
  { id: 'TROUSER', label: 'شلوار', fullLabel: 'شلوار کلاسیک' },
];

export const METHOD_OPTIONS: { id: DraftingMethod; label: string; desc: string }[] = [
  { id: 'MULLER', label: 'مولر آلمان', desc: 'دقیق‌ترین متد برای اندام ایرانی و ساسون‌ها' },
  { id: 'METRIC', label: 'متریک (الدریچ)', desc: 'تقسیم متوازن و ساده پانل‌های جلو و پشت' },
  { id: 'GRLAWEIN', label: 'گرلاوین', desc: 'متد بومی‌سازی شده خیاطی با محاسبات سریع' },
];

export const FIT_OPTIONS: {
  id: FitPreference;
  label: string;
  easeCm: string;
  bars: number;
  desc: string;
}[] = [
  {
    id: 'TIGHT',
    label: 'جذب',
    easeCm: '۰ تا ۱.۵ cm',
    bars: 1,
    desc: 'حداقل آزادی برای پارچه‌های کشی یا لباس‌های اندامی',
  },
  {
    id: 'CLASSIC',
    label: 'کلاسیک',
    easeCm: '۲ تا ۴ cm',
    bars: 2,
    desc: 'آزادی نرمال و متعادل برای پوشاک روزمره و مانتو',
  },
  {
    id: 'LOOSE',
    label: 'آزاد',
    easeCm: '۵ تا ۸ cm',
    bars: 3,
    desc: 'حداکثر آزادی برای لباس‌های راحت، پالتو و مدل‌های آزاد',
  },
];

export const SEAM_ALLOWANCE_OPTIONS: { value: SeamAllowanceValue; label: string; shortLabel: string }[] = [
  { value: 0, label: 'بدون زاپاس', shortLabel: '۰ cm' },
  { value: 1, label: '۱ سانتی‌متر', shortLabel: '۱ cm' },
  { value: 1.5, label: '۱.۵ سانتی‌متر', shortLabel: '۱.۵ cm' },
  { value: 2, label: '۲ سانتی‌متر', shortLabel: '۲ cm' },
];

/**
 * Normalizes block query params (e.g., FITTED_BODICE, DRESS_COMBO) to BlockType.
 */
export function normalizeBlockType(raw?: string | null, fallback: BlockType = 'SKIRT'): BlockType {
  if (!raw) return fallback;
  const upper = raw.trim().toUpperCase();
  if (upper === 'FITTED_BODICE' || upper === 'DRESS_COMBO' || upper === 'BODICE') {
    return 'BODICE';
  }
  if (upper === 'SKIRT' || upper === 'SLEEVE' || upper === 'TROUSER') {
    return upper as BlockType;
  }
  return fallback;
}

export function normalizeDraftingMethod(
  raw?: string | null,
  fallback: DraftingMethod = 'MULLER'
): DraftingMethod {
  if (!raw) return fallback;
  const upper = raw.trim().toUpperCase();
  if (upper === 'MULLER' || upper === 'METRIC' || upper === 'GRLAWEIN') {
    return upper;
  }
  return fallback;
}

export function normalizeFitPreference(
  raw?: string | null,
  fallback: FitPreference = 'CLASSIC'
): FitPreference {
  if (!raw) return fallback;
  const upper = raw.trim().toUpperCase();
  if (upper === 'TIGHT' || upper === 'CLASSIC' || upper === 'LOOSE') {
    return upper;
  }
  return fallback;
}

/**
 * Maps either CRM 26-field anthropometric objects OR studio-keyed objects into studio measurements.
 */
export function mapMeasurementsToStudio(
  raw: Record<string, unknown> | null | undefined,
  base: Record<string, number> = DEFAULT_STUDIO_MEASUREMENTS
): Record<string, number> {
  if (!raw || typeof raw !== 'object') return { ...base };
  const m = raw as Record<string, number | undefined>;
  const num = (v: unknown): number | undefined => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : undefined;
  };

  const kneeFromCrm = num(m.kneeCircumference);
  const ankleFromCrm = num(m.ankleCircumference);

  return {
    ...base,
    bust: num(m.bust) ?? num(m.bustCircumference) ?? base.bust,
    waist: num(m.waist) ?? num(m.waistCircumference) ?? base.waist,
    hip: num(m.hip) ?? num(m.hipCircumference) ?? base.hip,
    hipDepth: num(m.hipDepth) ?? num(m.hipHeight) ?? base.hipDepth,
    skirtLength: num(m.skirtLength) ?? base.skirtLength,
    backLength: num(m.backLength) ?? num(m.backWaistLength) ?? base.backLength,
    frontLength: num(m.frontLength) ?? num(m.frontWaistLength) ?? base.frontLength,
    acrossBack: num(m.acrossBack) ?? base.acrossBack,
    acrossFront: num(m.acrossFront) ?? base.acrossFront,
    neck: num(m.neck) ?? num(m.neckCircumference) ?? base.neck,
    shoulder: num(m.shoulder) ?? num(m.shoulderLength) ?? base.shoulder,
    bustHeight: num(m.bustHeight) ?? base.bustHeight,
    bustSpan: num(m.bustSpan) ?? num(m.bustDistance) ?? base.bustSpan,
    sleeveLength: num(m.sleeveLength) ?? base.sleeveLength,
    armCirc: num(m.armCirc) ?? num(m.bicepCircumference) ?? base.armCirc,
    wristCirc: num(m.wristCirc) ?? num(m.wristCircumference) ?? base.wristCirc,
    trouserLength: num(m.trouserLength) ?? num(m.trouserOutseam) ?? base.trouserLength,
    crotchDepth: num(m.crotchDepth) ?? base.crotchDepth,
    kneeWidth: num(m.kneeWidth) ?? (kneeFromCrm ? Number((kneeFromCrm / 1.7).toFixed(1)) : base.kneeWidth),
    hemWidth: num(m.hemWidth) ?? (ankleFromCrm ? Number((ankleFromCrm / 1.2).toFixed(1)) : base.hemWidth),
  };
}

/**
 * Complete Persian point dictionary covering skirt.ts, bodice.ts, sleeve.ts, and trouser.ts.
 * Guarantees zero raw English variable names ever appear on the canvas.
 */
export const POINT_LABELS_FA: Record<string, string> = {
  // Bodice & Skirt shared / anatomical keys
  cbWaist: 'کمر پشت (CB)',
  cbHip: 'باسن پشت (CB)',
  cbHem: 'پایین پشت (CB)',
  cbNeck: 'طوق گردن پشت',
  nape: 'مهره هفتم گردن',
  backNeck: 'گوشه گردن پشت',
  backShoulderTip: 'نوک سرشانه پشت',
  shoulderApexBack: 'سرشانه پشت',
  shoulderApexFront: 'سرشانه جلو',
  frontShoulderTip: 'نوک سرشانه جلو',
  frontNeckPit: 'گودی گردن جلو (CF)',
  frontNeck: 'گوشه گردن جلو',
  underarmLevel: 'تراز کف حلقه پشت',
  armpitBack: 'کف حلقه پشت',
  armpitFront: 'کف حلقه جلو',
  sideSeamUnderarm: 'کف حلقه پهلو',
  sideSeamUnderarmFront: 'کف حلقه پهلو جلو',
  bustPoint: 'نوک سینه (BP)',
  bustApex: 'نوک سینه (BP)',
  backDartApex: 'راس ساسون پشت',
  frontDartApex: 'راس ساسون جلو',
  cfWaist: 'کمر جلو (CF)',
  cfHip: 'باسن جلو (CF)',
  cfHem: 'پایین جلو (CF)',
  cfNeck: 'طوق گردن جلو',
  neckSide: 'گوشه گردن',
  sideWaistBack: 'کمر پهلو پشت',
  sideWaistFront: 'کمر پهلو جلو',
  frontSideWaist: 'کمر پهلو جلو',
  sideHip: 'باسن پهلو',
  sideHipBack: 'باسن پهلو پشت',
  sideHipFront: 'باسن پهلو جلو',
  sideHem: 'پایین پهلو',
  sideHemFront: 'پایین پهلو جلو',

  // Skirt darts
  backDart: 'ساسون پشت',
  frontDart: 'ساسون جلو',

  // Sleeve (including all Müller points 1..23 & pt1..pt23)
  crownApex: 'قله تاج آستین (نقطه ۱)',
  uBack: 'کف حلقه پشت (نقطه ۴)',
  uFront: 'کف حلقه جلو (نقطه ۵)',
  elbowBack: 'آرنج پشت',
  elbowFront: 'آرنج جلو',
  elbowCenter: 'مرکز آرنج (نقطه ۶)',
  wristBack: 'مچ پشت',
  wristFront: 'مچ جلو',
  centerWrist: 'مرکز مچ (نقطه ۲ و ۷)',
  centerBicep: 'تقاطع کف حلقه و محور (نقطه ۳)',
  bicepCenter: 'مرکز بازو',
  slitPoint: 'چاک آستین',
  slitBottom: 'پایین چاک آستین',
  slitTop: 'بالای چاک آستین',
  frameTopLeft: 'گوشه کادر بالا چپ',
  frameTopRight: 'گوشه کادر بالا راست',
  frameBottomLeft: 'گوشه کادر پایین چپ',
  frameBottomRight: 'گوشه کادر پایین راست',
  backScoop: 'انحنای گودی پشت تاج',
  backCrown: 'انحنای تاج پشت',
  frontCrown: 'انحنای تاج جلو',
  frontScoop: 'انحنای گودی جلو تاج',
  sleeveContour: 'خط برش نهایی آستین',
  point1: 'قله تاج آستین (نقطه ۱)',
  point2: 'مرکز مچ (نقطه ۲)',
  point3: 'تقاطع کف حلقه (نقطه ۳)',
  point4: 'کف حلقه پشت (نقطه ۴)',
  point5: 'کف حلقه جلو (نقطه ۵)',
  point6: 'مرکز آرنج (نقطه ۶)',
  point7: 'مرکز مچ (نقطه ۷)',
  point8: 'نقطه ۸ (۱/۴ هلال پشت)',
  point9: 'نقطه ۹ (وسط شیب پشت)',
  point10: 'نقطه ۱۰ (۳/۴ هلال پشت)',
  point11: 'نقطه ۱۱ (۱/۴ هلال جلو)',
  point12: 'نقطه ۱۲ (وسط شیب جلو)',
  point13: 'نقطه ۱۳ (۳/۴ هلال جلو)',
  point19: 'نقطه ۱۹ (گودی هلال پشت)',
  point20: 'نقطه ۲۰ (برجستگی تاج پشت)',
  point22: 'نقطه ۲۲ (برجستگی تاج جلو)',
  point23: 'نقطه ۲۳ (گودی عمیق جلو)',
  pt1: 'قله تاج (۱)',
  pt2: 'مرکز مچ (۲)',
  pt3: 'مرکز بازو (۳)',
  pt4: 'کف حلقه پشت (۴)',
  pt5: 'کف حلقه جلو (۵)',
  pt6: 'مرکز آرنج (۶)',
  pt7: 'مرکز مچ (۷)',
  pt8: 'نقطه ۸ کمکی',
  pt9: 'نقطه ۹ کمکی',
  pt10: 'نقطه ۱۰ کمکی',
  pt11: 'نقطه ۱۱ کمکی',
  pt12: 'نقطه ۱۲ کمکی',
  pt13: 'نقطه ۱۳ کمکی',
  pt19: 'گودی پشت (۱۹)',
  pt20: 'تاج پشت (۲۰)',
  pt22: 'تاج جلو (۲۲)',
  pt23: 'گودی جلو (۲۳)',

  // Trouser
  crotchBack: 'فاق پشت',
  crotchFront: 'فاق جلو',
  kneeBack: 'زانو پشت',
  kneeFront: 'زانو جلو',
  hemBack: 'دمپا پشت',
  hemFront: 'دمپا جلو',
  creaseWaist: 'خط اتو کمر',
  creaseHem: 'خط اتو دمپا',
  frontCreaseWaist: 'خط اتو کمر پیش',
  frontCreaseHem: 'خط اتو دمپا پیش',
  frontCrotchTip: 'نقاب فاق پیش',
  frontKneeLeft: 'زانو داخل پیش',
  frontKneeRight: 'زانو پهلو پیش',
  frontHemLeft: 'دمپا داخل پیش',
  frontHemRight: 'دمپا پهلو پیش',
  frontWaistCF: 'مرکز جلو کمر (CF)',
  frontWaistSide: 'پهلو کمر پیش',
  frontHipSide: 'باسن پهلو پیش',
  frontDartTip: 'نوک پنس پیش',
  flyFacingTop: 'سجاف زیپ بالا',
  flyFacingBottom: 'سجاف زیپ پایین',
  backCreaseWaist: 'خط اتو کمر پشت',
  backCreaseHem: 'خط اتو دمپا پشت',
  backCrotchTip: 'نقاب فاق پشت',
  backKneeLeft: 'زانو داخل پشت',
  backKneeRight: 'زانو پهلو پشت',
  backHemLeft: 'دمپا داخل پشت',
  backHemRight: 'دمپا پهلو پشت',
  backWaistCB: 'بلندی فاق پشت (نقطه ۴۶)',
  backWaistTip: 'بلندی فاق پشت',
  backWaistSide: 'پهلو کمر پشت',
  backHipSide: 'باسن پهلو پشت',
  backDartTip: 'نوک پنس پشت',
};

export function resolvePointLabel(id: string, explicitLabel?: string): string {
  if (explicitLabel && explicitLabel.trim() && /[\u0600-\u06FF]/.test(explicitLabel)) {
    return explicitLabel.trim();
  }
  if (POINT_LABELS_FA[id]) {
    return POINT_LABELS_FA[id];
  }
  const numMatch = id.match(/^(?:point|pt)(\d+)$/i);
  if (numMatch) {
    return `نقطه ${toPersianDigits(numMatch[1])}`;
  }
  return 'نقطه الگو';
}
