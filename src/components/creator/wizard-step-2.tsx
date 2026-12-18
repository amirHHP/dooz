"use client";

import React, { useEffect, useState } from "react";
import {
  FileText,
  Sliders,
  Printer,
  Plus,
  Trash2,
  Check,
  Sparkles,
  Ruler,
  Scissors,
  Loader2,
  FileCheck2,
} from "lucide-react";
import { PatternWizardFormData } from "@/components/creator/wizard-types";
import {
  BASE_BLOCK_OPTIONS,
  RECOMMENDED_FABRIC_SUGGESTIONS,
  SUPPORTED_SIZE_OPTIONS,
} from "@/components/creator/creator-constants";
import { FileUploadDropzone } from "@/components/creator/file-upload-dropzone";
import { DxfPreviewPanel } from "@/components/creator/dxf-preview-panel";
import { StudioPresetPreview } from "@/components/creator/studio-preset-preview";
import type { DxfInspectionResult } from "@/lib/drafting/import-dxf";
import type { PdfInspectionResult } from "@/lib/drafting/import-pdf";
import { formatToman, toLatinDigits, toPersianDigits } from "@/lib/format";

interface WizardStep2Props {
  data: PatternWizardFormData;
  onChange: (fields: Partial<PatternWizardFormData>) => void;
  errors?: Record<string, string>;
}

