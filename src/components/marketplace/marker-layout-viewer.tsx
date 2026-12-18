'use client';

import React, { useMemo, useState } from 'react';
import {
  computeMarkerNesting,
  type MarkerFabricLayout,
  type MarkerFabricPattern,
} from '@/lib/drafting/nesting';
import { toPersianDigits } from '@/lib/format';
import { AlertTriangle, RotateCw, Layers, Ruler, ShieldAlert } from 'lucide-react';

const PIECE_FILLS = [
  { fill: 'rgba(13, 148, 136, 0.16)', stroke: '#0f766e', text: '#115e59' },
  { fill: 'rgba(79, 70, 229, 0.15)', stroke: '#4338ca', text: '#3730a3' },
  { fill: 'rgba(14, 165, 233, 0.16)', stroke: '#0369a1', text: '#0c4a6e' },
  { fill: 'rgba(217, 119, 6, 0.15)', stroke: '#b45309', text: '#78350f' },
  { fill: 'rgba(225, 29, 72, 0.13)', stroke: '#be123c', text: '#881337' },
  { fill: 'rgba(124, 58, 237, 0.14)', stroke: '#6d28d9', text: '#4c1d95' },
];

export interface MarkerLayoutViewerProps {
  draftResult: {
    blockType?: string;
    contours?: string[];
    seamAllowanceContours?: string[];
    pieceLabels?: string[];
  };
  boltWidthCm: 110 | 150;
  fabricPattern?: MarkerFabricPattern;
  defaultLayout?: MarkerFabricLayout;
  compact?: boolean;
  onBoltWidthChange?: (w: 110 | 150) => void;
}

