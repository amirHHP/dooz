import assert from 'node:assert/strict';
import { describe, test } from '../runner.mjs';
import { draftPattern } from '../../src/lib/drafting/index.ts';
import {
  parseDxfPattern,
  extractDxfSizeAsDraftResult,
} from '../../src/lib/drafting/import-dxf.ts';
import { inspectPdfBuffer } from '../../src/lib/drafting/import-pdf.ts';
import {
  exportA4TiledPdf,
  exportA0PlotterPdf,
} from '../../src/lib/drafting/export-pdf.ts';
import { generatePatternSvg } from '../../src/lib/drafting/export-svg.ts';
import { generateAAMADxf } from '../../src/lib/drafting/export-dxf.ts';
import { hasActiveModifications } from '../../src/lib/drafting/modifications.ts';
import { computeMarkerNesting } from '../../src/lib/drafting/nesting.ts';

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

function makeRectPolyline(layer, x, y, w, h) {
  return [
    '0', 'LWPOLYLINE',
    '8', layer,
    '70', '1',
    '10', String(x), '20', String(y),
    '10', String(x + w), '20', String(y),
    '10', String(x + w), '20', String(y + h),
    '10', String(x), '20', String(y + h),
  ].join('\n');
}

function buildMultiSizeDxf(insUnits = 5) {
  // In cm (insUnits = 5) when insUnits === 5, or inches (insUnits = 1)
  const entities = [
    makeRectPolyline('CUT-38', 0, 0, 22, 60),
    makeRectPolyline('CUT-40', 0, 0, 25, 64),
    makeRectPolyline('CUT-42', 0, 0, 28, 68),
    makeRectPolyline('SEAM-40', -1.5, -1.5, 28, 67),
    '0', 'LINE', '8', 'GRAIN-40', '10', '12', '20', '5', '30', '0', '11', '12', '21', '58', '31', '0',
    '0', 'TEXT', '8', 'TEXT', '10', '10', '20', '30', '30', '0', '40', '2', '1', 'SIZE 40',
  ];

  return [
    '0', 'SECTION',
    '2', 'HEADER',
    '9', '$INSUNITS',
    '70', String(insUnits),
    '0', 'ENDSEC',
    '0', 'SECTION',
    '2', 'ENTITIES',
    ...entities,
    '0', 'ENDSEC',
    '0', 'EOF',
  ].join('\n');
}

