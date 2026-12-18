/**
 * Dooz Drafting Engine - Multi-Size ASCII DXF Parser & Per-Size Extractor
 * Supports ASTM D6673 / AAMA, Gemini CAD, Gerber AccuMark, Lectra, and Optitex ASCII DXF files.
 */

import { Point2D, ComputedBounds } from './geometry';

export type DxfSemanticKind =
  | 'CUT'
  | 'SEAM'
  | 'INTERNAL'
  | 'NOTCH'
  | 'TEXT'
  | 'CALIBRATION'
  | 'GRAIN'
  | 'DART';

export interface ParsedDxfEntity {
  id: string;
  entityType: 'POLYLINE' | 'LINE' | 'POINT' | 'TEXT';
  layer: string;
  semanticKind: DxfSemanticKind;
  sizeTag: string | null;
  blockName: string | null;
  points: Array<{ x: number; y: number }>;
  closed: boolean;
  text?: string;
}

export interface DxfLayerSummary {
  name: string;
  semanticKind: DxfSemanticKind;
  entityCount: number;
}

export interface DxfInspectionResult {
  valid: boolean;
  error?: string;
  insUnits: number;
  unitLabel: string;
  scaleToMm: number;
  layers: DxfLayerSummary[];
  detectedSizes: string[];
  pieceCount: number;
  totalEntities: number;
  boundsMm: {
    widthMm: number;
    heightMm: number;
    widthCm: number;
    heightCm: number;
  };
  labels: string[];
  entities: ParsedDxfEntity[];
}

interface RawPair {
  code: number;
  value: string;
}

interface RawEntity {
  type: string;
  layer: string;
  closed: boolean;
  points: Array<{ x: number; y: number }>;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  radius?: number;
  startAngle?: number;
  endAngle?: number;
  text?: string;
  blockName?: string;
  scaleX?: number;
  scaleY?: number;
  rotation?: number;
}

const SIZE_ORDER_ALPHA: Record<string, number> = {
  XXS: 1,
  XS: 2,
  S: 3,
  M: 4,
  L: 5,
  XL: 6,
  XXL: 7,
  XXXL: 8,
};

function toAsciiDigitsLocal(str: string): string {
  const fa = '۰۱۲۳۴۵۶۷۸۹';
  const ar = '٠١٢٣٤٥٦٧٨٩';
  let out = str;
  for (let i = 0; i < 10; i++) {
    out = out.split(fa[i]).join(String(i)).split(ar[i]).join(String(i));
  }
  return out;
}

export function extractSizeToken(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const normalized = toAsciiDigitsLocal(raw).trim().toUpperCase();
  if (!normalized) return null;

  // Avoid matching calibration text like "50x50mm"
  if (normalized.includes('50X50') || normalized.includes('CALIBRATION')) {
    return null;
  }

  // Explicit SIZE keyword: "SIZE 38", "SIZE_40", "سایز 42", "SZ-M"
  const explicitMatch = normalized.match(
    /(?:SIZE|SZ|سایز)\s*[:=_-]?\s*(3[2468]|4[02468]|5[02468]|XXS|XS|S|M|L|XL|XXL|XXXL)\b/
  );
  if (explicitMatch) {
    return explicitMatch[1];
  }

  // Standalone size token: "38", "40", "M", "XL"
  const exactMatch = normalized.match(/^(3[2468]|4[02468]|5[02468]|XXS|XS|S|M|L|XL|XXL|XXXL)$/);
  if (exactMatch) {
    return exactMatch[1];
  }

  // Trailing suffix in block/layer name: "FRONT-38", "BODICE_40", "SLEEVE_XL"
  const suffixMatch = normalized.match(/[-_./\s](3[2468]|4[02468]|5[02468]|XXS|XS|XL|XXL|XXXL)$/);
  if (suffixMatch) {
    return suffixMatch[1];
  }

  // Prefix pattern like "38_FRONT" or "40-BACK"
  const prefixMatch = normalized.match(/^(3[2468]|4[02468]|5[02468])[-_./\s]/);
  if (prefixMatch) {
    return prefixMatch[1];
  }

  return null;
}