export function MarkerLayoutViewer({
  draftResult,
  boltWidthCm,
  fabricPattern = 'SOLID',
  defaultLayout = 'FOLDED',
  compact = false,
  onBoltWidthChange,
}: MarkerLayoutViewerProps) {
  const [layoutMode, setLayoutMode] = useState<MarkerFabricLayout>(defaultLayout);

  const nesting = useMemo(() => {
    return computeMarkerNesting({
      draftResult,
      boltWidthCm,
      fabricLayout: layoutMode,
      fabricPattern,
      gapCm: 1.0,
    });
  }, [draftResult, boltWidthCm, layoutMode, fabricPattern]);

  const rollW = Math.max(nesting.markerLengthMm, 400);
  const rollH = Math.max(nesting.effectiveBoltHeightMm, 400);
  const rulerTopPad = compact ? 55 : 42;
  const sidePad = 24;
  const svgFont = Math.max(rollH * 0.036, 18);
  const smallFont = Math.max(rollH * 0.028, 14);
  const strokeW = Math.max(rollH * 0.0045, 2.2);

  // Ruler ticks every 20cm (or 50cm on very long markers)
  const tickStepMm = rollW > 2200 ? 500 : 200;
  const ticks: number[] = [];
  for (let x = 0; x <= rollW; x += tickStepMm) {
    ticks.push(x);
  }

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
              چیدمان واقعی روی طاقه (Marker Nesting)
            </h4>
            <p className="text-[10px] text-muted-foreground">
              هم‌راستای راه پارچه • عرض {toPersianDigits(boltWidthCm)} سم
              {layoutMode === 'FOLDED'
                ? ` (دولا بسته: ${toPersianDigits(boltWidthCm / 2)} سم)`
                : ' (تک‌لا باز)'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {onBoltWidthChange && (
            <div className="inline-flex rounded-lg border bg-muted/50 p-0.5 text-[10px] font-bold">
              <button
                type="button"
                onClick={() => onBoltWidthChange(150)}
                className={`px-2 py-1 rounded-md transition-colors ${
                  boltWidthCm === 150
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                ۱۵۰ سم
              </button>
              <button
                type="button"
                onClick={() => onBoltWidthChange(110)}
                className={`px-2 py-1 rounded-md transition-colors ${
                  boltWidthCm === 110
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                ۱۱۰ سم
              </button>
            </div>
          )}

          <div className="inline-flex rounded-lg border bg-muted/50 p-0.5 text-[10px] font-bold">
            <button
              type="button"
              onClick={() => setLayoutMode('FOLDED')}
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
              onClick={() => setLayoutMode('OPEN')}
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

      {/* Warning if piece wider than bolt */}
      {nesting.overflowWarningFa && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/35 px-3 py-2 text-[11px] font-bold text-amber-800 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <span>{nesting.overflowWarningFa}</span>
        </div>
      )}

      {/* Fabric Nap Rule Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
        <div className="flex items-center gap-1.5 text-muted-foreground font-semibold">
          {nesting.allowRotation180 ? (
            <>
              <RotateCw className="w-3 h-3 text-teal-600" />
              <span>امکان چرخش ۱۸۰° سر‌و‌ته (بدون خواب پارچه) فعال است</span>
            </>
          ) : (
            <>
              <ShieldAlert className="w-3 h-3 text-amber-600" />
              <span>قانون یک‌جهته: چرخش ۱۸۰° برای حفظ خواب/طرح پارچه قفل است</span>
            </>
          )}
        </div>
        <span className="font-mono font-bold text-foreground inline-flex items-center gap-1">
          <Ruler className="w-3 h-3 text-teal-600" />
          طول چیدمان: {toPersianDigits(nesting.markerLengthMeters)} متر (
          {toPersianDigits(nesting.markerLengthCm)} سم)
        </span>
      </div>

      {/* Interactive Scaled SVG Fabric Bolt Canvas */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-2 overflow-x-auto">
        <svg
          viewBox={`${-sidePad} ${-rulerTopPad} ${rollW + sidePad * 2} ${rollH + rulerTopPad + 24}`}
          className={`w-full block ${compact ? 'h-40' : 'h-56 sm:h-64'}`}
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label="نمودار چیدمان بهینه قطعات الگو روی طاقه پارچه"
        >
          {/* Ruler baseline & ticks */}
          <line x1={0} y1={-12} x2={rollW} y2={-12} stroke="#94a3b8" strokeWidth={strokeW * 0.7} />
          {ticks.map((tx) => (
            <g key={`tick-${tx}`}>
              <line
                x1={tx}
                y1={-20}
                x2={tx}
                y2={-6}
                stroke="#64748b"
                strokeWidth={strokeW * 0.7}
              />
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
          <rect
            x={0}
            y={0}
            width={rollW}
            height={rollH}
            rx={6}
            fill="#ffffff"
            stroke="#64748b"
            strokeWidth={strokeW}
          />

          {/* Subtle warp grain grid lines */}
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
                y={rollH - nesting.selvedgeMarginMm}
                width={rollW}
                height={nesting.selvedgeMarginMm}
                fill="rgba(245, 158, 11, 0.14)"
              />
              <line
                x1={0}
                y1={0}
                x2={rollW}
                y2={0}
                stroke="#0f766e"
                strokeWidth={strokeW}
                strokeDasharray="14 8"
              />
            </>
          ) : (
            <>
              <rect
                x={0}
                y={0}
                width={rollW}
                height={nesting.selvedgeMarginMm}
                fill="rgba(245, 158, 11, 0.14)"
              />
              <rect
                x={0}
                y={rollH - nesting.selvedgeMarginMm}
                width={rollW}
                height={nesting.selvedgeMarginMm}
                fill="rgba(245, 158, 11, 0.14)"
              />
            </>
          )}

          {/* Placed actual pattern polygons */}
          {nesting.placedPieces.map((piece, idx) => {
            const theme = PIECE_FILLS[idx % PIECE_FILLS.length];
            const ptsStr = piece.polygon.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
            const cx = piece.xMm + piece.widthMm / 2;
            const cy = piece.yMm + piece.heightMm / 2;

            return (
              <g key={piece.id}>
                <polygon
                  points={ptsStr}
                  fill={theme.fill}
                  stroke={theme.stroke}
                  strokeWidth={strokeW * 1.1}
                  strokeLinejoin="round"
                />
                {/* Grainline arrow along warp (horizontal) */}
                <line
                  x1={piece.grainline.x1}
                  y1={piece.grainline.y1}
                  x2={piece.grainline.x2}
                  y2={piece.grainline.y2}
                  stroke={theme.stroke}
                  strokeWidth={strokeW * 0.55}
                  strokeOpacity={0.65}
                  strokeDasharray="10 6"
                />
                {/* Piece label */}
                <text
                  x={cx}
                  y={cy - smallFont * 0.35}
                  fontSize={svgFont}
                  fill={theme.text}
                  fontWeight="800"
                  textAnchor="middle"
                  fontFamily="Vazirmatn, sans-serif"
                >
                  {piece.label}
                </text>
                <text
                  x={cx}
                  y={cy + smallFont * 1.15}
                  fontSize={smallFont}
                  fill={theme.text}
                  fillOpacity={0.85}
                  fontWeight="700"
                  textAnchor="middle"
                  fontFamily="Vazirmatn, sans-serif"
                >
                  {toPersianDigits((piece.widthMm / 10).toFixed(0))}×
                  {toPersianDigits((piece.heightMm / 10).toFixed(0))} سم
                  {piece.rotated180 ? ' · ۱۸۰°' : ''}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Utilization & Wastage Bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-bold">
          <span className="text-emerald-700 dark:text-emerald-300">
            بهره‌وری پارچه: {toPersianDigits(nesting.utilizationPercent)}٪
          </span>
          <span className="text-muted-foreground">
            پرت واقعی چیدمان: {toPersianDigits(nesting.wastagePercent)}٪ ({toPersianDigits(nesting.placedPieces.length)} قطعه)
          </span>
        </div>
        <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden flex">
          <div
            className="h-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${Math.min(100, nesting.utilizationPercent)}%` }}
          />
          <div
            className="h-full bg-amber-300/80 dark:bg-amber-700/60 transition-all duration-300"
            style={{ width: `${Math.max(0, 100 - nesting.utilizationPercent)}%` }}
          />
        </div>
      </div>
    </div>
  );
}
