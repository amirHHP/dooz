import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { describe, test } from '../runner.mjs';
import { draftPattern } from '../../src/lib/drafting/index.ts';
import {
  buildStudioToWizardUrl,
  buildWizardToStudioUrl,
  parseModificationsParam,
  sanitizeModifications,
  summarizeModificationsFa,
} from '../../src/lib/drafting/studio-transfer.ts';
import { computeGradingNest } from '../../src/lib/drafting/grading.ts';
import { computeSeamChecks } from '../../src/lib/drafting/seam-check.ts';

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

describe('Studio UX, Lossless Publish Flow & CAD Helpers', () => {
  test('Studio <-> Wizard transfer preserves block, method, fit, seamAllowanceCm, and modifications', () => {
    const mods = {
      princessSeam: true,
      necklineStyle: 'V_NECK',
      necklineDepthCm: 6.5,
      hemFlareCm: 4,
      lengthDeltaCm: 10,
    };

    const wizardUrl = buildStudioToWizardUrl({
      blockType: 'BODICE',
      method: 'MULLER',
      fitPreference: 'CLASSIC',
      seamAllowanceCm: 1.5,
      modifications: mods,
      title: 'مانتو پرنسسی یقه هفت',
    });
    assert.ok(wizardUrl.startsWith('/creator/new?'));

    const qs = new URLSearchParams(wizardUrl.split('?')[1]);
    assert.equal(qs.get('fromStudio'), '1');
    assert.equal(qs.get('block'), 'BODICE');
    assert.equal(qs.get('seam'), '1.5');

    const roundTripped = parseModificationsParam(qs.get('mods'));
    assert.deepEqual(roundTripped, mods);

    const summary = summarizeModificationsFa(roundTripped);
    assert.ok(summary.some((s) => s.includes('پرنسسی')));
    assert.ok(summary.some((s) => s.includes('یقه هفت')));

    const studioUrl = buildWizardToStudioUrl({
      blockType: 'BODICE',
      method: 'MULLER',
      fitPreference: 'CLASSIC',
      seamAllowanceCm: 1.5,
      modifications: mods,
    });
    assert.ok(studioUrl.startsWith('/studio?'));
    assert.equal(new URLSearchParams(studioUrl.split('?')[1]).get('fromWizard'), '1');

    // Out-of-bounds clamping
    const clamped = sanitizeModifications({ hemFlareCm: 99, lengthDeltaCm: -50 });
    assert.equal(clamped?.hemFlareCm, 15);
    assert.equal(clamped?.lengthDeltaCm, -15);
  });

  test('computeGradingNest emits 6 ascending EU/Iranian size layers (36..46)', () => {
    const layers = computeGradingNest({
      blockType: 'SKIRT',
      method: 'MULLER',
      fitPreference: 'CLASSIC',
      baseMeasurements: BASE_MEASUREMENTS,
      baseSizeLabel: '38',
      seamAllowanceCm: 1.5,
      separatePieces: true,
    });

    assert.equal(layers.length, 6);
    assert.deepEqual(
      layers.map((l) => l.size),
      ['36', '38', '40', '42', '44', '46']
    );
    assert.equal(layers.find((l) => l.size === '38')?.isBase, true);
    assert.ok(
      layers[5].widthCm > layers[0].widthCm,
      `Size 46 width (${layers[5].widthCm}) must exceed size 36 (${layers[0].widthCm})`
    );
  });

  test('computeSeamChecks validates skirt side-seam parity, bodice armhole, and total cut perimeter', () => {
    const skirt = draftPattern({
      blockType: 'SKIRT',
      method: 'MULLER',
      fitPreference: 'CLASSIC',
      measurements: BASE_MEASUREMENTS,
      seamAllowanceCm: 1.5,
      separatePieces: true,
    });
    const skirtChecks = computeSeamChecks(skirt, BASE_MEASUREMENTS);
    const sideParity = skirtChecks.find((c) => c.id === 'skirt-side-parity');
    assert.ok(sideParity, 'Skirt should include side-seam parity check');
    assert.equal(sideParity.status, 'OK');
    assert.ok(skirtChecks.some((c) => c.id === 'total-cut-perimeter' && c.primaryCm > 100));

    const bodice = draftPattern({
      blockType: 'BODICE',
      method: 'MULLER',
      fitPreference: 'CLASSIC',
      measurements: BASE_MEASUREMENTS,
      seamAllowanceCm: 1.5,
      separatePieces: true,
    });
    const bodiceChecks = computeSeamChecks(bodice, BASE_MEASUREMENTS);
    assert.ok(bodiceChecks.some((c) => c.id === 'bodice-armhole' && c.primaryCm > 30));

    const sleeve = draftPattern({
      blockType: 'SLEEVE',
      method: 'MULLER',
      fitPreference: 'CLASSIC',
      measurements: BASE_MEASUREMENTS,
      seamAllowanceCm: 1.5,
      separatePieces: true,
    });
    const sleeveChecks = computeSeamChecks(sleeve, BASE_MEASUREMENTS);
    assert.ok(sleeveChecks.some((c) => c.id === 'sleeve-cap-ease' && c.primaryCm > 30));
  });

  test('Naming clarity and download/wizard wiring remain intact', () => {
    const creatorPage = fs.readFileSync(path.join(ROOT_DIR, 'src/app/creator/page.tsx'), 'utf-8');
    assert.ok(creatorPage.includes('پنل فروشندگان'), 'Creator dashboard must be renamed to پنل فروشندگان');
    assert.ok(!creatorPage.includes('استودیو طراحان'), 'Old confusing title should be removed from /creator');

    const studioPage = fs.readFileSync(path.join(ROOT_DIR, 'src/app/studio/page.tsx'), 'utf-8');
    assert.ok(studioPage.includes('buildStudioToWizardUrl'));
    assert.ok(studioPage.includes('ProjectorModal'));
    assert.ok(studioPage.includes('computeGradingNest'));

    const downloadRoute = fs.readFileSync(
      path.join(ROOT_DIR, 'src/app/api/patterns/[id]/download/route.ts'),
      'utf-8'
    );
    assert.ok(downloadRoute.includes('sanitizeModifications'));
  });
});