export function sortDetectedSizes(sizes: string[]): string[] {
  return [...sizes].sort((a, b) => {
    const na = Number(a);
    const nb = Number(b);
    const aNum = Number.isFinite(na);
    const bNum = Number.isFinite(nb);
    if (aNum && bNum) return na - nb;
    if (aNum) return -1;
    if (bNum) return 1;
    const oa = SIZE_ORDER_ALPHA[a] ?? 99;
    const ob = SIZE_ORDER_ALPHA[b] ?? 99;
    if (oa !== ob) return oa - ob;
    return a.localeCompare(b);
  });
}

export function classifyDxfLayer(layerName: string): DxfSemanticKind {
  const upper = layerName.trim().toUpperCase();
  const baseToken = upper.replace(/[-_](3[2468]|4[02468]|5[02468]|XXS|XS|S|M|L|XL|XXL)$/, '');

  if (baseToken === '1' || /CUT|BOUNDARY|OUTLINE|PERIMETER|PIECE/.test(baseToken)) {
    return 'CUT';
  }
  if (baseToken === '2' || baseToken === '14' || /SEAM|SA|ALLOWANCE/.test(baseToken)) {
    return 'SEAM';
  }
  if (baseToken === '4' || /NOTCH|SLIT|MARK/.test(baseToken)) {
    return 'NOTCH';
  }
  if (baseToken === '5' || baseToken === '15' || /TEXT|LABEL|ANNOT/.test(baseToken)) {
    return 'TEXT';
  }
  if (baseToken === '6' || /CALIB|REF|SQUARE/.test(baseToken)) {
    return 'CALIBRATION';
  }
  if (baseToken === '7' || /GRAIN/.test(baseToken)) {
    return 'GRAIN';
  }
  if (baseToken === '8' || baseToken === '11' || /DART|PLEAT|DRILL/.test(baseToken)) {
    return 'DART';
  }
  if (baseToken === '3' || /INTERNAL|CONST|GUIDE|MIRROR|FOLD/.test(baseToken)) {
    return 'INTERNAL';
  }
  if (baseToken === '0') {
    return 'CUT';
  }
  return 'CUT';
}

function parseDxfPairs(content: string): RawPair[] {
  const lines = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const pairs: RawPair[] = [];
  for (let i = 0; i + 1 < lines.length; i += 2) {
    const code = parseInt(lines[i].trim(), 10);
    if (!Number.isFinite(code)) continue;
    pairs.push({ code, value: lines[i + 1].trim() });
  }
  return pairs;
}

function buildPolylinePoints(raw: RawEntity): Array<{ x: number; y: number }> {
  if (raw.type === 'LINE') {
    if (
      raw.x1 !== undefined &&
      raw.y1 !== undefined &&
      raw.x2 !== undefined &&
      raw.y2 !== undefined
    ) {
      return [
        { x: raw.x1, y: raw.y1 },
        { x: raw.x2, y: raw.y2 },
      ];
    }
    return [];
  }

  if (raw.type === 'CIRCLE' && raw.x1 !== undefined && raw.y1 !== undefined && raw.radius) {
    const pts: Array<{ x: number; y: number }> = [];
    const steps = 28;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      pts.push({
        x: raw.x1 + Math.cos(a) * raw.radius,
        y: raw.y1 + Math.sin(a) * raw.radius,
      });
    }
    return pts;
  }

  if (raw.type === 'ARC' && raw.x1 !== undefined && raw.y1 !== undefined && raw.radius) {
    const start = ((raw.startAngle ?? 0) * Math.PI) / 180;
    let end = ((raw.endAngle ?? 360) * Math.PI) / 180;
    if (end <= start) end += Math.PI * 2;
    const steps = 20;
    const pts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i <= steps; i++) {
      const a = start + ((end - start) * i) / steps;
      pts.push({
        x: raw.x1 + Math.cos(a) * raw.radius,
        y: raw.y1 + Math.sin(a) * raw.radius,
      });
    }
    return pts;
  }

  return raw.points;
}

function transformPoint(
  pt: { x: number; y: number },
  tx: number,
  ty: number,
  sx: number,
  sy: number,
  rotDeg: number
): { x: number; y: number } {
  const scaledX = pt.x * sx;
  const scaledY = pt.y * sy;
  if (!rotDeg) {
    return { x: scaledX + tx, y: scaledY + ty };
  }
  const rad = (rotDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: scaledX * cos - scaledY * sin + tx,
    y: scaledX * sin + scaledY * cos + ty,
  };
}

