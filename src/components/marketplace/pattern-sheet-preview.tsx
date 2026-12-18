'use client';

import React, { useMemo } from 'react';
import { MarketplacePattern } from '@/types/marketplace';
import { IRANIAN_SIZE_PRESETS } from '@/components/studio/constants';
import { toPersianDigits } from '@/lib/format';
import { FileText, Ruler, CheckCircle2, AlertCircle, Layers, Printer } from 'lucide-react';

export interface PatternSheetPreviewProps {
  pattern: MarketplacePattern;
}

const FORMAT_DETAILS: Record<
  string,
  { title: string; subtitle: string; badge: string }
> = {
  A4_PDF: {
    title: 'نسخه خانگی A4',
    subtitle: 'کاشی‌بندی با مربع کالیبراسیون ۵×۵ cm',
    badge: 'PDF A4',
  },
  A0_PDF: {
    title: 'نسخه پلاتر A0',
    subtitle: 'نقشه یکپارچه چاپ پلاتر بدون چسب',
    badge: 'PDF A0',
  },
  SVG: {
    title: 'فایل برداری SVG',
    subtitle: 'مناسب ویرایش در نرم‌افزارهای گرافیکی',
    badge: 'SVG',
  },
  DXF: {
    title: 'فایل برش صنعتی DXF',
    subtitle: 'استاندارد دستگاه‌های پلاتر و برش لیزر',
    badge: 'DXF',
  },
};

function getPiecesForCategory(category: string, baseBlock?: string | null): string[] {
  if (category === 'SKIRTS' || baseBlock === 'SKIRT') {
    return ['تکه پیش دامن', 'تکه پشت دامن', 'نوار کمری و سجاف'];
  }
  if (category === 'TROUSERS' || baseBlock === 'TROUSER') {
    return ['تکه پیش شلوار', 'تکه پشت شلوار', 'کمری و کیسه جیب'];
  }
  if (category === 'TOPS_BLOUSES' || baseBlock === 'SLEEVE') {
    return ['تکه پیش و پشت بالاتنه', 'آستین و مچی', 'یقه و سجاف دکمه‌خور'];
  }
  return ['پیش و پشت بالاتنه', 'آستین دو تکه / رگلان', 'یقه، سجاف و جیب'];
}

function getMeasurementsForSize(sz: string): {
  size: string;
  bust: number;
  waist: number;
  hip: number;
  shoulder: number;
} {
  const preset = IRANIAN_SIZE_PRESETS.find((p) => p.size === sz);
  if (preset) {
    return {
      size: sz,
      bust: preset.measurements.bust,
      waist: preset.measurements.waist,
      hip: preset.measurements.hip,
      shoulder: preset.measurements.shoulder,
    };
  }
  const n = Number(sz);
  if (Number.isFinite(n) && n >= 34 && n <= 56) {
    const delta = (n - 38) * 2;
    return {
      size: sz,
      bust: 88 + delta,
      waist: 70 + delta,
      hip: 94 + delta,
      shoulder: Number((12.5 + (n - 38) * 0.25).toFixed(1)),
    };
  }
  return { size: sz, bust: 88, waist: 70, hip: 94, shoulder: 12.5 };
}

