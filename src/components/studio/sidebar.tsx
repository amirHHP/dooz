'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  BlockType,
  DartTransferTarget,
  DraftingMethod,
  FitPreference,
  NecklineStyle,
  PatternGeometry,
  PatternModifications,
  PostureAdjustments,
  ShoulderSlope,
} from '@/types/drafting';
import { calculateA4Tiling, computePatternBounds, hasActiveModifications } from '@/lib/drafting';
import { MarkerLayoutViewer } from '@/components/marketplace/marker-layout-viewer';
import { toPersianDigits, toLatinDigits } from '@/lib/format';
import {
  FIT_OPTIONS,
  IRANIAN_SIZE_PRESETS,
  IranianSizePreset,
  METHOD_OPTIONS,
  SEAM_ALLOWANCE_OPTIONS,
  SeamAllowanceValue,
  StudioMode,
} from './constants';
import {
  FileDown,
  Layers,
  Printer,
  FileCode,
  Sliders,
  CheckCircle2,
  Download,
  Scissors,
  Ruler,
  UserCheck,
  Grid3X3,
  Loader2,
  SplitSquareHorizontal,
  Wand2,
  RotateCcw,
} from 'lucide-react';

export interface StudioSidebarProps {
  blockType: BlockType;
  studioMode: StudioMode;
  method: DraftingMethod;
  setMethod: (m: DraftingMethod) => void;
  fitPreference: FitPreference;
  setFitPreference: (f: FitPreference) => void;
  seamAllowanceCm: SeamAllowanceValue;
  setSeamAllowanceCm: (sa: SeamAllowanceValue) => void;
  separatePieces: boolean;
  setSeparatePieces: (val: boolean) => void;
  posture: PostureAdjustments;
  setPosture: React.Dispatch<React.SetStateAction<PostureAdjustments>>;
  modifications: PatternModifications;
  setModifications: React.Dispatch<React.SetStateAction<PatternModifications>>;
  measurements: Record<string, number>;
  onMeasurementChange: (key: string, val: number) => void;
  selectedSizePreset: string | null;
  onApplySizePreset: (preset: IranianSizePreset) => void;
  draftResult: PatternGeometry;
  showA4Tiling: boolean;
  onToggleA4Tiling: () => void;
  onExport: (format: 'A4_PDF' | 'A0_PDF' | 'SVG' | 'DXF') => Promise<void>;
  isExporting?: boolean;
}

interface MeasurementFieldConfig {
  key: string;
  label: string;
  min: number;
  max: number;
  fallback: number;
}

function MeasurementSliderInput({
  item,
  value,
  onChange,
}: {
  item: MeasurementFieldConfig;
  value: number;
  onChange: (key: string, val: number) => void;
}) {
  const [inputText, setInputText] = useState<string>(String(value));
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      setInputText(String(value));
    }
  }, [value, isFocused]);

  const handleNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = toLatinDigits(e.target.value);
    setInputText(raw);
    const parsed = parseFloat(raw);
    if (Number.isFinite(parsed) && parsed >= item.min && parsed <= item.max) {
      onChange(item.key, Number(parsed.toFixed(1)));
    }
  };

  const handleBlur = () => {
    setIsFocused(false);
    const parsed = parseFloat(toLatinDigits(inputText));
    if (!Number.isFinite(parsed)) {
      setInputText(String(value));
      return;
    }
    const clamped = Math.min(item.max, Math.max(item.min, Number(parsed.toFixed(1))));
    onChange(item.key, clamped);
    setInputText(String(clamped));
  };

  return (
    <div className="bg-muted/30 border rounded-xl p-2.5 space-y-2">
      <div className="flex items-center justify-between gap-2 text-xs font-semibold">
        <span className="text-foreground">{item.label}</span>
        <div className="flex items-center gap-1 shrink-0">
          <input
            type="number"
            step="0.5"
            min={item.min}
            max={item.max}
            dir="ltr"
            aria-label={item.label}
            value={inputText}
            onFocus={() => setIsFocused(true)}
            onChange={handleNumberChange}
            onBlur={handleBlur}
            className="w-16 h-7 rounded-lg border bg-background px-1.5 text-center font-mono text-xs font-bold text-primary focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
          <span className="text-[10px] font-mono text-muted-foreground">cm</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onChange(item.key, Math.max(item.min, Number((value - 0.5).toFixed(1))))}
          className="h-7 w-7 flex items-center justify-center rounded-lg border bg-background hover:bg-muted font-bold text-xs shrink-0"
          title="کاهش نیم سانتی‌متر"
        >
          -
        </button>
        <input
          type="range"
          min={item.min}
          max={item.max}
          step={0.5}
          value={value}
          onChange={(e) => onChange(item.key, parseFloat(e.target.value))}
          className="flex-1 accent-primary cursor-pointer"
        />
        <button
          type="button"
          onClick={() => onChange(item.key, Math.min(item.max, Number((value + 0.5).toFixed(1))))}
          className="h-7 w-7 flex items-center justify-center rounded-lg border bg-background hover:bg-muted font-bold text-xs shrink-0"
          title="افزایش نیم سانتی‌متر"
        >
          +
        </button>
      </div>
    </div>
  );
}

