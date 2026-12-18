"use client";

import React, { useMemo, useState } from "react";
import {
  Layers,
  Ruler,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  FileCode2,
  Loader2,
  Box,
} from "lucide-react";
import {
  extractDxfSizeAsDraftResult,
  type DxfInspectionResult,
  type DxfSemanticKind,
} from "@/lib/drafting/import-dxf";
import { toPersianDigits } from "@/lib/format";

const SEMANTIC_STYLE: Record<
  DxfSemanticKind,
  { labelFa: string; stroke: string; badgeClass: string; dash?: string }
> = {
  CUT: {
    labelFa: "خط برش",
    stroke: "#0f766e",
    badgeClass: "bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300 border-teal-200 dark:border-teal-800",
  },
  SEAM: {
    labelFa: "زاپاس دوخت",
    stroke: "#6366f1",
    badgeClass: "bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800",
    dash: "6 4",
  },
  INTERNAL: {
    labelFa: "خطوط داخلی",
    stroke: "#94a3b8",
    badgeClass: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700",
    dash: "3 3",
  },
  NOTCH: {
    labelFa: "چرت",
    stroke: "#e11d48",
    badgeClass: "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800",
  },
  TEXT: {
    labelFa: "متن / برچسب",
    stroke: "#475569",
    badgeClass: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700",
  },
  CALIBRATION: {
    labelFa: "کالیبراسیون",
    stroke: "#f59e0b",
    badgeClass: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800",
  },
  GRAIN: {
    labelFa: "راه پارچه",
    stroke: "#0284c7",
    badgeClass: "bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 border-sky-200 dark:border-sky-800",
  },
  DART: {
    labelFa: "پنس / ساسون",
    stroke: "#d97706",
    badgeClass: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800",
  },
};

interface DxfPreviewPanelProps {
  dxf: DxfInspectionResult | null;
  isLoading: boolean;
  error?: string | null;
  onApplyDetectedSizes?: (sizes: string[]) => void;
}

