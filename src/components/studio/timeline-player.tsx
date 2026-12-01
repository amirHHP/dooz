'use client';

import React, { useEffect, useMemo } from 'react';
import {
  Play,
  Pause,
  ChevronRight,
  ChevronLeft,
  Eye,
  Scissors,
  GraduationCap,
  Grid3X3,
} from 'lucide-react';
import { calculateA4Tiling, computePatternBounds } from '@/lib/drafting';
import { PatternGeometry } from '@/types/drafting';
import { toPersianDigits } from '@/lib/format';
import { BLOCK_OPTIONS, METHOD_OPTIONS, StudioMode } from './constants';

export interface ConstructionStepItem {
  stepIndex: number;
  titleFa: string;
  instructionFa: string;
  calculatedValues?: Record<string, string | number>;
  elements?: string[];
}

export interface TimelinePlayerProps {
  studioMode: StudioMode;
  onSwitchMode: (mode: StudioMode) => void;
  draftResult: PatternGeometry;
  seamAllowanceCm: number;
  steps: ConstructionStepItem[];
  currentIndex: number;
  setCurrentIndex: (value: number | ((prev: number) => number)) => void;
  isPlaying: boolean;
  setIsPlaying: (value: boolean | ((prev: boolean) => boolean)) => void;
  showAll: boolean;
  setShowAll: (value: boolean | ((prev: boolean) => boolean)) => void;
}

