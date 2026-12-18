import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { describe, test } from '../runner.mjs';
import { draftPattern } from '../../src/lib/drafting/index.ts';
import {
  buildStudioToWizardUrl,
  parseModificationsParam,
  summarizeModificationsFa,
} from '../../src/lib/drafting/studio-transfer.ts';
import {
  computeGradingNest,
  getGradingRulesTable,
  gradeMeasurementsForSize,
} from '../../src/lib/drafting/grading.ts';
import {
  computeMarkerNesting,
  extractMultiSizeNestingPieces,
  recomputeManualMarkerStats,
} from '../../src/lib/drafting/nesting.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');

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

describe('Gemini CAD Suite: Component Add-ons, Grading Rules & Multi-size Marker', () => {
  test('Garment component add-ons generate real cut pieces, seam allowances, and round-trip through transfer URL', () => {
    const mods = {
      addons: [
        'MANDARIN_COLLAR',
        'SHIRT_COLLAR',
        'WAISTBAND',
        'SLEEVE_CUFF',
        'PATCH_POCKET',
      ],
    };

    const bodiceWithAddons = draftPattern({
      blockType: 'BODICE',
      method: 'MULLER',
      fitPreference: 'CLASSIC',
      measurements: BASE_MEASUREMENTS,
      seamAllowanceCm: 1.5,
      separatePieces: true,
      modifications: mods,
    });

    // 2 base bodice panels + 1 mandarin + 2 shirt collar + 1 waistband + 1 cuff + 1 pocket = 8
    assert.equal(bodiceWithAddons.contours?.length, 8);
    assert.equal(bodiceWithAddons.seamAllowanceContours?.length, 8);
    assert.equal(bodiceWithAddons.pieceLabels?.length, 8);
    assert.ok(bodiceWithAddons.pieceLabels?.some((l) => l.includes('یقه ایستاده')));
    assert.ok(bodiceWithAddons.pieceLabels?.some((l) => l.includes('برگردان یقه')));
    assert.ok(bodiceWithAddons.pieceLabels?.some((l) => l.includes('کمری')));
    assert.ok(bodiceWithAddons.pieceLabels?.some((l) => l.includes('مچ')));
    assert.ok(bodiceWithAddons.pieceLabels?.some((l) => l.includes('جیب')));

    const url = buildStudioToWizardUrl({
      blockType: 'BODICE',
      method: 'MULLER',
      fitPreference: 'CLASSIC',
      seamAllowanceCm: 1.5,
      modifications: mods,
    });
    const parsed = parseModificationsParam(new URLSearchParams(url.split('?')[1]).get('mods'));
    assert.deepEqual(parsed?.addons, mods.addons);
    assert.ok(summarizeModificationsFa(parsed).some((t) => t.includes('قطعه تکمیلی')));
  });

  test('Customizable grading rules scale proportionally for 4cm vs 6cm girth steps', () => {
    const r4 = getGradingRulesTable(4);
    const r6 = getGradingRulesTable(6);
    assert.equal(r4.find((r) => r.key === 'bust')?.deltaCmPerStep, 4);
    assert.equal(r6.find((r) => r.key === 'bust')?.deltaCmPerStep, 6);
    assert.equal(r6.find((r) => r.key === 'acrossBack')?.deltaCmPerStep, 1.5);

    const nest4 = computeGradingNest({
      blockType: 'SKIRT',
      method: 'MULLER',
      fitPreference: 'CLASSIC',
      baseMeasurements: BASE_MEASUREMENTS,
      baseSizeLabel: '38',
      girthStepCm: 4,
    });
    const nest6 = computeGradingNest({
      blockType: 'SKIRT',
      method: 'MULLER',
      fitPreference: 'CLASSIC',
      baseMeasurements: BASE_MEASUREMENTS,
      baseSizeLabel: '38',
      girthStepCm: 6,
    });

    const w4 = nest4.find((l) => l.size === '46')?.widthCm ?? 0;
    const w6 = nest6.find((l) => l.size === '46')?.widthCm ?? 0;
    assert.ok(w6 > w4, `Expected 6cm step size-46 width (${w6}) > 4cm step (${w4})`);
  });

  test('Multi-size production marker packs 36+38+40 cleanly and manual overlap detector flags collisions', () => {
    const drafts = ['36', '38', '40'].map((sz) => ({
      size: sz,
      draftResult: draftPattern({
        blockType: 'SKIRT',
        method: 'MULLER',
        fitPreference: 'CLASSIC',
        measurements: gradeMeasurementsForSize(BASE_MEASUREMENTS, 38, Number(sz), 4),
        seamAllowanceCm: 1.5,
        separatePieces: true,
      }),
    }));

    const pieces = extractMultiSizeNestingPieces(drafts, 'FOLDED');
    assert.equal(pieces.length, 6, '3 sizes x 2 skirt panels = 6 pieces');

    const nested = computeMarkerNesting({
      pieces,
      boltWidthCm: 150,
      fabricLayout: 'FOLDED',
      fabricPattern: 'SOLID',
      gapCm: 1.0,
    });
    assert.equal(nested.placedPieces.length, 6);
    assert.ok(nested.placedPieces.some((p) => p.label.includes('[36]')));
    assert.ok(nested.placedPieces.some((p) => p.label.includes('[40]')));

    const cleanStats = recomputeManualMarkerStats(nested.placedPieces, 150, 'FOLDED');
    assert.equal(cleanStats.overlappingIds.length, 0, 'Auto-packed multi-size marker must have zero overlap');

    // Force two pieces onto the exact same coordinates to verify collision detector
    const collided = nested.placedPieces.map((p, i) =>
      i === 1 ? { ...p, xMm: nested.placedPieces[0].xMm, yMm: nested.placedPieces[0].yMm } : p
    );
    const hitStats = recomputeManualMarkerStats(collided, 150, 'FOLDED');
    assert.ok(hitStats.overlappingIds.length >= 2, 'Overlapping manually dragged pieces must be flagged');
  });

  test('Studio canvas exposes MEASURE, MOVE_PIECE, vertex snap, and grading rules table', () => {
    const canvasSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/studio/canvas.tsx'),
      'utf-8'
    );
    assert.ok(canvasSrc.includes("canvasTool === 'MEASURE'"));
    assert.ok(canvasSrc.includes("canvasTool === 'MOVE_PIECE'"));
    assert.ok(canvasSrc.includes('snapPointToVertex'));
    assert.ok(canvasSrc.includes('getGradingRulesTable'));
  });
});
