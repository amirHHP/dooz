'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  BlockType,
  ComponentAddonType,
  DartTransferTarget,
  DraftingMethod,
  FitPreference,
  NecklineStyle,
  PatternGeometry,
  PatternModifications,
  PostureAdjustments,
  ShoulderSlope,
} from '@/types/drafting';
import {
  calculateA4Tiling,
  computePatternBounds,
  computeSeamChecks,
  COMPONENT_ADDON_CATALOG,
  hasActiveModifications,
} from '@/lib/drafting';
import { MarkerLayoutViewer } from '@/components/marketplace/marker-layout-viewer';
import {
  DartThumbnail,
  NecklineThumbnail,
  PrincessSeamIcon,
} from '@/components/studio/modeling-visuals';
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
  Ruler,
  Grid3X3,
  Loader2,
  SplitSquareHorizontal,
  Wand2,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Projector,
  Store,
  AlertTriangle,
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
  multiSizeDrafts?: Array<{
    size: string;
    draftResult: {
      blockType?: string;
      contours?: string[];
      seamAllowanceContours?: string[];
      pieceLabels?: string[];
    };
  }>;
  showA4Tiling: boolean;
  onToggleA4Tiling: () => void;
  onOpenProjector: () => void;
  publishHref: string;
  onPublishClick?: () => void;
  onExport: (format: 'A4_PDF' | 'A0_PDF' | 'SVG' | 'DXF') => Promise<void>;
  isExporting?: boolean;
  isFullscreen?: boolean;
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
    if (!isFocused) setInputText(String(value));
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
    <div className="bg-muted/30 border rounded-xl p-2 space-y-1.5">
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
            className="w-14 h-6 rounded-lg border bg-background px-1 text-center font-mono text-[11px] font-bold text-primary focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
          <span className="text-[10px] font-mono text-muted-foreground">cm</span>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onChange(item.key, Math.max(item.min, Number((value - 0.5).toFixed(1))))}
          className="h-6 w-6 flex items-center justify-center rounded-lg border bg-background hover:bg-muted font-bold text-xs shrink-0"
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
          className="h-6 w-6 flex items-center justify-center rounded-lg border bg-background hover:bg-muted font-bold text-xs shrink-0"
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
  multiSizeDrafts,
  showA4Tiling,
  onToggleA4Tiling,
  onOpenProjector,
  publishHref,
  onPublishClick,
  onExport,
  isExporting = false,
  isFullscreen = false,
}: StudioSidebarProps) {
  // Streamlined 3-Step Visual Workflow Tabs
  const [activeTab, setActiveTab] = useState<'SETUP' | 'SHAPE' | 'OUTPUT'>('SETUP');
  const [showAdvancedFit, setShowAdvancedFit] = useState(false);
  const [markerBoltWidth, setMarkerBoltWidth] = useState<110 | 150>(150);

  const hasMods = hasActiveModifications(modifications);
  const activePostureCount =
    (posture.prominentAbdomen ? 1 : 0) +
    (posture.swayback ? 1 : 0) +
    (posture.prominentHip ? 1 : 0) +
    (posture.shoulderSlope && posture.shoulderSlope !== 'NORMAL' ? 1 : 0);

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
          { key: 'sleeveLength', label: 'قد آستین', min: 35, max: 80, fallback: 58 },
          { key: 'armCirc', label: 'دور بازو', min: 18, max: 55, fallback: 27.5 },
          { key: 'wristCirc', label: 'دور مچ', min: 12, max: 32, fallback: 16 },
          { key: 'bust', label: 'دور سینه مبنای حلقه', min: 60, max: 160, fallback: 88 },
        ];
      case 'TROUSER':
        return [
          { key: 'waist', label: 'دور کمر', min: 45, max: 140, fallback: 70 },
          { key: 'hip', label: 'دور باسن', min: 60, max: 170, fallback: 94 },
          { key: 'trouserLength', label: 'قد شلوار', min: 70, max: 130, fallback: 102 },
          { key: 'crotchDepth', label: 'بلندی فاق', min: 18, max: 38, fallback: 26 },
          { key: 'kneeWidth', label: 'عرض زانو', min: 18, max: 35, fallback: 22 },
          { key: 'hemWidth', label: 'عرض دمپا', min: 16, max: 32, fallback: 20 },
        ];
    }
  }, [blockType]);

  const exportMetrics = useMemo(() => {
    const bounds = computePatternBounds(draftResult);
    const tiling = calculateA4Tiling(bounds.width, bounds.height);
    return {
      widthCm: (bounds.width / 10).toFixed(1),
      heightCm: (bounds.height / 10).toFixed(1),
      tiling,
    };
  }, [draftResult]);

  const seamChecks = useMemo(
    () => computeSeamChecks(draftResult, measurements),
    [draftResult, measurements]
  );

  const activePresetObj = IRANIAN_SIZE_PRESETS.find((p) => p.size === selectedSizePreset);
  const isCutReady = studioMode === 'CUT_READY';
  const effectiveSeparate = isCutReady ? true : separatePieces;

  return (
    <aside
      className={
        isFullscreen
          ? 'w-[340px] xl:w-[370px] h-full overflow-y-auto shrink-0 border-r bg-card p-3.5 space-y-4'
          : 'w-full lg:w-[390px] shrink-0 rounded-2xl border bg-card p-3.5 sm:p-4 shadow-sm space-y-4'
      }
    >
      {/* 3 Simple Guided Step Tabs */}
      <div className="grid grid-cols-3 gap-1 bg-muted/60 p-1 rounded-xl text-[11px] font-bold text-center">
        <button
          type="button"
          onClick={() => setActiveTab('SETUP')}
          className={`py-2 px-1 rounded-lg transition-all flex flex-col items-center justify-center gap-1 ${
            activeTab === 'SETUP'
              ? 'bg-background shadow-sm text-primary'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Ruler className="h-3.5 w-3.5" />
          <span>۱. مدل و سایز</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('SHAPE')}
          className={`py-2 px-1 rounded-lg transition-all flex flex-col items-center justify-center gap-1 relative ${
            activeTab === 'SHAPE'
              ? 'bg-background shadow-sm text-primary'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Wand2 className="h-3.5 w-3.5" />
          <span>۲. ویرایش فرم</span>
          {hasMods && (
            <span className="absolute top-1.5 left-2 w-2 h-2 rounded-full bg-teal-500" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('OUTPUT')}
          className={`py-2 px-1 rounded-lg transition-all flex flex-col items-center justify-center gap-1 ${
            activeTab === 'OUTPUT'
              ? 'bg-background shadow-sm text-primary'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Printer className="h-3.5 w-3.5" />
          <span>۳. چیدمان و خروجی</span>
        </button>
      </div>

      {/* STEP 1: مدل و سایز */}
      {activeTab === 'SETUP' && (
        <div className="space-y-4">
          {/* 1-Click Iranian Size Presets */}
          <div className="bg-primary/5 border border-primary/20 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-foreground">انتخاب سریع سایز ایرانی</span>
              <span className="text-[10px] font-bold text-primary">
                {activePresetObj ? `سایز ${activePresetObj.labelFa}` : 'اندازه سفارشی'}
              </span>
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
                    className={`py-1.5 rounded-lg border text-xs font-extrabold transition-all ${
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

          {/* Fit + Method compact */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Sliders className="h-3.5 w-3.5 text-primary" />
                <span>تن‌خور</span>
              </label>
              <span className="text-[11px] font-bold text-primary">
                {FIT_OPTIONS.find((f) => f.id === fitPreference)?.label}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {FIT_OPTIONS.map((f) => {
                const isSelected = fitPreference === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFitPreference(f.id)}
                    className={`p-2 rounded-xl border text-center transition-all ${
                      isSelected
                        ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                        : 'bg-background hover:bg-muted text-foreground'
                    }`}
                  >
                    <span className="text-xs font-black block">{f.label}</span>
                    <span
                      className={`text-[10px] font-mono ${
                        isSelected ? 'text-primary-foreground/85' : 'text-muted-foreground'
                      }`}
                    >
                      {f.easeCm}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Drafting Method compact pills */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground block">متد الگوسازی</label>
            <div className="grid grid-cols-3 gap-1.5">
              {METHOD_OPTIONS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMethod(m.id)}
                  title={m.desc}
                  className={`py-2 px-1 rounded-xl border text-center text-[11px] font-bold transition-all ${
                    method === m.id
                      ? 'bg-primary/10 border-primary text-primary shadow-sm'
                      : 'bg-background hover:bg-muted text-muted-foreground'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Seam Allowance */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-foreground">زاپاس دوخت (حق درز)</span>
              <span className="font-mono font-bold text-rose-600">
                {seamAllowanceCm > 0 ? `${toPersianDigits(seamAllowanceCm)} cm` : 'بدون زاپاس'}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {SEAM_ALLOWANCE_OPTIONS.map((sa) => (
                <button
                  key={sa.value}
                  type="button"
                  onClick={() => setSeamAllowanceCm(sa.value)}
                  className={`py-1.5 rounded-xl border text-[11px] font-bold transition-all ${
                    seamAllowanceCm === sa.value
                      ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                      : 'bg-background hover:bg-muted text-foreground'
                  }`}
                >
                  {sa.shortLabel}
                </button>
              ))}
            </div>
          </div>

          {/* Fine Measurements */}
          <div className="space-y-2 pt-2 border-t">
            <span className="text-xs font-bold text-foreground block">اندازه‌های دقیق (cm)</span>
            <div className="space-y-1.5 max-h-[250px] overflow-y-auto pl-1">
              {relevantFields.map((item) => (
                <MeasurementSliderInput
                  key={item.key}
                  item={item}
                  value={measurements[item.key] ?? item.fallback}
                  onChange={onMeasurementChange}
                />
              ))}
            </div>
          </div>

          {/* Collapsible Advanced Fit (Posture + Separate Pieces) */}
          <div className="rounded-xl border bg-muted/20 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowAdvancedFit((v) => !v)}
              className="w-full flex items-center justify-between px-3 py-2.5 text-xs font-bold text-foreground hover:bg-muted/40 transition-colors"
            >
              <span>
                اصلاح عیوب اندام و جداسازی قطعات
                {activePostureCount > 0 && (
                  <span className="mr-1.5 px-1.5 py-0.5 rounded-full bg-primary/15 text-primary text-[10px]">
                    {toPersianDigits(activePostureCount)} فعال
                  </span>
                )}
              </span>
              {showAdvancedFit ? (
                <ChevronUp className="h-4 w-4 text-muted-foreground" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              )}
            </button>

            {showAdvancedFit && (
              <div className="p-3 pt-1 space-y-2 border-t">
                <button
                  type="button"
                  disabled={isCutReady}
                  onClick={() => setSeparatePieces(!effectiveSeparate)}
                  className="w-full flex items-center justify-between p-2 rounded-lg border bg-background text-xs font-bold disabled:opacity-75"
                >
                  <span className="flex items-center gap-1.5">
                    <SplitSquareHorizontal className="h-3.5 w-3.5 text-primary" />
                    <span>جداسازی قطعات پیش و پشت</span>
                  </span>
                  <span
                    className={`inline-flex h-4 w-8 items-center rounded-full p-0.5 transition-colors ${
                      effectiveSeparate ? 'bg-primary justify-end' : 'bg-muted-foreground/30 justify-start'
                    }`}
                  >
                    <span className="h-3 w-3 rounded-full bg-white" />
                  </span>
                </button>

                <label className="flex items-center justify-between p-2 rounded-lg border bg-background text-xs cursor-pointer">
                  <span>شکم برجسته</span>
                  <input
                    type="checkbox"
                    checked={Boolean(posture.prominentAbdomen)}
                    onChange={(e) =>
                      setPosture((prev) => ({ ...prev, prominentAbdomen: e.target.checked }))
                    }
                    className="h-4 w-4 accent-primary"
                  />
                </label>

                <label className="flex items-center justify-between p-2 rounded-lg border bg-background text-xs cursor-pointer">
                  <span>گودی کمر</span>
                  <input
                    type="checkbox"
                    checked={Boolean(posture.swayback)}
                    onChange={(e) => setPosture((prev) => ({ ...prev, swayback: e.target.checked }))}
                    className="h-4 w-4 accent-primary"
                  />
                </label>

                <label className="flex items-center justify-between p-2 rounded-lg border bg-background text-xs cursor-pointer">
                  <span>باسن برجسته</span>
                  <input
                    type="checkbox"
                    checked={Boolean(posture.prominentHip)}
                    onChange={(e) =>
                      setPosture((prev) => ({ ...prev, prominentHip: e.target.checked }))
                    }
                    className="h-4 w-4 accent-primary"
                  />
                </label>

                <div className="grid grid-cols-3 gap-1 pt-1">
                  {[
                    { id: 'NORMAL', label: 'شانه طبیعی' },
                    { id: 'SLOPING', label: 'شانه افتاده' },
                    { id: 'SQUARE', label: 'شانه صاف' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setPosture((prev) => ({ ...prev, shoulderSlope: opt.id as ShoulderSlope }))
                      }
                      className={`py-1.5 rounded-lg border text-[10px] font-bold ${
                        (posture.shoulderSlope || 'NORMAL') === opt.id
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-background text-foreground'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* STEP 2: ویرایش فرم (Visual SVG Cards) */}
      {activeTab === 'SHAPE' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b pb-2">
            <div>
              <span className="text-xs font-black text-foreground block">ویرایش فرم و مدل لباس</span>
              <span className="text-[10px] text-muted-foreground">
                با یک کلیک مدل را تغییر دهید و روی بوم زنده ببینید
              </span>
            </div>
            {hasMods && (
              <button
                type="button"
                onClick={() => setModifications({})}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-[10px] font-bold text-rose-700 dark:text-rose-300"
              >
                <RotateCcw className="h-3 w-3" />
                <span>بازگشت به پایه</span>
              </button>
            )}
          </div>

          {blockType === 'BODICE' && (
            <>
              {/* Princess Seam Visual Toggle Card */}
              <button
                type="button"
                onClick={() =>
                  setModifications((prev) => ({
                    ...prev,
                    princessSeam: !prev.princessSeam,
                  }))
                }
                className={`w-full p-3 rounded-2xl border flex items-center justify-between gap-3 text-right transition-all ${
                  modifications.princessSeam
                    ? 'border-teal-600 bg-teal-600 text-white shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 bg-background hover:border-teal-400 text-foreground'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <PrincessSeamIcon active={Boolean(modifications.princessSeam)} />
                  <div>
                    <span className="text-xs font-black block">برش پرنسسی (۴ تکه مستقل)</span>
                    <span
                      className={`text-[10px] block mt-0.5 ${
                        modifications.princessSeam ? 'text-teal-50' : 'text-muted-foreground'
                      }`}
                    >
                      تقسیم وسط و پهلو با چرت موازنه
                    </span>
                  </div>
                </div>
                <span className="text-xs font-black">
                  {modifications.princessSeam ? '✓ فعال' : 'خاموش'}
                </span>
              </button>

              {/* Neckline Visual Thumbnail Grid */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-foreground block">مدل یقه</label>
                <div className="grid grid-cols-3 gap-2">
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
                        className={`p-2 rounded-xl border text-center transition-all ${
                          active
                            ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                            : 'bg-background hover:bg-muted text-foreground'
                        }`}
                      >
                        <NecklineThumbnail style={opt.id} active={active} />
                        <span className="text-[11px] font-bold block mt-1">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Fine depth & width sliders */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="bg-muted/30 border rounded-xl p-2 space-y-1">
                    <div className="flex justify-between text-[10px] font-bold">
                      <span>عمق یقه</span>
                      <span className="font-mono text-primary">
                        +{toPersianDigits(modifications.necklineDepthCm || 0)}cm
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
                    <div className="flex justify-between text-[10px] font-bold">
                      <span>گشادی یقه</span>
                      <span className="font-mono text-primary">
                        +{toPersianDigits(modifications.necklineWidthCm || 0)}cm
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

              {/* Bust Dart Transfer Visual Cards */}
              <div className="space-y-2 pt-2 border-t">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-foreground">محل پنس سینه</label>
                  {modifications.princessSeam && (
                    <span className="text-[10px] text-teal-600 font-bold">
                      ادغام‌شده در پرنسسی
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'SHOULDER', label: 'سرشانه' },
                      { id: 'SIDE_SEAM', label: 'پنس پهلو' },
                      { id: 'ARMHOLE', label: 'حلقه آستین' },
                      { id: 'WAIST_ONLY', label: 'پنس کمر' },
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
                        className={`p-2 rounded-xl border flex items-center gap-2 text-right transition-all disabled:opacity-40 ${
                          active && !modifications.princessSeam
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                            : 'bg-background hover:bg-muted text-foreground'
                        }`}
                      >
                        <DartThumbnail target={opt.id} active={active && !modifications.princessSeam} />
                        <span className="text-[11px] font-bold">{opt.label}</span>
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
                <span>اوزمان / فون لبه پایین</span>
                <span className="font-mono text-primary">
                  +{toPersianDigits(modifications.hemFlareCm || 0)} cm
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
              <div className="flex gap-1.5">
                {[0, 4, 8, 12].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setModifications((prev) => ({ ...prev, hemFlareCm: val }))}
                    className={`flex-1 py-1 rounded-lg border text-[10px] font-bold ${
                      (modifications.hemFlareCm || 0) === val
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-background text-muted-foreground'
                    }`}
                  >
                    {val === 0 ? 'ساده' : `+${toPersianDigits(val)}`}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Length Delta (All Blocks) */}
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

          {/* Garment Component Add-ons (Collar, Waistband, Cuff, Pocket) */}
          <div className="space-y-2 pt-2 border-t">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-foreground">قطعه‌سازهای تکمیلی الگو</label>
              <span className="text-[10px] text-muted-foreground">
                همراه با زاپاس و چیدمان طاقه
              </span>
            </div>
            <div className="space-y-1.5">
              {COMPONENT_ADDON_CATALOG.filter((c) => c.suitableBlocks.includes(blockType)).map(
                (addon) => {
                  const selected = (modifications.addons || []).includes(addon.id);
                  return (
                    <button
                      key={addon.id}
                      type="button"
                      onClick={() => {
                        setModifications((prev) => {
                          const cur = prev.addons || [];
                          const next: ComponentAddonType[] = cur.includes(addon.id)
                            ? cur.filter((x) => x !== addon.id)
                            : [...cur, addon.id];
                          return { ...prev, addons: next };
                        });
                      }}
                      className={`w-full p-2.5 rounded-xl border flex items-center justify-between gap-2 text-right transition-all ${
                        selected
                          ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/40 text-teal-900 dark:text-teal-100 ring-1 ring-teal-500/20'
                          : 'border-slate-200 dark:border-slate-800 bg-background hover:bg-muted text-foreground'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="text-xs font-bold block">{addon.labelFa}</span>
                        <span className="text-[10px] text-muted-foreground block truncate">
                          {addon.descFa}
                        </span>
                      </div>
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 ${
                          selected
                            ? 'bg-teal-600 text-white'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {selected ? '✓ افزوده' : '+ افزودن'}
                      </span>
                    </button>
                  );
                }
              )}
            </div>
          </div>
        </div>
      )}

      {/* STEP 3: چیدمان و خروجی (Seam Check, Projector, Export, Marker Nesting, Publish) */}
      {activeTab === 'OUTPUT' && (
        <div className="space-y-3.5">
          {/* Seam Length / Tape Measure Check */}
          {seamChecks.length > 0 && (
            <div className="rounded-xl border bg-muted/25 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-foreground flex items-center gap-1.5">
                  <Ruler className="h-3.5 w-3.5 text-teal-600" />
                  <span>کنترل درزها (متر دیجیتال)</span>
                </span>
                <span className="text-[10px] text-muted-foreground">دقت میلی‌متر</span>
              </div>
              <div className="space-y-1.5">
                {seamChecks.map((sc) => (
                  <div
                    key={sc.id}
                    className="rounded-lg border bg-background px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-foreground block truncate">{sc.labelFa}</span>
                      <span className="text-[10px] text-muted-foreground block truncate">
                        {sc.noteFa}
                      </span>
                    </div>
                    <div className="text-left shrink-0 flex items-center gap-1.5">
                      <span className="font-mono font-black text-foreground" dir="ltr">
                        {toPersianDigits(sc.primaryCm)}cm
                      </span>
                      {sc.status === 'OK' ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                      ) : sc.status === 'EASE' ? (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
                          {sc.deltaMm !== undefined ? `${sc.deltaMm > 0 ? '+' : ''}${sc.deltaMm}mm` : 'خورد'}
                        </span>
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Paperless Projector Mode CTA */}
          <button
            type="button"
            onClick={onOpenProjector}
            className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-700 text-white transition-colors shadow-sm"
          >
            <div className="flex items-center gap-2.5 text-right">
              <Projector className="h-4 w-4 shrink-0 text-teal-300 dark:text-white" />
              <div>
                <span className="text-xs font-black block">حالت ویدئوپروژکتور (برش بدون چاپ)</span>
                <span className="text-[10px] opacity-80 block">
                  کالیبراسیون ۵×۵ و ۱۰×۱۰ روی میز برش
                </span>
              </div>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-white/15">باز کردن</span>
          </button>

          {/* A4 Tiling Preview Summary */}
          <div className="rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/30 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-sky-950 dark:text-sky-100 flex items-center gap-1.5">
                <Grid3X3 className="h-4 w-4 text-sky-600" />
                <span>چاپ خانگی A4</span>
              </span>
              <span className="text-xs font-black px-2 py-0.5 rounded-full bg-sky-600 text-white">
                {toPersianDigits(exportMetrics.tiling.totalPages)} صفحه
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-sky-800 dark:text-sky-200">
              <span>
                {toPersianDigits(exportMetrics.tiling.cols)}×{toPersianDigits(exportMetrics.tiling.rows)} صفحه
              </span>
              <span className="font-mono" dir="ltr">
                {toPersianDigits(exportMetrics.widthCm)} × {toPersianDigits(exportMetrics.heightCm)} cm
              </span>
            </div>
            <button
              type="button"
              onClick={onToggleA4Tiling}
              className={`w-full py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                showA4Tiling
                  ? 'bg-sky-600 text-white border-sky-600'
                  : 'bg-background hover:bg-muted text-sky-700 dark:text-sky-300 border-sky-300 dark:border-sky-700'
              }`}
            >
              {showA4Tiling ? 'مخفی‌سازی شبکه صفحات A4' : 'نمایش شبکه A4 روی بوم'}
            </button>
          </div>

          {/* 4 Export Buttons */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={isExporting}
              onClick={() => onExport('A4_PDF')}
              className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl border bg-background hover:bg-muted disabled:opacity-60 text-xs font-bold"
            >
              {isExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Printer className="h-3.5 w-3.5 text-primary" />}
              <span>PDF خانگی A4</span>
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={() => onExport('A0_PDF')}
              className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl border bg-background hover:bg-muted disabled:opacity-60 text-xs font-bold"
            >
              <FileDown className="h-3.5 w-3.5 text-primary" />
              <span>پلاتر A0</span>
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={() => onExport('SVG')}
              className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl border bg-background hover:bg-muted disabled:opacity-60 text-xs font-bold"
            >
              <FileCode className="h-3.5 w-3.5 text-primary" />
              <span>وکتور SVG</span>
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={() => onExport('DXF')}
              className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl border bg-background hover:bg-muted disabled:opacity-60 text-xs font-bold"
            >
              <Download className="h-3.5 w-3.5 text-primary" />
              <span>صنعتی DXF</span>
            </button>
          </div>

          {/* Publish Full Design to Marketplace */}
          <Link
            href={publishHref}
            onClick={onPublishClick}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-teal-500/40 bg-teal-50 dark:bg-teal-950/35 text-teal-800 dark:text-teal-200 hover:bg-teal-100 text-xs font-black transition-colors"
          >
            <Store className="h-4 w-4 text-teal-600" />
            <span>فروش همین الگو با همه تغییرات در بازار</span>
          </Link>

          {/* Compact Live 2D Marker Nesting */}
          <div className="pt-2 border-t">
            <MarkerLayoutViewer
              draftResult={draftResult}
              multiSizeDrafts={multiSizeDrafts}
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
