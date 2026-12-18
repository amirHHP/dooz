/**
 * Multi-Size Nested Grading Generator (Gemini CAD / Gerber Nest View)
 * Generates color-coded stacked contours across EU/Iranian sizes (36..46)
 * using the active drafting method, posture adjustments, and modeling tweaks.
 */

import type {
  BlockType,
  DraftingMethod,
  FitPreference,
  PatternModifications,
  PostureAdjustments,
} from '@/types/drafting';
import { draftPattern } from './index';

export interface GradedSizeLayer {
  size: string;
  color: string;
  contours: string[];
  widthCm: number;
  heightCm: number;
  isBase?: boolean;
}

export const DEFAULT_GRADING_SIZES = ['36', '38', '40', '42', '44', '46'] as const;

export const GRADING_COLOR_MAP: Record<string, string> = {
  '36': '#0ea5e9', // sky-500
  '38': '#10b981', // emerald-500
  '40': '#6366f1', // indigo-500
  '42': '#f59e0b', // amber-500
  '44': '#f97316', // orange-500
  '46': '#e11d48', // rose-600
  '48': '#8b5cf6', // violet-500
  '50': '#0f172a', // slate-900
};

export interface GradingRuleRow {
  key: string;
  labelFa: string;
  deltaCmPerStep: number;
}

export function getGradingRulesTable(girthStepCm = 4): GradingRuleRow[] {
  const g = Math.max(2, Math.min(8, Number(girthStepCm) || 4));
  const r = g / 4;
  return [
    { key: 'bust', labelFa: 'دور سینه', deltaCmPerStep: Number(g.toFixed(1)) },
    { key: 'waist', labelFa: 'دور کمر', deltaCmPerStep: Number(g.toFixed(1)) },
    { key: 'hip', labelFa: 'دور باسن', deltaCmPerStep: Number(g.toFixed(1)) },
    { key: 'acrossBack', labelFa: 'کارور پشت', deltaCmPerStep: Number((1.0 * r).toFixed(1)) },
    { key: 'acrossFront', labelFa: 'کارور جلو', deltaCmPerStep: Number((1.3 * r).toFixed(1)) },
    { key: 'shoulder', labelFa: 'سرشانه', deltaCmPerStep: Number((0.4 * r).toFixed(1)) },
    { key: 'armCirc', labelFa: 'دور بازو', deltaCmPerStep: Number((1.4 * r).toFixed(1)) },
    { key: 'backLength', labelFa: 'قد بالاتنه', deltaCmPerStep: Number((0.5 * r).toFixed(1)) },
  ];
}

export function gradeMeasurementsForSize(
  baseMeasurements: Record<string, number>,
  baseSizeNum: number,
  targetSizeNum: number,
  girthStepCm = 4
): Record<string, number> {
  const step = (targetSizeNum - baseSizeNum) / 2; // 1 step = 2 EU size numbers
  if (step === 0) return { ...baseMeasurements };

  const g = Math.max(2, Math.min(8, Number(girthStepCm) || 4));
  const ratio = g / 4;

  const scale = (key: string, fallback: number, deltaPerStep: number, minVal: number) =>
    Math.max(
      minVal,
      Number(((baseMeasurements[key] ?? fallback) + step * deltaPerStep).toFixed(1))
    );

  const waist = scale('waist', 70, g, 50);
  const hip = Math.max(waist + 4, scale('hip', 94, g, 72));

  return {
    ...baseMeasurements,
    bust: scale('bust', 88, g, 68),
    waist,
    hip,
    hipDepth: scale('hipDepth', 20, 0.5 * ratio, 16),
    skirtLength: scale('skirtLength', 65, 0.5 * ratio, 35),
    backLength: scale('backLength', 41, 0.5 * ratio, 33),
    frontLength: scale('frontLength', 43.5, 0.8 * ratio, 34),
    acrossBack: scale('acrossBack', 34.5, 1.0 * ratio, 27),
    acrossFront: scale('acrossFront', 32, 1.3 * ratio, 25),
    neck: scale('neck', 36, 1.0 * ratio, 29),
    shoulder: scale('shoulder', 12.5, 0.4 * ratio, 9),
    bustHeight: scale('bustHeight', 26.5, 0.8 * ratio, 20),
    bustSpan: scale('bustSpan', 18.5, 0.7 * ratio, 14),
    sleeveLength: scale('sleeveLength', 58, 0.5 * ratio, 40),
    armCirc: scale('armCirc', 27.5, 1.4 * ratio, 20),
    wristCirc: scale('wristCirc', 16, 0.5 * ratio, 13),
    trouserLength: scale('trouserLength', 102, 0.8 * ratio, 75),
    crotchDepth: scale('crotchDepth', 26, 0.6 * ratio, 20),
    kneeWidth: scale('kneeWidth', 22, 0.5 * ratio, 18),
    hemWidth: scale('hemWidth', 20, 0.4 * ratio, 16),
  };
}

export function computeGradingNest(params: {
  blockType: BlockType;
  method: DraftingMethod;
  fitPreference: FitPreference;
  baseMeasurements: Record<string, number>;
  baseSizeLabel?: string | null;
  postureAdjustments?: PostureAdjustments;
  seamAllowanceCm?: number;
  separatePieces?: boolean;
  modifications?: PatternModifications;
  sizes?: string[];
  girthStepCm?: number;
}): GradedSizeLayer[] {
  const sizes = params.sizes ?? [...DEFAULT_GRADING_SIZES];
  const parsedBase = Number(params.baseSizeLabel);
  const inferredBaseNum =
    Number.isFinite(parsedBase) && parsedBase >= 34 && parsedBase <= 52
      ? parsedBase
      : Math.round(((params.baseMeasurements.bust ?? 88) - 88) / 2) + 38;

  const layers: GradedSizeLayer[] = [];

  for (const sz of sizes) {
    const targetNum = Number(sz);
    if (!Number.isFinite(targetNum)) continue;
    try {
      const gradedMeas = gradeMeasurementsForSize(
        params.baseMeasurements,
        inferredBaseNum,
        targetNum,
        params.girthStepCm ?? 4
      );
      const draft = draftPattern({
        blockType: params.blockType,
        method: params.method,
        fitPreference: params.fitPreference,
        measurements: gradedMeas,
        postureAdjustments: params.postureAdjustments,
        seamAllowanceCm: params.seamAllowanceCm,
        separatePieces: params.separatePieces ?? true,
        modifications: params.modifications,
      });
      const contours = draft.contours || [];
      if (contours.length === 0) continue;

      layers.push({
        size: sz,
        color: GRADING_COLOR_MAP[sz] || '#64748b',
        contours,
        widthCm: Number((draft.boundingBox.width / 10).toFixed(1)),
        heightCm: Number((draft.boundingBox.height / 10).toFixed(1)),
        isBase: targetNum === inferredBaseNum,
      });
    } catch {
      // Skip out-of-range graded size safely
    }
  }

  return layers;
}
