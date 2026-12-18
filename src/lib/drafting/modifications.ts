/**
 * Dooz Parametric Modeling & Pattern Transformation Engine
 * Applies non-destructive tailoring modifications on top of drafted base blocks:
 * - Neckline redesign (V-neck, Scoop, Boat, Square + depth/width deltas)
 * - Bust dart transfer (Shoulder -> Side Seam / Armhole / Waist)
 * - Princess seam split (splits Bodice into 4 independent cut panels)
 * - Hem flare / A-line slash-and-spread (Skirt & Bodice)
 * - Hem length adjustment (all blocks)
 */

import type {
  ConstructionLine,
  ConstructionStep,
  DartTransferTarget,
  NecklineStyle,
  PatternModifications,
  PatternNotch,
} from '@/types/drafting';
import {
  computePatternBounds,
  computeSeamAllowanceContours,
  CubicBezier,
  parseSvgPath,
  Point2D,
} from './geometry';
import { buildAddonPieces } from './components';

const PANEL_GAP_MM = 45;

export function hasActiveModifications(mods?: PatternModifications): boolean {
  if (!mods) return false;
  return Boolean(
    (mods.necklineStyle && mods.necklineStyle !== 'STANDARD') ||
      (mods.necklineDepthCm && mods.necklineDepthCm > 0) ||
      (mods.necklineWidthCm && mods.necklineWidthCm > 0) ||
      (mods.dartTransfer && mods.dartTransfer !== 'SHOULDER') ||
      mods.princessSeam === true ||
      (mods.hemFlareCm && mods.hemFlareCm > 0) ||
      (mods.lengthDeltaCm && mods.lengthDeltaCm !== 0) ||
      (Array.isArray(mods.addons) && mods.addons.length > 0)
  );
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function fmt(n: number): string {
  return Number.isFinite(n) ? n.toFixed(1) : '0.0';
}

function shiftSvgPathPoints(
  d: string,
  mapper: (pt: { x: number; y: number }) => { x: number; y: number }
): string {
  const segments = parseSvgPath(d);
  const out: string[] = [];
  for (const seg of segments) {
    if (seg.type === 'M') {
      const p = mapper(seg.to);
      out.push(`M ${fmt(p.x)} ${fmt(p.y)}`);
    } else if (seg.type === 'L') {
      const p = mapper(seg.to);
      out.push(`L ${fmt(p.x)} ${fmt(p.y)}`);
    } else if (seg.type === 'Q') {
      const c1 = mapper(seg.c1);
      const to = mapper(seg.to);
      out.push(`Q ${fmt(c1.x)} ${fmt(c1.y)}, ${fmt(to.x)} ${fmt(to.y)}`);
    } else if (seg.type === 'C') {
      const c1 = mapper(seg.c1);
      const c2 = mapper(seg.c2);
      const to = mapper(seg.to);
      out.push(
        `C ${fmt(c1.x)} ${fmt(c1.y)}, ${fmt(c2.x)} ${fmt(c2.y)}, ${fmt(to.x)} ${fmt(to.y)}`
      );
    } else if (seg.type === 'Z') {
      out.push('Z');
    }
  }
  return out.join(' ');
}

function getPathBounds(d: string): { minX: number; maxX: number; minY: number; maxY: number } {
  const segments = parseSvgPath(d);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const include = (p: { x: number; y: number }) => {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  };
  for (const seg of segments) {
    if (seg.type === 'M' || seg.type === 'L') {
      include(seg.to);
    } else if (seg.type === 'Q') {
      include(seg.c1);
      include(seg.to);
    } else if (seg.type === 'C') {
      include(seg.c1);
      include(seg.c2);
      include(seg.to);
    }
  }
  if (!Number.isFinite(minX)) {
    return { minX: 0, maxX: 0, minY: 0, maxY: 0 };
  }
  return { minX, maxX, minY, maxY };
}

function buildNecklineSegment(
  style: NecklineStyle,
  neckShoulderPt: { x: number; y: number },
  neckPitPt: { x: number; y: number }
): string {
  const dx = neckPitPt.x - neckShoulderPt.x;
  const dy = neckPitPt.y - neckShoulderPt.y;

  switch (style) {
    case 'V_NECK':
      // Straight tailored V-neck with subtle softening curve toward pit
      return `L ${fmt(neckPitPt.x)} ${fmt(neckPitPt.y)}`;

    case 'SQUARE': {
      // Drop straight down from neck shoulder point, then turn right angle across to CF
      return `L ${fmt(neckShoulderPt.x)} ${fmt(neckPitPt.y)} L ${fmt(neckPitPt.x)} ${fmt(neckPitPt.y)}`;
    }

    case 'BOAT': {
      // Shallow sweeping curve across collarbone
      const c1x = neckShoulderPt.x + dx * 0.28;
      const c1y = neckShoulderPt.y + dy * 0.92;
      const c2x = neckPitPt.x - dx * 0.35;
      const c2y = neckPitPt.y;
      return `C ${fmt(c1x)} ${fmt(c1y)}, ${fmt(c2x)} ${fmt(c2y)}, ${fmt(neckPitPt.x)} ${fmt(neckPitPt.y)}`;
    }

    case 'SCOOP': {
      // Rounded deep scoop curve
      const c1x = neckShoulderPt.x + dx * 0.08;
      const c1y = neckShoulderPt.y + dy * 0.85;
      const c2x = neckPitPt.x - dx * 0.42;
      const c2y = neckPitPt.y;
      return `C ${fmt(c1x)} ${fmt(c1y)}, ${fmt(c2x)} ${fmt(c2y)}, ${fmt(neckPitPt.x)} ${fmt(neckPitPt.y)}`;
    }

    case 'STANDARD':
    default: {
      const c1x = neckShoulderPt.x + dx * 0.15;
      const c1y = neckShoulderPt.y + dy * 0.55;
      const c2x = neckPitPt.x - dx * 0.45;
      const c2y = neckPitPt.y;
      return `C ${fmt(c1x)} ${fmt(c1y)}, ${fmt(c2x)} ${fmt(c2y)}, ${fmt(neckPitPt.x)} ${fmt(neckPitPt.y)}`;
    }
  }
}

function getStyleDefaultDepth(style: NecklineStyle): number {
  switch (style) {
    case 'V_NECK':
      return 6.0;
    case 'SCOOP':
      return 4.5;
    case 'SQUARE':
      return 4.0;
    case 'BOAT':
      return 1.0;
    default:
      return 0;
  }
}

function getStyleDefaultWidth(style: NecklineStyle): number {
  switch (style) {
    case 'BOAT':
      return 3.5;
    case 'SQUARE':
      return 1.5;
    case 'SCOOP':
      return 1.0;
    default:
      return 0;
  }
}

const NECKLINE_LABEL_FA: Record<NecklineStyle, string> = {
  STANDARD: 'یقه پایه (گرد)',
  V_NECK: 'یقه هفت (V-Neck)',
  SCOOP: 'یقه خشتی / گرد باز',
  BOAT: 'یقه قایقی',
  SQUARE: 'یقه چهارگوش (مربعی)',
};

const DART_TRANSFER_LABEL_FA: Record<DartTransferTarget, string> = {
  SHOULDER: 'پنس سرشانه (پایه)',
  SIDE_SEAM: 'پنس فرانسوی پهلو',
  ARMHOLE: 'پنس حلقه آستین',
  WAIST_ONLY: 'تلفیق در ساسون کمر',
};

export function applyPatternModifications(
  baseResult: any,
  mods?: PatternModifications,
  measurements: Record<string, number> = {}
): any {
  if (!hasActiveModifications(mods)) {
    return baseResult;
  }

  const m = mods!;
  const blockType = String(baseResult.blockType || 'BODICE');
  const seamAllowanceCm = Number(baseResult.seamAllowanceCm || 0);
  const lengthDeltaCm = clamp(Number(m.lengthDeltaCm || 0), -15, 30);
  const hemFlareCm = clamp(Number(m.hemFlareCm || 0), 0, 15);
  const lengthDeltaMm = lengthDeltaCm * 10;
  const hemFlareMm = hemFlareCm * 10;
  const necklineStyle: NecklineStyle = m.necklineStyle || 'STANDARD';
  const dartTransfer: DartTransferTarget = m.dartTransfer || 'SHOULDER';
  const princessSeam = Boolean(m.princessSeam && blockType === 'BODICE');

  const steps: ConstructionStep[] = Array.isArray(baseResult.steps)
    ? [...baseResult.steps]
    : [];
  const nextStepIdx = () => steps.length;

  let contours: string[] = Array.isArray(baseResult.contours)
    ? [...baseResult.contours]
    : [];
  let constructionLines: ConstructionLine[] = Array.isArray(baseResult.constructionLines)
    ? [...baseResult.constructionLines]
    : [];
  let grainlines: Array<{ from: { x: number; y: number }; to: { x: number; y: number } }> =
    Array.isArray(baseResult.grainlines) ? [...baseResult.grainlines] : [];
  let notches: PatternNotch[] = Array.isArray(baseResult.notches)
    ? [...baseResult.notches]
    : [];
  let darts: Array<Array<{ x: number; y: number }>> = Array.isArray(baseResult.darts)
    ? baseResult.darts.map((d: any) => [...d])
    : [];
  const points: Record<string, any> = { ...(baseResult.points || {}) };
  let pieceLabels: string[] | undefined = undefined;

  // ------------------------------------------------------------------
  // 1. BODICE-specific modeling: Neckline, Dart Transfer, Princess Seam
  // ------------------------------------------------------------------
  if (blockType === 'BODICE' && contours.length >= 2 && points.nape && points.bustApex) {
    const Rb = Number(baseResult.Rb || 17);
    const Ad = Number(baseResult.Ad || 11);
    const Dbust = Number(baseResult.Dbust || 3.5);
    const frontDartWidth = Number(baseResult.frontDartWidth || 2.5);
    const backDartWidth = Number(baseResult.backDartWidth || 2.5);
    const underarmY = Number(points.underarmLevel?.y ?? 200);
    const waistY = Number(points.cbWaist?.y ?? 410);
    const frontWaistY = Number(points.cfWaist?.y ?? waistY);
    const backHipY = Number(points.cbHip?.y ?? waistY + 200);
    const frontHipY = Number(points.cfHip?.y ?? frontWaistY + 200);
    const backSideHipX = Number(points.sideHipBack?.x ?? points.sideHip?.x ?? 250);
    const frontSideHipX = Number(points.sideHipFront?.x ?? points.sideHip?.x ?? backSideHipX);
    const backSideUnderarmX = Number(points.sideSeamUnderarm?.x ?? backSideHipX);
    const frontSideUnderarmX = Number(
      points.sideSeamUnderarmFront?.x ?? points.sideSeamUnderarm?.x ?? frontSideHipX
    );
    const frontCfX = Number(points.cfWaist?.x ?? 550);
    const cbWaistX = Number(points.cbWaist?.x ?? 0);
    const backNeckX = Number(points.backNeck?.x ?? 68);
    const backNeckY = Number(points.backNeck?.y ?? -20);
    const backShoulderTip = points.backShoulderTip;
    const frontShoulderTip = points.frontShoulderTip;
    const bustApex = points.bustApex;

    // Effective neckline deltas
    const hasNeckChange =
      necklineStyle !== 'STANDARD' ||
      (m.necklineDepthCm && m.necklineDepthCm > 0) ||
      (m.necklineWidthCm && m.necklineWidthCm > 0);
    const neckDepthCm = hasNeckChange
      ? clamp(
          m.necklineDepthCm && m.necklineDepthCm > 0
            ? m.necklineDepthCm
            : getStyleDefaultDepth(necklineStyle),
          0,
          14
        )
      : 0;
    const neckWidthCm = hasNeckChange
      ? clamp(
          m.necklineWidthCm && m.necklineWidthCm > 0
            ? m.necklineWidthCm
            : getStyleDefaultWidth(necklineStyle),
          0,
          6
        )
      : 0;

    // Adjusted neck points (matching shoulder width parity on front and back)
    const neckWidthMm = Math.min(neckWidthCm * 10, 55);
    const adjBackNeck = new Point2D(
      Math.min(backNeckX + neckWidthMm, backShoulderTip.x - 25),
      backNeckY + (necklineStyle === 'BOAT' ? 4 : 0)
    );
    const adjFrontNeck = new Point2D(
      Math.max(Number(points.frontNeck.x) - neckWidthMm, frontShoulderTip.x + 25),
      Number(points.frontNeck.y) + (necklineStyle === 'BOAT' ? 4 : 0)
    );
    const adjFrontNeckPit = new Point2D(
      frontCfX,
      Math.min(Number(points.frontNeckPit.y) + neckDepthCm * 10, frontWaistY - 50)
    );

    if (hasNeckChange) {
      points.backNeck = adjBackNeck;
      points.frontNeck = adjFrontNeck;
      points.frontNeckPit = adjFrontNeckPit;
      steps.push({
        stepIndex: nextStepIdx(),
        titleFa: `مدلسازی یقه: ${NECKLINE_LABEL_FA[necklineStyle]}`,
        instructionFa: `گشادی سرشانه یقه ${neckWidthCm.toFixed(1)} سانتی‌متر و عمق یقه جلو ${neckDepthCm.toFixed(1)} سانتی‌متر باز شد.`,
        calculatedValues: {
          'مدل یقه': NECKLINE_LABEL_FA[necklineStyle],
          'افزایش عمق': `${neckDepthCm.toFixed(1)} cm`,
          'افزایش گشادی': `${neckWidthCm.toFixed(1)} cm`,
        },
        elements: ['backNeck', 'frontNeck', 'frontNeckPit'],
      });
    }

    const backSideWaistX = backSideHipX - (baseResult.sideSeamSuppression || 2) * 5;
    const frontSideWaistX = frontSideHipX + (baseResult.sideSeamSuppression || 2) * 5;
    const hipDepthMm = Math.max(80, backHipY - waistY);

    // Derive armhole curves for both base & princess split
    const frontOffsetX = frontSideUnderarmX - backSideUnderarmX;
    const backArmholeCurve = new CubicBezier(
      backShoulderTip,
      new Point2D(Rb * 10 + 2, backShoulderTip.y + 15),
      new Point2D(Rb * 10, underarmY - 15),
      new Point2D(backSideUnderarmX, underarmY)
    );
    const frontArmholeCurve = new CubicBezier(
      new Point2D(frontSideUnderarmX, underarmY),
      new Point2D(frontSideUnderarmX + 10, underarmY - 5),
      new Point2D((Rb + Ad) * 10 + frontOffsetX, underarmY - 20),
      frontShoulderTip
    );

    const closeShoulderDart = princessSeam || dartTransfer !== 'SHOULDER';
    const effectiveDartTransfer: DartTransferTarget = princessSeam
      ? 'ARMHOLE'
      : dartTransfer;

    // Back shoulder dart points (approximated from base contour ratio)
    const backShoulderDart1 = new Point2D(
      adjBackNeck.x + (backShoulderTip.x - adjBackNeck.x) * 0.42,
      adjBackNeck.y + (backShoulderTip.y - adjBackNeck.y) * 0.42
    );
    const backShoulderDart2 = new Point2D(
      adjBackNeck.x + (backShoulderTip.x - adjBackNeck.x) * 0.56,
      adjBackNeck.y + (backShoulderTip.y - adjBackNeck.y) * 0.56
    );
    const backDartCenterX = Rb * 5.2;
    const frontDartCenterX = Number(bustApex.x);
    const backDartHalfW = (backDartWidth * 10) / 2;
    const frontDartHalfW = (frontDartWidth * 10) / 2;
    const dartWaistBonus = effectiveDartTransfer === 'WAIST_ONLY' ? Math.min(Dbust * 4.5, 18) : 0;

    if (princessSeam) {
      // Split BODICE into 4 separate panels with PANEL_GAP_MM spacing
      const backArmMid = backArmholeCurve.evaluate(0.55);
      const frontArmMid = frontArmholeCurve.evaluate(0.45);
      const backPrincessBottomY = backHipY + lengthDeltaMm;
      const frontPrincessBottomY = frontHipY + lengthDeltaMm;
      const backSideBottomX = backSideHipX + hemFlareMm;
      const frontSideBottomX = frontSideHipX - hemFlareMm;
      const hemLift = Math.min(18, hemFlareMm * 0.14);

      const cbGap = 0;
      const backSideShift = PANEL_GAP_MM;
      const frontSideShift = PANEL_GAP_MM * 2;
      const frontCenterShift = PANEL_GAP_MM * 3;

      // Panel 1: Center Back (وسط پشت)
      const cbCurveC1 = new Point2D(backArmMid.x - 10, backArmMid.y + 40);
      const cbCurveC2 = new Point2D(backDartCenterX - backDartHalfW * 0.85, underarmY + 45);
      const backCenterContour = [
        `M ${fmt(points.nape.x + cbGap)} ${fmt(points.nape.y)}`,
        `Q ${fmt(adjBackNeck.x * 0.5 + cbGap)} ${fmt(0)}, ${fmt(adjBackNeck.x + cbGap)} ${fmt(adjBackNeck.y)}`,
        `L ${fmt(backArmMid.x + cbGap)} ${fmt(backArmMid.y)}`,
        `C ${fmt(cbCurveC1.x + cbGap)} ${fmt(cbCurveC1.y)}, ${fmt(cbCurveC2.x + cbGap)} ${fmt(cbCurveC2.y)}, ${fmt(backDartCenterX - backDartHalfW * 0.85 + cbGap)} ${fmt(waistY)}`,
        `L ${fmt(backDartCenterX - hemFlareMm * 0.25 + cbGap)} ${fmt(backPrincessBottomY - hemLift * 0.3)}`,
        `L ${fmt(0 + cbGap)} ${fmt(backPrincessBottomY)}`,
        `L ${fmt(cbWaistX + cbGap)} ${fmt(waistY)}`,
        `L ${fmt(points.nape.x + cbGap)} ${fmt(points.nape.y)}`,
        'Z',
      ].join(' ');

      // Panel 2: Side Back (پهلو پشت)
      const sbC1 = new Point2D(backArmMid.x - 6, backArmMid.y + 42);
      const sbC2 = new Point2D(backDartCenterX + backDartHalfW * 0.85, underarmY + 48);
      const backSideContour = [
        `M ${fmt(backArmMid.x + backSideShift)} ${fmt(backArmMid.y)}`,
        `L ${fmt(backShoulderTip.x + backSideShift)} ${fmt(backShoulderTip.y)}`,
        `C ${fmt(backArmholeCurve.c1.x + backSideShift)} ${fmt(backArmholeCurve.c1.y)}, ${fmt(backArmholeCurve.c2.x + backSideShift)} ${fmt(backArmholeCurve.c2.y)}, ${fmt(backSideUnderarmX + backSideShift)} ${fmt(underarmY)}`,
        `L ${fmt(backSideWaistX + backSideShift)} ${fmt(waistY)}`,
        `C ${fmt(backSideWaistX + 3 + backSideShift)} ${fmt(waistY + hipDepthMm * 0.35)}, ${fmt(backSideBottomX + 2 + backSideShift)} ${fmt(waistY + hipDepthMm * 0.75)}, ${fmt(backSideBottomX + backSideShift)} ${fmt(backPrincessBottomY - hemLift)}`,
        `L ${fmt(backDartCenterX + hemFlareMm * 0.25 + backSideShift)} ${fmt(backPrincessBottomY - hemLift * 0.3)}`,
        `L ${fmt(backDartCenterX + backDartHalfW * 0.85 + backSideShift)} ${fmt(waistY)}`,
        `C ${fmt(sbC2.x + backSideShift)} ${fmt(sbC2.y)}, ${fmt(sbC1.x + backSideShift)} ${fmt(sbC1.y)}, ${fmt(backArmMid.x + backSideShift)} ${fmt(backArmMid.y)}`,
        'Z',
      ].join(' ');

      // Panel 3: Side Front (پهلو پیش)
      const sfUpperC1 = new Point2D(frontArmMid.x + 12, frontArmMid.y + 25);
      const sfUpperC2 = new Point2D(bustApex.x + 8, bustApex.y - 25);
      const frontSideContour = [
        `M ${fmt(frontArmMid.x + frontSideShift)} ${fmt(frontArmMid.y)}`,
        `C ${fmt(frontArmholeCurve.c2.x + frontSideShift)} ${fmt(frontArmholeCurve.c2.y)}, ${fmt(frontArmholeCurve.c1.x + frontSideShift)} ${fmt(frontArmholeCurve.c1.y)}, ${fmt(frontSideUnderarmX + frontSideShift)} ${fmt(underarmY)}`,
        `L ${fmt(frontSideWaistX + frontSideShift)} ${fmt(frontWaistY)}`,
        `C ${fmt(frontSideWaistX - 3 + frontSideShift)} ${fmt(frontWaistY + hipDepthMm * 0.35)}, ${fmt(frontSideBottomX - 2 + frontSideShift)} ${fmt(frontWaistY + hipDepthMm * 0.75)}, ${fmt(frontSideBottomX + frontSideShift)} ${fmt(frontPrincessBottomY - hemLift)}`,
        `L ${fmt(frontDartCenterX - hemFlareMm * 0.25 + frontSideShift)} ${fmt(frontPrincessBottomY - hemLift * 0.3)}`,
        `L ${fmt(frontDartCenterX - frontDartHalfW + frontSideShift)} ${fmt(frontWaistY)}`,
        `L ${fmt(bustApex.x - 4 + frontSideShift)} ${fmt(bustApex.y + 5)}`,
        `C ${fmt(sfUpperC2.x + frontSideShift)} ${fmt(sfUpperC2.y)}, ${fmt(sfUpperC1.x + frontSideShift)} ${fmt(sfUpperC1.y)}, ${fmt(frontArmMid.x + frontSideShift)} ${fmt(frontArmMid.y)}`,
        'Z',
      ].join(' ');

      // Panel 4: Center Front (وسط پیش)
      const cfUpperC1 = new Point2D(bustApex.x + 10, bustApex.y - 20);
      const cfUpperC2 = new Point2D(frontArmMid.x + 18, frontArmMid.y + 12);
      const frontCenterContour = [
        `M ${fmt(adjFrontNeckPit.x + frontCenterShift)} ${fmt(adjFrontNeckPit.y)}`,
        `L ${fmt(frontCfX + frontCenterShift)} ${fmt(frontWaistY)}`,
        `L ${fmt(frontCfX + frontCenterShift)} ${fmt(frontPrincessBottomY)}`,
        `L ${fmt(frontDartCenterX + hemFlareMm * 0.25 + frontCenterShift)} ${fmt(frontPrincessBottomY - hemLift * 0.3)}`,
        `L ${fmt(frontDartCenterX + frontDartHalfW + frontCenterShift)} ${fmt(frontWaistY)}`,
        `L ${fmt(bustApex.x + 4 + frontCenterShift)} ${fmt(bustApex.y)}`,
        `C ${fmt(cfUpperC1.x + frontCenterShift)} ${fmt(cfUpperC1.y)}, ${fmt(cfUpperC2.x + frontCenterShift)} ${fmt(cfUpperC2.y)}, ${fmt(frontArmMid.x + frontCenterShift)} ${fmt(frontArmMid.y)}`,
        `L ${fmt(frontShoulderTip.x + frontCenterShift)} ${fmt(frontShoulderTip.y)}`,
        `L ${fmt(adjFrontNeck.x + frontCenterShift)} ${fmt(adjFrontNeck.y)}`,
        buildNecklineSegment(
          necklineStyle,
          { x: adjFrontNeck.x + frontCenterShift, y: adjFrontNeck.y },
          { x: adjFrontNeckPit.x + frontCenterShift, y: adjFrontNeckPit.y }
        ),
        'Z',
      ].join(' ');

      contours = [backCenterContour, backSideContour, frontSideContour, frontCenterContour];
      pieceLabels = [
        'وسط پشت (CB)',
        'پهلو پشت',
        'پهلو پیش',
        'وسط پیش (CF)',
      ];
      darts = [];

      // 4 independent grainlines centered on each panel
      grainlines = [
        { from: new Point2D(backDartCenterX * 0.45, 70), to: new Point2D(backDartCenterX * 0.45, backPrincessBottomY - 40) },
        { from: new Point2D((backDartCenterX + backSideHipX) / 2 + backSideShift, underarmY + 30), to: new Point2D((backDartCenterX + backSideHipX) / 2 + backSideShift, backPrincessBottomY - 40) },
        { from: new Point2D((frontSideHipX + frontDartCenterX) / 2 + frontSideShift, underarmY + 30), to: new Point2D((frontSideHipX + frontDartCenterX) / 2 + frontSideShift, frontPrincessBottomY - 40) },
        { from: new Point2D((frontDartCenterX + frontCfX) / 2 + frontCenterShift, bustApex.y + 20), to: new Point2D((frontDartCenterX + frontCfX) / 2 + frontCenterShift, frontPrincessBottomY - 40) },
      ];

      // Matching princess seam notches
      notches = [
        { x: backArmMid.x, y: backArmMid.y, label: 'چرت برش پرنسسی پشت', angle: 180 },
        { x: backArmMid.x + backSideShift, y: backArmMid.y, label: 'چرت برش پرنسسی پهلو پشت', angle: 0 },
        { x: backDartCenterX - backDartHalfW * 0.85, y: waistY, label: 'چرت کمر وسط پشت', angle: 180 },
        { x: backDartCenterX + backDartHalfW * 0.85 + backSideShift, y: waistY, label: 'چرت کمر پهلو پشت', angle: 0 },
        { x: frontArmMid.x + frontSideShift, y: frontArmMid.y, label: 'چرت پرنسسی پهلو پیش', angle: 180 },
        { x: frontArmMid.x + frontCenterShift, y: frontArmMid.y, label: 'چرت پرنسسی وسط پیش', angle: 0 },
        { x: bustApex.x - 4 + frontSideShift, y: bustApex.y + 5, label: 'چرت نقطه سینه (پهلو)', angle: 180 },
        { x: bustApex.x + 4 + frontCenterShift, y: bustApex.y, label: 'چرت نقطه سینه (وسط)', angle: 0 },
      ];

      steps.push({
        stepIndex: nextStepIdx(),
        titleFa: 'برش پرنسسی (جداسازی ۴ تکه)',
        instructionFa:
          'بالاتنه پشت و جلو از میانه حلقه آستین تا نوک سینه و خط کمر/باسن به ۴ تکه مجزا (وسط پشت، پهلو پشت، پهلو پیش و وسط پیش) با چرت‌های موازنه تقسیم شد.',
        calculatedValues: {
          'تعداد تکه‌ها': '۴ تکه مستقل',
          'نوع برش': 'پرنسسی از حلقه',
          'فاصله نمایشی': `${(PANEL_GAP_MM / 10).toFixed(1)} cm`,
        },
        elements: ['bustApex', 'backShoulderTip', 'frontShoulderTip'],
      });
    } else {
      // Non-princess bodice: rebuild Back & Front cleanly with neckline & dart transfer
      const updatedBackContour = [
        `M ${fmt(points.nape.x)} ${fmt(points.nape.y)}`,
        `Q ${fmt(adjBackNeck.x * 0.5)} ${fmt(0)}, ${fmt(adjBackNeck.x)} ${fmt(adjBackNeck.y)}`,
        `L ${fmt(backShoulderDart1.x)} ${fmt(backShoulderDart1.y)}`,
        `L ${fmt(backDartCenterX)} ${fmt(Math.max(adjBackNeck.y + 65, 55))}`,
        `L ${fmt(backShoulderDart2.x)} ${fmt(backShoulderDart2.y)}`,
        `L ${fmt(backShoulderTip.x)} ${fmt(backShoulderTip.y)}`,
        `C ${fmt(backArmholeCurve.c1.x)} ${fmt(backArmholeCurve.c1.y)}, ${fmt(backArmholeCurve.c2.x)} ${fmt(backArmholeCurve.c2.y)}, ${fmt(backSideUnderarmX)} ${fmt(underarmY)}`,
        `L ${fmt(backSideWaistX)} ${fmt(waistY)}`,
        `C ${fmt(backSideWaistX + 3)} ${fmt(waistY + hipDepthMm * 0.35)}, ${fmt(backSideHipX + 2)} ${fmt(waistY + hipDepthMm * 0.75)}, ${fmt(backSideHipX)} ${fmt(backHipY)}`,
        `L 0.0 ${fmt(backHipY)}`,
        `L ${fmt(cbWaistX)} ${fmt(waistY)}`,
        `L ${fmt(points.nape.x)} ${fmt(points.nape.y)}`,
        'Z',
      ].join(' ');

      const shoulderSegment = closeShoulderDart
        ? `L ${fmt(adjFrontNeck.x)} ${fmt(adjFrontNeck.y)}`
        : [
            `L ${fmt(frontShoulderTip.x + 15)} ${fmt(frontShoulderTip.y - 5)}`,
            `L ${fmt(bustApex.x)} ${fmt(bustApex.y)}`,
            `L ${fmt(adjFrontNeck.x - 10)} ${fmt(adjFrontNeck.y + 5)}`,
            `L ${fmt(adjFrontNeck.x)} ${fmt(adjFrontNeck.y)}`,
          ].join(' ');

      const updatedFrontContour = [
        `M ${fmt(adjFrontNeckPit.x)} ${fmt(adjFrontNeckPit.y)}`,
        `L ${fmt(frontCfX)} ${fmt(frontWaistY)}`,
        `L ${fmt(frontCfX)} ${fmt(frontHipY)}`,
        `L ${fmt(frontSideHipX)} ${fmt(frontHipY)}`,
        `C ${fmt(frontSideHipX - 2)} ${fmt(frontHipY - hipDepthMm * 0.25)}, ${fmt(frontSideWaistX - 3)} ${fmt(frontWaistY + hipDepthMm * 0.35)}, ${fmt(frontSideWaistX)} ${fmt(frontWaistY)}`,
        `L ${fmt(frontSideUnderarmX)} ${fmt(underarmY)}`,
        `C ${fmt(frontArmholeCurve.c1.x)} ${fmt(frontArmholeCurve.c1.y)}, ${fmt(frontArmholeCurve.c2.x)} ${fmt(frontArmholeCurve.c2.y)}, ${fmt(frontShoulderTip.x)} ${fmt(frontShoulderTip.y)}`,
        shoulderSegment,
        buildNecklineSegment(necklineStyle, adjFrontNeck, adjFrontNeckPit),
        'Z',
      ].join(' ');

      contours = [updatedBackContour, updatedFrontContour];

      if (dartTransfer !== 'SHOULDER') {
        // Keep back waist & back shoulder darts; rebuild front waist & transferred bust dart
        const baseBackWaistDart = darts[0] || [];
        const baseBackShoulderDart = darts[3] || [];
        const frontWaistHalf = frontDartHalfW + dartWaistBonus;
        const frontWaistDart = [
          new Point2D(frontDartCenterX, bustApex.y + 20),
          new Point2D(frontDartCenterX - frontWaistHalf, frontWaistY),
          new Point2D(frontDartCenterX, frontHipY - 35),
          new Point2D(frontDartCenterX + frontWaistHalf, frontWaistY),
        ];

        const nextDarts: Array<Array<{ x: number; y: number }>> = [];
        if (baseBackWaistDart.length) nextDarts.push(baseBackWaistDart);
        nextDarts.push(frontWaistDart);

        if (dartTransfer === 'SIDE_SEAM') {
          const dartMidY = clamp(underarmY + 48, underarmY + 30, frontWaistY - 50);
          const halfOpen = Math.max(10, Math.min(22, Dbust * 4.5));
          const sideTop = new Point2D(frontSideUnderarmX + 4, dartMidY - halfOpen);
          const sideBot = new Point2D(frontSideUnderarmX + 2, dartMidY + halfOpen);
          nextDarts.push([sideTop, bustApex, sideBot]);
          constructionLines.push({
            from: sideTop,
            to: bustApex,
            label: 'پنس فرانسوی پهلو',
            type: 'guide',
            stepIndex: nextStepIdx(),
          });
          notches.push(
            { x: sideTop.x, y: sideTop.y, label: 'چرت بالای پنس پهلو', angle: 0 },
            { x: sideBot.x, y: sideBot.y, label: 'چرت پایین پنس پهلو', angle: 0 }
          );
        } else if (dartTransfer === 'ARMHOLE') {
          const armPt = frontArmholeCurve.evaluate(0.42);
          const armPt2 = frontArmholeCurve.evaluate(0.54);
          nextDarts.push([armPt, bustApex, armPt2]);
          constructionLines.push({
            from: armPt,
            to: bustApex,
            label: 'پنس انتقالی حلقه آستین',
            type: 'guide',
            stepIndex: nextStepIdx(),
          });
          notches.push({ x: armPt.x, y: armPt.y, label: 'چرت پنس حلقه', angle: 0 });
        }

        if (baseBackShoulderDart.length) nextDarts.push(baseBackShoulderDart);
        darts = nextDarts;

        steps.push({
          stepIndex: nextStepIdx(),
          titleFa: `انتقال پنس سینه: ${DART_TRANSFER_LABEL_FA[dartTransfer]}`,
          instructionFa: `پنس سرشانه جلو بسته شد و به ${DART_TRANSFER_LABEL_FA[dartTransfer]} منتقل گردید.`,
          calculatedValues: {
            'محل جدید پنس': DART_TRANSFER_LABEL_FA[dartTransfer],
            'پهنای پنس سینه': `${Dbust.toFixed(1)} cm`,
          },
          elements: ['bustApex', 'frontShoulderTip'],
        });
      }
    }
  }

  // ------------------------------------------------------------------
  // 2. Hem Length Delta (all blocks: SKIRT, BODICE, TROUSER, SLEEVE)
  // ------------------------------------------------------------------
  if (lengthDeltaMm !== 0 && !princessSeam) {
    const overallBounds = computePatternBounds({ contours });
    const hemBandStart = overallBounds.minY + overallBounds.height * 0.72;

    contours = contours.map((d) =>
      shiftSvgPathPoints(d, (p) => {
        if (p.y >= hemBandStart) {
          return { x: p.x, y: Math.max(hemBandStart - 40, p.y + lengthDeltaMm) };
        }
        return p;
      })
    );

    grainlines = grainlines.map((g) => ({
      from: g.from,
      to: {
        x: g.to.x,
        y: g.to.y >= hemBandStart - 30 ? Math.max(g.from.y + 40, g.to.y + lengthDeltaMm) : g.to.y,
      },
    }));

    for (const [key, pt] of Object.entries(points)) {
      if (pt && typeof pt.y === 'number' && pt.y >= hemBandStart) {
        points[key] = new Point2D(pt.x, Math.max(hemBandStart - 40, pt.y + lengthDeltaMm));
      }
    }

    steps.push({
      stepIndex: nextStepIdx(),
      titleFa: lengthDeltaCm > 0 ? 'افزایش قد الگو' : 'کوتاه کردن قد الگو',
      instructionFa: `قد لبه پایین الگو به میزان ${Math.abs(lengthDeltaCm).toFixed(1)} سانتی‌متر ${lengthDeltaCm > 0 ? 'بلندتر' : 'کوتاه‌تر'} شد.`,
      calculatedValues: {
        'تغییر قد': `${lengthDeltaCm > 0 ? '+' : ''}${lengthDeltaCm.toFixed(1)} cm`,
      },
      elements: [],
    });
  }

  // ------------------------------------------------------------------
  // 3. Hem Flare / A-line Slash-and-Spread (SKIRT & non-princess BODICE)
  // ------------------------------------------------------------------
  if (hemFlareMm > 0 && !princessSeam && (blockType === 'SKIRT' || blockType === 'BODICE')) {
    const hemLift = Math.min(20, hemFlareMm * 0.14);
    const origFrontMinX = contours[1] ? getPathBounds(contours[1]).minX : Infinity;

    contours = contours.map((d, idx) => {
      const pb = getPathBounds(d);
      const startY = pb.minY + (pb.maxY - pb.minY) * (blockType === 'SKIRT' ? 0.28 : 0.65);
      const heightSpan = Math.max(40, pb.maxY - startY);
      const isBackPanel = idx === 0;

      return shiftSvgPathPoints(d, (p) => {
        if (p.y <= startY) return p;
        const t = clamp((p.y - startY) / heightSpan, 0, 1);
        const sideAnchor = isBackPanel ? pb.maxX : pb.minX;
        const isSideEdge = Math.abs(p.x - sideAnchor) < (pb.maxX - pb.minX) * 0.28;
        if (!isSideEdge) return p;

        const dir = isBackPanel ? 1 : -1;
        return {
          x: p.x + dir * hemFlareMm * t,
          y: p.y - hemLift * t * t,
        };
      });
    });

    // Separate front panel rightward if flared side hems approach or overlap each other
    if (contours.length >= 2) {
      const backNewBounds = getPathBounds(contours[0]);
      const frontNewBounds = getPathBounds(contours[1]);
      const requiredGap = PANEL_GAP_MM;
      const shiftRight = backNewBounds.maxX + requiredGap - frontNewBounds.minX;

      if (shiftRight > 0) {
        contours[1] = shiftSvgPathPoints(contours[1], (p) => ({
          x: p.x + shiftRight,
          y: p.y,
        }));

        if (grainlines[1]) {
          grainlines[1] = {
            from: { x: grainlines[1].from.x + shiftRight, y: grainlines[1].from.y },
            to: { x: grainlines[1].to.x + shiftRight, y: grainlines[1].to.y },
          };
        }

        darts = darts.map((dart) => {
          const avgX = dart.reduce((s, p) => s + p.x, 0) / Math.max(1, dart.length);
          if (avgX >= origFrontMinX - 5) {
            return dart.map((p) => ({ x: p.x + shiftRight, y: p.y }));
          }
          return dart;
        });

        notches = notches.map((n) =>
          n.x >= origFrontMinX - 5 ? { ...n, x: n.x + shiftRight } : n
        );

        constructionLines = constructionLines.map((ln) => {
          const isFrontLine = ln.from.x >= origFrontMinX - 5 && ln.to.x >= origFrontMinX - 5;
          if (!isFrontLine) return ln;
          return {
            ...ln,
            from: { ...ln.from, x: ln.from.x + shiftRight },
            to: { ...ln.to, x: ln.to.x + shiftRight },
          };
        });

        for (const [key, pt] of Object.entries(points)) {
          if (pt && typeof pt.x === 'number' && pt.x >= origFrontMinX - 5) {
            points[key] = new Point2D(pt.x + shiftRight, pt.y);
          }
        }
      }
    }

    if (blockType === 'SKIRT') {
      if (points.sideHem) {
        points.sideHem = new Point2D(points.sideHem.x + hemFlareMm, points.sideHem.y - hemLift);
      }
      if (points.sideHemFront) {
        points.sideHemFront = new Point2D(
          points.sideHemFront.x - hemFlareMm,
          points.sideHemFront.y - hemLift
        );
      }
    }

    steps.push({
      stepIndex: nextStepIdx(),
      titleFa: 'اوزمان / فون کردن پایین الگو',
      instructionFa: `هر درز پهلو در لبه پایین ${hemFlareCm.toFixed(1)} سانتی‌متر به بیرون اوزمان داده شد و برای هم‌ترازی درز پهلو ${(hemLift / 10).toFixed(1)} سانتی‌متر بالازدگی لحاظ گردید.`,
      calculatedValues: {
        'اوزمان هر پهلو': `+${hemFlareCm.toFixed(1)} cm`,
        'جمع اوزمان دور پایین': `+${(hemFlareCm * 4).toFixed(1)} cm`,
      },
      elements: blockType === 'SKIRT' ? ['sideHem'] : [],
    });
  }

  // ------------------------------------------------------------------
  // 4. Companion Component Add-ons (Collar, Waistband, Cuff, Pocket)
  // ------------------------------------------------------------------
  if (Array.isArray(m.addons) && m.addons.length > 0) {
    const preAddonBounds = computePatternBounds({ contours });
    const baseLabels =
      pieceLabels ??
      (blockType === 'BODICE'
        ? ['بالاتنه پشت', 'بالاتنه پیش']
        : blockType === 'SKIRT'
        ? ['پشت دامن', 'پیش دامن']
        : blockType === 'TROUSER'
        ? ['پیش شلوار', 'پشت شلوار']
        : ['آستین']);

    const generated = buildAddonPieces(
      preAddonBounds.maxX + 60,
      Math.max(0, preAddonBounds.minY + 10),
      measurements,
      m.addons,
      nextStepIdx()
    );
    if (generated.contours.length > 0) {
      contours = [...contours, ...generated.contours];
      pieceLabels = [...baseLabels.slice(0, contours.length - generated.contours.length), ...generated.labels];
      grainlines = [...grainlines, ...generated.grainlines];
      notches = [...notches, ...generated.notches];
      steps.push(...generated.steps);
    }
  }

  // Recompute seam allowances and bounding box accurately
  const seamAllowanceContours = computeSeamAllowanceContours(contours, seamAllowanceCm);
  const finalBounds = computePatternBounds({
    contours,
    seamAllowanceContours,
    points,
    constructionLines,
  });

  const saPad = seamAllowanceCm > 0 ? seamAllowanceCm * 10 : 0;

  return {
    ...baseResult,
    points,
    steps,
    contours,
    seamAllowanceContours,
    constructionLines,
    grainlines,
    notches,
    darts,
    pieceLabels,
    modifications: m,
    boundingBox: {
      minX: finalBounds.minX - saPad * 0.25,
      minY: finalBounds.minY - saPad * 0.25,
      width: Math.max(100, finalBounds.width + saPad * 0.5),
      height: Math.max(100, finalBounds.height + saPad * 0.5),
    },
  };
}
