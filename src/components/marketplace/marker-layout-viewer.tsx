'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  computeMarkerNesting,
  extractMultiSizeNestingPieces,
  recomputeManualMarkerStats,
  type MarkerFabricLayout,
  type MarkerFabricPattern,
  type MarkerPackingMode,
  type PlacedMarkerPiece,
} from '@/lib/drafting/nesting';
import { toPersianDigits } from '@/lib/format';
import {
  AlertTriangle,
  RotateCw,
  Layers,
  Ruler,
  ShieldAlert,
  RotateCcw,
  Move,
} from 'lucide-react';

const PIECE_FILLS = [
  { fill: 'rgba(13, 148, 136, 0.16)', stroke: '#0f766e', text: '#115e59' },
  { fill: 'rgba(79, 70, 229, 0.15)', stroke: '#4338ca', text: '#3730a3' },
  { fill: 'rgba(14, 165, 233, 0.16)', stroke: '#0369a1', text: '#0c4a6e' },
  { fill: 'rgba(217, 119, 6, 0.15)', stroke: '#b45309', text: '#78350f' },
  { fill: 'rgba(225, 29, 72, 0.13)', stroke: '#be123c', text: '#881337' },
  { fill: 'rgba(124, 58, 237, 0.14)', stroke: '#6d28d9', text: '#4c1d95' },
];

type MarkerSeriesMode = 'SINGLE' | 'SERIE_36_40' | 'SERIE_38_42';

export interface MarkerLayoutViewerProps {
  draftResult: {
    blockType?: string;
    contours?: string[];
    seamAllowanceContours?: string[];
    pieceLabels?: string[];
  };
  /** Optional multi-size drafts for Gemini Nest Expert production markers */
  multiSizeDrafts?: Array<{
    size: string;
    draftResult: {
      blockType?: string;
      contours?: string[];
      seamAllowanceContours?: string[];
      pieceLabels?: string[];
    };
  }>;
  boltWidthCm: 110 | 150;
  fabricPattern?: MarkerFabricPattern;
  defaultLayout?: MarkerFabricLayout;
  compact?: boolean;
  onBoltWidthChange?: (w: 110 | 150) => void;
}

