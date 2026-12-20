'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  Sun,
  Moon,
  Minus,
  Plus,
  RotateCcw,
  Tag,
  Ruler,
  Projector,
} from 'lucide-react';
import type { PatternGeometry } from '@/types/drafting';
import { computePatternBounds } from '@/lib/drafting';
import { toPersianDigits } from '@/lib/format';

export interface ProjectorModalProps {
  open: boolean;
  onClose: () => void;
  draftResult: PatternGeometry;
  seamAllowanceCm: number;
}

/**
 * Fullscreen paperless Projector Mode for direct cutting-mat projection.
 * Includes adjustable scale calibration (%), 5x5cm & 10x10cm squares,
 * high-contrast dark/light themes, line weight control, and ESC exit.
 */
export function ProjectorModal({
  open,
  onClose,
  draftResult,
  seamAllowanceCm,
}: ProjectorModalProps) {
  const [darkCanvas, setDarkCanvas] = useState(true);
  const [calibrationPct, setCalibrationPct] = useState(100);
  const [strokeMm, setStrokeMm] = useState(2.2);
  const [showLabels, setShowLabels] = useState(true);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState<{ sx: number; sy: number; ox: number; oy: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const bounds = computePatternBounds(draftResult);
  // CSS 1mm at standard 96dpi is ~3.7795px, adjusted by calibrationPct
  const pxPerMm = 3.7795275591 * (calibrationPct / 100);
  const padMm = 60;
  const vbMinX = bounds.minX - padMm;
  const vbMinY = bounds.minY - padMm;
  const vbW = Math.max(200, bounds.width + padMm * 2);
  const vbH = Math.max(200, bounds.height + padMm * 2);

  const svgWidthPx = vbW * pxPerMm;
  const svgHeightPx = vbH * pxPerMm;

  const cutColor = darkCanvas ? '#2dd4bf' : '#0f172a';
  const seamColor = darkCanvas ? '#fb7185' : '#e11d48';
  const guideColor = darkCanvas ? '#38bdf8' : '#0284c7';
  const calibColor = darkCanvas ? '#fbbf24' : '#d97706';

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col select-none ${
        darkCanvas ? 'bg-black text-white' : 'bg-white text-slate-900'
      }`}
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="حالت ویدئوپروژکتور برای برش بدون چاپ"
    >
      {/* Compact Floating Control Bar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b z-20 ${
          darkCanvas
            ? 'bg-zinc-950/95 border-zinc-800'
            : 'bg-slate-50/95 border-slate-200'
        }`}
      >
        <div className="flex items-center gap-2 text-xs font-black">
          <Projector className="w-4 h-4 text-teal-500" />
          <span>حالت پروژکتور (برش بدون چاپ)</span>
          <span className="hidden md:inline text-[11px] font-medium opacity-70">
            مربع‌های کالیبراسیون را با خط‌کش روی میز برش دقیقاً ۵×۵ و ۱۰×۱۰ سانتی‌متر تنظیم کنید
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Scale Calibration */}
          <div className="inline-flex items-center gap-1 rounded-xl border border-current/20 px-2 py-1 text-xs font-bold">
            <Ruler className="w-3.5 h-3.5 text-amber-500" />
            <button
              type="button"
              onClick={() => setCalibrationPct((p) => Math.max(25, p - 1))}
              className="p-0.5 hover:opacity-70"
              aria-label="کاهش مقیاس"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="min-w-[46px] text-center font-mono" dir="ltr">
              {calibrationPct}%
            </span>
            <button
              type="button"
              onClick={() => setCalibrationPct((p) => Math.min(250, p + 1))}
              className="p-0.5 hover:opacity-70"
              aria-label="افزایش مقیاس"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Line Thickness */}
          <div className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-current/20 px-2.5 py-1 text-[11px] font-bold">
            <span>ضخامت:</span>
            <input
              type="range"
              min={1}
              max={6}
              step={0.5}
              value={strokeMm}
              onChange={(e) => setStrokeMm(parseFloat(e.target.value))}
              className="w-16 accent-teal-500 cursor-pointer"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowLabels((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold ${
              showLabels ? 'border-teal-500 text-teal-400' : 'border-current/20 opacity-70'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            <span>برچسب</span>
          </button>

          <button
            type="button"
            onClick={() => setDarkCanvas((d) => !d)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-current/20 text-[11px] font-bold hover:opacity-80"
          >
            {darkCanvas ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{darkCanvas ? 'زمینه روشن' : 'زمینه مشکی'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setOffset({ x: 0, y: 0 });
              setCalibrationPct(100);
            }}
            className="p-1.5 rounded-xl border border-current/20 hover:opacity-80"
            title="بازنشانی نما"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
          >
            <X className="w-3.5 h-3.5" />
            <span>خروج (ESC)</span>
          </button>
        </div>
      </div>

      {/* Projected 1:1 Drag Canvas */}
      <div
        className="flex-1 overflow-hidden relative cursor-grab active:cursor-grabbing flex items-center justify-center"
        onPointerDown={(e) => {
          setDragging({ sx: e.clientX, sy: e.clientY, ox: offset.x, oy: offset.y });
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!dragging) return;
          setOffset({
            x: dragging.ox + (e.clientX - dragging.sx),
            y: dragging.oy + (e.clientY - dragging.sy),
          });
        }}
        onPointerUp={() => setDragging(null)}
      >
        <div
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px)`,
            width: svgWidthPx,
            height: svgHeightPx,
          }}
          className="shrink-0"
        >
          <svg
            viewBox={`${vbMinX} ${vbMinY} ${vbW} ${vbH}`}
            width={svgWidthPx}
            height={svgHeightPx}
            className="block"
          >
            {/* 10x10cm & 5x5cm Calibration Squares */}
            <g transform={`translate(${vbMinX + 12}, ${vbMinY + 12})`}>
              <rect
                x={0}
                y={0}
                width={100}
                height={100}
                fill="none"
                stroke={calibColor}
                strokeWidth={strokeMm * 0.9}
              />
              <rect
                x={0}
                y={0}
                width={50}
                height={50}
                fill="none"
                stroke={calibColor}
                strokeWidth={strokeMm * 0.7}
                strokeDasharray="6 4"
              />
              <text
                x={50}
                y={114}
                fill={calibColor}
                fontSize={10}
                fontWeight="800"
                textAnchor="middle"
                fontFamily="Vazirmatn, sans-serif"
              >
                کالیبراسیون ۱۰×۱۰ سم (داخلی: ۵×۵)
              </text>
            </g>

            {/* Seam Allowance */}
            {draftResult.seamAllowanceContours?.map((d, idx) => (
              <path
                key={`proj-sa-${idx}`}
                d={d}
                fill="none"
                stroke={seamColor}
                strokeWidth={strokeMm * 0.85}
                strokeDasharray="8 6"
              />
            ))}

            {/* Cut Contours */}
            {draftResult.contours?.map((d, idx) => (
              <path
                key={`proj-cut-${idx}`}
                d={d}
                fill="none"
                stroke={cutColor}
                strokeWidth={strokeMm}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))}

            {/* Custom Drawn Cut / Internal / Fold Lines */}
            {draftResult.constructionLines
              ?.filter((ln) => Boolean(ln.customKind))
              .map((ln, idx) => (
                <line
                  key={`proj-cl-${idx}`}
                  x1={ln.from.x}
                  y1={ln.from.y}
                  x2={ln.to.x}
                  y2={ln.to.y}
                  stroke={
                    ln.customKind === 'CUT'
                      ? seamColor
                      : ln.customKind === 'FOLD'
                      ? guideColor
                      : calibColor
                  }
                  strokeWidth={strokeMm * (ln.customKind === 'CUT' ? 0.95 : 0.7)}
                  strokeDasharray={ln.customKind === 'CUT' ? undefined : '8 5'}
                />
              ))}

            {/* Darts */}
            {draftResult.darts?.map((dart, idx) => {
              if (dart.length < 2) return null;
              const pathD = dart.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
              return (
                <path
                  key={`proj-dart-${idx}`}
                  d={pathD}
                  fill="none"
                  stroke={calibColor}
                  strokeWidth={strokeMm * 0.75}
                />
              );
            })}

            {/* Grainlines */}
            {draftResult.grainlines?.map((g, idx) => (
              <line
                key={`proj-g-${idx}`}
                x1={g.from.x}
                y1={g.from.y}
                x2={g.to.x}
                y2={g.to.y}
                stroke={guideColor}
                strokeWidth={strokeMm * 0.75}
              />
            ))}

            {/* Notches */}
            {draftResult.notches?.map((n, idx) => (
              <circle
                key={`proj-n-${idx}`}
                cx={n.x}
                cy={n.y}
                r={strokeMm * 1.4}
                fill={seamColor}
              />
            ))}

            {/* Optional Labels */}
            {showLabels &&
              draftResult.pieceLabels?.map((lbl, idx) => {
                const count = draftResult.pieceLabels?.length || 1;
                const x = bounds.minX + ((idx + 0.5) / count) * bounds.width;
                const y = bounds.minY + bounds.height * 0.45;
                return (
                  <text
                    key={`proj-lbl-${idx}`}
                    x={x}
                    y={y}
                    fill={cutColor}
                    fontSize={16}
                    fontWeight="800"
                    textAnchor="middle"
                    fontFamily="Vazirmatn, sans-serif"
                  >
                    {lbl}
                  </text>
                );
              })}
          </svg>
        </div>

        {/* Bottom Hint */}
        <div
          className={`pointer-events-none fixed bottom-4 right-4 px-3 py-1.5 rounded-xl border text-[11px] font-bold ${
            darkCanvas
              ? 'bg-zinc-900/90 border-zinc-700 text-zinc-200'
              : 'bg-white/90 border-slate-300 text-slate-700'
          }`}
        >
          برای جابه‌جایی الگو روی میز برش، صفحه را با ماوس بکشید • زاپاس:{' '}
          {seamAllowanceCm > 0 ? `${toPersianDigits(seamAllowanceCm)} سم` : 'بدون زاپاس'}
        </div>
      </div>
    </div>
  );
}
