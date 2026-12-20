/**
 * Dooz Parametric Pattern Drafting Core Engine
 * Central Re-Export Hub & Pattern Dispatcher
 */

export * from './geometry';
export * from './posture';
export * from './skirt';
export * from './bodice';
export * from './sleeve';
export * from './trouser';
export * from './export-pdf';
export * from './export-svg';
export * from './export-dxf';
export * from './import-dxf';
export * from './import-pdf';
export * from './modifications';
export * from './nesting';
export * from './studio-transfer';
export * from './grading';
export * from './seam-check';
export * from './components';
export * from './node-editor';

import { ParametricInput, PatternGeometry } from '@/types/drafting';
import { computeSeamAllowanceContours } from './geometry';
import { draftBasicSkirt } from './skirt';
import { draftBasicBodice } from './bodice';
import { draftBasicSleeve } from './sleeve';
import { draftBasicTrouser } from './trouser';
import { calculateA4Tiling, exportA4TiledPdf, exportA0PlotterPdf } from './export-pdf';
import { generatePatternSvg } from './export-svg';
import { generateAAMADxf } from './export-dxf';
import { applyPatternModifications, hasActiveModifications } from './modifications';

export function draftPattern(input: ParametricInput): PatternGeometry {
  const {
    blockType,
    method,
    measurements,
    postureAdjustments,
    fitPreference,
    seamAllowanceCm,
    separatePieces,
    modifications,
  } = input;

  let baseResult: any;

  switch (blockType) {
    case 'SKIRT':
      baseResult = draftBasicSkirt(measurements, {
        method,
        fitPreference,
        posture: postureAdjustments,
        seamAllowanceCm,
        separatePieces,
      });
      break;

    case 'BODICE':
      baseResult = draftBasicBodice(measurements, {
        method,
        fitPreference,
        posture: postureAdjustments,
        seamAllowanceCm,
        separatePieces,
      });
      break;

    case 'SLEEVE': {
      const bodiceRef = draftBasicBodice(measurements, {
        method,
        fitPreference,
        posture: postureAdjustments,
        seamAllowanceCm,
        separatePieces,
      });
      baseResult = draftBasicSleeve(bodiceRef, measurements, {
        seamAllowanceCm,
        separatePieces,
      });
      break;
    }

    case 'TROUSER':
      baseResult = draftBasicTrouser(measurements, {
        method,
        fitPreference,
        posture: postureAdjustments,
        seamAllowanceCm,
        separatePieces,
      });
      break;

    default:
      throw new Error(`Unsupported pattern block type: ${blockType}`);
  }

  // Ensure standard boundingBox & seamAllowanceContours are populated
  const boundingBox = baseResult.boundingBox || {
    minX: 0,
    minY: 0,
    width: 800,
    height: 1000,
  };

  const seamAllowanceContours =
    baseResult.seamAllowanceContours ??
    computeSeamAllowanceContours(baseResult.contours, seamAllowanceCm);

  let resultPayload = {
    ...baseResult,
    seamAllowanceCm,
    separatePieces: baseResult.separatePieces ?? Boolean(separatePieces),
    seamAllowanceContours,
    boundingBox,
  };

  if (hasActiveModifications(modifications)) {
    resultPayload = applyPatternModifications(resultPayload, modifications, measurements as Record<string, number>);
  }

  return {
    ...resultPayload,
    exportA4Pdf: () => exportA4TiledPdf(resultPayload),
    exportA0Pdf: () => exportA0PlotterPdf(resultPayload),
    exportSvg: () => generatePatternSvg(resultPayload),
    exportDxf: () => generateAAMADxf(resultPayload),
  };
}
