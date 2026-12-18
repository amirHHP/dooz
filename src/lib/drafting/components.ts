/**
 * Dooz Garment Component Library (Gemini CAD Companion Piece Generator)
 * Drafts true 1:1 companion pieces mathematically matched to active measurements:
 * - Mandarin / Stand Collar (یقه ایستاده)
 * - Two-piece Shirt Collar (یقه پیراهنی / انگلیسی)
 * - Straight Waistband (کمری استاندارد)
 * - Sleeve Cuff (مچ آستین)
 * - Patch Pocket (جیب روکار)
 */

import type {
  ComponentAddonType,
  ConstructionStep,
  PatternNotch,
} from '@/types/drafting';
import { Point2D } from './geometry';

export interface ComponentAddonMeta {
  id: ComponentAddonType;
  labelFa: string;
  descFa: string;
  suitableBlocks: Array<'BODICE' | 'SKIRT' | 'SLEEVE' | 'TROUSER'>;
}

export const COMPONENT_ADDON_CATALOG: ComponentAddonMeta[] = [
  {
    id: 'MANDARIN_COLLAR',
    labelFa: 'یقه ایستاده',
    descFa: 'متناسب با دور طوق گردن (روی دولای بسته)',
    suitableBlocks: ['BODICE'],
  },
  {
    id: 'SHIRT_COLLAR',
    labelFa: 'یقه پیراهنی دو‌تکه',
    descFa: 'پایه یقه + برگردان یقه هماهنگ با گردن',
    suitableBlocks: ['BODICE'],
  },
  {
    id: 'WAISTBAND',
    labelFa: 'کمری استاندارد',
    descFa: 'دور کمر + ۳ سم روی‌هم‌گرد (ارتفاع نهایی ۴ سم)',
    suitableBlocks: ['SKIRT', 'TROUSER', 'BODICE'],
  },
  {
    id: 'SLEEVE_CUFF',
    labelFa: 'مچ آستین',
    descFa: 'دور مچ + ۴ سم آزادی و جا‌دکمه (ارتفاع ۶ سم)',
    suitableBlocks: ['SLEEVE', 'BODICE'],
  },
  {
    id: 'PATCH_POCKET',
    labelFa: 'جیب روکار',
    descFa: 'جیب کلاسیک ۱۴×۱۶ سم با خط تای دهانه',
    suitableBlocks: ['BODICE', 'SKIRT', 'TROUSER'],
  },
];

export const VALID_ADDON_IDS = new Set<ComponentAddonType>(
  COMPONENT_ADDON_CATALOG.map((c) => c.id)
);

function fmt(n: number): string {
  return Number.isFinite(n) ? n.toFixed(1) : '0.0';
}

export interface GeneratedAddonPieces {
  contours: string[];
  labels: string[];
  grainlines: Array<{ from: { x: number; y: number }; to: { x: number; y: number } }>;
  notches: PatternNotch[];
  steps: ConstructionStep[];
}

