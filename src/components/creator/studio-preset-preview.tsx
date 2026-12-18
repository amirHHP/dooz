'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { ExternalLink, Layers, Ruler, Wand2 } from 'lucide-react';
import type {
  BlockType,
  DraftingMethod,
  FitPreference,
  NecklineStyle,
  PatternModifications,
} from '@/types/drafting';
import { draftPattern, buildWizardToStudioUrl, summarizeModificationsFa } from '@/lib/drafting';
import { NecklineThumbnail } from '@/components/studio/modeling-visuals';
import { toPersianDigits } from '@/lib/format';

interface StudioPresetPreviewProps {
  baseBlock: BlockType;
  method: DraftingMethod;
  fitType: FitPreference;
  easeOffsets: { bust: number; waist: number; hip: number };
  seamAllowanceCm: number;
  modifications: PatternModifications;
  onChangeModifications: (next: PatternModifications) => void;
}

const PREVIEW_BASE_MEASUREMENTS: Record<string, number> = {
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

export function StudioPresetPreview({
  baseBlock,
  method,
  fitType,
  easeOffsets,
  seamAllowanceCm,
  modifications,
  onChangeModifications,
}: StudioPresetPreviewProps) {
  const drafted = useMemo(() => {
    const bust = Math.max(72, PREVIEW_BASE_MEASUREMENTS.bust + (easeOffsets.bust - 4));
    const waist = Math.max(54, PREVIEW_BASE_MEASUREMENTS.waist + (easeOffsets.waist - 3));
    const hip = Math.max(waist + 8, PREVIEW_BASE_MEASUREMENTS.hip + (easeOffsets.hip - 4));
    try {
      return draftPattern({
        blockType: baseBlock,
        method,
        fitPreference: fitType,
        measurements: {
          ...PREVIEW_BASE_MEASUREMENTS,
          bust,
          waist,
          hip,
        },
        seamAllowanceCm,
        separatePieces: true,
        modifications,
      });
    } catch {
      return null;
    }
  }, [baseBlock, method, fitType, easeOffsets, seamAllowanceCm, modifications]);

  const activeTags = summarizeModificationsFa(modifications);
  const studioHref = buildWizardToStudioUrl({
    blockType: baseBlock,
    method,
    fitPreference: fitType,
    seamAllowanceCm,
    modifications,
  });

  const w = Math.max(drafted?.boundingBox.width || 400, 100);
  const h = Math.max(drafted?.boundingBox.height || 500, 100);
  const minX = drafted?.boundingBox.minX ?? 0;
  const minY = drafted?.boundingBox.minY ?? 0;
  const pad = Math.max(w, h) * 0.06;
  const sw = Math.max(w, h) * 0.0045;

  return (
    <div className="rounded-2xl border border-teal-200 dark:border-teal-800/70 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4 shadow-sm" dir="rtl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-xl bg-teal-100 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
            <Wand2 className="w-4 h-4" />
          </span>
          <div>
            <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
              پیش‌نمایش زنده استودیو طراحی (سایز پایه ۳۸)
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              همان الگویی که اینجا می‌بینید، برای سایز دقیق هر خریدار با A4، A0، SVG و DXF ساخته می‌شود.
            </p>
          </div>
        </div>

        <Link
          href={studioHref}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition-colors shadow-sm"
        >
          <span>ویرایش کامل در استودیو</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Live SVG Canvas */}
      {drafted && (
        <div className="relative rounded-xl border border-slate-200 dark:border-slate-800 bg-[radial-gradient(#cbd5e1_0.8px,transparent_0.8px)] dark:bg-[radial-gradient(#334155_0.8px,transparent_0.8px)] [background-size:14px_14px] bg-slate-50/70 dark:bg-slate-950/60 overflow-hidden">
          <div className="absolute top-2 left-2 z-10 flex items-center gap-1.5 text-[10px] font-bold">
            <span className="px-2 py-0.5 rounded-md bg-white/95 dark:bg-slate-900/95 border text-slate-700 dark:text-slate-200 inline-flex items-center gap-1">
              <Layers className="w-3 h-3 text-teal-600" />
              {toPersianDigits(drafted.contours?.length || 0)} تکه
            </span>
            <span className="px-2 py-0.5 rounded-md bg-white/95 dark:bg-slate-900/95 border text-slate-700 dark:text-slate-200 inline-flex items-center gap-1" dir="ltr">
              <Ruler className="w-3 h-3 text-teal-600" />
              {(w / 10).toFixed(0)}×{(h / 10).toFixed(0)} cm
            </span>
          </div>

          <svg
            viewBox={`${minX - pad} ${minY - pad} ${w + pad * 2} ${h + pad * 2}`}
            className="w-full h-56 sm:h-64 block"
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label="پیش‌نمایش زنده الگوی پارامتریک"
          >
            {drafted.seamAllowanceContours?.map((d, i) => (
              <path
                key={`sa-${i}`}
                d={d}
                stroke="#6366f1"
                strokeWidth={sw * 0.65}
                strokeDasharray={`${sw * 2.5} ${sw * 1.5}`}
                fill="rgba(99, 102, 241, 0.04)"
              />
            ))}
            {drafted.contours?.map((d, i) => (
              <path
                key={`cut-${i}`}
                d={d}
                stroke="#0f766e"
                strokeWidth={sw}
                fill="rgba(20, 184, 166, 0.1)"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))}
            {drafted.darts?.map((dart, i) => {
              if (dart.length < 2) return null;
              const pathD = dart.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
              return (
                <path key={`dart-${i}`} d={pathD} stroke="#d97706" strokeWidth={sw * 0.7} fill="none" />
              );
            })}
            {drafted.grainlines?.map((g, i) => (
              <line
                key={`g-${i}`}
                x1={g.from.x}
                y1={g.from.y}
                x2={g.to.x}
                y2={g.to.y}
                stroke="#0284c7"
                strokeWidth={sw * 0.55}
              />
            ))}
          </svg>
        </div>
      )}

      {/* Active Tags */}
      {activeTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-slate-500">تغییرات فعال:</span>
          {activeTags.map((tag) => (
            <span
              key={tag}
              className="px-2.5 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-200 text-[11px] font-bold"
            >
              {tag}
            </span>
          ))}
        </div>
      )}

      {/* Quick Visual Modeling Controls */}
      <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
        {baseBlock === 'BODICE' && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                انتخاب سریع مدل یقه و برش
              </span>
              <button
                type="button"
                onClick={() =>
                  onChangeModifications({
                    ...modifications,
                    princessSeam: !modifications.princessSeam,
                  })
                }
                className={`px-3 py-1 rounded-xl border text-[11px] font-bold transition-all ${
                  modifications.princessSeam
                    ? 'border-teal-600 bg-teal-600 text-white shadow-sm'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-teal-400'
                }`}
              >
                {modifications.princessSeam ? '✓ برش پرنسسی ۴ تکه فعال' : '+ برش پرنسسی ۴ تکه'}
              </button>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {(
                [
                  { id: 'STANDARD', label: 'پایه' },
                  { id: 'V_NECK', label: 'یقه هفت' },
                  { id: 'SCOOP', label: 'گرد باز' },
                  { id: 'BOAT', label: 'قایقی' },
                  { id: 'SQUARE', label: 'چهارگوش' },
                ] as Array<{ id: NecklineStyle; label: string }>
              ).map((opt) => {
                const active = (modifications.necklineStyle || 'STANDARD') === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      onChangeModifications({
                        ...modifications,
                        necklineStyle: opt.id,
                      })
                    }
                    className={`p-1.5 rounded-xl border text-center transition-all ${
                      active
                        ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-200 font-bold ring-1 ring-teal-500/30'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-teal-400'
                    }`}
                  >
                    <NecklineThumbnail style={opt.id} active={active} />
                    <span className="text-[10px] block mt-0.5">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(baseBlock === 'SKIRT' || baseBlock === 'BODICE') && (
            <div className="flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2">
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                اوزمان پایین:
              </span>
              <div className="flex gap-1">
                {[0, 4, 8].map((val) => {
                  const active = (modifications.hemFlareCm || 0) === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() =>
                        onChangeModifications({ ...modifications, hemFlareCm: val })
                      }
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${
                        active
                          ? 'border-teal-600 bg-teal-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {val === 0 ? 'ساده' : `+${toPersianDigits(val)}`}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2">
            <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
              تغییر قد:
            </span>
            <div className="flex gap-1">
              {[-5, 0, 10, 20].map((val) => {
                const active = (modifications.lengthDeltaCm || 0) === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() =>
                      onChangeModifications({ ...modifications, lengthDeltaCm: val })
                    }
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${
                      active
                        ? 'border-teal-600 bg-teal-600 text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {val === 0 ? 'پایه' : `${val > 0 ? '+' : ''}${toPersianDigits(val)}`}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
