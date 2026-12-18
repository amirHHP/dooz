/**
 * Dooz 2D Fabric Marker Nesting Engine
 * Packs actual pattern piece polygons onto a 150cm or 110cm fabric bolt,
 * aligning grainlines parallel to the selvedge (roll length X-axis),
 * respecting folded vs. open width and one-way/velvet nap rotation rules.
 */

import { sampleSvgPath } from './geometry';

export type MarkerFabricLayout = 'FOLDED' | 'OPEN';
export type MarkerFabricPattern = 'SOLID' | 'ONE_WAY' | 'VELVET' | 'PLAID' | 'STRIPES';

export interface MarkerPieceInput {
  id: string;
  label: string;
  polygon: Array<{ x: number; y: number }>;
  areaMm2?: number;
  widthMm?: number;
  heightMm?: number;
  isMirroredCopy?: boolean;
}

export interface PlacedMarkerPiece {
  id: string;
  label: string;
  /** Position along the roll length (warp / grainline direction) in mm */
  xMm: number;
  /** Position across the bolt width (weft direction) in mm */
  yMm: number;
  /** Piece extent along the roll length in mm */
  widthMm: number;
  /** Piece extent across the bolt width in mm */
  heightMm: number;
  /** True when piece was flipped head-to-toe (180°) for tighter packing */
  rotated180: boolean;
  /** True for the mirrored twin in OPEN bolt layout */
  isMirroredCopy: boolean;
  /** Placed polygon vertices in marker space (mm) */
  polygon: Array<{ x: number; y: number }>;
  /** Exact polygon area in mm² */
  areaMm2: number;
  /** Grainline segment in marker space (mm) */
  grainline: { x1: number; y1: number; x2: number; y2: number };
}

export interface MarkerNestingInput {
  draftResult?: {
    blockType?: string;
    contours?: string[];
    seamAllowanceContours?: string[];
    pieceLabels?: string[];
  };
  pieces?: MarkerPieceInput[];
  boltWidthCm: number;
  fabricLayout?: MarkerFabricLayout;
  fabricPattern?: MarkerFabricPattern;
  gapCm?: number;
}

export interface MarkerNestingResult {
  boltWidthCm: number;
  /** Displayed roll height in mm (full width for OPEN, half width for FOLDED) */
  effectiveBoltHeightMm: number;
  /** Selvedge margin per side in mm */
  selvedgeMarginMm: number;
  /** Usable packing width across the bolt in mm */
  usableWidthMm: number;
  fabricLayout: MarkerFabricLayout;
  fabricPattern: MarkerFabricPattern;
  allowRotation180: boolean;
  markerLengthMm: number;
  markerLengthCm: number;
  markerLengthMeters: number;
  pieceAreaMm2: number;
  fabricAreaMm2: number;
  utilizationPercent: number;
  wastagePercent: number;
  placedPieces: PlacedMarkerPiece[];
  overflowWarningFa: string | null;
}