describe('DXF Import, Studio Pattern Modeling & 2D Marker Nesting', () => {
  test('DXF round-trip parses Dooz generateAAMADxf output cleanly', () => {
    const bodice = draftPattern({
      blockType: 'BODICE',
      method: 'MULLER',
      fitPreference: 'CLASSIC',
      measurements: BASE_MEASUREMENTS,
      seamAllowanceCm: 1.5,
      separatePieces: true,
    });
    const dxfStr = bodice.exportDxf();
    const parsed = parseDxfPattern(dxfStr);

    assert.equal(parsed.valid, true, 'Round-tripped DXF should be valid');
    assert.ok(parsed.pieceCount >= 2, `Expected >= 2 pieces, got ${parsed.pieceCount}`);
    assert.ok(parsed.boundsMm.widthMm > 200, 'Width should exceed 200mm');
    assert.ok(parsed.boundsMm.heightMm > 300, 'Height should exceed 300mm');
    assert.ok(parsed.layers.length >= 2, 'Should expose semantic layers');
  });

  test('Multi-size DXF parser detects sizes, scales units (cm & inch), and isolates a single size', async () => {
    const cmDxf = buildMultiSizeDxf(5); // cm -> x10 mm
    const parsedCm = parseDxfPattern(cmDxf);
    assert.equal(parsedCm.valid, true);
    assert.equal(parsedCm.scaleToMm, 10);
    assert.deepEqual(parsedCm.detectedSizes, ['38', '40', '42']);

    const extracted40 = extractDxfSizeAsDraftResult(parsedCm, '40');
    assert.equal(extracted40.extractedSize, '40');
    assert.equal(extracted40.contours.length, 1, 'Should isolate only size 40 cut contour');
    assert.equal(extracted40.seamAllowanceContours?.length, 1, 'Should include size 40 seam contour');
    assert.ok(Math.abs(extracted40.boundingBox.width - 280) < 2, `Expected ~280mm with seam allowance, got ${extracted40.boundingBox.width}`);
    assert.ok(Math.abs(extracted40.boundingBox.height - 670) < 2, `Expected ~670mm with seam allowance, got ${extracted40.boundingBox.height}`);

    const a4Buf = await exportA4TiledPdf(extracted40);
    const a0Buf = await exportA0PlotterPdf(extracted40);
    const svgOut = generatePatternSvg(extracted40);
    const dxfOut = generateAAMADxf(extracted40);

    assert.ok(svgOut.includes('<svg'));
    assert.ok(dxfOut.includes('EOF'));

    const a4Meta = inspectPdfBuffer(a4Buf);
    assert.equal(a4Meta.valid, true);
    assert.equal(a4Meta.paperKind, 'A4');
    assert.ok(a4Meta.pageCount >= 1);

    const a0Meta = inspectPdfBuffer(a0Buf);
    assert.equal(a0Meta.valid, true);
    assert.equal(a0Meta.paperKind, 'A0_OR_PLOTTER');

    const inchDxf = buildMultiSizeDxf(1); // inches -> x25.4 mm
    const parsedIn = parseDxfPattern(inchDxf);
    assert.equal(parsedIn.scaleToMm, 25.4);
    assert.ok(parsedIn.boundsMm.widthMm > 600, 'Inch scaling should convert to mm');
  });

  test('Studio modifications: default is inert; necklines, dart transfers, princess seam, flare, and length work', () => {
    assert.equal(hasActiveModifications(undefined), false);
    assert.equal(hasActiveModifications({ necklineStyle: 'STANDARD', dartTransfer: 'SHOULDER', hemFlareCm: 0, lengthDeltaCm: 0 }), false);

    const baseBodice = draftPattern({
      blockType: 'BODICE',
      method: 'MULLER',
      fitPreference: 'CLASSIC',
      measurements: BASE_MEASUREMENTS,
      seamAllowanceCm: 1.5,
      separatePieces: true,
    });

    const vNeck = draftPattern({
      blockType: 'BODICE',
      method: 'MULLER',
      fitPreference: 'CLASSIC',
      measurements: BASE_MEASUREMENTS,
      seamAllowanceCm: 1.5,
      separatePieces: true,
      modifications: { necklineStyle: 'V_NECK', necklineDepthCm: 7 },
    });
    assert.ok(vNeck.points.frontNeckPit.y > baseBodice.points.frontNeckPit.y + 60, 'V-neck should lower front neck pit by ~70mm');
    assert.ok(vNeck.steps.length > baseBodice.steps.length);

    const boat = draftPattern({
      blockType: 'BODICE',
      method: 'MULLER',
      fitPreference: 'CLASSIC',
      measurements: BASE_MEASUREMENTS,
      seamAllowanceCm: 1.5,
      separatePieces: true,
      modifications: { necklineStyle: 'BOAT', necklineWidthCm: 3.5 },
    });
    assert.ok(boat.points.backNeck.x > baseBodice.points.backNeck.x + 20, 'Boat neck should widen shoulder neck point');

    const sideDart = draftPattern({
      blockType: 'BODICE',
      method: 'MULLER',
      fitPreference: 'CLASSIC',
      measurements: BASE_MEASUREMENTS,
      seamAllowanceCm: 1.5,
      separatePieces: true,
      modifications: { dartTransfer: 'SIDE_SEAM' },
    });
    assert.ok(sideDart.notches.some((n) => (n.label || '').includes('پنس پهلو')));
    assert.ok(sideDart.steps.some((s) => s.titleFa.includes('انتقال پنس')));

    const princess = draftPattern({
      blockType: 'BODICE',
      method: 'MULLER',
      fitPreference: 'CLASSIC',
      measurements: BASE_MEASUREMENTS,
      seamAllowanceCm: 1.5,
      separatePieces: true,
      modifications: { princessSeam: true },
    });
    assert.equal(princess.contours?.length, 4, 'Princess seam must emit 4 cut contours');
    assert.equal(princess.pieceLabels?.length, 4, 'Princess seam must emit 4 piece labels');
    assert.equal(princess.grainlines?.length, 4, 'Princess seam must emit 4 grainlines');
    assert.equal(princess.seamAllowanceContours?.length, 4, 'Princess seam must recompute 4 seam allowances');

    const baseSkirt = draftPattern({
      blockType: 'SKIRT',
      method: 'MULLER',
      fitPreference: 'CLASSIC',
      measurements: BASE_MEASUREMENTS,
      seamAllowanceCm: 1.5,
      separatePieces: true,
    });
    const flaredSkirt = draftPattern({
      blockType: 'SKIRT',
      method: 'MULLER',
      fitPreference: 'CLASSIC',
      measurements: BASE_MEASUREMENTS,
      seamAllowanceCm: 1.5,
      separatePieces: true,
      modifications: { hemFlareCm: 8, lengthDeltaCm: 15 },
    });
    assert.ok(flaredSkirt.boundingBox.width > baseSkirt.boundingBox.width + 100, 'Hem flare should widen skirt');
    assert.ok(flaredSkirt.boundingBox.height > baseSkirt.boundingBox.height + 120, 'Length delta should lengthen skirt');
  });

  test('2D Marker Nesting: non-overlapping placement, nap rotation lock, folded vs open parity', () => {
    const princess = draftPattern({
      blockType: 'BODICE',
      method: 'MULLER',
      fitPreference: 'CLASSIC',
      measurements: BASE_MEASUREMENTS,
      seamAllowanceCm: 1.5,
      separatePieces: true,
      modifications: { princessSeam: true },
    });

    const folded150 = computeMarkerNesting({
      draftResult: princess,
      boltWidthCm: 150,
      fabricLayout: 'FOLDED',
      fabricPattern: 'SOLID',
      gapCm: 1.0,
    });
    assert.equal(folded150.placedPieces.length, 4);
    assert.equal(folded150.allowRotation180, true);
    assert.ok(folded150.utilizationPercent > 0 && folded150.utilizationPercent <= 100);
    assert.ok(Math.abs(folded150.utilizationPercent + folded150.wastagePercent - 100) < 0.2);

    // Zero pairwise bounding-box overlap
    for (let i = 0; i < folded150.placedPieces.length; i++) {
      const a = folded150.placedPieces[i];
      assert.ok(a.yMm + a.heightMm <= folded150.usableWidthMm + 1, `Piece ${a.label} exceeded bolt width`);
      for (let j = i + 1; j < folded150.placedPieces.length; j++) {
        const b = folded150.placedPieces[j];
        const overlaps =
          a.xMm < b.xMm + b.widthMm - 0.1 &&
          a.xMm + a.widthMm > b.xMm + 0.1 &&
          a.yMm < b.yMm + b.heightMm - 0.1 &&
          a.yMm + a.heightMm > b.yMm + 0.1;
        assert.equal(overlaps, false, `Pieces ${a.label} and ${b.label} must not overlap`);
      }
    }

    // Velvet / One-way locks 180° rotation
    const velvetOpen = computeMarkerNesting({
      draftResult: princess,
      boltWidthCm: 150,
      fabricLayout: 'OPEN',
      fabricPattern: 'VELVET',
      gapCm: 1.0,
    });
    assert.equal(velvetOpen.placedPieces.length, 8, 'OPEN layout doubles 4 panels into 8 mirrored pieces');
    assert.equal(velvetOpen.allowRotation180, false);
    assert.ok(velvetOpen.placedPieces.every((p) => p.rotated180 === false), 'VELVET must never rotate 180°');

    const oneWay110 = computeMarkerNesting({
      draftResult: princess,
      boltWidthCm: 110,
      fabricLayout: 'FOLDED',
      fabricPattern: 'ONE_WAY',
    });
    assert.equal(oneWay110.allowRotation180, false);
    assert.ok(oneWay110.placedPieces.every((p) => p.rotated180 === false), 'ONE_WAY must never rotate 180°');
  });
});