export function WizardStep2({ data, onChange, errors }: WizardStep2Props) {
  const [customFabricInput, setCustomFabricInput] = useState("");
  const [dxfResult, setDxfResult] = useState<DxfInspectionResult | null>(null);
  const [dxfLoading, setDxfLoading] = useState(false);
  const [dxfError, setDxfError] = useState<string | null>(null);
  const [a4PdfInfo, setA4PdfInfo] = useState<PdfInspectionResult | null>(null);
  const [a0PdfInfo, setA0PdfInfo] = useState<PdfInspectionResult | null>(null);
  const [pdfInspecting, setPdfInspecting] = useState<{ a4: boolean; a0: boolean }>({
    a4: false,
    a0: false,
  });
  const isParametric = data.attachmentType === "PARAMETRIC_PRESET";

  useEffect(() => {
    const url = data.dxfFileUrl;
    if (!url) {
      setDxfResult(null);
      setDxfError(null);
      setDxfLoading(false);
      return;
    }

    let cancelled = false;
    setDxfLoading(true);
    setDxfError(null);

    fetch("/api/patterns/inspect-file", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    })
      .then((res) => res.json().then((json) => ({ ok: res.ok, json })))
      .then(({ ok, json }) => {
        if (cancelled) return;
        if (!ok || !json?.success || !json?.dxf) {
          setDxfResult(null);
          setDxfError(json?.error || "تحلیل فایل DXF ناموفق بود.");
          return;
        }
        const parsed: DxfInspectionResult = json.dxf;
        setDxfResult(parsed);
        if (parsed.valid) {
          onChange({
            dxfMetadata: {
              layers: parsed.layers,
              detectedSizes: parsed.detectedSizes,
              pieceCount: parsed.pieceCount,
              boundsMm: parsed.boundsMm,
              unitLabel: parsed.unitLabel,
            },
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDxfResult(null);
          setDxfError("خطا در ارتباط با سرور برای بررسی فایل DXF.");
        }
      })
      .finally(() => {
        if (!cancelled) setDxfLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.dxfFileUrl]);

  useEffect(() => {
    const url = data.a4PdfUrl;
    if (!url) {
      setA4PdfInfo(null);
      return;
    }
    let cancelled = false;
    setPdfInspecting((prev) => ({ ...prev, a4: true }));
    fetch("/api/patterns/inspect-file", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    })
      .then((res) => res.json())
      .then((json) => {
        if (!cancelled && json?.success && json?.pdf) {
          setA4PdfInfo(json.pdf);
        }
      })
      .catch(() => null)
      .finally(() => {
        if (!cancelled) setPdfInspecting((prev) => ({ ...prev, a4: false }));
      });
    return () => {
      cancelled = true;
    };
  }, [data.a4PdfUrl]);

  useEffect(() => {
    const url = data.a0PdfUrl;
    if (!url) {
      setA0PdfInfo(null);
      return;
    }
    let cancelled = false;
    setPdfInspecting((prev) => ({ ...prev, a0: true }));
    fetch("/api/patterns/inspect-file", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    })
      .then((res) => res.json())
      .then((json) => {
        if (!cancelled && json?.success && json?.pdf) {
          setA0PdfInfo(json.pdf);
        }
      })
      .catch(() => null)
      .finally(() => {
        if (!cancelled) setPdfInspecting((prev) => ({ ...prev, a0: false }));
      });
    return () => {
      cancelled = true;
    };
  }, [data.a0PdfUrl]);

  const handleApplyDetectedSizes = (detected: string[]) => {
    if (detected.length === 0) return;
    onChange({ supportedSizes: Array.from(new Set(detected)) });
  };

  const extraSizes = data.supportedSizes.filter(
    (s) => !SUPPORTED_SIZE_OPTIONS.includes(s as (typeof SUPPORTED_SIZE_OPTIONS)[number])
  );

  const handleEaseChange = (key: "bust" | "waist" | "hip", rawVal: string) => {
    const parsed = parseFloat(toLatinDigits(rawVal));
    const safeVal = Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
    onChange({
      parametricConfig: {
        ...data.parametricConfig,
        easeOffsets: {
          ...data.parametricConfig.easeOffsets,
          [key]: safeVal,
        },
      },
    });
  };

  const handleToggleSize = (size: string) => {
    const exists = data.supportedSizes.includes(size);
    const next = exists
      ? data.supportedSizes.filter((s) => s !== size)
      : [...data.supportedSizes, size].sort((a, b) => Number(a) - Number(b));
    onChange({ supportedSizes: next });
  };

  const handleToggleFabric = (fabric: string) => {
    const exists = data.recommendedFabrics.includes(fabric);
    onChange({
      recommendedFabrics: exists
        ? data.recommendedFabrics.filter((f) => f !== fabric)
        : [...data.recommendedFabrics, fabric],
    });
  };

  const handleAddCustomFabric = () => {
    const clean = customFabricInput.trim();
    if (!clean) return;
    if (!data.recommendedFabrics.includes(clean)) {
      onChange({ recommendedFabrics: [...data.recommendedFabrics, clean] });
    }
    setCustomFabricInput("");
  };

  const handleAddStep = () => {
    onChange({
      steps: [...data.steps, { title: "", description: "" }],
    });
  };

  const handleUpdateStep = (index: number, field: "title" | "description", val: string) => {
    onChange({
      steps: data.steps.map((s, idx) => (idx === index ? { ...s, [field]: val } : s)),
    });
  };

  const handleRemoveStep = (index: number) => {
    onChange({
      steps: data.steps.filter((_, idx) => idx !== index),
    });
  };

  return (
    <div className="space-y-8 text-right" dir="rtl">
      <div>
        <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
          مرحله ۲: فایل الگو و چاپ
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
          فایل الگوی آماده خود را بارگذاری کنید یا تنظیمات پارامتریک استودیو را مشخص نمایید؛ سپس سایزها و فروش نسخه پرینت‌شده را فعال کنید.
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="space-y-3">
        <label className="block text-sm font-bold text-slate-800 dark:text-slate-200">
          نوع فایل و ارائه الگو
        </label>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => onChange({ attachmentType: "BLUEPRINT_PDF" })}
            className={`text-right p-4 rounded-2xl border transition-all ${
              !isParametric
                ? "border-teal-500 bg-teal-50/70 dark:bg-teal-950/35 ring-2 ring-teal-500/20"
                : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-black text-sm text-slate-900 dark:text-white">
                <FileText className="w-4 h-4 text-teal-600" />
                <span>آپلود فایل الگوی آماده (PDF / DXF)</span>
              </div>
              {!isParametric && (
                <span className="w-5 h-5 rounded-full bg-teal-600 text-white flex items-center justify-center">
                  <Check className="w-3 h-3" />
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
              اگر فایل الگو را با جمنی، کلو، مارولوس، ایلاستریتور یا خروجی PDF آماده دارید، اینجا آپلود کنید.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onChange({ attachmentType: "PARAMETRIC_PRESET" })}
            className={`text-right p-4 rounded-2xl border transition-all ${
              isParametric
                ? "border-teal-500 bg-teal-50/70 dark:bg-teal-950/35 ring-2 ring-teal-500/20"
                : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-black text-sm text-slate-900 dark:text-white">
                <Sliders className="w-4 h-4 text-teal-600" />
                <span>الگوی پارامتریک هوشمند استودیو</span>
              </div>
              {isParametric && (
                <span className="w-5 h-5 rounded-full bg-teal-600 text-white flex items-center justify-center">
                  <Check className="w-3 h-3" />
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
              دوز بر اساس کادر پایه و آزادی‌های شما، فایل ۱:۱ را متناسب با اندام دقیق هر خریدار تولید می‌کند.
            </p>
          </button>
        </div>
      </div>

      {/* Mode Content */}
      {!isParametric ? (
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/30 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                بارگذاری فایل‌های الگو
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                حداقل یکی از فایل‌های PDF خانگی (A4)، پلاتر (A0) یا فایل چندسایزی صنعتی (DXF جمینی/گربر) را آپلود کنید.
              </p>
            </div>
          </div>

          <FileUploadDropzone
            kind="pattern"
            folder="pattern-files"
            accept=".pdf,application/pdf"
            allowedExtensions={[".pdf"]}
            maxSizeMb={50}
            title="فایل PDF خانگی (صفحه‌بندی A4)"
            subtitle="برای چاپ با پرینتر خانگی در قطعات A4 — فایل PDF تا ۵۰ مگابایت"
            currentUrl={data.a4PdfUrl}
            onUploaded={({ url }) => onChange({ a4PdfUrl: url })}
            onClear={() => onChange({ a4PdfUrl: null })}
          />
          {pdfInspecting.a4 && (
            <div className="flex items-center gap-1.5 text-[11px] text-teal-700 dark:text-teal-300 px-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>در حال بررسی تعداد صفحات و ابعاد PDF...</span>
            </div>
          )}
          {!pdfInspecting.a4 && a4PdfInfo?.valid && (
            <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900/60 text-[11px] font-bold text-slate-700 dark:text-slate-200">
              <FileCheck2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>{a4PdfInfo.paperLabelFa}</span>
              <span className="text-slate-400">•</span>
              <span>{toPersianDigits(a4PdfInfo.pageCount)} صفحه</span>
              <span className="text-slate-400">•</span>
              <span>
                {toPersianDigits((a4PdfInfo.widthMm / 10).toFixed(1))} ×{" "}
                {toPersianDigits((a4PdfInfo.heightMm / 10).toFixed(1))} سم
              </span>
            </div>
          )}

          <FileUploadDropzone
            kind="pattern"
            folder="pattern-files"
            accept=".pdf,application/pdf"
            allowedExtensions={[".pdf"]}
            maxSizeMb={50}
            title="فایل PDF پلاتر (رول عریض A0)"
            subtitle="فایل یکپارچه جهت چاپ پلاتر و ارسال پستی برای خریداران — تا ۵۰ مگابایت"
            currentUrl={data.a0PdfUrl}
            onUploaded={({ url }) => onChange({ a0PdfUrl: url })}
            onClear={() => onChange({ a0PdfUrl: null })}
          />
          {pdfInspecting.a0 && (
            <div className="flex items-center gap-1.5 text-[11px] text-teal-700 dark:text-teal-300 px-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>در حال بررسی ابعاد رول پلاتر...</span>
            </div>
          )}
          {!pdfInspecting.a0 && a0PdfInfo?.valid && (
            <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900/60 text-[11px] font-bold text-slate-700 dark:text-slate-200">
              <FileCheck2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>{a0PdfInfo.paperLabelFa}</span>
              <span className="text-slate-400">•</span>
              <span>{toPersianDigits(a0PdfInfo.pageCount)} صفحه</span>
              <span className="text-slate-400">•</span>
              <span>
                {toPersianDigits((a0PdfInfo.widthMm / 10).toFixed(1))} ×{" "}
                {toPersianDigits((a0PdfInfo.heightMm / 10).toFixed(1))} سم
              </span>
            </div>
          )}

          <FileUploadDropzone
            kind="pattern"
            folder="pattern-files"
            accept=".dxf,.DXF"
            allowedExtensions={[".dxf"]}
            maxSizeMb={50}
            compact
            title="فایل صنعتی برش و کاد (DXF چندسایزی)"
            optionalLabel="پیشنهادی برای Gemini / Gerber"
            subtitle="با آپلود DXF، دوز لایه‌ها و سایزها را می‌خواند و برای هر خریدار فایل A4، A0 پلاتر و SVG سایز انتخابی را جداگانه تولید می‌کند."
            currentUrl={data.dxfFileUrl}
            onUploaded={({ url }) => onChange({ dxfFileUrl: url })}
            onClear={() => onChange({ dxfFileUrl: null, dxfMetadata: null })}
          />

          {(data.dxfFileUrl || dxfLoading || dxfError) && (
            <DxfPreviewPanel
              dxf={dxfResult}
              isLoading={dxfLoading}
              error={dxfError}
              onApplyDetectedSizes={handleApplyDetectedSizes}
            />
          )}

            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-teal-200/70 dark:border-teal-900/50 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-600 dark:text-slate-300 font-medium">
                فایل آماده ندارید؟ می‌توانید الگو را مستقیم در <strong className="text-teal-700 dark:text-teal-300">استودیو طراحی دوز</strong> بسازید و بفروشید.
              </span>
              <button
                type="button"
                onClick={() => onChange({ attachmentType: "PARAMETRIC_PRESET" })}
                className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-[11px] transition-colors"
              >
                ساخت با استودیو آنلاین
              </button>
            </div>

          {errors?.patternFile && (
            <p className="text-xs text-rose-600 dark:text-rose-400 font-bold">
              {errors.patternFile}
            </p>
          )}
        </div>
      ) : (
        <div className="p-5 rounded-2xl border border-teal-200/70 dark:border-teal-900/50 bg-teal-50/40 dark:bg-teal-950/15 space-y-5">
          {/* Base Block Selector */}
          <div className="space-y-2.5">
            <label className="block text-sm font-bold text-slate-800 dark:text-slate-200">
              کادر پایه الگو در استودیو
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {BASE_BLOCK_OPTIONS.map((block) => {
                const isSelected = data.baseBlock === block.id;
                return (
                  <button
                    key={block.id}
                    type="button"
                    onClick={() =>
                      onChange({
                        baseBlock: block.id,
                        parametricConfig: {
                          ...data.parametricConfig,
                          baseBlock: block.id,
                        },
                      })
                    }
                    className={`p-3 rounded-xl border text-right transition-all ${
                      isSelected
                        ? "border-teal-500 bg-white dark:bg-slate-900 ring-2 ring-teal-500/20 text-teal-900 dark:text-teal-100"
                        : "border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    <div className="text-xs font-bold">{block.label}</div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                      {block.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Friendly Ease Offsets */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <label className="text-sm font-bold text-slate-800 dark:text-slate-200">
                میزان آزادی اضافه (لقی / آزادی دوخت به سانتی‌متر)
              </label>
              <span className="text-xs text-teal-700 dark:text-teal-300 font-medium">
                روی دور کامل اندام اعمال می‌شود
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  آزادی دور سینه
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={data.parametricConfig.easeOffsets.bust}
                    onChange={(e) => handleEaseChange("bust", e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold text-left"
                  />
                  <span className="absolute right-3 top-2.5 text-xs text-slate-400">سانتی‌متر</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  آزادی دور کمر
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={data.parametricConfig.easeOffsets.waist}
                    onChange={(e) => handleEaseChange("waist", e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold text-left"
                  />
                  <span className="absolute right-3 top-2.5 text-xs text-slate-400">سانتی‌متر</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  آزادی دور باسن
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={data.parametricConfig.easeOffsets.hip}
                    onChange={(e) => handleEaseChange("hip", e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold text-left"
                  />
                  <span className="absolute right-3 top-2.5 text-xs text-slate-400">سانتی‌متر</span>
                </div>
              </div>
            </div>
          </div>

          {/* Live Embedded Studio Preview & Quick Modeling Controls */}
          <StudioPresetPreview
            baseBlock={data.baseBlock}
            method={data.draftingMethod}
            fitType={data.fitType}
            easeOffsets={data.parametricConfig.easeOffsets}
            seamAllowanceCm={data.hasSeamAllowance ? data.parametricConfig.seamAllowanceCm ?? 1.5 : 0}
            modifications={data.parametricConfig.modifications || {}}
            onChangeModifications={(nextMods) =>
              onChange({
                parametricConfig: {
                  ...data.parametricConfig,
                  modifications: nextMods,
                },
              })
            }
          />
        </div>
      )}

      {/* Seam Allowance + Supported Sizes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Supported Sizes Toggle Pills */}
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/30 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <Ruler className="w-4 h-4 text-teal-600" />
              <span>سایزبندی پشتیبانی‌شده <span className="text-rose-500">*</span></span>
            </label>
            <button
              type="button"
              onClick={() => onChange({ supportedSizes: [...SUPPORTED_SIZE_OPTIONS] })}
              className="text-xs font-bold text-teal-600 hover:underline"
            >
              انتخاب همه سایزها
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {SUPPORTED_SIZE_OPTIONS.map((size) => {
              const isSelected = data.supportedSizes.includes(size);
              return (
                <button
                  key={size}
                  type="button"
                  onClick={() => handleToggleSize(size)}
                  className={`min-w-[48px] px-3 py-2 rounded-xl text-xs font-extrabold border transition-all ${
                    isSelected
                      ? "border-teal-600 bg-teal-600 text-white shadow-sm"
                      : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-teal-400"
                  }`}
                >
                  {toPersianDigits(size)}
                </button>
              );
            })}
            {extraSizes.map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => handleToggleSize(size)}
                title="سایز شناسایی‌شده از DXF — برای حذف کلیک کنید"
                className="min-w-[48px] px-3 py-2 rounded-xl text-xs font-extrabold border border-indigo-600 bg-indigo-600 text-white shadow-sm transition-all"
              >
                {toPersianDigits(size)}
              </button>
            ))}
          </div>
          {errors?.supportedSizes && (
            <p className="text-xs text-rose-600 font-bold">{errors.supportedSizes}</p>
          )}
        </div>

        {/* Seam Allowance Toggle */}
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/30 flex items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <Scissors className="w-4 h-4 text-teal-600" />
              <span>زاپاس دوخت (حق درز) روی الگو لحاظ شده است؟</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              به خریدار اطلاع می‌دهد آیا هنگام برش روی پارچه نیاز به اضافه کردن ۱ تا ۱.۵ سانتی‌متر حق دوخت دارد یا خیر.
            </p>
          </div>

          <label className="relative inline-flex items-center cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={data.hasSeamAllowance}
              onChange={(e) => onChange({ hasSeamAllowance: e.target.checked })}
              className="sr-only peer"
            />
            <div className="w-12 h-6 bg-slate-300 dark:bg-slate-700 rounded-full peer peer-checked:bg-teal-600 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-6" />
          </label>
        </div>
      </div>

      {/* Print-on-Demand Card */}
      <div className="p-5 sm:p-6 rounded-3xl border-2 border-indigo-200 dark:border-indigo-900/60 bg-gradient-to-br from-indigo-50/70 via-white to-teal-50/40 dark:from-indigo-950/25 dark:via-slate-900 dark:to-teal-950/15 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                فروش نسخه پرینت‌شده کاغذی (چاپ پلاتر و ارسال توسط دوز بدون هزینه از سمت شما)
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                بسیاری از خیاطان ترجیح می‌دهند الگوی آماده‌ی چاپ‌شده روی کاغذ پلاتر A0 را درب منزل تحویل بگیرند. دوز چاپ و ارسال پستی را انجام می‌دهد و شما ۱۵٪ حق‌التالیف چاپ هم دریافت می‌کنید!
              </p>
            </div>
          </div>

          <label className="relative inline-flex items-center cursor-pointer shrink-0 self-end sm:self-center">
            <input
              type="checkbox"
              checked={data.printEnabled}
              onChange={(e) => onChange({ printEnabled: e.target.checked })}
              className="sr-only peer"
            />
            <div className="w-14 h-7 bg-slate-300 dark:bg-slate-700 rounded-full peer peer-checked:bg-indigo-600 after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-white after:rounded-full after:h-[22px] after:w-[22px] after:transition-all peer-checked:after:translate-x-7" />
          </label>
        </div>

        {data.printEnabled && (
          <div className="pt-4 border-t border-indigo-100 dark:border-indigo-900/40 grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                تعرفه چاپ پلاتر کاغذی (تومان)
              </label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={data.printAddonPrice}
                  onChange={(e) => {
                    const digits = toLatinDigits(e.target.value).replace(/[^\d]/g, "");
                    onChange({
                      printAddonPrice: Math.max(0, Number(digits) || 0),
                    });
                  }}
                  className="w-full px-4 py-2.5 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900 text-sm font-bold text-left"
                />
                <span className="absolute right-3.5 top-2.5 text-xs text-slate-400">تومان</span>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {[110000, 140000, 165000, 190000].map((presetPrice) => (
                  <button
                    key={presetPrice}
                    type="button"
                    onClick={() => onChange({ printAddonPrice: presetPrice })}
                    className={`text-[11px] px-2.5 py-1 rounded-lg border transition-colors ${
                      data.printAddonPrice === presetPrice
                        ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-200 font-bold"
                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-900"
                    }`}
                  >
                    {formatToman(presetPrice)}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-indigo-100 dark:border-indigo-900/50 text-xs space-y-1">
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                <span>سهم حق‌التالیف چاپ شما (۱۵٪):</span>
                <span className="font-black text-indigo-700 dark:text-indigo-300">
                  +{formatToman(Math.floor(data.printAddonPrice * 0.15))}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                بدون کسر هیچ هزینه چاپ، کاغذ یا پست از موجودی شما.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Optional Recommended Fabrics & Pattern Steps */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Recommended Fabrics */}
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-teal-600" />
              <span>پارچه‌های پیشنهادی و متراژ</span>
            </label>
            <span className="text-[11px] text-slate-400">اختیاری</span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {RECOMMENDED_FABRIC_SUGGESTIONS.map((fabric) => {
              const active = data.recommendedFabrics.includes(fabric);
              return (
                <button
                  key={fabric}
                  type="button"
                  onClick={() => handleToggleFabric(fabric)}
                  className={`text-xs px-2.5 py-1 rounded-lg border transition-all ${
                    active
                      ? "border-teal-500 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-200 font-bold"
                      : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400"
                  }`}
                >
                  {fabric}
                </button>
              );
            })}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={customFabricInput}
              onChange={(e) => setCustomFabricInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddCustomFabric();
                }
              }}
              placeholder="افزودن نام پارچه دیگر (مثلاً بوکلته)"
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
            <button
              type="button"
              onClick={handleAddCustomFabric}
              className="px-3 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-bold"
            >
              افزودن
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                متراژ تقریبی عرض ۱۵۰ (متر)
              </label>
              <input
                type="number"
                step="0.1"
                min="0.5"
                value={data.bolt150cmLengthMeters}
                onChange={(e) =>
                  onChange({ bolt150cmLengthMeters: Math.max(0.5, parseFloat(e.target.value) || 2) })
                }
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-left"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                متراژ تقریبی عرض ۱۱۰ (متر)
              </label>
              <input
                type="number"
                step="0.1"
                min="0.5"
                value={data.bolt110cmLengthMeters}
                onChange={(e) =>
                  onChange({ bolt110cmLengthMeters: Math.max(0.5, parseFloat(e.target.value) || 3) })
                }
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-left"
              />
            </div>
          </div>
        </div>

        {/* Optional Sewing / Drafting Steps Repeater */}
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <label className="text-sm font-bold text-slate-800 dark:text-slate-200">
                مراحل راهنمای برش و دوخت
              </label>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">اختیاری — راهنمای گام‌به‌گام برای خریدار</p>
            </div>
            <button
              type="button"
              onClick={handleAddStep}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-xs font-bold hover:bg-teal-100"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>افزودن مرحله</span>
            </button>
          </div>

          {data.steps.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              در صورت تمایل می‌توانید مراحل کلیدی دوخت (مثل دوخت یقه، آسترکشی یا جاگذاری زیپ) را اضافه کنید.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-64 overflow-y-auto pl-1">
              {data.steps.map((step, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-teal-600">
                      مرحله {toPersianDigits(idx + 1)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveStep(idx)}
                      className="text-rose-500 hover:text-rose-600 p-1"
                      title="حذف مرحله"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={step.title}
                    onChange={(e) => handleUpdateStep(idx, "title", e.target.value)}
                    placeholder="عنوان کوتاه مرحله (مثال: چسباندن لایی و دوخت یقه)"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950 text-xs font-bold"
                  />
                  <textarea
                    rows={2}
                    value={step.description}
                    onChange={(e) => handleUpdateStep(idx, "description", e.target.value)}
                    placeholder="توضیح کوتاه اجرایی..."
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950 text-xs resize-none"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
