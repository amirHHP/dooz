'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { MarketplacePattern } from '@/types/marketplace';
import { formatToman, toPersianDigits } from '@/lib/format';
import {
  Download,
  Printer,
  Scissors,
  ShoppingBag,
  ShieldCheck,
  Lock,
  CheckCircle2,
  FileDown,
  Truck,
  Sparkles,
} from 'lucide-react';

export interface PatternBuyBoxProps {
  pattern: MarketplacePattern;
  hasPurchased: boolean;
  isCreator: boolean;
  isLoggedIn: boolean;
}

const SHIPPING_COST_TOMAN = 55000;

const FORMAT_LABELS: Record<string, string> = {
  A4_PDF: 'PDF خانگی (کاشی‌بندی A4)',
  A0_PDF: 'PDF پلاتر ۱:۱ (سایز A0)',
  SVG: 'فایل برداری SVG',
  DXF: 'فایل برش صنعتی DXF',
};

export function PatternBuyBox({
  pattern,
  hasPurchased,
  isCreator,
  isLoggedIn,
}: PatternBuyBoxProps) {
  const printEnabled = pattern.printEnabled !== false;
  const printAddonPrice = pattern.printAddonPrice ?? 140000;
  const isFree = pattern.price === 0;
  const canAccessDigital = isFree || hasPurchased || isCreator;

  const [selectedFormat, setSelectedFormat] = useState<'DIGITAL' | 'PRINTED'>('DIGITAL');

  const digitalPriceForUser = hasPurchased || isFree ? 0 : pattern.price;
  const printedTotalForUser = digitalPriceForUser + printAddonPrice + SHIPPING_COST_TOMAN;

  const availableFormats =
    Array.isArray(pattern.fileFormats) && pattern.fileFormats.length > 0
      ? pattern.fileFormats
      : ['A4_PDF', 'A0_PDF', 'SVG', 'DXF'];

  const studioUrl = `/studio?block=${encodeURIComponent(
    pattern.baseBlock || 'BODICE'
  )}&method=${encodeURIComponent(pattern.draftingMethod || 'MULLER')}&preset=${encodeURIComponent(
    pattern.slug
  )}`;

  const digitalCheckoutUrl = `/checkout?patternId=${encodeURIComponent(pattern.id)}&format=DIGITAL`;
  const printedCheckoutUrl = `/checkout?patternId=${encodeURIComponent(pattern.id)}&format=PRINTED`;

  return (
    <div className="rounded-3xl border bg-card p-5 sm:p-6 shadow-md space-y-5">
      {/* Ownership / Access Banner */}
      {canAccessDigital && (
        <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 p-3.5 flex items-center gap-2.5 text-xs font-bold text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>
            {isCreator
              ? 'شما طراح این الگو هستید — دسترسی کامل به فایل‌ها و استودیو فعال است.'
              : hasPurchased
              ? 'شما مالک این الگو هستید — دانلود تمام فرمت‌ها و استودیو برای شما فعال است.'
              : 'این الگو رایگان است — می‌توانید بلافاصله فایل‌ها را دانلود یا در استودیو شخصی‌سازی کنید.'}
          </span>
        </div>
      )}

      {/* Format Switcher */}
      <div className="space-y-2.5">
        <span className="text-xs font-bold text-muted-foreground block">
          انتخاب روش دریافت الگو:
        </span>

        <div className="grid grid-cols-1 gap-2.5">
          {/* Option 1: Digital */}
          <button
            type="button"
            onClick={() => setSelectedFormat('DIGITAL')}
            className={`w-full text-right rounded-2xl border p-4 transition-all flex items-start justify-between gap-3 ${
              selectedFormat === 'DIGITAL'
                ? 'border-primary bg-primary/5 ring-2 ring-primary/20 shadow-sm'
                : 'border-border bg-background hover:bg-muted/40'
            }`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`mt-0.5 h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${
                  selectedFormat === 'DIGITAL'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                <FileDown className="h-4 w-4" />
              </div>
              <div className="space-y-0.5">
                <div className="text-sm font-extrabold text-foreground">
                  ۱) فایل دیجیتال آنی (A4 / A0 / DXF)
                </div>
                <p className="text-[11px] text-muted-foreground">
                  دانلود فوری پس از تایید + شخصی‌سازی اندازه در استودیو آنلاین
                </p>
              </div>
            </div>

            <div className="text-left shrink-0">
              {hasPurchased ? (
                <span className="inline-block text-xs font-black text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-1 rounded-lg">
                  خریداری شده
                </span>
              ) : isFree ? (
                <span className="inline-block text-sm font-black text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-1 rounded-lg">
                  رایگان
                </span>
              ) : (
                <span className="text-base font-black text-primary font-mono">
                  {formatToman(pattern.price)}
                </span>
              )}
            </div>
          </button>

          {/* Option 2: Printed Paper + Free Digital */}
          {printEnabled && (
            <button
              type="button"
              onClick={() => setSelectedFormat('PRINTED')}
              className={`w-full text-right rounded-2xl border p-4 transition-all flex items-start justify-between gap-3 ${
                selectedFormat === 'PRINTED'
                  ? 'border-teal-600 bg-teal-50/50 dark:bg-teal-950/30 ring-2 ring-teal-500/20 shadow-sm'
                  : 'border-border bg-background hover:bg-muted/40'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`mt-0.5 h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${
                    selectedFormat === 'PRINTED'
                      ? 'bg-teal-600 text-white'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  <Printer className="h-4 w-4" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-sm font-extrabold text-foreground">
                    ۲) نسخه پرینت‌شده کاغذی A0 (ارسال پستی + فایل دیجیتال رایگان)
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    چاپ پلاتر سایز واقعی ۱:۱ با انتخاب سایزهای دلخواه و ارسال با پست پیشتاز
                  </p>
                </div>
              </div>

              <div className="text-left shrink-0">
                <span className="text-base font-black text-teal-700 dark:text-teal-300 font-mono block">
                  {formatToman(printedTotalForUser)}
                </span>
                <span className="text-[10px] text-muted-foreground">شامل چاپ و ارسال</span>
              </div>
            </button>
          )}
        </div>
      </div>

      {/* Transparent Price Breakdown when PRINTED is selected */}
      {selectedFormat === 'PRINTED' && printEnabled && (
        <div className="rounded-2xl border bg-muted/30 p-4 space-y-2 text-xs">
          <div className="flex items-center justify-between text-muted-foreground">
            <span>قیمت فایل الگوی پایه:</span>
            <span className="font-mono font-bold text-foreground">
              {hasPurchased
                ? '۰ تومان (مالکیت قبلی شما)'
                : isFree
                ? '۰ تومان (رایگان)'
                : formatToman(pattern.price)}
            </span>
          </div>
          <div className="flex items-center justify-between text-muted-foreground">
            <span>هزینه چاپ پلاتر A0 و بسته‌بندی:</span>
            <span className="font-mono font-bold text-foreground">
              {formatToman(printAddonPrice)}
            </span>
          </div>
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Truck className="h-3.5 w-3.5 text-teal-600" />
              هزینه ارسال پست پیشتاز:
            </span>
            <span className="font-mono font-bold text-foreground">
              {formatToman(SHIPPING_COST_TOMAN)}
            </span>
          </div>
          <div className="pt-2 border-t flex items-center justify-between font-black text-sm">
            <span className="text-foreground">جمع کل شفاف:</span>
            <span className="text-teal-700 dark:text-teal-300 font-mono">
              {formatToman(printedTotalForUser)}
            </span>
          </div>
        </div>
      )}

      {/* Action Area with Strict Paywall Enforcement */}
      {selectedFormat === 'DIGITAL' ? (
        canAccessDigital ? (
          <div className="space-y-3">
            {/* Download Buttons */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-foreground block">
                دانلود مستقیم فایل‌های الگو (مقیاس ۱:۱):
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {availableFormats.map((fmt) => (
                  <a
                    key={fmt}
                    href={`/api/patterns/${encodeURIComponent(pattern.id)}/download?format=${encodeURIComponent(
                      fmt
                    )}`}
                    download
                    className="inline-flex items-center justify-between gap-2 rounded-xl border border-primary/25 bg-primary/5 hover:bg-primary hover:text-primary-foreground px-3.5 py-2.5 text-xs font-bold text-primary transition-colors"
                  >
                    <span className="truncate">{FORMAT_LABELS[fmt] || fmt}</span>
                    <Download className="h-4 w-4 shrink-0" />
                  </a>
                ))}
              </div>
            </div>

            {/* Studio Customization Button */}
            <Link
              href={studioUrl}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-extrabold text-primary-foreground hover:bg-primary/90 transition-all shadow-md"
            >
              <Scissors className="h-4 w-4" />
              <span>شخصی‌سازی در استودیو آنلاین</span>
            </Link>

            {/* Option to also order printed copy */}
            {printEnabled && (
              <Link
                href={printedCheckoutUrl}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-teal-600/30 bg-teal-50/50 dark:bg-teal-950/30 hover:bg-teal-100/70 px-5 py-2.5 text-xs font-bold text-teal-800 dark:text-teal-200 transition-colors"
              >
                <Printer className="h-4 w-4 text-teal-600" />
                <span>
                  سفارش نسخه پرینت‌شده کاغذی A0 ({formatToman(printAddonPrice + SHIPPING_COST_TOMAN)})
                </span>
              </Link>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {/* Paywall Lock Notice */}
            <div className="rounded-2xl bg-muted/40 border p-3.5 flex items-start gap-2.5 text-xs text-muted-foreground leading-relaxed">
              <Lock className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <span>
                فایل‌های دانلودی (PDF و DXF) و دسترسی شخصی‌سازی در استودیو آنلاین پس از خرید بلافاصله در کتابخانه شما فعال می‌شوند.
              </span>
            </div>

            <Link
              href={digitalCheckoutUrl}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3.5 text-sm font-extrabold text-primary-foreground hover:bg-primary/90 transition-all shadow-lg shadow-primary/20"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>خرید فایل دیجیتال ({formatToman(pattern.price)})</span>
            </Link>

            {!isLoggedIn && (
              <p className="text-[11px] text-center text-muted-foreground">
                قبلاً خریده‌اید؟{' '}
                <Link
                  href={`/login?callbackUrl=${encodeURIComponent(`/marketplace/${pattern.slug}`)}`}
                  className="text-primary font-bold hover:underline"
                >
                  وارد حساب خود شوید
                </Link>
              </p>
            )}
          </div>
        )
      ) : (
        /* PRINTED FORMAT SELECTED */
        <div className="space-y-3">
          <Link
            href={printedCheckoutUrl}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-teal-600 hover:bg-teal-700 px-5 py-3.5 text-sm font-extrabold text-white transition-all shadow-lg shadow-teal-600/20"
          >
            <Printer className="h-4 w-4" />
            <span>سفارش نسخه پرینت‌شده و ارسال پستی ({formatToman(printedTotalForUser)})</span>
          </Link>

          {canAccessDigital && (
            <div className="rounded-xl border bg-background p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="h-3.5 w-3.5" />
                  فایل‌های دیجیتال شما هم‌اکنون فعال است:
                </span>
                <Link href={studioUrl} className="text-primary hover:underline">
                  باز کردن در استودیو
                </Link>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {availableFormats.map((fmt) => (
                  <a
                    key={fmt}
                    href={`/api/patterns/${encodeURIComponent(pattern.id)}/download?format=${encodeURIComponent(
                      fmt
                    )}`}
                    download
                    className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-muted hover:bg-primary hover:text-primary-foreground transition-colors"
                  >
                    <Download className="h-3 w-3" />
                    <span>{fmt.replace('_', ' ')}</span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Guarantees Row */}
      <div className="pt-2 border-t flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
          مقیاس دقیق ۱:۱ با کالیبراسیون ۵cm
        </span>
        <span className="inline-flex items-center gap-1">
          <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
          {pattern.hasSeamAllowance !== false ? 'همراه با حق درز دوخت' : 'الگوی خالص بدون حق درز'}
        </span>
      </div>
    </div>
  );
}
