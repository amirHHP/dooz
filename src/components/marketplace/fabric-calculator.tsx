'use client';

import React, { useState, useMemo } from 'react';
import { calculateFabricConsumption, FabricPatternType } from '@/types/marketplace';
import { toPersianDigits } from '@/lib/format';
import { AlertCircle, Ruler, CheckCircle2, Info } from 'lucide-react';

export interface FabricRequirementsInput {
  recommendedFabrics?: string[];
  bolt150cmLengthMeters?: number;
  bolt110cmLengthMeters?: number;
  liningLengthMeters?: number;
  interfacingMeters?: number;
  notes?: string;
}

export interface FabricCalculatorProps {
  category?: string;
  fabricRequirements?: FabricRequirementsInput | any;
  bodiceLength?: number;
  skirtLength?: number;
  sleeveLength?: number;
  recommendedFabrics?: string[];
}

function getCategoryDefaultLengths(category?: string): {
  bodiceLength: number;
  skirtLength: number;
  sleeveLength: number;
} {
  switch (category) {
    case 'SKIRTS':
      return { bodiceLength: 0, skirtLength: 70, sleeveLength: 0 };
    case 'TROUSERS':
      return { bodiceLength: 0, skirtLength: 108, sleeveLength: 0 };
    case 'TOPS_BLOUSES':
      return { bodiceLength: 64, skirtLength: 0, sleeveLength: 62 };
    case 'DRESSES':
      return { bodiceLength: 42, skirtLength: 95, sleeveLength: 55 };
    case 'OUTERWEAR':
      return { bodiceLength: 46, skirtLength: 75, sleeveLength: 62 };
    default:
      return { bodiceLength: 42, skirtLength: 65, sleeveLength: 60 };
  }
}

function getCategoryLayoutPieces(category?: string): string[] {
  switch (category) {
    case 'SKIRTS':
      return ['پیش دامن', 'پشت دامن', 'کمری و سجاف'];
    case 'TROUSERS':
      return ['پیش شلوار', 'پشت شلوار', 'کمری و جیب'];
    case 'TOPS_BLOUSES':
      return ['پیش بالاتنه', 'پشت بالاتنه', 'آستین و مچی'];
    case 'DRESSES':
      return ['بالاتنه و دامن پیش', 'بالاتنه و دامن پشت', 'آستین / سجاف'];
    case 'OUTERWEAR':
      return ['پیش مانتو', 'پشت مانتو', 'آستین و یقه'];
    default:
      return ['پیش بالاتنه', 'پشت بالاتنه', 'آستین'];
  }
}

