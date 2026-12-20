import assert from 'node:assert/strict';
import { describe, test } from '../runner.mjs';
import { draftPattern } from '../../src/lib/drafting/index.ts';
import {
  extractContourNodeOverlay,
  moveContourAnchor,
  moveContourHandle,
  promoteLineSegmentToCurve,
  applyCustomCanvasEdits,
} from '../../src/lib/drafting/node-editor.ts';
import { generateAAMADxf } from '../../src/lib/drafting/export-dxf.ts';
import { generatePatternSvg } from '../../src/lib/drafting/export-svg.ts';
import {
  computeMarkerNesting,
  polygonsOverlapExact,
  recomputeManualMarkerStats,
} from '../../src/lib/drafting/nesting.ts';

const BASE_MEASUREMENTS = {
  bust: 88,
  waist: 70,
  hip: 94,
  hipDepth: 20,
  skirtLength: 65,
  backLength: 41,
  frontLength: 43.5,
  acrossBack: 34.5,
  acrossFront: 32,
  neck: 36,
  shoulder: 12.5,
  bustHeight: 26.5,
  bustSpan: 18.5,
  sleeveLength: 58,
  armCirc: 27.5,
  wristCirc: 16,
  trouserLength: 102,
  crotchDepth: 26,
  kneeWidth: 22,
  hemWidth: 20,
};

describe('Direct Bézier Node Editing, Custom Lines & True-Shape Nesting', () => {
  test('Node editor welds closed loop anchors, promotes straight segments to Bézier curves, and moves handles', () => {
    const square = 'M 0 0 L 200 0 L 200 300 L 0 300 L 0 0 Z';
    const overlay = extractContourNodeOverlay(square, 0);
    assert.equal(overlay.straightSegments.length, 4);
    assert.equal(overlay.handles.length, 0);

    // Move opening M anchor (0, 0) -> (25, 15) and verify closing segment stays welded
    const moved = moveContourAnchor(square, 0, 25, 15);
    assert.ok(moved.includes('M 25.0 15.0'));
    assert.ok(moved.includes('L 25.0 15.0 Z'));

    // Promote first straight segment to Cubic Bézier curve
    const curved = promoteLineSegmentToCurve(square, 1);
    const curvedOv = extractContourNodeOverlay(curved, 0);
    assert.equal(curvedOv.handles.length, 2, 'Promoted Cubic Bézier must expose c1 and c2 handles');

    // Drag c1 handle
    const bent = moveContourHandle(curved, 1, 'c1', 60, -45);
    assert.ok(bent.includes('C 60.0 -45.0'), 'Control handle c1 should update cleanly');
  });

  test('Custom drawn CUT/FOLD/INTERNAL lines export to DXF Layer 1 (CUT) and Layer 3 (INTERNAL/FOLD)', () => {
    const skirt = draftPattern({
      blockType: 'SKIRT',
      method: 'MULLER',
      fitPreference: 'CLASSIC',
      measurements: BASE_MEASUREMENTS,
      seamAllowanceCm: 1.5,
      separatePieces: true,
    });

    const edited = applyCustomCanvasEdits(
      skirt,
      { 0: promoteLineSegmentToCurve(skirt.contours[0], 1) },
      [
        { id: 'ln-cut', x1: 20, y1: 450, x2: 20, y2: 650, kind: 'CUT', label: 'چاک پشت' },
        { id: 'ln-fold', x1: 0, y1: 590, x2: 200, y2: 590, kind: 'FOLD', label: 'خط تای دمپا' },
        { id: 'ln-int', x1: 30, y1: 200, x2: 180, y2: 240, kind: 'INTERNAL', label: 'خط برش جیب' },
      ]
    );

    assert.equal(edited.seamAllowanceContours?.length, skirt.contours.length);
    const svg = generatePatternSvg(edited);
    assert.ok(svg.includes('#BE123C'), 'SVG should style custom CUT lines in crimson');
    assert.ok(svg.includes('#0F766E'), 'SVG should style custom FOLD lines in teal');
    assert.ok(svg.includes('#4F46E5'), 'SVG should style custom INTERNAL lines in indigo');

    const dxf = generateAAMADxf(edited);
    assert.ok(dxf.includes('LINE\n8\n1\n'), 'Custom CUT line must export onto DXF Layer 1');
    assert.ok(dxf.includes('LINE\n8\n3\n'), 'Custom INTERNAL/FOLD line must export onto DXF Layer 3');
  });

  test('True-Shape nesting interlocks L-shaped pieces shorter than Box mode with zero exact polygon overlap', () => {
    // Two complementary L-shaped pieces whose bounding boxes cannot overlap,
    // yet whose true polygons interlock neatly with 180° rotation!
    const lShape = [
      { x: 0, y: 0 },
      { x: 400, y: 0 },
      { x: 400, y: 120 },
      { x: 120, y: 120 },
      { x: 120, y: 380 },
      { x: 0, y: 380 },
    ];
    const pieces = [
      { id: 'L1', label: 'L1', polygon: lShape, widthMm: 400, heightMm: 380 },
      { id: 'L2', label: 'L2', polygon: lShape, widthMm: 400, heightMm: 380 },
    ];

    const boxRes = computeMarkerNesting({
      pieces,
      boltWidthCm: 110,
      fabricLayout: 'FOLDED',
      fabricPattern: 'SOLID',
      packingMode: 'BOX',
      gapCm: 1.0,
    });
    const tsRes = computeMarkerNesting({
      pieces,
      boltWidthCm: 110,
      fabricLayout: 'FOLDED',
      fabricPattern: 'SOLID',
      packingMode: 'TRUE_SHAPE',
      gapCm: 1.0,
    });

    assert.equal(tsRes.packingMode, 'TRUE_SHAPE');
    assert.ok(
      tsRes.markerLengthCm < boxRes.markerLengthCm,
      `True-Shape (${tsRes.markerLengthCm}cm) must beat Box (${boxRes.markerLengthCm}cm) on interlocking L-shapes`
    );
    assert.ok((tsRes.savedCmVsBox ?? 0) > 10, `Expected >10cm savings, got ${tsRes.savedCmVsBox}`);
    assert.equal(
      polygonsOverlapExact(tsRes.placedPieces[0].polygon, tsRes.placedPieces[1].polygon),
      false,
      'Interlocked L-shapes must not overlap'
    );

    // Manual stats with TRUE_SHAPE allows tucked non-intersecting boxes
    const statsTs = recomputeManualMarkerStats(tsRes.placedPieces, 110, 'FOLDED', 'TRUE_SHAPE');
    assert.equal(statsTs.overlappingIds.length, 0);

    // Real garments + VELVET locks 180° rotation
    const princess = draftPattern({
      blockType: 'BODICE',
      method: 'MULLER',
      fitPreference: 'CLASSIC',
      measurements: BASE_MEASUREMENTS,
      seamAllowanceCm: 1.5,
      separatePieces: true,
      modifications: { princessSeam: true, addons: ['PATCH_POCKET'] },
    });
    const velvetTs = computeMarkerNesting({
      draftResult: princess,
      boltWidthCm: 150,
      fabricLayout: 'OPEN',
      fabricPattern: 'VELVET',
      packingMode: 'TRUE_SHAPE',
      gapCm: 1.0,
    });
    assert.ok(velvetTs.placedPieces.every((p) => p.rotated180 === false), 'VELVET must never rotate 180° in TRUE_SHAPE mode');
    assert.ok(velvetTs.utilizationPercent > 0 && velvetTs.utilizationPercent <= 100);
  });
});