export function StudioTimelinePlayer({
  studioMode,
  onSwitchMode,
  draftResult,
  seamAllowanceCm,
  steps = [],
  currentIndex = 0,
  setCurrentIndex,
  isPlaying = false,
  setIsPlaying,
  showAll = false,
  setShowAll,
}: TimelinePlayerProps) {
  const totalSteps = Math.max(1, steps.length);

  // Auto-play timer in Educational mode (2000ms per step)
  useEffect(() => {
    if (!isPlaying || studioMode !== 'EDUCATIONAL') return;

    const timer = setInterval(() => {
      setCurrentIndex((prev: number) => {
        if (prev < steps.length - 1) {
          return prev + 1;
        }
        setIsPlaying(false);
        return prev;
      });
    }, 2000);

    return () => clearInterval(timer);
  }, [isPlaying, studioMode, steps.length, setCurrentIndex, setIsPlaying]);

  const cutSummary = useMemo(() => {
    const bounds = computePatternBounds(draftResult);
    const tiling = calculateA4Tiling(bounds.width, bounds.height);
    const blockLabel =
      BLOCK_OPTIONS.find((b) => b.id === draftResult?.blockType)?.fullLabel || 'الگوی پایه';
    const methodLabel =
      METHOD_OPTIONS.find((m) => m.id === draftResult?.method)?.label || 'مولر آلمان';

    return {
      blockLabel,
      methodLabel,
      piecesCount: draftResult?.contours?.length || 1,
      dartsCount: draftResult?.darts?.length || 0,
      notchesCount: draftResult?.notches?.length || 0,
      widthCm: (bounds.width / 10).toFixed(1),
      heightCm: (bounds.height / 10).toFixed(1),
      a4Pages: tiling.totalPages,
    };
  }, [draftResult]);

  // Concise Cut Summary Bar in Cut-Ready Mode
  if (studioMode === 'CUT_READY') {
    return (
      <div className="w-full bg-card border rounded-2xl px-4 py-3.5 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-200">
            <Scissors className="h-3.5 w-3.5" />
            <span>آماده برش: {cutSummary.blockLabel} ({cutSummary.methodLabel})</span>
          </span>

          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="bg-muted/70 px-2.5 py-1 rounded-lg font-medium text-foreground">
              {toPersianDigits(cutSummary.piecesCount)} قطعه
            </span>
            <span className="bg-muted/70 px-2.5 py-1 rounded-lg font-medium text-foreground">
              زاپاس:{' '}
              <strong className="text-rose-600 dark:text-rose-400">
                {seamAllowanceCm > 0 ? `${toPersianDigits(seamAllowanceCm)} cm` : 'بدون زاپاس'}
              </strong>
            </span>
            <span className="bg-muted/70 px-2.5 py-1 rounded-lg font-medium text-foreground">
              {toPersianDigits(cutSummary.dartsCount)} پنس · {toPersianDigits(cutSummary.notchesCount)} چرت
            </span>
            <span className="inline-flex items-center gap-1 bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-200 px-2.5 py-1 rounded-lg font-bold">
              <Grid3X3 className="h-3.5 w-3.5" />
              <span>{toPersianDigits(cutSummary.a4Pages)} صفحه A4</span>
            </span>
            <span className="font-mono text-[11px]" dir="ltr">
              {toPersianDigits(cutSummary.widthCm)} × {toPersianDigits(cutSummary.heightCm)} cm
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSwitchMode('EDUCATIONAL')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border bg-background hover:bg-muted text-xs font-bold text-foreground transition-colors"
        >
          <GraduationCap className="h-4 w-4 text-primary" />
          <span>آموزش گام‌به‌گام رسم</span>
        </button>
      </div>
    );
  }

  // Sleek Educational Step-by-Step Timeline Player
  const handleNext = () => {
    setShowAll(false);
    if (currentIndex < steps.length - 1) {
      setCurrentIndex((prev: number) => Math.min(steps.length - 1, prev + 1));
    } else {
      setIsPlaying(false);
    }
  };

  const handlePrev = () => {
    setShowAll(false);
    if (currentIndex > 0) {
      setCurrentIndex((prev: number) => Math.max(0, prev - 1));
    }
  };

  const handlePlayToggle = () => {
    if (currentIndex >= steps.length - 1) {
      setCurrentIndex(0);
    }
    setShowAll(false);
    setIsPlaying(!isPlaying);
  };

  const handleToggleShowAll = () => {
    setIsPlaying(false);
    setShowAll(!showAll);
  };

  const safeIndex = steps.length > 0 ? Math.min(currentIndex, steps.length - 1) : 0;
  const activeStep = steps[safeIndex] || steps[0] || {
    stepIndex: 0,
    titleFa: 'مرحله ساخت الگو',
    instructionFa: 'در حال محاسبه نقاط و خطوط مبنای الگو...',
    calculatedValues: {},
    elements: [],
  };

  return (
    <div className="w-full bg-card border rounded-2xl p-4 sm:p-5 shadow-sm space-y-3.5">
      {/* Control Bar + Clickable Step Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handlePrev}
            disabled={safeIndex === 0}
            className="p-2 rounded-xl border bg-background hover:bg-muted disabled:opacity-40 transition-colors text-foreground"
            title="مرحله قبلی"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handlePlayToggle}
            className="p-2 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors shadow-sm"
            title={isPlaying ? 'توقف موقت پخش' : 'پخش خودکار مراحل (۲ ثانیه)'}
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={handleNext}
            disabled={safeIndex >= steps.length - 1}
            className="p-2 rounded-xl border bg-background hover:bg-muted disabled:opacity-40 transition-colors text-foreground"
            title="مرحله بعدی"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleToggleShowAll}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors ${
              showAll
                ? 'bg-primary/10 border-primary text-primary'
                : 'bg-background hover:bg-muted text-muted-foreground'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>{showAll ? 'نمایش مرحله به مرحله' : 'نمایش کامل خطوط'}</span>
          </button>
        </div>

        {/* Clickable Step Number Pills */}
        <div className="flex items-center gap-1.5">
          <div className="hidden sm:flex items-center gap-1">
            {steps.map((s, idx) => {
              const isActive = idx === safeIndex && !showAll;
              const isPast = idx < safeIndex || showAll;
              return (
                <button
                  key={s.stepIndex ?? idx}
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setShowAll(false);
                    setCurrentIndex(idx);
                  }}
                  title={s.titleFa}
                  className={`h-7 min-w-7 px-2 rounded-lg text-xs font-bold transition-all ${
                    isActive
                      ? 'bg-primary text-primary-foreground shadow-sm scale-105'
                      : isPast
                      ? 'bg-primary/15 text-primary hover:bg-primary/25'
                      : 'bg-muted text-muted-foreground hover:bg-muted/80'
                  }`}
                >
                  {toPersianDigits(idx + 1)}
                </button>
              );
            })}
          </div>

          <div className="text-xs font-bold bg-muted px-3 py-1.5 rounded-xl text-foreground flex items-center gap-1">
            <span>مرحله</span>
            <span className="text-primary font-mono">{toPersianDigits(safeIndex + 1)}</span>
            <span>از</span>
            <span className="font-mono">{toPersianDigits(totalSteps)}</span>
          </div>
        </div>
      </div>

      {/* Step Instructional Details */}
      <div className="space-y-2">
        <h4 className="text-sm sm:text-base font-bold text-foreground flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-primary inline-block shrink-0" />
          <span>{activeStep.titleFa}</span>
        </h4>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          {activeStep.instructionFa}
        </p>

        {activeStep.calculatedValues && Object.keys(activeStep.calculatedValues).length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {Object.entries(activeStep.calculatedValues).map(([key, val]) => (
              <span
                key={key}
                className="inline-flex items-center gap-1.5 text-xs bg-muted/60 border rounded-lg px-2.5 py-1 text-foreground"
              >
                <span className="text-muted-foreground">{key}:</span>
                <span className="font-mono font-bold text-primary">
                  {typeof val === 'number' ? toPersianDigits(val) : toPersianDigits(String(val))}
                </span>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