export function PatternSheetPreview({ pattern }: PatternSheetPreviewProps) {
  const formats =
    Array.isArray(pattern.fileFormats) && pattern.fileFormats.length > 0
      ? pattern.fileFormats
      : ['A4_PDF', 'A0_PDF'];

  const sizes =
    Array.isArray(pattern.supportedSizes) && pattern.supportedSizes.length > 0
      ? pattern.supportedSizes
      : ['36', '38', '40', '42', '44', '46'];

  const hasSeamAllowance = pattern.hasSeamAllowance !== false;
  const pieces = getPiecesForCategory(pattern.category, pattern.baseBlock);

  const sizeChartRows = useMemo(
    () => sizes.map((sz) => getMeasurementsForSize(sz)),
    [sizes]
  );

  const fitLabel =
    pattern.fitType === 'TIGHT'
      ? 'تنخور جذب (اندامی)'
      : pattern.fitType === 'LOOSE'
      ? 'تنخور آزاد (راحت)'
      : 'تنخور کلاسیک (استاندارد)';

  return (
    <div className="rounded-2xl border bg-card p-6 shadow-sm space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4">
        <div className="flex items-center gap-2.5">
          <Layers className="h-5 w-5 text-primary" />
          <div>
            <h3 className="text-lg font-bold text-foreground">
              مشخصات شیت الگو، فرمت‌ها و جدول سایزبندی
            </h3>
            <p className="text-xs text-muted-foreground">
              پیش‌نمایش قطعات موجود در بسته الگو و جدول دقیق اندازه‌های بدن (به سانتی‌متر)
            </p>
          </div>
        </div>

        {/* Seam Allowance Badge */}
        {hasSeamAllowance ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 px-3 py-1.5 rounded-xl self-start sm:self-auto">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>دارای حق درز و زاپاس دوخت استاندارد</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 px-3 py-1.5 rounded-xl self-start sm:self-auto">
            <AlertCircle className="h-4 w-4 text-amber-600" />
            <span>الگوی خالص بدون حق درز</span>
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Right: Formats & Sizes */}
        <div className="lg:col-span-7 space-y-5">
          {/* File Formats */}
          <div className="space-y-2.5">
            <span className="text-xs font-bold text-muted-foreground block">
              فرمت‌های فایل شامل‌شده در دانلود:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {formats.map((fmt) => {
                const meta = FORMAT_DETAILS[fmt] || {
                  title: fmt,
                  subtitle: 'فایل الگوی استاندارد',
                  badge: fmt,
                };
                return (
                  <div
                    key={fmt}
                    className="rounded-xl border bg-muted/20 p-3 flex items-center gap-3"
                  >
                    <div className="h-9 px-2 rounded-lg bg-primary/10 text-primary font-mono text-[11px] font-black flex items-center justify-center shrink-0">
                      {meta.badge}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-foreground truncate">{meta.title}</p>
                      <p className="text-[11px] text-muted-foreground truncate">{meta.subtitle}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Supported Sizes */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-muted-foreground">
                سایزهای قابل دانلود و چاپ:
              </span>
              <span className="text-[11px] text-primary font-bold">{fitLabel}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {sizes.map((sz) => (
                <span
                  key={sz}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border bg-background text-xs font-extrabold font-mono text-foreground shadow-sm"
                >
                  <Ruler className="h-3 w-3 text-primary" />
                  <span>{toPersianDigits(sz)}</span>
                </span>
              ))}
            </div>
          </div>

          {/* Included Pattern Pieces */}
          <div className="space-y-2">
            <span className="text-xs font-bold text-muted-foreground block">
              قطعات اصلی داخل شیت الگو:
            </span>
            <div className="flex flex-wrap gap-2">
              {pieces.map((piece) => (
                <span
                  key={piece}
                  className="inline-flex items-center gap-1.5 text-xs bg-muted px-3 py-1.5 rounded-xl font-semibold text-foreground"
                >
                  <FileText className="h-3.5 w-3.5 text-primary" />
                  <span>{piece}</span>
                </span>
              ))}
              {pattern.printEnabled !== false && (
                <span className="inline-flex items-center gap-1.5 text-xs bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-200 border border-teal-200 dark:border-teal-800 px-3 py-1.5 rounded-xl font-bold">
                  <Printer className="h-3.5 w-3.5 text-teal-600" />
                  <span>قابل سفارش به صورت پلات کاغذی A0</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Left: Schematic Plotter Sheet Preview */}
        <div className="lg:col-span-5 rounded-2xl border bg-slate-50 dark:bg-slate-950/50 p-4 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] text-muted-foreground font-mono">
            <span>A0 / A4 Master Sheet Preview</span>
            <span className="text-emerald-600 font-bold">Scale 1:1</span>
          </div>

          <div className="w-full aspect-[4/3] rounded-xl border bg-white dark:bg-slate-900 p-2 flex items-center justify-center">
            <svg viewBox="0 0 360 240" className="w-full h-full">
              <rect
                x="8"
                y="8"
                width="344"
                height="224"
                rx="6"
                fill="#FFFFFF"
                stroke="#CBD5E1"
                strokeWidth="1.5"
                strokeDasharray="6,4"
              />
              <path
                d="M28,36 L75,28 L108,52 L98,95 L112,205 L28,205 Z"
                fill="#F5F3FF"
                stroke="#7C3AED"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <line x1="65" y1="60" x2="65" y2="180" stroke="#7C3AED" strokeWidth="1.2" />
              <polygon points="65,55 61,63 69,63" fill="#7C3AED" />
              <text x="68" y="135" fontSize="9" fontFamily="Vazirmatn" textAnchor="middle" fill="#4C1D95">
                تکه پیش
              </text>

              <path
                d="M132,32 L182,28 L210,55 L202,95 L212,205 L132,205 Z"
                fill="#F0FDFA"
                stroke="#0D9488"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <line x1="170" y1="60" x2="170" y2="180" stroke="#0D9488" strokeWidth="1.2" />
              <polygon points="170,55 166,63 174,63" fill="#0D9488" />
              <text x="172" y="135" fontSize="9" fontFamily="Vazirmatn" textAnchor="middle" fill="#134E4A">
                تکه پشت
              </text>

              <path
                d="M234,42 Q268,18 302,42 L292,145 L244,145 Z"
                fill="#EFF6FF"
                stroke="#2563EB"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <text x="268" y="96" fontSize="9" fontFamily="Vazirmatn" textAnchor="middle" fill="#1E3A8A">
                تکه تکمیلی
              </text>

              <rect
                x="244"
                y="164"
                width="48"
                height="48"
                fill="#FEF3C7"
                stroke="#D97706"
                strokeWidth="1.6"
              />
              <text x="268" y="186" fontSize="8" fontFamily="monospace" textAnchor="middle" fill="#92400E">
                5×5 cm
              </text>
              <text x="268" y="200" fontSize="7" fontFamily="Vazirmatn" textAnchor="middle" fill="#92400E">
                تست مقیاس
              </text>
            </svg>
          </div>

          <p className="text-[11px] text-muted-foreground text-center">
            خطوط راستا (Grainline)، چرت‌های کنترل و کادر کالیبراسیون ۵ سانتی‌متری در خروجی درج شده‌اند.
          </p>
        </div>
      </div>

      {/* Standard Anthropometric Size Chart Table */}
      <div className="pt-4 border-t space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-extrabold text-foreground">
            جدول راهنمای سایزبندی استاندارد الگو (بر حسب سانتی‌متر)
          </h4>
          <span className="text-[11px] text-muted-foreground">
            اندازه‌ها مربوط به دور اندام خالص بدون احتساب آزادی مدل است
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-xs text-center">
            <thead className="bg-muted/60 text-muted-foreground font-bold">
              <tr>
                <th className="py-2.5 px-3">سایز</th>
                <th className="py-2.5 px-3">دور سینه (cm)</th>
                <th className="py-2.5 px-3">دور کمر (cm)</th>
                <th className="py-2.5 px-3">دور باسن (cm)</th>
                <th className="py-2.5 px-3">طول سرشانه (cm)</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {sizeChartRows.map((row) => (
                <tr key={row.size} className="hover:bg-muted/30 transition-colors">
                  <td className="py-2 px-3 font-mono font-black text-primary">
                    {toPersianDigits(row.size)}
                  </td>
                  <td className="py-2 px-3 font-mono font-semibold text-foreground">
                    {toPersianDigits(row.bust)}
                  </td>
                  <td className="py-2 px-3 font-mono font-semibold text-foreground">
                    {toPersianDigits(row.waist)}
                  </td>
                  <td className="py-2 px-3 font-mono font-semibold text-foreground">
                    {toPersianDigits(row.hip)}
                  </td>
                  <td className="py-2 px-3 font-mono font-semibold text-foreground">
                    {toPersianDigits(row.shoulder)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