export function StudioSidebar({
  blockType,
  studioMode,
  method,
  setMethod,
  fitPreference,
  setFitPreference,
  seamAllowanceCm,
  setSeamAllowanceCm,
  separatePieces,
  setSeparatePieces,
  posture,
  setPosture,
  modifications,
  setModifications,
  measurements,
  onMeasurementChange,
  selectedSizePreset,
  onApplySizePreset,
  draftResult,
  showA4Tiling,
  onToggleA4Tiling,
  onExport,
  isExporting = false,
}: StudioSidebarProps) {
  const [activeTab, setActiveTab] = useState<
    'CUT_SETTINGS' | 'MEASUREMENTS' | 'POSTURE' | 'MODELING' | 'EXPORT'
  >('CUT_SETTINGS');
  const [markerBoltWidth, setMarkerBoltWidth] = useState<110 | 150>(150);
  const hasMods = hasActiveModifications(modifications);

  // Relevant measurements depending on block type
  const relevantFields: MeasurementFieldConfig[] = useMemo(() => {
    switch (blockType) {
      case 'SKIRT':
        return [
          { key: 'waist', label: 'دور کمر', min: 45, max: 140, fallback: 70 },
          { key: 'hip', label: 'دور باسن بزرگ', min: 60, max: 170, fallback: 94 },
          { key: 'hipDepth', label: 'بلندی باسن', min: 15, max: 28, fallback: 20 },
          { key: 'skirtLength', label: 'قد دامن دلخواه', min: 30, max: 120, fallback: 65 },
        ];
      case 'BODICE':
        return [
          { key: 'bust', label: 'دور سینه', min: 60, max: 160, fallback: 88 },
          { key: 'waist', label: 'دور کمر', min: 45, max: 140, fallback: 70 },
          { key: 'hip', label: 'دور باسن', min: 60, max: 170, fallback: 94 },
          { key: 'backLength', label: 'قد بالاتنه پشت', min: 30, max: 55, fallback: 41 },
          { key: 'frontLength', label: 'قد بالاتنه جلو', min: 30, max: 60, fallback: 43.5 },
          { key: 'acrossBack', label: 'کارور پشت', min: 25, max: 50, fallback: 34.5 },
          { key: 'acrossFront', label: 'کارور جلو', min: 25, max: 50, fallback: 32 },
          { key: 'neck', label: 'دور طوق گردن', min: 25, max: 55, fallback: 36 },
          { key: 'shoulder', label: 'طول سرشانه', min: 8, max: 20, fallback: 12.5 },
          { key: 'bustHeight', label: 'بلندی سینه', min: 18, max: 40, fallback: 26.5 },
          { key: 'bustSpan', label: 'فاصله سینه', min: 12, max: 30, fallback: 18.5 },
        ];
      case 'SLEEVE':
        return [
          { key: 'sleeveLength', label: 'قد آستین (سرشانه تا مچ)', min: 35, max: 80, fallback: 58 },
          { key: 'armCirc', label: 'دور بازو (برجسته‌ترین قسمت)', min: 18, max: 55, fallback: 27.5 },
          { key: 'wristCirc', label: 'دور مچ دست', min: 12, max: 32, fallback: 16 },
          { key: 'bust', label: 'دور سینه مبنای حلقه', min: 60, max: 160, fallback: 88 },
        ];
      case 'TROUSER':
        return [
          { key: 'waist', label: 'دور کمر', min: 45, max: 140, fallback: 70 },
          { key: 'hip', label: 'دور باسن', min: 60, max: 170, fallback: 94 },
          { key: 'trouserLength', label: 'قد شلوار از پهلو', min: 70, max: 130, fallback: 102 },
          { key: 'crotchDepth', label: 'بلندی فاق', min: 18, max: 38, fallback: 26 },
          { key: 'kneeWidth', label: 'عرض زانو', min: 18, max: 35, fallback: 22 },
          { key: 'hemWidth', label: 'عرض دمپا', min: 16, max: 32, fallback: 20 },
        ];
    }
  }, [blockType]);

  // Live A4 page count & outer bounds via calculateA4Tiling
  const exportMetrics = useMemo(() => {
    const bounds = computePatternBounds(draftResult);
    const tiling = calculateA4Tiling(bounds.width, bounds.height);
    return {
      widthCm: (bounds.width / 10).toFixed(1),
      heightCm: (bounds.height / 10).toFixed(1),
      tiling,
    };
  }, [draftResult]);

  const activePresetObj = IRANIAN_SIZE_PRESETS.find((p) => p.size === selectedSizePreset);
  const isCutReady = studioMode === 'CUT_READY';
  const effectiveSeparate = isCutReady ? true : separatePieces;

  return (
    <aside className="w-full lg:w-[400px] shrink-0 rounded-2xl border bg-card p-4 sm:p-5 shadow-sm space-y-4">
      {/* 5 Focused Tabs */}
      <div className="grid grid-cols-5 gap-1 bg-muted/60 p-1 rounded-xl text-[10px] font-bold text-center">
        <button
          type="button"
          onClick={() => setActiveTab('CUT_SETTINGS')}
          className={`py-2 px-0.5 rounded-lg transition-all flex flex-col items-center justify-center gap-1 ${
            activeTab === 'CUT_SETTINGS'
              ? 'bg-background shadow-sm text-primary'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Scissors className="h-3.5 w-3.5" />
          <span className="leading-tight">متد و برش</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('MEASUREMENTS')}
          className={`py-2 px-0.5 rounded-lg transition-all flex flex-col items-center justify-center gap-1 ${
            activeTab === 'MEASUREMENTS'
              ? 'bg-background shadow-sm text-primary'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Ruler className="h-3.5 w-3.5" />
          <span className="leading-tight">اندازه‌ها</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('MODELING')}
          className={`py-2 px-0.5 rounded-lg transition-all flex flex-col items-center justify-center gap-1 relative ${
            activeTab === 'MODELING'
              ? 'bg-background shadow-sm text-primary'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Wand2 className="h-3.5 w-3.5" />
          <span className="leading-tight">مدلسازی</span>
          {hasMods && (
            <span className="absolute top-1 left-1 w-1.5 h-1.5 rounded-full bg-teal-500" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('POSTURE')}
          className={`py-2 px-0.5 rounded-lg transition-all flex flex-col items-center justify-center gap-1 ${
            activeTab === 'POSTURE'
              ? 'bg-background shadow-sm text-primary'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <UserCheck className="h-3.5 w-3.5" />
          <span className="leading-tight">عیوب اندام</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('EXPORT')}
          className={`py-2 px-0.5 rounded-lg transition-all flex flex-col items-center justify-center gap-1 relative ${
            activeTab === 'EXPORT'
              ? 'bg-background shadow-sm text-primary'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Printer className="h-3.5 w-3.5" />
          <span className="leading-tight">خروجی ۱:۱</span>
        </button>
      </div>

      {/* Tab 1: متد و تنظیمات برش (Method, Fit, Seam Allowance, Separate Pieces) */}
      {activeTab === 'CUT_SETTINGS' && (
        <div className="space-y-4">
          {/* Drafting Method */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-foreground block">
              متد رسم الگو (Drafting Method)
            </label>
            <div className="space-y-1.5">
              {METHOD_OPTIONS.map((m) => (
                <button
                  type="button"
                  key={m.id}
                  onClick={() => setMethod(m.id)}
                  className={`w-full p-2.5 rounded-xl border text-right transition-all flex items-center justify-between ${
                    method === m.id
                      ? 'bg-primary/10 border-primary text-foreground shadow-sm'
                      : 'bg-background hover:bg-muted text-muted-foreground'
                  }`}
                >
                  <div>
                    <span className="text-xs font-bold text-foreground">{m.label}</span>
                    <span className="text-[11px] text-muted-foreground block mt-0.5">{m.desc}</span>
                  </div>
                  {method === m.id && <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />}
                </button>
              ))}
            </div>
          </div>

          {/* Fit Preference */}
          <div className="space-y-2 pt-2 border-t">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Sliders className="h-3.5 w-3.5 text-primary" />
                <span>میزان آزادی و تن‌خور</span>
              </label>
              <span className="text-[11px] font-bold text-primary">
                {FIT_OPTIONS.find((f) => f.id === fitPreference)?.label}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {FIT_OPTIONS.map((f) => {
                const isSelected = fitPreference === f.id;
                return (
                  <button
                    type="button"
                    key={f.id}
                    onClick={() => setFitPreference(f.id)}
                    className={`flex flex-col items-center justify-between p-2 rounded-xl border text-center transition-all ${
                      isSelected
                        ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                        : 'bg-background hover:bg-muted text-foreground'
                    }`}
                    title={f.desc}
                  >
                    <div className="flex items-center gap-1">
                      <span className="text-xs font-black">{f.label}</span>
                      <span className="flex items-center gap-0.5">
                        {[1, 2, 3].map((dot) => (
                          <span
                            key={dot}
                            className={`inline-block h-1.5 w-1.5 rounded-full ${
                              dot <= f.bars
                                ? isSelected
                                  ? 'bg-primary-foreground'
                                  : 'bg-primary'
                                : isSelected
                                ? 'bg-primary-foreground/30'
                                : 'bg-muted-foreground/30'
                            }`}
                          />
                        ))}
                      </span>
                    </div>
                    <span
                      className={`text-[10px] mt-1 font-mono ${
                        isSelected ? 'text-primary-foreground/90' : 'text-muted-foreground'
                      }`}
                    >
                      {f.easeCm}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Seam Allowance Selector */}
          <div className="space-y-2 pt-2 border-t">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-foreground">
                زاپاس دوخت (حق درز)
              </label>
              <span className="text-[11px] font-mono font-bold text-rose-600 dark:text-rose-400">
                {seamAllowanceCm > 0 ? `${toPersianDigits(seamAllowanceCm)} cm` : 'بدون زاپاس'}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {SEAM_ALLOWANCE_OPTIONS.map((sa) => {
                const isSelected = seamAllowanceCm === sa.value;
                return (
                  <button
                    type="button"
                    key={sa.value}
                    onClick={() => setSeamAllowanceCm(sa.value)}
                    className={`py-2 px-1.5 rounded-xl border text-center transition-all ${
                      isSelected
                        ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                        : 'bg-background hover:bg-muted text-foreground'
                    }`}
                  >
                    <span className="block text-[11px] font-bold">{sa.shortLabel}</span>
                    <span
                      className={`block text-[9px] mt-0.5 ${
                        isSelected ? 'text-rose-100' : 'text-muted-foreground'
                      }`}
                    >
                      {sa.value === 0 ? 'خالص' : 'زاپاس'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Separate Pieces Toggle */}
          <div className="pt-2 border-t">
            <button
              type="button"
              onClick={() => {
                if (!isCutReady) {
                  setSeparatePieces(!separatePieces);
                }
              }}
              aria-pressed={effectiveSeparate}
              className={`w-full flex items-center justify-between p-3 rounded-xl border text-right transition-colors ${
                effectiveSeparate
                  ? 'bg-primary/5 border-primary/40'
                  : 'bg-background hover:bg-muted'
              } ${isCutReady ? 'cursor-default opacity-90' : 'cursor-pointer'}`}
            >
              <div className="flex items-start gap-2.5">
                <SplitSquareHorizontal className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                <div>
                  <span className="text-xs font-bold text-foreground block">
                    جداسازی قطعات الگو (پیش و پشت)
                  </span>
                  <span className="text-[11px] text-muted-foreground block mt-0.5">
                    {isCutReady
                      ? 'در حالت آماده برش قطعات به‌صورت خودکار مجزا می‌شوند'
                      : 'فاصله‌گذاری قطعات برای جلوگیری از تداخل خطوط پهلو'}
                  </span>
                </div>
              </div>
              <span
                className={`inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                  effectiveSeparate ? 'bg-primary justify-end' : 'bg-muted-foreground/30 justify-start'
                }`}
              >
                <span className="h-4 w-4 rounded-full bg-white shadow-sm" />
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Tab 2: اندازه‌ها (Iranian Size Presets + Direct Numeric Inputs + Sliders) */}
      {activeTab === 'MEASUREMENTS' && (
        <div className="space-y-3">
          {/* 1-Click Iranian Standard Size Presets */}
          <div className="bg-primary/5 border border-primary/20 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-foreground">سایز استاندارد ایرانی (۱-کلیک)</span>
              {activePresetObj ? (
                <span className="text-[10px] font-bold text-primary">
                  سایز {activePresetObj.labelFa}
                </span>
              ) : (
                <span className="text-[10px] text-muted-foreground">اندازه سفارشی</span>
              )}
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {IRANIAN_SIZE_PRESETS.map((preset) => {
                const isSelected = selectedSizePreset === preset.size;
                return (
                  <button
                    key={preset.size}
                    type="button"
                    onClick={() => onApplySizePreset(preset)}
                    title={preset.summaryFa}
                    className={`py-1.5 rounded-lg border text-xs font-bold transition-all ${
                      isSelected
                        ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                        : 'bg-background hover:bg-muted text-foreground'
                    }`}
                  >
                    {preset.labelFa}
                  </button>
                );
              })}
            </div>
            {activePresetObj && (
              <p className="text-[10px] text-muted-foreground text-center">
                {activePresetObj.summaryFa} (سانتی‌متر)
              </p>
            )}
          </div>

          <div className="flex items-center justify-between border-b pb-1.5">
            <span className="text-xs font-bold text-foreground">اندازه‌های فعال الگو (cm)</span>
            <span className="text-[11px] text-muted-foreground">تایپ مستقیم یا اسلایدر</span>
          </div>

          <div className="space-y-2 max-h-[380px] overflow-y-auto pl-1">
            {relevantFields.map((item) => {
              const val = measurements[item.key] ?? item.fallback;
              return (
                <MeasurementSliderInput
                  key={item.key}
                  item={item}
                  value={val}
                  onChange={onMeasurementChange}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Tab: مدلسازی روی بلوک پایه */}
      {activeTab === 'MODELING' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b pb-2">
            <div>
              <span className="text-xs font-bold text-foreground block">ابزارهای مدلسازی پایه</span>
              <span className="text-[10px] text-muted-foreground">
                اعمال زنده روی کادر، زاپاس و چیدمان طاقه
              </span>
            </div>
            {hasMods && (
              <button
                type="button"
                onClick={() => setModifications({})}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-[10px] font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100"
              >
                <RotateCcw className="h-3 w-3" />
                <span>بازگشت به پایه</span>
              </button>
            )}
          </div>

          {blockType === 'BODICE' && (
            <>
              {/* Princess Seam Toggle */}
              <div className="rounded-xl border border-teal-200 dark:border-teal-900/60 bg-teal-50/50 dark:bg-teal-950/20 p-3 flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-black text-foreground block">
                    برش پرنسسی (۴ تکه مستقل)
                  </span>
                  <span className="text-[10px] text-muted-foreground block mt-0.5">
                    جداسازی وسط پشت، پهلو پشت، پهلو پیش و وسط پیش با چرت موازنه
                  </span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={Boolean(modifications.princessSeam)}
                    onChange={(e) =>
                      setModifications((prev) => ({
                        ...prev,
                        princessSeam: e.target.checked,
                      }))
                    }
                    className="sr-only peer"
                  />
                  <div className="w-10 h-5 bg-slate-300 dark:bg-slate-700 rounded-full peer peer-checked:bg-teal-600 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-5" />
                </label>
              </div>

              {/* Neckline Style Selector */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-foreground block">تغییر مدل یقه</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'STANDARD', label: 'یقه پایه' },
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
                          setModifications((prev) => ({
                            ...prev,
                            necklineStyle: opt.id,
                          }))
                        }
                        className={`py-2 px-1 rounded-xl border text-[11px] font-bold transition-all ${
                          active
                            ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                            : 'bg-background hover:bg-muted text-foreground'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {/* Neckline Depth & Width */}
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <div className="bg-muted/30 border rounded-xl p-2 space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-bold">
                      <span>افزایش عمق یقه</span>
                      <span className="font-mono text-primary">
                        +{toPersianDigits(modifications.necklineDepthCm || 0)} cm
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={14}
                      step={0.5}
                      value={modifications.necklineDepthCm || 0}
                      onChange={(e) =>
                        setModifications((prev) => ({
                          ...prev,
                          necklineDepthCm: parseFloat(e.target.value),
                        }))
                      }
                      className="w-full accent-primary cursor-pointer"
                    />
                  </div>
                  <div className="bg-muted/30 border rounded-xl p-2 space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-bold">
                      <span>گشادی سرشانه</span>
                      <span className="font-mono text-primary">
                        +{toPersianDigits(modifications.necklineWidthCm || 0)} cm
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={6}
                      step={0.5}
                      value={modifications.necklineWidthCm || 0}
                      onChange={(e) =>
                        setModifications((prev) => ({
                          ...prev,
                          necklineWidthCm: parseFloat(e.target.value),
                        }))
                      }
                      className="w-full accent-primary cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* Bust Dart Transfer */}
              <div className="space-y-2 pt-2 border-t">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-foreground">جابه‌جایی پنس سینه</label>
                  {modifications.princessSeam && (
                    <span className="text-[10px] text-teal-600 font-bold">
                      در برش پرنسسی ادغام شد
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'SHOULDER', label: 'سرشانه (پایه)' },
                      { id: 'SIDE_SEAM', label: 'فرانسوی پهلو' },
                      { id: 'ARMHOLE', label: 'حلقه آستین' },
                      { id: 'WAIST_ONLY', label: 'انتقال به کمر' },
                    ] as Array<{ id: DartTransferTarget; label: string }>
                  ).map((opt) => {
                    const active = (modifications.dartTransfer || 'SHOULDER') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={Boolean(modifications.princessSeam)}
                        onClick={() =>
                          setModifications((prev) => ({
                            ...prev,
                            dartTransfer: opt.id,
                          }))
                        }
                        className={`py-2 px-2 rounded-xl border text-[11px] font-bold transition-all disabled:opacity-45 ${
                          active && !modifications.princessSeam
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                            : 'bg-background hover:bg-muted text-foreground'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* Hem Flare (Skirt & Bodice) */}
          {(blockType === 'SKIRT' || blockType === 'BODICE') && (
            <div className="bg-muted/30 border rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>اوزمان و فون کردن لبه پایین</span>
                <span className="font-mono text-primary">
                  +{toPersianDigits(modifications.hemFlareCm || 0)} cm هر پهلو
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={15}
                step={0.5}
                value={modifications.hemFlareCm || 0}
                onChange={(e) =>
                  setModifications((prev) => ({
                    ...prev,
                    hemFlareCm: parseFloat(e.target.value),
                  }))
                }
                className="w-full accent-primary cursor-pointer"
              />
              <p className="text-[10px] text-muted-foreground">
                با افزایش اوزمان، دور پایین الگو ۴ برابر این مقدار گشادتر می‌شود و بالازدگی درز پهلو خودکار لحاظ می‌گردد.
              </p>
            </div>
          )}

          {/* Hem Length Delta (All Blocks) */}
          <div className="bg-muted/30 border rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span>تغییر قد الگو</span>
              <span className="font-mono text-primary" dir="ltr">
                {(modifications.lengthDeltaCm || 0) > 0 ? '+' : ''}
                {toPersianDigits(modifications.lengthDeltaCm || 0)} cm
              </span>
            </div>
            <input
              type="range"
              min={-15}
              max={30}
              step={1}
              value={modifications.lengthDeltaCm || 0}
              onChange={(e) =>
                setModifications((prev) => ({
                  ...prev,
                  lengthDeltaCm: parseFloat(e.target.value),
                }))
              }
              className="w-full accent-primary cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-muted-foreground">
              <span>کوتاه‌تر (-۱۵ سم)</span>
              <span>بلندتر (+۳۰ سم)</span>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: عیوب اندام */}
      {activeTab === 'POSTURE' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b pb-2">
            <span className="text-xs font-bold text-foreground">تعدیل عیوب اندامی</span>
            <span className="text-[11px] text-muted-foreground">اعمال آنی در هندسه الگو</span>
          </div>

          <div className="space-y-2">
            <label className="flex items-center justify-between p-3 rounded-xl border bg-background hover:bg-muted cursor-pointer text-xs font-bold">
              <span>شکم برجسته (اصلاح خط وسط جلو)</span>
              <input
                type="checkbox"
                checked={!!posture.prominentAbdomen}
                onChange={(e) =>
                  setPosture((prev) => ({ ...prev, prominentAbdomen: e.target.checked }))
                }
                className="h-4 w-4 rounded accent-primary"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-xl border bg-background hover:bg-muted cursor-pointer text-xs font-bold">
              <span>گودی کمر (اصلاح کمر پشت و ساسون)</span>
              <input
                type="checkbox"
                checked={!!posture.swayback}
                onChange={(e) => setPosture((prev) => ({ ...prev, swayback: e.target.checked }))}
                className="h-4 w-4 rounded accent-primary"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-xl border bg-background hover:bg-muted cursor-pointer text-xs font-bold">
              <span>باسن برجسته (افزایش قوس پهلو پشت)</span>
              <input
                type="checkbox"
                checked={!!posture.prominentHip}
                onChange={(e) =>
                  setPosture((prev) => ({ ...prev, prominentHip: e.target.checked }))
                }
                className="h-4 w-4 rounded accent-primary"
              />
            </label>
          </div>

          <div className="space-y-2 pt-2 border-t">
            <label className="text-xs font-bold text-foreground block">شیب سرشانه</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'NORMAL', label: 'طبیعی' },
                { id: 'SLOPING', label: 'افتاده' },
                { id: 'SQUARE', label: 'صاف / مستطیلی' },
              ].map((opt) => (
                <button
                  type="button"
                  key={opt.id}
                  onClick={() =>
                    setPosture((prev) => ({ ...prev, shoulderSlope: opt.id as ShoulderSlope }))
                  }
                  className={`py-2 text-center rounded-xl border text-xs font-bold transition-all ${
                    (posture.shoulderSlope || 'NORMAL') === opt.id
                      ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                      : 'bg-background hover:bg-muted text-foreground'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: خروجی ۱:۱ */}
      {activeTab === 'EXPORT' && (
        <div className="space-y-3">
          {/* Live A4 Tiling Preview Summary */}
          <div className="rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/30 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-sky-950 dark:text-sky-100 flex items-center gap-1.5">
                <Grid3X3 className="h-4 w-4 text-sky-600" />
                <span>تعداد صفحات چاپی A4</span>
              </span>
              <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-sky-600 text-white">
                {toPersianDigits(exportMetrics.tiling.totalPages)} صفحه
              </span>
            </div>

            <div className="flex items-center justify-between text-[11px] text-sky-800 dark:text-sky-200">
              <span>
                چیدمان:{' '}
                <strong className="font-mono">
                  {toPersianDigits(exportMetrics.tiling.cols)} ×{' '}
                  {toPersianDigits(exportMetrics.tiling.rows)}
                </strong>{' '}
                (ستون × ردیف)
              </span>
              <span className="font-mono" dir="ltr">
                {toPersianDigits(exportMetrics.widthCm)} × {toPersianDigits(exportMetrics.heightCm)} cm
              </span>
            </div>

            <button
              type="button"
              onClick={onToggleA4Tiling}
              className={`w-full py-1.5 px-2.5 rounded-lg text-[11px] font-bold border transition-colors flex items-center justify-center gap-1.5 ${
                showA4Tiling
                  ? 'bg-sky-600 text-white border-sky-600'
                  : 'bg-background hover:bg-muted text-sky-700 dark:text-sky-300 border-sky-300 dark:border-sky-700'
              }`}
            >
              <Grid3X3 className="h-3.5 w-3.5" />
              <span>{showA4Tiling ? 'مخفی‌سازی پیش‌نمایش صفحات A4 روی بوم' : 'نمایش خط‌کش صفحات A4 روی بوم'}</span>
            </button>
          </div>

          <div className="flex items-center justify-between border-b pb-1.5">
            <span className="text-xs font-bold text-foreground">دریافت فایل‌های مقیاس ۱:۱</span>
            <span className="text-[11px] text-muted-foreground">
              {seamAllowanceCm > 0
                ? `با زاپاس ${toPersianDigits(seamAllowanceCm)} cm`
                : 'بدون زاپاس'}
            </span>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              disabled={isExporting}
              onClick={() => onExport('A4_PDF')}
              className="w-full flex items-center justify-between p-3 rounded-xl border bg-background hover:bg-muted disabled:opacity-60 text-right transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <Printer className="h-4 w-4 text-primary shrink-0" />
                <div>
                  <span className="text-xs font-bold text-foreground flex items-center gap-2">
                    <span>چاپ خانگی A4 ({toPersianDigits(exportMetrics.tiling.totalPages)} صفحه)</span>
                  </span>
                  <span className="text-[11px] text-muted-foreground block">
                    شامل علائم تراز برگه و مربع کالیبراسیون ۵×۵ cm
                  </span>
                </div>
              </div>
              {isExporting ? (
                <Loader2 className="h-4 w-4 animate-spin text-primary shrink-0" />
              ) : (
                <Download className="h-4 w-4 text-muted-foreground shrink-0" />
              )}
            </button>

            <button
              type="button"
              disabled={isExporting}
              onClick={() => onExport('A0_PDF')}
              className="w-full flex items-center justify-between p-3 rounded-xl border bg-background hover:bg-muted disabled:opacity-60 text-right transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <FileDown className="h-4 w-4 text-primary shrink-0" />
                <div>
                  <span className="text-xs font-bold text-foreground block">پلاتر یکپارچه A0</span>
                  <span className="text-[11px] text-muted-foreground block">
                    رول چاپ صنعتی بدون نیاز به چسباندن برگه‌ها
                  </span>
                </div>
              </div>
              <Download className="h-4 w-4 text-muted-foreground shrink-0" />
            </button>

            <button
              type="button"
              disabled={isExporting}
              onClick={() => onExport('SVG')}
              className="w-full flex items-center justify-between p-3 rounded-xl border bg-background hover:bg-muted disabled:opacity-60 text-right transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <FileCode className="h-4 w-4 text-primary shrink-0" />
                <div>
                  <span className="text-xs font-bold text-foreground block">وکتور لایه‌بندی شده SVG</span>
                  <span className="text-[11px] text-muted-foreground block">
                    قابل ویرایش در ایلاستریتور، کورل و اینک‌اسکیپ
                  </span>
                </div>
              </div>
              <Download className="h-4 w-4 text-muted-foreground shrink-0" />
            </button>

            <button
              type="button"
              disabled={isExporting}
              onClick={() => onExport('DXF')}
              className="w-full flex items-center justify-between p-3 rounded-xl border bg-background hover:bg-muted disabled:opacity-60 text-right transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <Layers className="h-4 w-4 text-primary shrink-0" />
                <div>
                  <span className="text-xs font-bold text-foreground block">فایل صنعتی ASTM / AAMA-DXF</span>
                  <span className="text-[11px] text-muted-foreground block">
                    سازگار با دستگاه‌های برش خودکار و Gerber / Lectra
                  </span>
                </div>
              </div>
              <Download className="h-4 w-4 text-muted-foreground shrink-0" />
            </button>
          </div>

          {/* Live 2D Marker Nesting Preview */}
          <div className="pt-2 border-t">
            <MarkerLayoutViewer
              draftResult={draftResult}
              boltWidthCm={markerBoltWidth}
              onBoltWidthChange={setMarkerBoltWidth}
              compact
            />
          </div>
        </div>
      )}
    </aside>
  );
}