function isCalibrationEntity(pts: Array<{ x: number; y: number }>, layer: string): boolean {
  if (classifyDxfLayer(layer) === 'CALIBRATION') return true;
  if (pts.length < 3 || pts.length > 5) return false;
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const w = maxX - minX;
  const h = maxY - minY;
  return Math.abs(w - 50) < 1 && Math.abs(h - 50) < 1;
}

function pointInPolygon(pt: { x: number; y: number }, poly: Array<{ x: number; y: number }>): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi || 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function parseDxfPattern(dxfContent: string): DxfInspectionResult {
  const emptyBounds = { widthMm: 0, heightMm: 0, widthCm: 0, heightCm: 0 };

  if (!dxfContent || typeof dxfContent !== 'string' || !dxfContent.includes('ENTITIES')) {
    return {
      valid: false,
      error: 'فایل DXF معتبر نیست یا بخش ENTITIES در آن یافت نشد.',
      insUnits: 4,
      unitLabel: 'میلی‌متر',
      scaleToMm: 1,
      layers: [],
      detectedSizes: [],
      pieceCount: 0,
      totalEntities: 0,
      boundsMm: emptyBounds,
      labels: [],
      entities: [],
    };
  }

  const pairs = parseDxfPairs(dxfContent);
  let insUnits = 4;
  let measurementFlag = 1; // 1 = metric, 0 = imperial

  const blocks = new Map<string, { baseX: number; baseY: number; entities: RawEntity[] }>();
  const topEntities: RawEntity[] = [];

  let currentSection = '';
  let inBlock: { name: string; baseX: number; baseY: number; entities: RawEntity[] } | null = null;
  let activeEntity: RawEntity | null = null;
  let inPolyline = false;
  let activeVertex: { x?: number; y?: number } | null = null;
  let pendingHeaderVar = '';

  const flushEntity = () => {
    if (!activeEntity) return;
    if (inBlock) {
      inBlock.entities.push(activeEntity);
    } else {
      topEntities.push(activeEntity);
    }
    activeEntity = null;
  };

  for (let i = 0; i < pairs.length; i++) {
    const { code, value } = pairs[i];

    if (code === 0 && value === 'SECTION') {
      const next = pairs[i + 1];
      if (next && next.code === 2) {
        currentSection = next.value.toUpperCase();
        i++;
      }
      continue;
    }

    if (code === 0 && value === 'ENDSEC') {
      if (activeVertex && activeEntity) {
        if (activeVertex.x !== undefined && activeVertex.y !== undefined) {
          activeEntity.points.push({ x: activeVertex.x, y: activeVertex.y });
        }
        activeVertex = null;
      }
      flushEntity();
      inPolyline = false;
      inBlock = null;
      currentSection = '';
      continue;
    }

    // HEADER variables
    if (currentSection === 'HEADER') {
      if (code === 9) {
        pendingHeaderVar = value;
      } else if (pendingHeaderVar === '$INSUNITS' && code === 70) {
        const parsed = parseInt(value, 10);
        if (Number.isFinite(parsed)) insUnits = parsed;
        pendingHeaderVar = '';
      } else if (pendingHeaderVar === '$MEASUREMENT' && code === 70) {
        const parsed = parseInt(value, 10);
        if (Number.isFinite(parsed)) measurementFlag = parsed;
        pendingHeaderVar = '';
      }
      continue;
    }

    // BLOCKS & ENTITIES parsing
    if (currentSection === 'BLOCKS' || currentSection === 'ENTITIES') {
      if (code === 0) {
        if (value === 'BLOCK') {
          flushEntity();
          inPolyline = false;
          inBlock = { name: '', baseX: 0, baseY: 0, entities: [] };
          continue;
        }
        if (value === 'ENDBLK') {
          flushEntity();
          inPolyline = false;
          if (inBlock && inBlock.name) {
            blocks.set(inBlock.name, {
              baseX: inBlock.baseX,
              baseY: inBlock.baseY,
              entities: inBlock.entities,
            });
          }
          inBlock = null;
          continue;
        }
        if (value === 'VERTEX' && inPolyline && activeEntity) {
          if (activeVertex && activeVertex.x !== undefined && activeVertex.y !== undefined) {
            activeEntity.points.push({ x: activeVertex.x, y: activeVertex.y });
          }
          activeVertex = {};
          continue;
        }
        if (value === 'SEQEND' && inPolyline && activeEntity) {
          if (activeVertex && activeVertex.x !== undefined && activeVertex.y !== undefined) {
            activeEntity.points.push({ x: activeVertex.x, y: activeVertex.y });
          }
          activeVertex = null;
          inPolyline = false;
          flushEntity();
          continue;
        }

        // New entity starting
        flushEntity();
        inPolyline = value === 'POLYLINE';
        activeVertex = null;
        activeEntity = {
          type: value,
          layer: '0',
          closed: false,
          points: [],
        };
        continue;
      }

      // Block header fields before first entity inside BLOCK
      if (inBlock && !activeEntity && currentSection === 'BLOCKS') {
        if (code === 2) inBlock.name = value;
        else if (code === 10) inBlock.baseX = parseFloat(value) || 0;
        else if (code === 20) inBlock.baseY = parseFloat(value) || 0;
        continue;
      }

      if (!activeEntity) continue;

      if (inPolyline && activeVertex !== null) {
        if (code === 10) activeVertex.x = parseFloat(value) || 0;
        else if (code === 20) activeVertex.y = parseFloat(value) || 0;
        else if (code === 8 && activeEntity.layer === '0') activeEntity.layer = value;
        continue;
      }

      if (code === 8) {
        activeEntity.layer = value || '0';
      } else if (code === 70) {
        const flag = parseInt(value, 10) || 0;
        if ((flag & 1) === 1) activeEntity.closed = true;
      } else if (code === 1 && (activeEntity.type === 'TEXT' || activeEntity.type === 'MTEXT')) {
        activeEntity.text = value;
      } else if (code === 2 && activeEntity.type === 'INSERT') {
        activeEntity.blockName = value;
      } else if (code === 41 && activeEntity.type === 'INSERT') {
        activeEntity.scaleX = parseFloat(value) || 1;
      } else if (code === 42 && activeEntity.type === 'INSERT') {
        activeEntity.scaleY = parseFloat(value) || 1;
      } else if (code === 50) {
        if (activeEntity.type === 'INSERT') {
          activeEntity.rotation = parseFloat(value) || 0;
        } else if (activeEntity.type === 'ARC') {
          activeEntity.startAngle = parseFloat(value) || 0;
        }
      } else if (code === 51 && activeEntity.type === 'ARC') {
        activeEntity.endAngle = parseFloat(value) || 360;
      } else if (code === 40 && (activeEntity.type === 'ARC' || activeEntity.type === 'CIRCLE')) {
        activeEntity.radius = parseFloat(value) || 0;
      } else if (code === 10) {
        const num = parseFloat(value) || 0;
        if (activeEntity.type === 'LWPOLYLINE' || activeEntity.type === 'SPLINE') {
          activeEntity.points.push({ x: num, y: 0 });
        } else {
          activeEntity.x1 = num;
        }
      } else if (code === 20) {
        const num = parseFloat(value) || 0;
        if (
          (activeEntity.type === 'LWPOLYLINE' || activeEntity.type === 'SPLINE') &&
          activeEntity.points.length > 0
        ) {
          activeEntity.points[activeEntity.points.length - 1].y = num;
        } else {
          activeEntity.y1 = num;
        }
      } else if (code === 11) {
        const num = parseFloat(value) || 0;
        if (activeEntity.type === 'SPLINE') {
          activeEntity.points.push({ x: num, y: 0 });
        } else {
          activeEntity.x2 = num;
        }
      } else if (code === 21) {
        const num = parseFloat(value) || 0;
        if (activeEntity.type === 'SPLINE' && activeEntity.points.length > 0) {
          activeEntity.points[activeEntity.points.length - 1].y = num;
        } else {
          activeEntity.y2 = num;
        }
      }
    }
  }

  flushEntity();

  // Determine physical unit multiplier to millimeters
  let scaleToMm = 1;
  let unitLabel = 'میلی‌متر';
  if (insUnits === 1) {
    scaleToMm = 25.4;
    unitLabel = 'اینچ (تبدیل خودکار به mm)';
  } else if (insUnits === 2) {
    scaleToMm = 304.8;
    unitLabel = 'فوت';
  } else if (insUnits === 5) {
    scaleToMm = 10;
    unitLabel = 'سانتی‌متر (تبدیل خودکار به mm)';
  } else if (insUnits === 6) {
    scaleToMm = 1000;
    unitLabel = 'متر';
  } else if (insUnits === 0 && measurementFlag === 0) {
    scaleToMm = 25.4;
    unitLabel = 'اینچ (AAMA استاندارد)';
  }

  const expanded: ParsedDxfEntity[] = [];
  let entitySeq = 0;

  const pushRawEntity = (
    raw: RawEntity,
    blockName: string | null,
    tx: number,
    ty: number,
    sx: number,
    sy: number,
    rotDeg: number
  ) => {
    if (raw.type === 'INSERT' && raw.blockName) {
      const blk = blocks.get(raw.blockName);
      if (blk) {
        const insX = (raw.x1 ?? 0) - blk.baseX;
        const insY = (raw.y1 ?? 0) - blk.baseY;
        const insSx = raw.scaleX ?? 1;
        const insSy = raw.scaleY ?? 1;
        const insRot = raw.rotation ?? 0;
        for (const child of blk.entities) {
          pushRawEntity(
            child,
            raw.blockName,
            tx + insX * sx,
            ty + insY * sy,
            sx * insSx,
            sy * insSy,
            rotDeg + insRot
          );
        }
      }
      return;
    }

    const layer = raw.layer || '0';
    const semanticKind = classifyDxfLayer(layer);
    const sizeFromLayer = extractSizeToken(layer);
    const sizeFromBlock = extractSizeToken(blockName);
    const sizeFromText =
      raw.type === 'TEXT' || raw.type === 'MTEXT' ? extractSizeToken(raw.text) : null;
    const sizeTag = sizeFromLayer || sizeFromBlock || sizeFromText;

    if (raw.type === 'TEXT' || raw.type === 'MTEXT') {
      const pt = transformPoint(
        { x: raw.x1 ?? 0, y: raw.y1 ?? 0 },
        tx,
        ty,
        sx,
        sy,
        rotDeg
      );
      expanded.push({
        id: `dxf-${entitySeq++}`,
        entityType: 'TEXT',
        layer,
        semanticKind: 'TEXT',
        sizeTag,
        blockName,
        points: [{ x: pt.x * scaleToMm, y: pt.y * scaleToMm }],
        closed: false,
        text: raw.text || '',
      });
      return;
    }

    if (raw.type === 'POINT') {
      const pt = transformPoint(
        { x: raw.x1 ?? 0, y: raw.y1 ?? 0 },
        tx,
        ty,
        sx,
        sy,
        rotDeg
      );
      expanded.push({
        id: `dxf-${entitySeq++}`,
        entityType: 'POINT',
        layer,
        semanticKind,
        sizeTag,
        blockName,
        points: [{ x: pt.x * scaleToMm, y: pt.y * scaleToMm }],
        closed: false,
      });
      return;
    }

    const basePts = buildPolylinePoints(raw);
    if (basePts.length < 2) return;

    const transformed = basePts.map((p) => {
      const tp = transformPoint(p, tx, ty, sx, sy, rotDeg);
      return { x: tp.x * scaleToMm, y: tp.y * scaleToMm };
    });

    const isClosedPoly =
      raw.closed ||
      raw.type === 'CIRCLE' ||
      (transformed.length >= 3 &&
        Math.hypot(
          transformed[0].x - transformed[transformed.length - 1].x,
          transformed[0].y - transformed[transformed.length - 1].y
        ) < 0.5);

    const effectiveKind = isCalibrationEntity(transformed, layer) ? 'CALIBRATION' : semanticKind;

    expanded.push({
      id: `dxf-${entitySeq++}`,
      entityType: raw.type === 'LINE' ? 'LINE' : 'POLYLINE',
      layer,
      semanticKind: effectiveKind,
      sizeTag,
      blockName,
      points: transformed,
      closed: isClosedPoly,
    });
  };

  for (const raw of topEntities) {
    pushRawEntity(raw, null, 0, 0, 1, 1, 0);
  }

  // Propagate TEXT size labels inside closed contours that lack layer/block size tags
  const textSizeAnchors = expanded.filter(
    (e) => e.entityType === 'TEXT' && e.sizeTag && e.points.length > 0
  );
  if (textSizeAnchors.length > 0) {
    for (const ent of expanded) {
      if (!ent.sizeTag && ent.entityType === 'POLYLINE' && ent.closed && ent.points.length >= 3) {
        const matchedAnchor = textSizeAnchors.find((t) => pointInPolygon(t.points[0], ent.points));
        if (matchedAnchor) {
          ent.sizeTag = matchedAnchor.sizeTag;
        }
      }
    }
  }

  // Summarize layers, sizes, bounds, and pieces
  const layerMap = new Map<string, DxfLayerSummary>();
  const sizeSet = new Set<string>();
  const labels: string[] = [];

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let pieceCount = 0;

  for (const ent of expanded) {
    const existingLayer = layerMap.get(ent.layer);
    if (existingLayer) {
      existingLayer.entityCount += 1;
    } else {
      layerMap.set(ent.layer, {
        name: ent.layer,
        semanticKind: ent.semanticKind,
        entityCount: 1,
      });
    }

    if (ent.sizeTag) {
      sizeSet.add(ent.sizeTag);
    }

    if (ent.entityType === 'TEXT' && ent.text && !ent.text.includes('50x50')) {
      labels.push(ent.text);
    }

    if (
      ent.semanticKind === 'CUT' &&
      ent.entityType === 'POLYLINE' &&
      ent.closed &&
      ent.points.length >= 3
    ) {
      pieceCount += 1;
    }

    if (ent.semanticKind !== 'CALIBRATION') {
      for (const pt of ent.points) {
        if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y)) continue;
        if (pt.x < minX) minX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y > maxY) maxY = pt.y;
      }
    }
  }

  const widthMm = Number.isFinite(minX) && maxX > minX ? maxX - minX : 0;
  const heightMm = Number.isFinite(minY) && maxY > minY ? maxY - minY : 0;

  if (expanded.length === 0) {
    return {
      valid: false,
      error: 'هیچ خط یا قطعه قابل رندری در فایل DXF یافت نشد.',
      insUnits,
      unitLabel,
      scaleToMm,
      layers: [],
      detectedSizes: [],
      pieceCount: 0,
      totalEntities: 0,
      boundsMm: emptyBounds,
      labels: [],
      entities: [],
    };
  }

  return {
    valid: true,
    insUnits,
    unitLabel,
    scaleToMm,
    layers: Array.from(layerMap.values()),
    detectedSizes: sortDetectedSizes(Array.from(sizeSet)),
    pieceCount: Math.max(pieceCount, expanded.some((e) => e.semanticKind === 'CUT') ? 1 : 0),
    totalEntities: expanded.length,
    boundsMm: {
      widthMm: Number(widthMm.toFixed(1)),
      heightMm: Number(heightMm.toFixed(1)),
      widthCm: Number((widthMm / 10).toFixed(1)),
      heightCm: Number((heightMm / 10).toFixed(1)),
    },
    labels: Array.from(new Set(labels)).slice(0, 12),
    entities: expanded,
  };
}