export function buildAddonPieces(
  anchorX: number,
  anchorY: number,
  measurements: Record<string, number>,
  addons: ComponentAddonType[],
  startingStepIndex: number
): GeneratedAddonPieces {
  const uniqueAddons = Array.from(new Set(addons.filter((id) => VALID_ADDON_IDS.has(id))));
  const contours: string[] = [];
  const labels: string[] = [];
  const grainlines: Array<{ from: { x: number; y: number }; to: { x: number; y: number } }> = [];
  const notches: PatternNotch[] = [];
  const steps: ConstructionStep[] = [];

  if (uniqueAddons.length === 0) {
    return { contours, labels, grainlines, notches, steps };
  }

  const neckCm = Math.max(30, Number(measurements.neck || 36));
  const waistCm = Math.max(54, Number(measurements.waist || 70));
  const wristCm = Math.max(13, Number(measurements.wristCirc || 16));

  let cursorY = anchorY;
  const colX = anchorX;
  const rowGap = 45;

  const pushRectPiece = (
    label: string,
    widthMm: number,
    heightMm: number,
    extraNotches: PatternNotch[] = [],
    stepNote?: string
  ) => {
    const x0 = colX;
    const y0 = cursorY;
    const x1 = x0 + widthMm;
    const y1 = y0 + heightMm;
    contours.push(`M ${fmt(x0)} ${fmt(y0)} L ${fmt(x1)} ${fmt(y0)} L ${fmt(x1)} ${fmt(y1)} L ${fmt(x0)} ${fmt(y1)} Z`);
    labels.push(label);
    grainlines.push({
      from: new Point2D(x0 + widthMm * 0.25, y0 + heightMm / 2),
      to: new Point2D(x0 + widthMm * 0.75, y0 + heightMm / 2),
    });
    notches.push(...extraNotches);
    if (stepNote) {
      steps.push({
        stepIndex: startingStepIndex + steps.length,
        titleFa: `قطعه تکمیلی: ${label}`,
        instructionFa: stepNote,
        calculatedValues: {
          'طول': `${(widthMm / 10).toFixed(1)} cm`,
          'عرض': `${(heightMm / 10).toFixed(1)} cm`,
        },
        elements: [],
      });
    }
    cursorY = y1 + rowGap;
  };

  for (const id of uniqueAddons) {
    if (id === 'MANDARIN_COLLAR') {
      const halfNeckMm = (neckCm / 2) * 10;
      const standH = 35; // 3.5cm tall
      const rise = 14; // gentle curve upward toward CF
      const x0 = colX;
      const y0 = cursorY + rise;
      const d = [
        `M ${fmt(x0)} ${fmt(y0)}`,
        `Q ${fmt(x0 + halfNeckMm * 0.65)} ${fmt(y0)}, ${fmt(x0 + halfNeckMm)} ${fmt(y0 - rise)}`,
        `Q ${fmt(x0 + halfNeckMm + 12)} ${fmt(y0 - rise - standH * 0.45)}, ${fmt(x0 + halfNeckMm - 4)} ${fmt(y0 - rise - standH)}`,
        `Q ${fmt(x0 + halfNeckMm * 0.62)} ${fmt(y0 - standH)}, ${fmt(x0)} ${fmt(y0 - standH)}`,
        'Z',
      ].join(' ');
      // Normalize top to cursorY
      const shiftY = standH + rise;
      contours.push(
        [
          `M ${fmt(x0)} ${fmt(cursorY + shiftY)}`,
          `Q ${fmt(x0 + halfNeckMm * 0.65)} ${fmt(cursorY + shiftY)}, ${fmt(x0 + halfNeckMm)} ${fmt(cursorY + standH)}`,
          `Q ${fmt(x0 + halfNeckMm + 12)} ${fmt(cursorY + standH * 0.55)}, ${fmt(x0 + halfNeckMm - 4)} ${fmt(cursorY)}`,
          `Q ${fmt(x0 + halfNeckMm * 0.62)} ${fmt(cursorY + rise)}, ${fmt(x0)} ${fmt(cursorY + rise)}`,
          'Z',
        ].join(' ')
      );
      void d;
      labels.push('یقه ایستاده (دولای بسته)');
      grainlines.push({
        from: new Point2D(x0 + 20, cursorY + shiftY - standH / 2),
        to: new Point2D(x0 + halfNeckMm - 25, cursorY + shiftY - standH / 2),
      });
      notches.push(
        { x: x0 + halfNeckMm * 0.44, y: cursorY + shiftY - 2, label: 'چرت سرشانه یقه', angle: 90 }
      );
      steps.push({
        stepIndex: startingStepIndex + steps.length,
        titleFa: 'قطعه تکمیلی: یقه ایستاده (ماندارین)',
        instructionFa: `نصف دور گردن (${(neckCm / 2).toFixed(1)} سم) روی دولای بسته به ارتفاع ۳.۵ سانتی‌متر و خیز ملایم ۱.۴ سم رسم شد.`,
        calculatedValues: {
          'نصف طوق گردن': `${(neckCm / 2).toFixed(1)} cm`,
          'ارتفاع پایه': '3.5 cm',
        },
        elements: [],
      });
      cursorY += shiftY + rowGap;
    } else if (id === 'SHIRT_COLLAR') {
      const standLenMm = (neckCm / 2 + 2.0) * 10; // includes button overlap
      const standH = 30;
      const x0 = colX;
      // 1) Collar stand
      contours.push(
        [
          `M ${fmt(x0)} ${fmt(cursorY + 12 + standH)}`,
          `Q ${fmt(x0 + standLenMm * 0.65)} ${fmt(cursorY + 12 + standH)}, ${fmt(x0 + standLenMm)} ${fmt(cursorY + standH)}`,
          `Q ${fmt(x0 + standLenMm + 10)} ${fmt(cursorY + standH * 0.5)}, ${fmt(x0 + standLenMm - 6)} ${fmt(cursorY)}`,
          `Q ${fmt(x0 + standLenMm * 0.65)} ${fmt(cursorY + 12)}, ${fmt(x0)} ${fmt(cursorY + 12)}`,
          'Z',
        ].join(' ')
      );
      labels.push('پایه یقه پیراهنی');
      grainlines.push({
        from: new Point2D(x0 + 20, cursorY + 27),
        to: new Point2D(x0 + standLenMm - 25, cursorY + 27),
      });
      notches.push({ x: x0 + standLenMm * 0.42, y: cursorY + 12 + standH, label: 'چرت سرشانه پایه یقه', angle: 90 });
      cursorY += standH + 12 + rowGap * 0.7;

      // 2) Collar fall (برگردان یقه)
      const fallLenMm = (neckCm / 2) * 10;
      const fallH = 58;
      const tipExtra = 20;
      contours.push(
        [
          `M ${fmt(x0)} ${fmt(cursorY + fallH)}`,
          `L ${fmt(x0 + fallLenMm + tipExtra)} ${fmt(cursorY + fallH + 14)}`,
          `L ${fmt(x0 + fallLenMm)} ${fmt(cursorY + 8)}`,
          `Q ${fmt(x0 + fallLenMm * 0.5)} ${fmt(cursorY)}, ${fmt(x0)} ${fmt(cursorY)}`,
          'Z',
        ].join(' ')
      );
      labels.push('برگردان یقه پیراهنی');
      grainlines.push({
        from: new Point2D(x0 + 20, cursorY + fallH / 2),
        to: new Point2D(x0 + fallLenMm - 20, cursorY + fallH / 2),
      });
      steps.push({
        stepIndex: startingStepIndex + steps.length,
        titleFa: 'قطعه تکمیلی: یقه پیراهنی دو‌تکه',
        instructionFa: `پایه یقه (${(neckCm / 2 + 2).toFixed(1)} سم با روی‌هم‌گرد دکمه) و برگردان یقه هماهنگ با طوق گردن ${neckCm.toFixed(1)} سم ترسیم شد.`,
        calculatedValues: {
          'طوق گردن': `${neckCm.toFixed(1)} cm`,
          'ارتفاع برگردان': '5.8 cm',
        },
        elements: [],
      });
      cursorY += fallH + 18 + rowGap;
    } else if (id === 'WAISTBAND') {
      // Half-band on fold? No, full strip length = waist + 3cm button extension, height = 8cm (finished 4cm folded)
      const lenMm = Math.min(1150, (waistCm + 3.0) * 10);
      const heightMm = 80;
      pushRectPiece(
        'کمری استاندارد',
        lenMm,
        heightMm,
        [
          { x: colX + lenMm * 0.25, y: cursorY, label: 'چرت پهلوی ۱ کمری', angle: 90 },
          { x: colX + lenMm * 0.5, y: cursorY, label: 'چرت وسط کمری', angle: 90 },
          { x: colX + lenMm * 0.75, y: cursorY, label: 'چرت پهلوی ۲ کمری', angle: 90 },
        ],
        `کمری به طول ${(lenMm / 10).toFixed(1)} سانتی‌متر (دور کمر + ۳ سم روی‌هم‌گرد دکمه) و عرض ۸ سانتی‌متر (نهایی ۴ سم دولا) رسم شد.`
      );
    } else if (id === 'SLEEVE_CUFF') {
      const lenMm = (wristCm + 4.0) * 10; // ease + button overlap
      const heightMm = 120; // finished 6cm folded
      pushRectPiece(
        'مچ آستین',
        lenMm,
        heightMm,
        [
          { x: colX + lenMm * 0.5, y: cursorY, label: 'چرت وسط مچ', angle: 90 },
        ],
        `مچ آستین به طول ${(lenMm / 10).toFixed(1)} سانتی‌متر (دور مچ + ۴ سم آزادی و روی‌هم‌گرد) و عرض ۱۲ سانتی‌متر (نهایی ۶ سم) رسم شد.`
      );
    } else if (id === 'PATCH_POCKET') {
      const wMm = 140;
      const hMm = 160;
      const bevel = 18;
      const x0 = colX;
      const y0 = cursorY;
      contours.push(
        [
          `M ${fmt(x0)} ${fmt(y0)}`,
          `L ${fmt(x0 + wMm)} ${fmt(y0)}`,
          `L ${fmt(x0 + wMm)} ${fmt(y0 + hMm - bevel)}`,
          `L ${fmt(x0 + wMm - bevel)} ${fmt(y0 + hMm)}`,
          `L ${fmt(x0 + bevel)} ${fmt(y0 + hMm)}`,
          `L ${fmt(x0)} ${fmt(y0 + hMm - bevel)}`,
          'Z',
        ].join(' ')
      );
      labels.push('جیب روکار');
      grainlines.push({
        from: new Point2D(x0 + wMm / 2, y0 + 38),
        to: new Point2D(x0 + wMm / 2, y0 + hMm - 25),
      });
      notches.push(
        { x: x0, y: y0 + 25, label: 'خط تای دهانه جیب', angle: 0 },
        { x: x0 + wMm, y: y0 + 25, label: 'خط تای دهانه جیب', angle: 180 }
      );
      steps.push({
        stepIndex: startingStepIndex + steps.length,
        titleFa: 'قطعه تکمیلی: جیب روکار',
        instructionFa: 'جیب روکار ۱۴×۱۶ سانتی‌متر با گوشه پایین پخ‌شده و چرت خط تای ۲.۵ سانتی‌متری دهانه رسم شد.',
        calculatedValues: { 'عرض': '14 cm', 'ارتفاع': '16 cm' },
        elements: [],
      });
      cursorY += hMm + rowGap;
    }
  }

  return { contours, labels, grainlines, notches, steps };
}