export function MarkerLayoutViewer({
  draftResult,
  multiSizeDrafts,
  boltWidthCm,
  fabricPattern = 'SOLID',
  defaultLayout = 'FOLDED',
  compact = false,
  onBoltWidthChange,
}: MarkerLayoutViewerProps) {
  const [layoutMode, setLayoutMode] = useState<MarkerFabricLayout>(defaultLayout);
  const [packingMode, setPackingMode] = useState<MarkerPackingMode>('TRUE_SHAPE');
  const [seriesMode, setSeriesMode] = useState<MarkerSeriesMode>('SINGLE');
  const [manualOverrides, setManualOverrides] = useState<
    Record<string, { dx: number; dy: number; flip180: boolean }>
  >({});
  const [activeDrag, setActiveDrag] = useState<{
    pieceId: string;
    startClientX: number;
    startClientY: number;
    startDx: number;
    startDy: number;
    mmPerPxX: number;
    mmPerPxY: number;
  } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const hasMultiSize = Array.isArray(multiSizeDrafts) && multiSizeDrafts.length >= 2;
  const hasManualEdits = Object.keys(manualOverrides).length > 0;

  const autoNesting = useMemo(() => {
    if (seriesMode !== 'SINGLE' && hasMultiSize && multiSizeDrafts) {
      const targetSizes =
        seriesMode === 'SERIE_36_40' ? ['36', '38', '40'] : ['38', '40', '42'];
      const chosen = multiSizeDrafts.filter((d) => targetSizes.includes(d.size));
      if (chosen.length > 0) {
        const pieces = extractMultiSizeNestingPieces(chosen, layoutMode);
        return computeMarkerNesting({
          pieces,
          boltWidthCm,
          fabricLayout: layoutMode,
          fabricPattern,
          packingMode,
          gapCm: 1.0,
        });
      }
    }

    return computeMarkerNesting({
      draftResult,
      boltWidthCm,
      fabricLayout: layoutMode,
      fabricPattern,
      packingMode,
      gapCm: 1.0,
    });
  }, [draftResult, multiSizeDrafts, hasMultiSize, seriesMode, boltWidthCm, layoutMode, fabricPattern, packingMode]);

  // Apply manual drag/flip overrides non-destructively
  const effectivePieces: PlacedMarkerPiece[] = useMemo(() => {
    const minY = layoutMode === 'FOLDED' ? 0 : autoNesting.selvedgeMarginMm;
    return autoNesting.placedPieces.map((p) => {
      const ov = manualOverrides[p.id];
      if (!ov) return p;

      const maxY = Math.max(minY, autoNesting.effectiveBoltHeightMm - (layoutMode === 'FOLDED' ? autoNesting.selvedgeMarginMm : autoNesting.selvedgeMarginMm) - p.heightMm);
      const nextX = Math.max(0, p.xMm + ov.dx);
      const nextY = Math.min(maxY, Math.max(minY, p.yMm + ov.dy));
      const actualDx = nextX - p.xMm;
      const actualDy = nextY - p.yMm;
      const doFlip = ov.flip180 && autoNesting.allowRotation180;

      const polygon = p.polygon.map((pt) => {
        const lx = pt.x - p.xMm;
        const ly = pt.y - p.yMm;
        const fx = doFlip ? p.widthMm - lx : lx;
        const fy = doFlip ? p.heightMm - ly : ly;
        return { x: nextX + fx, y: nextY + fy };
      });

      return {
        ...p,
        xMm: Number(nextX.toFixed(1)),
        yMm: Number(nextY.toFixed(1)),
        rotated180: doFlip ? !p.rotated180 : p.rotated180,
        polygon,
        grainline: {
          x1: p.grainline.x1 + actualDx,
          y1: p.grainline.y1 + actualDy,
          x2: p.grainline.x2 + actualDx,
          y2: p.grainline.y2 + actualDy,
        },
      };
    });
  }, [autoNesting, manualOverrides, layoutMode]);

  const liveStats = useMemo(() => {
    if (!hasManualEdits) {
      return {
        markerLengthMm: autoNesting.markerLengthMm,
        markerLengthCm: autoNesting.markerLengthCm,
        markerLengthMeters: autoNesting.markerLengthMeters,
        utilizationPercent: autoNesting.utilizationPercent,
        wastagePercent: autoNesting.wastagePercent,
        overlappingIds: [] as string[],
      };
    }
    return recomputeManualMarkerStats(effectivePieces, boltWidthCm, layoutMode, packingMode);
  }, [autoNesting, effectivePieces, boltWidthCm, layoutMode, packingMode, hasManualEdits]);

  const overlapSet = useMemo(() => new Set(liveStats.overlappingIds), [liveStats.overlappingIds]);

  const rollW = Math.max(liveStats.markerLengthMm, autoNesting.markerLengthMm, 400);
  const rollH = Math.max(autoNesting.effectiveBoltHeightMm, 400);
  const rulerTopPad = compact ? 55 : 42;
  const sidePad = 24;
  const svgFont = Math.max(rollH * 0.036, 18);
  const smallFont = Math.max(rollH * 0.028, 14);
  const strokeW = Math.max(rollH * 0.0045, 2.2);

  const tickStepMm = rollW > 2200 ? 500 : 200;
  const ticks: number[] = [];
  for (let x = 0; x <= rollW; x += tickStepMm) ticks.push(x);

  const startPieceDrag = (e: React.PointerEvent<SVGGElement>, piece: PlacedMarkerPiece) => {
    e.stopPropagation();
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const vbTotalW = rollW + sidePad * 2;
    const vbTotalH = rollH + rulerTopPad + 24;
    const scale = Math.min(rect.width / vbTotalW, rect.height / vbTotalH);
    const prev = manualOverrides[piece.id] || { dx: 0, dy: 0, flip180: false };

    setActiveDrag({
      pieceId: piece.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startDx: prev.dx,
      startDy: prev.dy,
      mmPerPxX: 1 / Math.max(0.01, scale),
      mmPerPxY: 1 / Math.max(0.01, scale),
    });
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }
  };

  const onSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!activeDrag) return;
    const dx = (e.clientX - activeDrag.startClientX) * activeDrag.mmPerPxX;
    const dy = (e.clientY - activeDrag.startClientY) * activeDrag.mmPerPxY;
    setManualOverrides((prev) => ({
      ...prev,
      [activeDrag.pieceId]: {
        dx: activeDrag.startDx + dx,
        dy: activeDrag.startDy + dy,
        flip180: prev[activeDrag.pieceId]?.flip180 ?? false,
      },
    }));
  };

  const onSvgPointerUp = () => setActiveDrag(null);

  const handleDoubleClickFlip = (pieceId: string) => {
    if (!autoNesting.allowRotation180) return;
    setManualOverrides((prev) => ({
      ...prev,
      [pieceId]: {
        dx: prev[pieceId]?.dx ?? 0,
        dy: prev[pieceId]?.dy ?? 0,
        flip180: !(prev[pieceId]?.flip180 ?? false),
      },
    }));
  };

  const resetManualLayout = () => setManualOverrides({});

  return (
    <div className="rounded-2xl border bg-background p-3.5 sm:p-4 space-y-3" dir="rtl">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-teal-100 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
            <Layers className="w-3.5 h-3.5" />
          </span>
          <div>
            <h4 className="text-xs font-black text-foreground">
              چیدمان روی طاقه (خودکار + دستی)
            </h4>
            <p className="text-[10px] text-muted-foreground">
              عرض {toPersianDigits(boltWidthCm)} سم
              {layoutMode === 'FOLDED'
                ? ` (دولا: ${toPersianDigits(boltWidthCm / 2)} سم)`
                : ' (تک‌لا باز)'}{' '}
              • با ماوس بکشید یا دبل‌کلیک بچرخانید
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {onBoltWidthChange && (
            <div className="inline-flex rounded-lg border bg-muted/50 p-0.5 text-[10px] font-bold">
              <button
                type="button"
                onClick={() => {
                  onBoltWidthChange(150);
                  setManualOverrides({});
                }}
                className={`px-2 py-1 rounded-md transition-colors ${
                  boltWidthCm === 150
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                ۱۵۰
              </button>
              <button
                type="button"
                onClick={() => {
                  onBoltWidthChange(110);
                  setManualOverrides({});
                }}
                className={`px-2 py-1 rounded-md transition-colors ${
                  boltWidthCm === 110
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                ۱۱۰
              </button>
            </div>
          )}

          <div className="inline-flex rounded-lg border bg-muted/50 p-0.5 text-[10px] font-bold">
            <button
              type="button"
              onClick={() => {
                setLayoutMode('FOLDED');
                setManualOverrides({});
              }}
              className={`px-2 py-1 rounded-md transition-colors ${
                layoutMode === 'FOLDED'
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              دولا بسته
            </button>
            <button
              type="button"
              onClick={() => {
                setLayoutMode('OPEN');
                setManualOverrides({});
              }}
              className={`px-2 py-1 rounded-md transition-colors ${
                layoutMode === 'OPEN'
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              تک‌لا باز
            </button>
          </div>
        </div>
      </div>

      {/* Packing Engine Mode (True-Shape vs Box) + Savings Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
        <div className="inline-flex rounded-lg border bg-muted/50 p-0.5 font-bold">
          <button
            type="button"
            onClick={() => {
              setPackingMode('TRUE_SHAPE');
              setManualOverrides({});
            }}
            className={`px-2 py-1 rounded-md transition-colors ${
              packingMode === 'TRUE_SHAPE'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            تودرتوی واقعی (True-Shape)
          </button>
          <button
            type="button"
            onClick={() => {
              setPackingMode('BOX');
              setManualOverrides({});
            }}
            className={`px-2 py-1 rounded-md transition-colors ${
              packingMode === 'BOX'
                ? 'bg-slate-700 text-white shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            جعبه‌ای ساده
          </button>
        </div>

        {packingMode === 'TRUE_SHAPE' && (autoNesting.savedCmVsBox ?? 0) > 0 && (
          <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 font-bold">
            صرفه‌جویی {toPersianDigits(autoNesting.savedCmVsBox!)} سم نسبت به جعبه‌ای
          </span>
        )}
      </div>

      {/* Multi-size Production Series Switcher (Gemini Nest Expert mode) */}
      {hasMultiSize && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
          <span className="font-bold text-muted-foreground">سری چیدمان:</span>
          <div className="inline-flex rounded-lg border bg-muted/50 p-0.5 font-bold">
            {(
              [
                { id: 'SINGLE', label: 'تک‌سایز' },
                { id: 'SERIE_36_40', label: 'سری ۳۶-۳۸-۴۰' },
                { id: 'SERIE_38_42', label: 'سری ۳۸-۴۰-۴۲' },
              ] as Array<{ id: MarkerSeriesMode; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setSeriesMode(opt.id);
                  setManualOverrides({});
                }}
                className={`px-2 py-1 rounded-md transition-colors ${
                  seriesMode === opt.id
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Warnings */}
      {autoNesting.overflowWarningFa && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/35 px-3 py-2 text-[11px] font-bold text-amber-800 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <span>{autoNesting.overflowWarningFa}</span>
        </div>
      )}
      {overlapSet.size > 0 && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-[11px] font-bold text-rose-700 dark:text-rose-300">
          <span className="flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{toPersianDigits(overlapSet.size)} قطعه روی هم افتاده‌اند!</span>
          </span>
          <button
            type="button"
            onClick={resetManualLayout}
            className="underline text-[10px]"
          >
            چیدمان خودکار
          </button>
        </div>
      )}

      {/* Rule & Roll Length Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
        <div className="flex items-center gap-1.5 text-muted-foreground font-semibold">
          {autoNesting.allowRotation180 ? (
            <>
              <RotateCw className="w-3 h-3 text-teal-600" />
              <span>دبل‌کلیک برای چرخش ۱۸۰° فعال است</span>
            </>
          ) : (
            <>
              <ShieldAlert className="w-3 h-3 text-amber-600" />
              <span>چرخش ۱۸۰° قفل است (خواب/طرح یک‌جهته)</span>
            </>
          )}
        </div>
        <div className="flex items-center gap-2">
          {hasManualEdits && (
            <button
              type="button"
              onClick={resetManualLayout}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-teal-300 bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 font-bold"
            >
              <RotateCcw className="w-3 h-3" />
              <span>چیدمان خودکار</span>
            </button>
          )}
          <span className="font-mono font-bold text-foreground inline-flex items-center gap-1">
            <Ruler className="w-3 h-3 text-teal-600" />
            {toPersianDigits(liveStats.markerLengthMeters)}متر ({toPersianDigits(liveStats.markerLengthCm)} سم)
          </span>
        </div>
      </div>

      {/* Interactive Scaled SVG Fabric Bolt Canvas */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-2 overflow-x-auto">
        <svg
          ref={svgRef}
          viewBox={`${-sidePad} ${-rulerTopPad} ${rollW + sidePad * 2} ${rollH + rulerTopPad + 24}`}
          className={`w-full block touch-none ${compact ? 'h-44' : 'h-60 sm:h-72'}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerMove={onSvgPointerMove}
          onPointerUp={onSvgPointerUp}
          onPointerLeave={onSvgPointerUp}
          role="img"
          aria-label="نمودار تعاملی چیدمان قطعات الگو روی طاقه پارچه"
        >
          {/* Ruler ticks */}
          <line x1={0} y1={-12} x2={rollW} y2={-12} stroke="#94a3b8" strokeWidth={strokeW * 0.7} />
          {ticks.map((tx) => (
            <g key={`tick-${tx}`}>
              <line x1={tx} y1={-20} x2={tx} y2={-6} stroke="#64748b" strokeWidth={strokeW * 0.7} />
              <text
                x={tx}
                y={-25}
                fontSize={smallFont}
                fill="#475569"
                textAnchor="middle"
                fontFamily="Vazirmatn, sans-serif"
                fontWeight="700"
              >
                {toPersianDigits(Math.round(tx / 10))}cm
              </text>
            </g>
          ))}

          {/* Fabric bolt rectangle */}
          <rect x={0} y={0} width={rollW} height={rollH} rx={6} fill="#ffffff" stroke="#64748b" strokeWidth={strokeW} />

          {/* Subtle warp grain line */}
          <line
            x1={0}
            y1={rollH / 2}
            x2={rollW}
            y2={rollH / 2}
            stroke="#e2e8f0"
            strokeWidth={strokeW * 0.5}
            strokeDasharray="16 12"
          />

          {/* Selvedge margins */}
          {layoutMode === 'FOLDED' ? (
            <>
              <rect
                x={0}
                y={rollH - autoNesting.selvedgeMarginMm}
                width={rollW}
                height={autoNesting.selvedgeMarginMm}
                fill="rgba(245, 158, 11, 0.14)"
              />
              <line x1={0} y1={0} x2={rollW} y2={0} stroke="#0f766e" strokeWidth={strokeW} strokeDasharray="14 8" />
            </>
          ) : (
            <>
              <rect x={0} y={0} width={rollW} height={autoNesting.selvedgeMarginMm} fill="rgba(245, 158, 11, 0.14)" />
              <rect
                x={0}
                y={rollH - autoNesting.selvedgeMarginMm}
                width={rollW}
                height={autoNesting.selvedgeMarginMm}
                fill="rgba(245, 158, 11, 0.14)"
              />
            </>
          )}

          {/* Placed draggable pattern polygons */}
          {effectivePieces.map((piece, idx) => {
            const theme = PIECE_FILLS[idx % PIECE_FILLS.length];
            const isOverlapping = overlapSet.has(piece.id);
            const ptsStr = piece.polygon.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
            const cx = piece.xMm + piece.widthMm / 2;
            const cy = piece.yMm + piece.heightMm / 2;

            return (
              <g
                key={piece.id}
                onPointerDown={(e) => startPieceDrag(e, piece)}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  handleDoubleClickFlip(piece.id);
                }}
                className="cursor-grab active:cursor-grabbing"
              >
                <polygon
                  points={ptsStr}
                  fill={isOverlapping ? 'rgba(225, 29, 72, 0.25)' : theme.fill}
                  stroke={isOverlapping ? '#e11d48' : theme.stroke}
                  strokeWidth={isOverlapping ? strokeW * 1.6 : strokeW * 1.1}
                  strokeDasharray={isOverlapping ? '12 6' : undefined}
                  strokeLinejoin="round"
                />
                <line
                  x1={piece.grainline.x1}
                  y1={piece.grainline.y1}
                  x2={piece.grainline.x2}
                  y2={piece.grainline.y2}
                  stroke={isOverlapping ? '#be123c' : theme.stroke}
                  strokeWidth={strokeW * 0.55}
                  strokeOpacity={0.65}
                  strokeDasharray="10 6"
                  pointerEvents="none"
                />
                <text
                  x={cx}
                  y={cy - smallFont * 0.35}
                  fontSize={svgFont}
                  fill={isOverlapping ? '#881337' : theme.text}
                  fontWeight="800"
                  textAnchor="middle"
                  fontFamily="Vazirmatn, sans-serif"
                  pointerEvents="none"
                >
                  {piece.label}
                </text>
                <text
                  x={cx}
                  y={cy + smallFont * 1.15}
                  fontSize={smallFont}
                  fill={isOverlapping ? '#881337' : theme.text}
                  fillOpacity={0.85}
                  fontWeight="700"
                  textAnchor="middle"
                  fontFamily="Vazirmatn, sans-serif"
                  pointerEvents="none"
                >
                  {toPersianDigits((piece.widthMm / 10).toFixed(0))}×
                  {toPersianDigits((piece.heightMm / 10).toFixed(0))}
                  {piece.rotated180 ? ' · ۱۸۰°' : ''}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Utilization & Tip Bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-bold">
          <span className="text-emerald-700 dark:text-emerald-300">
            بهره‌وری: {toPersianDigits(liveStats.utilizationPercent)}٪
          </span>
          <span className="text-muted-foreground inline-flex items-center gap-1">
            <Move className="w-3 h-3" />
            پرت: {toPersianDigits(liveStats.wastagePercent)}٪ ({toPersianDigits(effectivePieces.length)} قطعه)
          </span>
        </div>
        <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden flex">
          <div
            className="h-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${Math.min(100, liveStats.utilizationPercent)}%` }}
          />
          <div
            className="h-full bg-amber-300/80 dark:bg-amber-700/60 transition-all duration-300"
            style={{ width: `${Math.max(0, 100 - liveStats.utilizationPercent)}%` }}
          />
        </div>
      </div>
    </div>
  );
}