export function DxfPreviewPanel({
  dxf,
  isLoading,
  error,
  onApplyDetectedSizes,
}: DxfPreviewPanelProps) {
  const [selectedSize, setSelectedSize] = useState<string>("ALL");

  const effectiveSize = useMemo(() => {
    if (!dxf) return "ALL";
    if (selectedSize === "ALL") return "ALL";
    return dxf.detectedSizes.includes(selectedSize) ? selectedSize : "ALL";
  }, [dxf, selectedSize]);

  const previewDraft = useMemo(() => {
    if (!dxf || !dxf.valid) return null;
    return extractDxfSizeAsDraftResult(
      dxf,
      effectiveSize === "ALL" ? null : effectiveSize
    );
  }, [dxf, effectiveSize]);

  if (isLoading) {
    return (
      <div className="p-4 rounded-2xl border border-teal-200 dark:border-teal-900/60 bg-teal-50/40 dark:bg-teal-950/20 flex items-center gap-2.5 text-xs font-bold text-teal-800 dark:text-teal-200">
        <Loader2 className="w-4 h-4 animate-spin text-teal-600 shrink-0" />
        <span>در حال خواندن لایه‌ها، سایزبندی و هندسه فایل DXF...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/25 flex items-center gap-2 text-xs font-bold text-rose-700 dark:text-rose-300">
        <AlertTriangle className="w-4 h-4 shrink-0" />
        <span>{error}</span>
      </div>
    );
  }

  if (!dxf) return null;

  if (!dxf.valid) {
    return (
      <div className="p-4 rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/20 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold">فایل DXF خوانده نشد</p>
          <p className="mt-1 opacity-90">{dxf.error || "ساختار ASCII DXF استاندارد (مثل خروجی Gemini/Gerber/AAMA) شناسایی نشد."}</p>
        </div>
      </div>
    );
  }

  const w = Math.max(previewDraft?.boundingBox.width || 100, 10);
  const h = Math.max(previewDraft?.boundingBox.height || 100, 10);
  const pad = Math.max(w, h) * 0.05;
  const strokeMain = Math.max(w, h) * 0.0045;
  const strokeThin = Math.max(w, h) * 0.0028;

  return (
    <div className="p-4 sm:p-5 rounded-2xl border border-teal-200 dark:border-teal-800/70 bg-white dark:bg-slate-900 space-y-4 shadow-sm" dir="rtl">
      {/* Header Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-xl bg-teal-100 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
            <FileCode2 className="w-4 h-4" />
          </span>
          <div>
            <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <span>پیش‌نمایش واقعی فایل DXF</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              خروجی‌های A4 خانگی، پلاتر A0 و SVG به‌صورت خودکار برای هر سایز از همین فایل تولید می‌شوند.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
          <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1">
            <Box className="w-3 h-3 text-teal-600" />
            {toPersianDigits(dxf.pieceCount)} قطعه
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1">
            <Ruler className="w-3 h-3 text-teal-600" />
            {toPersianDigits(dxf.boundsMm.widthCm)} × {toPersianDigits(dxf.boundsMm.heightCm)} سم
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            واحد: {dxf.unitLabel}
          </span>
        </div>
      </div>

      {/* Size Tabs + Apply Sizes Button */}
      {dxf.detectedSizes.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 ml-1">
              سایزهای شناسایی‌شده:
            </span>
            <button
              type="button"
              onClick={() => setSelectedSize("ALL")}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                effectiveSize === "ALL"
                  ? "border-teal-600 bg-teal-600 text-white"
                  : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-teal-400"
              }`}
            >
              همه سایزها
            </button>
            {dxf.detectedSizes.map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setSelectedSize(sz)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition-colors ${
                  effectiveSize === sz
                    ? "border-teal-600 bg-teal-600 text-white"
                    : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-teal-400"
                }`}
              >
                سایز {toPersianDigits(sz)}
              </button>
            ))}
          </div>

          {onApplyDetectedSizes && (
            <button
              type="button"
              onClick={() => onApplyDetectedSizes(dxf.detectedSizes)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 text-[11px] font-bold text-teal-700 dark:text-teal-300 hover:bg-teal-100 transition-colors"
            >
              <Sparkles className="w-3 h-3" />
              <span>اعمال در سایزبندی محصول</span>
            </button>
          )}
        </div>
      )}

      {/* Interactive SVG Preview Canvas */}
      {previewDraft && (
        <div className="relative rounded-xl border border-slate-200 dark:border-slate-800 bg-[radial-gradient(#cbd5e1_0.8px,transparent_0.8px)] dark:bg-[radial-gradient(#334155_0.8px,transparent_0.8px)] [background-size:14px_14px] bg-slate-50/70 dark:bg-slate-950/60 overflow-hidden">
          <div className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded-md bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-[10px] font-bold text-slate-600 dark:text-slate-300" dir="ltr">
            {effectiveSize === "ALL" ? "ALL SIZES" : `SIZE ${effectiveSize}`} •{" "}
            {(previewDraft.boundingBox.width / 10).toFixed(1)}×{(previewDraft.boundingBox.height / 10).toFixed(1)} cm
          </div>
          <svg
            viewBox={`${-pad} ${-pad} ${w + pad * 2} ${h + pad * 2}`}
            className="w-full h-56 sm:h-64 block"
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label="پیش‌نمایش هندسی فایل DXF"
          >
            {/* Internal guide lines */}
            {previewDraft.constructionLines.map((ln, i) => (
              <line
                key={`int-${i}`}
                x1={ln.from.x}
                y1={ln.from.y}
                x2={ln.to.x}
                y2={ln.to.y}
                stroke="#94a3b8"
                strokeWidth={strokeThin}
                strokeDasharray={`${strokeMain * 2} ${strokeMain * 2}`}
                fill="none"
              />
            ))}

            {/* Seam allowance contours */}
            {previewDraft.seamAllowanceContours?.map((d, i) => (
              <path
                key={`sa-${i}`}
                d={d}
                stroke="#6366f1"
                strokeWidth={strokeThin}
                strokeDasharray={`${strokeMain * 2.5} ${strokeMain * 1.5}`}
                fill="rgba(99, 102, 241, 0.04)"
              />
            ))}

            {/* Cut contours */}
            {previewDraft.contours.map((d, i) => (
              <path
                key={`cut-${i}`}
                d={d}
                stroke="#0f766e"
                strokeWidth={strokeMain}
                fill="rgba(20, 184, 166, 0.08)"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))}

            {/* Darts */}
            {previewDraft.darts.map((dart, i) => {
              if (dart.length < 2) return null;
              const d = dart.map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
              return (
                <path
                  key={`dart-${i}`}
                  d={d}
                  stroke="#d97706"
                  strokeWidth={strokeThin}
                  fill="none"
                />
              );
            })}

            {/* Grainlines */}
            {previewDraft.grainlines.map((g, i) => (
              <line
                key={`g-${i}`}
                x1={g.from.x}
                y1={g.from.y}
                x2={g.to.x}
                y2={g.to.y}
                stroke="#0284c7"
                strokeWidth={strokeThin}
              />
            ))}

            {/* Notches */}
            {previewDraft.notches.map((n, i) => (
              <circle
                key={`n-${i}`}
                cx={n.x}
                cy={n.y}
                r={Math.max(w, h) * 0.008}
                fill="#e11d48"
              />
            ))}
          </svg>
        </div>
      )}

      {/* Layer Breakdown Chips */}
      {dxf.layers.length > 0 && (
        <div className="space-y-2">
          <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-teal-600" />
            <span>لایه‌های شناسایی‌شده ({toPersianDigits(dxf.layers.length)})</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {dxf.layers.map((layer) => {
              const st = SEMANTIC_STYLE[layer.semanticKind] || SEMANTIC_STYLE.CUT;
              return (
                <span
                  key={layer.name}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[10px] font-bold ${st.badgeClass}`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: st.stroke }}
                  />
                  <span dir="ltr">{layer.name}</span>
                  <span className="opacity-75">• {st.labelFa}</span>
                  <span className="opacity-65">({toPersianDigits(layer.entityCount)})</span>
                </span>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