function polygonAreaShoelace(pts: Array<{ x: number; y: number }>): number {
  if (pts.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

function getDefaultPieceLabels(blockType?: string, count = 2): string[] {
  const b = String(blockType || '').toUpperCase();
  if (b === 'BODICE') {
    if (count === 4) return ['وسط پشت', 'پهلو پشت', 'پهلو پیش', 'وسط پیش'];
    return ['بالاتنه پشت', 'بالاتنه پیش'];
  }
  if (b === 'SKIRT') {
    return ['پشت دامن', 'پیش دامن'];
  }
  if (b === 'TROUSER') {
    return ['پیش شلوار', 'پشت شلوار'];
  }
  if (b === 'SLEEVE') {
    return ['آستین'];
  }
  return Array.from({ length: count }, (_, idx) => `تکه ${idx + 1}`);
}

/**
 * Extracts normalized horizontal (grainline-along-X) polygons from a Dooz draftResult.
 * Because Dooz blocks are drawn vertically (grainline along Y), rotating 90° places
 * the warp grainline horizontally along the fabric roll length (X axis).
 */
export function extractNestingPiecesFromDraft(
  draftResult: NonNullable<MarkerNestingInput['draftResult']>,
  fabricLayout: MarkerFabricLayout = 'FOLDED'
): MarkerPieceInput[] {
  const rawContours =
    Array.isArray(draftResult.seamAllowanceContours) &&
    draftResult.seamAllowanceContours.length > 0 &&
    draftResult.seamAllowanceContours.length === (draftResult.contours?.length || 0)
      ? draftResult.seamAllowanceContours
      : draftResult.contours || [];

  const labels =
    Array.isArray(draftResult.pieceLabels) && draftResult.pieceLabels.length >= rawContours.length
      ? draftResult.pieceLabels
      : getDefaultPieceLabels(draftResult.blockType, rawContours.length);

  const pieces: MarkerPieceInput[] = [];

  for (let i = 0; i < rawContours.length; i++) {
    const d = rawContours[i];
    if (!d || typeof d !== 'string') continue;
    const sampled = sampleSvgPath(d, 14).points;
    if (sampled.length < 3) continue;

    // Rotate 90° so original Y (grainline) maps to marker X (roll length)
    const rotated = sampled.map((p) => ({ x: p.y, y: p.x }));

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of rotated) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }

    const widthMm = Math.max(10, maxX - minX);
    const heightMm = Math.max(10, maxY - minY);
    const normalized = rotated.map((p) => ({
      x: p.x - minX,
      y: p.y - minY,
    }));
    const areaMm2 = polygonAreaShoelace(normalized);
    const baseLabel = labels[i] || `تکه ${i + 1}`;

    if (fabricLayout === 'OPEN') {
      pieces.push({
        id: `piece-${i}-R`,
        label: `${baseLabel} (راست)`,
        polygon: normalized,
        widthMm,
        heightMm,
        areaMm2,
        isMirroredCopy: false,
      });
      pieces.push({
        id: `piece-${i}-L`,
        label: `${baseLabel} (چپ)`,
        polygon: normalized.map((p) => ({ x: p.x, y: heightMm - p.y })),
        widthMm,
        heightMm,
        areaMm2,
        isMirroredCopy: true,
      });
    } else {
      pieces.push({
        id: `piece-${i}`,
        label: baseLabel,
        polygon: normalized,
        widthMm,
        heightMm,
        areaMm2,
        isMirroredCopy: false,
      });
    }
  }

  return pieces;
}

/**
 * Extracts prefixed pieces for multi-size production markers (e.g. sizes 36 + 38 + 40 together).
 */
export function extractMultiSizeNestingPieces(
  sizeDrafts: Array<{
    size: string;
    draftResult: NonNullable<MarkerNestingInput['draftResult']>;
  }>,
  fabricLayout: MarkerFabricLayout = 'FOLDED'
): MarkerPieceInput[] {
  const allPieces: MarkerPieceInput[] = [];
  for (const entry of sizeDrafts) {
    const extracted = extractNestingPiecesFromDraft(entry.draftResult, fabricLayout);
    for (const p of extracted) {
      allPieces.push({
        ...p,
        id: `sz${entry.size}-${p.id}`,
        label: `[${entry.size}] ${p.label}`,
      });
    }
  }
  return allPieces;
}

/**
 * Recomputes live marker length, utilization, and pairwise overlap detection
 * after a user manually drags or flips pieces on the fabric bolt.
 */
export function recomputeManualMarkerStats(
  placedPieces: PlacedMarkerPiece[],
  boltWidthCm: number,
  fabricLayout: MarkerFabricLayout = 'FOLDED'
): {
  markerLengthMm: number;
  markerLengthCm: number;
  markerLengthMeters: number;
  utilizationPercent: number;
  wastagePercent: number;
  overlappingIds: string[];
} {
  const effectiveBoltHeightMm =
    fabricLayout === 'FOLDED' ? (boltWidthCm / 2) * 10 : boltWidthCm * 10;

  let maxEndX = 0;
  let totalPieceArea = 0;
  const overlapSet = new Set<string>();

  for (let i = 0; i < placedPieces.length; i++) {
    const a = placedPieces[i];
    if (a.xMm + a.widthMm > maxEndX) maxEndX = a.xMm + a.widthMm;
    totalPieceArea += a.areaMm2;

    for (let j = i + 1; j < placedPieces.length; j++) {
      const b = placedPieces[j];
      if (rectsOverlap(a.xMm, a.yMm, a.widthMm, a.heightMm, b.xMm, b.yMm, b.widthMm, b.heightMm, 0)) {
        overlapSet.add(a.id);
        overlapSet.add(b.id);
      }
    }
  }

  const markerLengthMm = Math.max(200, Math.ceil(maxEndX + 20));
  const fabricAreaMm2 = Math.max(1, markerLengthMm * effectiveBoltHeightMm);
  const utilizationPercent = Number(
    Math.min(100, Math.max(0, (totalPieceArea / fabricAreaMm2) * 100)).toFixed(1)
  );
  const wastagePercent = Number(Math.max(0, 100 - utilizationPercent).toFixed(1));

  return {
    markerLengthMm,
    markerLengthCm: Number((markerLengthMm / 10).toFixed(1)),
    markerLengthMeters: Number((markerLengthMm / 1000).toFixed(2)),
    utilizationPercent,
    wastagePercent,
    overlappingIds: Array.from(overlapSet),
  };
}

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  gapMm: number
): boolean {
  return (
    ax < bx + bw + gapMm - 0.01 &&
    ax + aw + gapMm > bx + 0.01 &&
    ay < by + bh + gapMm - 0.01 &&
    ay + ah + gapMm > by + 0.01
  );
}

