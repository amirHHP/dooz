/**
 * Lossless serialization helpers connecting `/studio` <-> `/creator/new`.
 * Keeps block, method, fit, seam allowance, and PatternModifications intact
 * across URL navigation, browser refreshes, and login redirects.
 */

import type {
  BlockType,
  ComponentAddonType,
  DartTransferTarget,
  DraftingMethod,
  FitPreference,
  NecklineStyle,
  PatternModifications,
} from '@/types/drafting';
import { hasActiveModifications } from './modifications';
import { VALID_ADDON_IDS } from './components';

export const STUDIO_TRANSFER_STORAGE_KEY = 'dooz_studio_publish_payload_v1';

export interface StudioTransferPayload {
  blockType: BlockType;
  method: DraftingMethod;
  fitPreference: FitPreference;
  seamAllowanceCm?: number;
  modifications?: PatternModifications;
  measurements?: Record<string, number>;
  easeOffsets?: {
    bust: number;
    waist: number;
    hip: number;
  };
  title?: string;
}

const VALID_NECKLINES: NecklineStyle[] = ['STANDARD', 'V_NECK', 'SCOOP', 'BOAT', 'SQUARE'];
const VALID_DARTS: DartTransferTarget[] = ['SHOULDER', 'SIDE_SEAM', 'ARMHOLE', 'WAIST_ONLY'];

export function sanitizeModifications(raw: unknown): PatternModifications | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const out: PatternModifications = {};

  if (typeof obj.necklineStyle === 'string' && VALID_NECKLINES.includes(obj.necklineStyle as NecklineStyle)) {
    out.necklineStyle = obj.necklineStyle as NecklineStyle;
  }
  if (obj.necklineDepthCm !== undefined) {
    const n = Number(obj.necklineDepthCm);
    if (Number.isFinite(n)) out.necklineDepthCm = Math.max(0, Math.min(14, n));
  }
  if (obj.necklineWidthCm !== undefined) {
    const n = Number(obj.necklineWidthCm);
    if (Number.isFinite(n)) out.necklineWidthCm = Math.max(0, Math.min(6, n));
  }
  if (typeof obj.dartTransfer === 'string' && VALID_DARTS.includes(obj.dartTransfer as DartTransferTarget)) {
    out.dartTransfer = obj.dartTransfer as DartTransferTarget;
  }
  if (typeof obj.princessSeam === 'boolean') {
    out.princessSeam = obj.princessSeam;
  }
  if (obj.hemFlareCm !== undefined) {
    const n = Number(obj.hemFlareCm);
    if (Number.isFinite(n)) out.hemFlareCm = Math.max(0, Math.min(15, n));
  }
  if (obj.lengthDeltaCm !== undefined) {
    const n = Number(obj.lengthDeltaCm);
    if (Number.isFinite(n)) out.lengthDeltaCm = Math.max(-15, Math.min(30, n));
  }
  if (Array.isArray(obj.addons)) {
    const valid = Array.from(
      new Set(
        obj.addons.filter(
          (item): item is ComponentAddonType =>
            typeof item === 'string' && VALID_ADDON_IDS.has(item as ComponentAddonType)
        )
      )
    );
    if (valid.length > 0) out.addons = valid;
  }

  return hasActiveModifications(out) ? out : undefined;
}

export function parseModificationsParam(raw: string | null | undefined): PatternModifications | undefined {
  if (!raw || !raw.trim()) return undefined;
  try {
    const parsed = JSON.parse(raw);
    return sanitizeModifications(parsed);
  } catch {
    return undefined;
  }
}

export function summarizeModificationsFa(mods?: PatternModifications): string[] {
  if (!mods || !hasActiveModifications(mods)) return [];
  const tags: string[] = [];

  if (mods.princessSeam) tags.push('برش پرنسسی (۴ تکه)');
  if (mods.necklineStyle && mods.necklineStyle !== 'STANDARD') {
    const map: Record<NecklineStyle, string> = {
      STANDARD: 'یقه پایه',
      V_NECK: 'یقه هفت',
      SCOOP: 'یقه گرد باز',
      BOAT: 'یقه قایقی',
      SQUARE: 'یقه چهارگوش',
    };
    tags.push(map[mods.necklineStyle]);
  }
  if (mods.dartTransfer && mods.dartTransfer !== 'SHOULDER' && !mods.princessSeam) {
    const map: Record<DartTransferTarget, string> = {
      SHOULDER: 'پنس سرشانه',
      SIDE_SEAM: 'پنس پهلو',
      ARMHOLE: 'پنس حلقه',
      WAIST_ONLY: 'پنس کمر',
    };
    tags.push(map[mods.dartTransfer]);
  }
  if (mods.hemFlareCm && mods.hemFlareCm > 0) {
    tags.push(`اوزمان +${mods.hemFlareCm} سم`);
  }
  if (mods.lengthDeltaCm && mods.lengthDeltaCm !== 0) {
    tags.push(`تغییر قد ${mods.lengthDeltaCm > 0 ? '+' : ''}${mods.lengthDeltaCm} سم`);
  }
  if (Array.isArray(mods.addons) && mods.addons.length > 0) {
    tags.push(`+${mods.addons.length} قطعه تکمیلی`);
  }
  return tags;
}

export function buildStudioToWizardUrl(payload: StudioTransferPayload): string {
  const qs = new URLSearchParams();
  qs.set('fromStudio', '1');
  qs.set('block', payload.blockType);
  qs.set('method', payload.method);
  qs.set('fit', payload.fitPreference);
  if (payload.seamAllowanceCm !== undefined) {
    qs.set('seam', String(payload.seamAllowanceCm));
  }
  const cleanMods = sanitizeModifications(payload.modifications);
  if (cleanMods) {
    qs.set('mods', JSON.stringify(cleanMods));
  }
  if (payload.title?.trim()) {
    qs.set('title', payload.title.trim().slice(0, 120));
  }
  return `/creator/new?${qs.toString()}`;
}

export function buildWizardToStudioUrl(payload: StudioTransferPayload): string {
  const qs = new URLSearchParams();
  qs.set('fromWizard', '1');
  qs.set('block', payload.blockType);
  qs.set('method', payload.method);
  qs.set('fit', payload.fitPreference);
  if (payload.seamAllowanceCm !== undefined) {
    qs.set('seam', String(payload.seamAllowanceCm));
  }
  const cleanMods = sanitizeModifications(payload.modifications);
  if (cleanMods) {
    qs.set('mods', JSON.stringify(cleanMods));
  }
  return `/studio?${qs.toString()}`;
}
