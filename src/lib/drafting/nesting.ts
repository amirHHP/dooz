/**
 * Dooz 2D Fabric Marker Nesting Engine
 * Packs actual pattern piece polygons onto a 150cm or 110cm fabric bolt,
 * aligning grainlines parallel to the selvedge (roll length X-axis),
 * respecting folded vs. open width and one-way/velvet nap rotation rules.
 */

import { sampleSvgPath } from './geometry';

export type MarkerFabricLayout = 'FOLDED' | 'OPEN';
export type MarkerFabricPattern = 'SOLID' | 'ONE_WAY' | 'VELVET' | 'PLAID' | 'STRIPES';
export type MarkerPackingMode = 'BOX' | 'TRUE_SHAPE';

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
  packingMode?: MarkerPackingMode;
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
  packingMode: MarkerPackingMode;
  allowRotation180: boolean;
  markerLengthMm: number;
  markerLengthCm: number;
  markerLengthMeters: number;
  /** Box-mode length comparison in cm (populated in TRUE_SHAPE mode) */
  boxMarkerLengthCm?: number;
  /** Fabric saved (cm) relative to rectangular box packing */
  savedCmVsBox?: number;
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

function pointInPoly(px: number, py: number, poly: Array<{ x: number; y: number }>): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointToSegDist(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function segmentsIntersect(
  a1: { x: number; y: number },
  a2: { x: number; y: number },
  b1: { x: number; y: number },
  b2: { x: number; y: number }
): boolean {
  const cross = (o: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const d1 = cross(b1, b2, a1);
  const d2 = cross(b1, b2, a2);
  const d3 = cross(a1, a2, b1);
  const d4 = cross(a1, a2, b2);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

/**
 * Exact polygon-vs-polygon overlap test (used in TRUE_SHAPE manual nesting validation).
 */
export function polygonsOverlapExact(
  polyA: Array<{ x: number; y: number }>,
  polyB: Array<{ x: number; y: number }>
): boolean {
  if (polyA.length < 3 || polyB.length < 3) return false;
  for (let i = 0; i < polyA.length; i++) {
    const a1 = polyA[i];
    const a2 = polyA[(i + 1) % polyA.length];
    for (let j = 0; j < polyB.length; j++) {
      const b1 = polyB[j];
      const b2 = polyB[(j + 1) % polyB.length];
      if (segmentsIntersect(a1, a2, b1, b2)) return true;
    }
  }
  if (pointInPoly(polyA[0].x, polyA[0].y, polyB)) return true;
  if (pointInPoly(polyB[0].x, polyB[0].y, polyA)) return true;
  return false;
}

interface RasterMask {
  cols: number;
  rows: number;
  cells: Int32Array; // interleaved [cx, cy, ...] occupied cells
}

function rasterizePolygonMask(
  poly: Array<{ x: number; y: number }>,
  widthMm: number,
  heightMm: number,
  cellMm: number,
  padMm: number
): RasterMask {
  const cols = Math.max(1, Math.ceil(widthMm / cellMm));
  const rows = Math.max(1, Math.ceil(heightMm / cellMm));
  const occ: number[] = [];

  for (let gy = 0; gy < rows; gy++) {
    const cy = (gy + 0.5) * cellMm;
    for (let gx = 0; gx < cols; gx++) {
      const cx = (gx + 0.5) * cellMm;
      let hit = pointInPoly(cx, cy, poly);
      if (!hit && padMm > 0) {
        for (let i = 0; i < poly.length; i++) {
          const p1 = poly[i];
          const p2 = poly[(i + 1) % poly.length];
          if (pointToSegDist(cx, cy, p1.x, p1.y, p2.x, p2.y) <= padMm) {
            hit = true;
            break;
          }
        }
      }
      if (hit) {
        occ.push(gx, gy);
      }
    }
  }

  return { cols, rows, cells: Int32Array.from(occ) };
}

/**
 * Recomputes live marker length, utilization, and pairwise overlap detection
 * after a user manually drags or flips pieces on the fabric bolt.
 */
export function recomputeManualMarkerStats(
  placedPieces: PlacedMarkerPiece[],
  boltWidthCm: number,
  fabricLayout: MarkerFabricLayout = 'FOLDED',
  packingMode: MarkerPackingMode = 'BOX'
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
      const boxHit = rectsOverlap(a.xMm, a.yMm, a.widthMm, a.heightMm, b.xMm, b.yMm, b.widthMm, b.heightMm, 0);
      if (!boxHit) continue;
      if (packingMode === 'TRUE_SHAPE') {
        if (polygonsOverlapExact(a.polygon, b.polygon)) {
          overlapSet.add(a.id);
          overlapSet.add(b.id);
        }
      } else {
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
  const packingMode: MarkerPackingMode = input.packingMode || 'BOX';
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

  const boxMarkerLengthMm = Math.max(200, Math.ceil(maxEndX + 20));
  let finalPlacedPieces = placedPieces;
  let finalMaxEndX = maxEndX;

  // True-Shape Occupancy-Grid Nesting (interlocks concave curves, armholes, flares, sleeves)
  if (packingMode === 'TRUE_SHAPE' && normalizedPieces.length > 0) {
    const cellMm = 14;
    const gridRows = Math.max(10, Math.floor(usableWidthMm / cellMm));
    const maxColsBudget = Math.max(
      40,
      Math.ceil((normalizedPieces.reduce((s, p) => s + p.widthMm, 0) + 400) / cellMm)
    );
    const board = new Uint8Array(gridRows * maxColsBudget);
    const tsPlaced: PlacedMarkerPiece[] = [];
    const tsSorted = [...normalizedPieces].sort((a, b) => b.areaMm2 - a.areaMm2);
    let tsMaxEndX = 0;
    let curMaxCol = 0;

    const canPlace = (mask: RasterMask, gx0: number, gy0: number): boolean => {
      if (gx0 + mask.cols >= maxColsBudget) return false;
      if (gy0 + mask.rows > gridRows) return false;
      for (let i = 0; i < mask.cells.length; i += 2) {
        const idx = (gy0 + mask.cells[i + 1]) * maxColsBudget + (gx0 + mask.cells[i]);
        if (board[idx]) return false;
      }
      return true;
    };

    const commitMask = (mask: RasterMask, gx0: number, gy0: number) => {
      for (let i = 0; i < mask.cells.length; i += 2) {
        const gx = gx0 + mask.cells[i];
        const gy = gy0 + mask.cells[i + 1];
        if (gy >= 0 && gy < gridRows && gx >= 0 && gx < maxColsBudget) {
          board[gy * maxColsBudget + gx] = 1;
        }
      }
    };

    const padMm = gapMm * 0.5 + cellMm * 0.42;

    for (const piece of tsSorted) {
      const poly0 = piece.polygon;
      const mask0 = rasterizePolygonMask(poly0, piece.widthMm, piece.heightMm, cellMm, padMm);
      const poly180 = allowRotation180
        ? piece.polygon.map((pt) => ({ x: piece.widthMm - pt.x, y: piece.heightMm - pt.y }))
        : null;
      const mask180 = poly180
        ? rasterizePolygonMask(poly180, piece.widthMm, piece.heightMm, cellMm, padMm)
        : null;

      const fitsBolt = mask0.rows <= gridRows;
      let bestGx = curMaxCol + 1;
      let bestGy = 0;
      let bestRotated = false;
      let bestScore = Infinity;

      const variants: Array<{ mask: RasterMask; rotated: boolean }> = [{ mask: mask0, rotated: false }];
      if (mask180) variants.push({ mask: mask180, rotated: true });

      if (fitsBolt) {
        const maxScanX = Math.min(maxColsBudget - 1, curMaxCol + 3);
        for (const variant of variants) {
          const maxGy = gridRows - variant.mask.rows;
          for (let gx = 0; gx <= maxScanX; gx++) {
            const projMaxCol = Math.max(curMaxCol, gx + variant.mask.cols);
            const optimisticScore = projMaxCol * 10000 + gx * 12;
            if (optimisticScore >= bestScore) continue;
            for (let gy = 0; gy <= maxGy; gy++) {
              if (!canPlace(variant.mask, gx, gy)) continue;
              const score = projMaxCol * 10000 + gx * 12 + gy;
              if (score < bestScore) {
                bestScore = score;
                bestGx = gx;
                bestGy = gy;
                bestRotated = variant.rotated;
              }
              break; // first valid top row at this gx minimizes gy
            }
          }
        }
      }

      const chosenMask = bestRotated && mask180 ? mask180 : mask0;
      const chosenPoly = bestRotated && poly180 ? poly180 : poly0;

      if (fitsBolt && canPlace(chosenMask, bestGx, bestGy)) {
        commitMask(chosenMask, bestGx, bestGy);
      }

      const px = 10 + bestGx * cellMm;
      const py = offsetStartY + bestGy * cellMm;
      const gPadX = Math.min(piece.widthMm * 0.18, 45);
      const grainY = py + piece.heightMm / 2;

      tsPlaced.push({
        id: piece.id,
        label: piece.label,
        xMm: Number(px.toFixed(1)),
        yMm: Number(py.toFixed(1)),
        widthMm: Number(piece.widthMm.toFixed(1)),
        heightMm: Number(piece.heightMm.toFixed(1)),
        rotated180: bestRotated,
        isMirroredCopy: Boolean(piece.isMirroredCopy),
        polygon: chosenPoly.map((pt) => ({ x: px + pt.x, y: py + pt.y })),
        areaMm2: Math.round(piece.areaMm2),
        grainline: {
          x1: px + gPadX,
          y1: grainY,
          x2: px + piece.widthMm - gPadX,
          y2: grainY,
        },
      });

      curMaxCol = Math.max(curMaxCol, bestGx + chosenMask.cols);
      if (px + piece.widthMm > tsMaxEndX) tsMaxEndX = px + piece.widthMm;
    }

    // Only keep True-Shape result when it is valid and strictly <= box layout length (fallback safe)
    if (tsMaxEndX <= maxEndX + 20) {
      finalPlacedPieces = tsPlaced;
      finalMaxEndX = tsMaxEndX;
    }
  }

  const markerLengthMm = Math.max(200, Math.ceil(finalMaxEndX + 20));
  const markerLengthCm = Number((markerLengthMm / 10).toFixed(1));
  const boxMarkerLengthCm = Number((boxMarkerLengthMm / 10).toFixed(1));
  const savedCmVsBox = Number(Math.max(0, boxMarkerLengthCm - markerLengthCm).toFixed(1));
  const markerLengthMeters = Number((markerLengthMm / 1000).toFixed(2));
  const pieceAreaMm2 = finalPlacedPieces.reduce((sum, p) => sum + p.areaMm2, 0);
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
    packingMode,
    allowRotation180,
    markerLengthMm,
    markerLengthCm,
    markerLengthMeters,
    boxMarkerLengthCm: packingMode === 'TRUE_SHAPE' ? boxMarkerLengthCm : undefined,
    savedCmVsBox: packingMode === 'TRUE_SHAPE' ? savedCmVsBox : undefined,
    pieceAreaMm2,
    fabricAreaMm2,
    utilizationPercent,
    wastagePercent,
    placedPieces: finalPlacedPieces,
    overflowWarningFa,
  };
}