function pointsToSvgPath(pts: Array<{ x: number; y: number }>, closed: boolean): string {
  if (pts.length < 2) return '';
  const cmds = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`);
  if (closed) cmds.push('Z');
  return cmds.join(' ');
}

/**
 * Extracts a specific size (or all sizes if ungraded / unspecified) from a parsed DXF
 * into a Dooz `draftResult` object compatible with A4/A0 PDF, SVG, and DXF exporters.
 */
export function extractDxfSizeAsDraftResult(
  dxfContentOrParsed: string | DxfInspectionResult,
  requestedSize?: string | null,
  meta: {
    blockType?: string;
    method?: string;
    fitPreference?: string;
    seamAllowanceCm?: number;
  } = {}
) {
  const parsed =
    typeof dxfContentOrParsed === 'string'
      ? parseDxfPattern(dxfContentOrParsed)
      : dxfContentOrParsed;

  const cleanSize = requestedSize ? extractSizeToken(requestedSize) || requestedSize.trim().toUpperCase() : null;
  const hasTaggedCutPieces = parsed.entities.some(
    (e) => e.semanticKind === 'CUT' && Boolean(e.sizeTag)
  );

  let selectedEntities = parsed.entities.filter((e) => e.semanticKind !== 'CALIBRATION');

  if (cleanSize && hasTaggedCutPieces) {
    const matchingSize = selectedEntities.filter((e) => e.sizeTag === cleanSize);
    if (matchingSize.length > 0) {
      // Include matching size entities + untagged shared guides/grainlines if needed
      const hasGrainInMatch = matchingSize.some((e) => e.semanticKind === 'GRAIN');
      const sharedUntagged = selectedEntities.filter(
        (e) =>
          !e.sizeTag &&
          e.semanticKind !== 'CUT' &&
          e.semanticKind !== 'SEAM' &&
          (hasGrainInMatch ? e.semanticKind !== 'GRAIN' : true)
      );
      selectedEntities = [...matchingSize, ...sharedUntagged];
    }
  }

  // Compute CAD bounding box to flip Y-up into upright Y-down coordinates starting at (0, 0)
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const ent of selectedEntities) {
    for (const pt of ent.points) {
      if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y)) continue;
      if (pt.x < minX) minX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y > maxY) maxY = pt.y;
    }
  }

  if (!Number.isFinite(minX) || maxX <= minX || maxY <= minY) {
    minX = 0;
    minY = 0;
    maxX = 600;
    maxY = 800;
  }

  const flipPt = (p: { x: number; y: number }) => ({
    x: p.x - minX,
    y: maxY - p.y,
  });

  const contours: string[] = [];
  const seamAllowanceContours: string[] = [];
  const constructionLines: Array<{ from: Point2D; to: Point2D; type: 'guide'; label?: string }> = [];
  const grainlines: Array<{ from: Point2D; to: Point2D }> = [];
  const notches: Array<{ x: number; y: number; angle?: number; label?: string }> = [];
  const darts: Array<Array<Point2D>> = [];
  const points: Record<string, { x: number; y: number; label?: string }> = {};

  for (const ent of selectedEntities) {
    const pts = ent.points.map(flipPt);

    if (ent.semanticKind === 'CUT') {
      if (ent.entityType === 'POLYLINE' && pts.length >= 2) {
        const path = pointsToSvgPath(pts, ent.closed);
        if (path) contours.push(path);
      } else if (ent.entityType === 'LINE' && pts.length === 2) {
        const path = pointsToSvgPath(pts, false);
        if (path) contours.push(path);
      }
    } else if (ent.semanticKind === 'SEAM') {
      if (pts.length >= 2) {
        const path = pointsToSvgPath(pts, ent.closed);
        if (path) seamAllowanceContours.push(path);
      }
    } else if (ent.semanticKind === 'GRAIN') {
      if (pts.length >= 2) {
        // Ignore tiny 4mm arrow wing lines emitted by DXF exporters
        const len = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (len > 15) {
          grainlines.push({
            from: new Point2D(pts[0].x, pts[0].y),
            to: new Point2D(pts[pts.length - 1].x, pts[pts.length - 1].y),
          });
        }
      }
    } else if (ent.semanticKind === 'NOTCH') {
      if (ent.entityType === 'POINT' && pts[0]) {
        notches.push({ x: pts[0].x, y: pts[0].y, angle: 0, label: 'چرت' });
      } else if (pts.length >= 2) {
        const angle = (Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x) * 180) / Math.PI;
        notches.push({ x: pts[0].x, y: pts[0].y, angle, label: 'چرت' });
      }
    } else if (ent.semanticKind === 'DART') {
      if (pts.length >= 2) {
        darts.push(pts.map((p) => new Point2D(p.x, p.y)));
      }
    } else if (ent.semanticKind === 'INTERNAL') {
      for (let i = 0; i + 1 < pts.length; i++) {
        constructionLines.push({
          from: new Point2D(pts[i].x, pts[i].y),
          to: new Point2D(pts[i + 1].x, pts[i + 1].y),
          type: 'guide',
        });
      }
    } else if (ent.semanticKind === 'TEXT' && ent.text && pts[0]) {
      points[`label_${Object.keys(points).length + 1}`] = {
        x: pts[0].x,
        y: pts[0].y,
        label: ent.text,
      };
    }
  }

  const width = maxX - minX;
  const height = maxY - minY;
  const boundingBox: ComputedBounds = {
    minX: 0,
    minY: 0,
    maxX: width,
    maxY: height,
    width,
    height,
  };

  return {
    blockType: meta.blockType || (cleanSize ? `DXF SIZE ${cleanSize}` : 'DXF PATTERN'),
    method: meta.method || 'CAD',
    fitPreference: meta.fitPreference || (cleanSize ? `SIZE_${cleanSize}` : 'STANDARD'),
    seamAllowanceCm: meta.seamAllowanceCm ?? (seamAllowanceContours.length > 0 ? 1 : 0),
    boundingBox: {
      minX: 0,
      minY: 0,
      width: boundingBox.width,
      height: boundingBox.height,
    },
    contours,
    seamAllowanceContours: seamAllowanceContours.length > 0 ? seamAllowanceContours : undefined,
    constructionLines,
    grainlines,
    notches,
    darts,
    points,
    extractedSize: cleanSize,
    detectedSizes: parsed.detectedSizes,
  };
}