export function FabricCalculator({
  category,
  fabricRequirements,
  bodiceLength,
  skirtLength,
  sleeveLength,
  recommendedFabrics = ['کرپ باربی', 'فاستونی پشمی', 'کتان ترک'],
}: FabricCalculatorProps) {
  const [size, setSize] = useState<number>(40);
  const [fabricWidth, setFabricWidth] = useState<110 | 150>(150);
  const [fabricPattern, setFabricPattern] = useState<FabricPatternType>('SOLID');

  const categoryDefaults = getCategoryDefaultLengths(category);
  const resolvedBodice = bodiceLength ?? categoryDefaults.bodiceLength;
  const resolvedSkirt = skirtLength ?? categoryDefaults.skirtLength;
  const resolvedSleeve = sleeveLength ?? categoryDefaults.sleeveLength;

  const dbFabrics: string[] =
    Array.isArray(fabricRequirements?.recommendedFabrics) &&
    fabricRequirements.recommendedFabrics.length > 0
      ? fabricRequirements.recommendedFabrics
      : recommendedFabrics;

  const calculation = useMemo(() => {
    return calculateFabricConsumption({
      bodiceLength: resolvedBodice,
      skirtLength: resolvedSkirt,
      sleeveLength: resolvedSleeve,
      size,
      fabricWidth,
      fabricPattern,
      allowanceCm: 20,
    });
  }, [resolvedBodice, resolvedSkirt, resolvedSleeve, size, fabricWidth, fabricPattern]);

  const layoutPieces = getCategoryLayoutPieces(category);

  return (
    <div className="rounded-2xl border bg-card p-6 shadow-sm space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-4">
        <div className="flex items-center gap-2.5">
          <Ruler className="h-5 w-5 text-primary" />
          <h3 className="text-lg font-bold text-foreground">محاسبه‌گر هوشمند متراژ پارچه</h3>
        </div>
        <span className="text-xs bg-primary/10 text-primary font-bold px-2.5 py-1 rounded-full">
          دقت الگوسازی صنعتی
        </span>
      </div>

      {/* Control Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Size Selection */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-muted-foreground">سایز لباس</label>
          <select
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
            className="w-full rounded-xl border bg-background px-3 py-2 text-sm font-bold text-foreground focus:ring-2 focus:ring-primary"
          >
            {[36, 38, 40, 42, 44, 46, 48, 50, 52, 54].map((s) => (
              <option key={s} value={s}>
                سایز {toPersianDigits(s)}
              </option>
            ))}
          </select>
        </div>

        {/* Fabric Width Toggle */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-muted-foreground">عرض طاقه پارچه</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setFabricWidth(150)}
              className={`py-2 text-xs font-bold rounded-xl border transition-colors ${
                fabricWidth === 150
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-background hover:bg-muted text-foreground'
              }`}
            >
              عرض ۱۵۰ cm
            </button>
            <button
              type="button"
              onClick={() => setFabricWidth(110)}
              className={`py-2 text-xs font-bold rounded-xl border transition-colors ${
                fabricWidth === 110
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-background hover:bg-muted text-foreground'
              }`}
            >
              عرض ۱۱۰ cm
            </button>
          </div>
        </div>

        {/* Fabric Pattern / Nap Toggle */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-muted-foreground">طرح و خواب پارچه</label>
          <select
            value={fabricPattern}
            onChange={(e) => setFabricPattern(e.target.value as FabricPatternType)}
            className="w-full rounded-xl border bg-background px-3 py-2 text-sm font-bold text-foreground focus:ring-2 focus:ring-primary"
          >
            <option value="SOLID">ساده بدون خواب (ضریب ۱٫۰)</option>
            <option value="VELVET">مخمل / خواب‌دار (+۱۵٪)</option>
            <option value="PLAID">چهارخانه / راه‌راه (+۲۰٪)</option>
          </select>
        </div>
      </div>

      {/* Warning Box for Narrow roll & Large size */}
      {calculation.warning && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 p-4 text-xs text-amber-800 dark:text-amber-200">
          <AlertCircle className="h-5 w-5 shrink-0 text-amber-600" />
          <span>{calculation.warning}</span>
        </div>
      )}

      {/* Results Summary Box */}
      <div className="rounded-2xl bg-muted/40 border p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
        <div>
          <span className="text-xs text-muted-foreground">متراژ پارچه مورد نیاز:</span>
          <p className="text-2xl font-black text-primary mt-1 font-mono">
            {toPersianDigits(calculation.finalMeters)} <span className="text-sm font-normal">متر</span>
          </p>
        </div>
        <div>
          <span className="text-xs text-muted-foreground">نوع چیدمان الگو:</span>
          <p className="text-base font-bold text-foreground mt-1">
            {calculation.layoutType === 'PARALLEL' ? 'چیدمان موازی (کنار هم)' : 'چیدمان متوالی (پشت سر هم)'}
          </p>
        </div>
        <div>
          <span className="text-xs text-muted-foreground">پرت برش تخمینی:</span>
          <p className="text-base font-bold text-foreground mt-1 font-mono">
            {toPersianDigits(calculation.wastagePercentage)}٪
          </p>
        </div>
      </div>

      {/* Category-Matched Layout Schematic SVG */}
      <div className="space-y-2">
        <span className="text-xs font-semibold text-muted-foreground">طرحواره شبیه‌ساز برش روی طاقه:</span>
        <div className="relative h-28 rounded-xl border bg-background p-3 flex items-center justify-center overflow-hidden">
          <svg className="w-full h-full" viewBox="0 0 500 100">
            {/* Fabric Roll Outline */}
            <rect x="10" y="10" width="480" height="80" fill="#F1F5F9" stroke="#94A3B8" strokeWidth="1.5" rx="4" />
            {calculation.layoutType === 'PARALLEL' ? (
              <>
                <rect x="25" y="18" width="140" height="64" fill="#E2E8F0" stroke="#0F172A" strokeWidth="1.5" rx="2" />
                <text x="95" y="55" fontSize="10" fontFamily="Vazirmatn" textAnchor="middle" fill="#0F172A">
                  {layoutPieces[0]}
                </text>

                <rect x="178" y="18" width="140" height="64" fill="#E2E8F0" stroke="#0F172A" strokeWidth="1.5" rx="2" />
                <text x="248" y="55" fontSize="10" fontFamily="Vazirmatn" textAnchor="middle" fill="#0F172A">
                  {layoutPieces[1]}
                </text>

                <rect x="331" y="18" width="135" height="64" fill="#E2E8F0" stroke="#0F172A" strokeWidth="1.5" rx="2" />
                <text x="398" y="55" fontSize="10" fontFamily="Vazirmatn" textAnchor="middle" fill="#0F172A">
                  {layoutPieces[2]}
                </text>
              </>
            ) : (
              <>
                <rect x="20" y="20" width="108" height="60" fill="#E2E8F0" stroke="#0F172A" strokeWidth="1.5" rx="2" />
                <text x="74" y="55" fontSize="9" fontFamily="Vazirmatn" textAnchor="middle" fill="#0F172A">
                  {layoutPieces[0]}
                </text>

                <rect x="136" y="20" width="108" height="60" fill="#E2E8F0" stroke="#0F172A" strokeWidth="1.5" rx="2" />
                <text x="190" y="55" fontSize="9" fontFamily="Vazirmatn" textAnchor="middle" fill="#0F172A">
                  {layoutPieces[1]}
                </text>

                <rect x="252" y="20" width="108" height="60" fill="#E2E8F0" stroke="#0F172A" strokeWidth="1.5" rx="2" />
                <text x="306" y="55" fontSize="9" fontFamily="Vazirmatn" textAnchor="middle" fill="#0F172A">
                  {layoutPieces[2]}
                </text>

                <rect x="368" y="20" width="105" height="60" fill="#E2E8F0" stroke="#0F172A" strokeWidth="1.5" rx="2" />
                <text x="420" y="55" fontSize="9" fontFamily="Vazirmatn" textAnchor="middle" fill="#0F172A">
                  سجاف و زاپاس
                </text>
              </>
            )}
          </svg>
        </div>
      </div>

      {/* Extra DB Requirements (lining, interfacing, notes) */}
      {(fabricRequirements?.liningLengthMeters ||
        fabricRequirements?.interfacingMeters ||
        fabricRequirements?.notes) && (
        <div className="rounded-xl border bg-muted/20 p-3.5 space-y-2 text-xs">
          <div className="flex flex-wrap gap-4">
            {fabricRequirements?.liningLengthMeters && (
              <span className="text-foreground">
                آستر پیشنهادی:{' '}
                <strong className="font-mono text-primary">
                  {toPersianDigits(fabricRequirements.liningLengthMeters)} متر
                </strong>
              </span>
            )}
            {fabricRequirements?.interfacingMeters && (
              <span className="text-foreground">
                لایی چسب:{' '}
                <strong className="font-mono text-primary">
                  {toPersianDigits(fabricRequirements.interfacingMeters)} متر
                </strong>
              </span>
            )}
          </div>
          {fabricRequirements?.notes && (
            <p className="text-muted-foreground flex items-start gap-1.5 leading-relaxed">
              <Info className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
              <span>{fabricRequirements.notes}</span>
            </p>
          )}
        </div>
      )}

      {/* Recommended Fabrics List */}
      <div className="pt-1">
        <span className="text-xs font-semibold text-muted-foreground">پارچه‌های پیشنهادی طراح:</span>
        <div className="flex flex-wrap gap-2 mt-1.5">
          {dbFabrics.map((f) => (
            <span
              key={f}
              className="inline-flex items-center gap-1 text-xs bg-muted border px-2.5 py-1 rounded-lg text-foreground"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              <span>{f}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