/**
 * Deterministic 2D marker nesting using bottom-left / min-roll-length candidate packing.
 */
export function computeMarkerNesting(input: MarkerNestingInput): MarkerNestingResult {
  const boltWidthCm = Math.max(60, Number(input.boltWidthCm) || 150);
  const fabricLayout: MarkerFabricLayout = input.fabricLayout || 'FOLDED';
  const fabricPattern: MarkerFabricPattern = input.fabricPattern || 'SOLID';
  const gapMm = Math.max(0, Number(input.gapCm ?? 1.0) * 10);
  const selvedgeMarginMm = fabricLayout === 'FOLDED' ? 15 : 20;

  const effectiveBoltHeightMm =
    fabricLayout === 'FOLDED' ? (boltWidthCm / 2) * 10 : boltWidthCm * 10;
  const usableWidthMm = Math.max(
    100,
    effectiveBoltHeightMm - (fabricLayout === 'FOLDED' ? selvedgeMarginMm : selvedgeMarginMm * 2)
  );
  const offsetStartY = fabricLayout === 'FOLDED' ? 0 : selvedgeMarginMm;

  const allowRotation180 = fabricPattern !== 'ONE_WAY' && fabricPattern !== 'VELVET';

  const rawPieces =
    Array.isArray(input.pieces) && input.pieces.length > 0
      ? input.pieces
      : input.draftResult
      ? extractNestingPiecesFromDraft(input.draftResult, fabricLayout)
      : [];

  const normalizedPieces = rawPieces.map((p) => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const pt of p.polygon) {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }
    const widthMm = p.widthMm ?? (Number.isFinite(minX) ? maxX - minX : 100);
    const heightMm = p.heightMm ?? (Number.isFinite(minY) ? maxY - minY : 100);
    const shifted = p.polygon.map((pt) => ({
      x: pt.x - (Number.isFinite(minX) ? minX : 0),
      y: pt.y - (Number.isFinite(minY) ? minY : 0),
    }));
    const areaMm2 = p.areaMm2 ?? polygonAreaShoelace(shifted);
    return {
      ...p,
      widthMm: Math.max(10, widthMm),
      heightMm: Math.max(10, heightMm),
      polygon: shifted,
      areaMm2: Math.max(1, areaMm2),
    };
  });

  // Sort tallest-across-bolt first, then longest-along-roll first (classic strip nesting heuristic)
  const sorted = [...normalizedPieces].sort((a, b) => {
    if (Math.abs(b.heightMm - a.heightMm) > 15) return b.heightMm - a.heightMm;
    return b.widthMm - a.widthMm;
  });

  const placedPieces: PlacedMarkerPiece[] = [];
  let maxEndX = 0;
  let overflowWarningFa: string | null = null;

  for (let idx = 0; idx < sorted.length; idx++) {
    const piece = sorted[idx];
    const fitsBoltWidth = piece.heightMm <= usableWidthMm + 0.5;

    if (!fitsBoltWidth) {
      overflowWarningFa =
        fabricLayout === 'FOLDED'
          ? `عرض قطعه «${piece.label}» از عرض دولای بسته (${(usableWidthMm / 10).toFixed(0)} سم) بیشتر است؛ حالت «تک‌لا باز» یا طاقه عرض ۱۵۰ را انتخاب کنید.`
          : `عرض قطعه «${piece.label}» از عرض مفید طاقه (${(usableWidthMm / 10).toFixed(0)} سم) بیشتر است.`;
    }

    // Generate candidate (x, y) coordinates from origin and existing box edges
    const xCandidates = new Set<number>([10]);
    const yCandidates = new Set<number>([offsetStartY]);
    for (const pl of placedPieces) {
      xCandidates.add(pl.xMm);
      xCandidates.add(pl.xMm + pl.widthMm + gapMm);
      yCandidates.add(pl.yMm);
      yCandidates.add(pl.yMm + pl.heightMm + gapMm);
    }

    let bestX = maxEndX + (placedPieces.length > 0 ? gapMm : 10);
    let bestY = offsetStartY;
    let bestScore = Infinity;

    for (const cx of xCandidates) {
      for (const cy of yCandidates) {
        if (fitsBoltWidth && cy + piece.heightMm > offsetStartY + usableWidthMm + 0.5) {
          continue;
        }
        if (cy < offsetStartY - 0.1) continue;

        let collides = false;
        for (const pl of placedPieces) {
          if (
            rectsOverlap(
              cx,
              cy,
              piece.widthMm,
              piece.heightMm,
              pl.xMm,
              pl.yMm,
              pl.widthMm,
              pl.heightMm,
              gapMm
            )
          ) {
            collides = true;
            break;
          }
        }
        if (collides) continue;

        const projectedMaxX = Math.max(maxEndX, cx + piece.widthMm);
        // Primary objective: minimize total fabric length consumed; tie-break: snug left & top
        const score = projectedMaxX * 10000 + cx * 10 + cy;
        if (score < bestScore) {
          bestScore = score;
          bestX = cx;
          bestY = cy;
        }
      }
    }

    // Alternate head-to-toe 180° orientation only when fabric has no directional nap
    const rotated180 = allowRotation180 && idx % 2 === 1;
    const placedPolygon = piece.polygon.map((pt) =>
      rotated180
        ? {
            x: bestX + (piece.widthMm - pt.x),
            y: bestY + (piece.heightMm - pt.y),
          }
        : {
            x: bestX + pt.x,
            y: bestY + pt.y,
          }
    );

    const gPadX = Math.min(piece.widthMm * 0.18, 45);
    const grainY = bestY + piece.heightMm / 2;

    placedPieces.push({
      id: piece.id,
      label: piece.label,
      xMm: Number(bestX.toFixed(1)),
      yMm: Number(bestY.toFixed(1)),
      widthMm: Number(piece.widthMm.toFixed(1)),
      heightMm: Number(piece.heightMm.toFixed(1)),
      rotated180,
      isMirroredCopy: Boolean(piece.isMirroredCopy),
      polygon: placedPolygon,
      areaMm2: Math.round(piece.areaMm2),
      grainline: {
        x1: bestX + gPadX,
        y1: grainY,
        x2: bestX + piece.widthMm - gPadX,
        y2: grainY,
      },
    });

    if (bestX + piece.widthMm > maxEndX) {
      maxEndX = bestX + piece.widthMm;
    }
  }

  const markerLengthMm = Math.max(200, Math.ceil(maxEndX + 20));
  const markerLengthCm = Number((markerLengthMm / 10).toFixed(1));
  const markerLengthMeters = Number((markerLengthMm / 1000).toFixed(2));
  const pieceAreaMm2 = placedPieces.reduce((sum, p) => sum + p.areaMm2, 0);
  const fabricAreaMm2 = Math.max(1, markerLengthMm * effectiveBoltHeightMm);
  const utilizationPercent = Number(
    Math.min(100, Math.max(0, (pieceAreaMm2 / fabricAreaMm2) * 100)).toFixed(1)
  );
  const wastagePercent = Number(Math.max(0, 100 - utilizationPercent).toFixed(1));

  return {
    boltWidthCm,
    effectiveBoltHeightMm,
    selvedgeMarginMm,
    usableWidthMm,
    fabricLayout,
    fabricPattern,
    allowRotation180,
    markerLengthMm,
    markerLengthCm,
    markerLengthMeters,
    pieceAreaMm2,
    fabricAreaMm2,
    utilizationPercent,
    wastagePercent,
    placedPieces,
    overflowWarningFa,
  };
}
