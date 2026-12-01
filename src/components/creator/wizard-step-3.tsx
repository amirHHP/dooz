"use client";

import React from "react";
import {
  CheckCircle2,
  Coins,
  Loader2,
  Printer,
  Save,
  Send,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";
import { calculatePurchaseSplit } from "@/lib/ledger";
import { formatToman, toLatinDigits, toPersianDigits } from "@/lib/format";
import { PatternWizardFormData } from "@/components/creator/wizard-types";
import { CATEGORY_LABELS_FA, ProductCategory } from "@/types/marketplace";
import { METHOD_LABEL_FA } from "@/components/creator/creator-constants";

interface WizardStep3Props {
  data: PatternWizardFormData;
  onChange: (fields: Partial<PatternWizardFormData>) => void;
  errors?: Record<string, string>;
  submitError?: string | null;
  onSaveDraft: () => void;
  onPublish: () => void;
  isSubmitting: boolean;
}

export function WizardStep3({
  data,
  onChange,
  errors,
  submitError,
  onSaveDraft,
  onPublish,
  isSubmitting,
}: WizardStep3Props) {
  const isFree = data.price === 0;
  const digitalSplit = calculatePurchaseSplit(data.price);
  const printRoyaltyToman = data.printEnabled ? Math.floor(data.printAddonPrice * 0.15) : 0;
  const totalPrintedCreatorEarnings = digitalSplit.creatorEarningsToman + printRoyaltyToman;
  const buyerPrintedPatternAndPrintTotal = data.price + (data.printEnabled ? data.printAddonPrice : 0);

  const handlePriceInput = (raw: string) => {
    const digits = toLatinDigits(raw).replace(/[^\d]/g, "");
    const clean = Math.max(0, Number(digits) || 0);
    onChange({ price: clean });
  };

  const handleToggleFree = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      onChange({ price: 0 });
    } else {
      onChange({ price: 220000 });
    }
  };

  return (
    <div className="space-y-8 text-right" dir="rtl">
      <div>
        <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
          مرحله ۳: قیمت‌گذاری و درآمد
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
          قیمت فایل الگوی خود را تعیین کنید و سهم دقیق خودتان را از فروش فایل دیجیتال و نسخه پرینت‌شده ببینید.
        </p>
      </div>

      {/* Free Toggle */}
      <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex items-center justify-between gap-4">
        <div>
          <div className="font-bold text-sm text-slate-900 dark:text-white">
            انتشار رایگان فایل الگو (برای معرفی برند و جذب خریدار)
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            الگوهای رایگان فایل دیجیتال را رایگان در دسترس کاربران می‌گذارند؛ در صورت فعال بودن چاپ، حق‌التالیف نسخه پرینت‌شده همچنان به شما تعلق می‌گیرد.
          </p>
        </div>
        <label className="relative inline-flex items-center cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={isFree}
            onChange={handleToggleFree}
            className="sr-only peer"
          />
          <div className="w-12 h-6 bg-slate-300 dark:bg-slate-700 rounded-full peer peer-checked:bg-teal-600 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-6" />
        </label>
      </div>

      {/* Price Input & Quick Chips */}
      {!isFree && (
        <div className="space-y-3">
          <label className="block text-sm font-bold text-slate-800 dark:text-slate-200">
            قیمت فروش فایل دیجیتال الگو (تومان) <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              value={data.price}
              onChange={(e) => handlePriceInput(e.target.value)}
              placeholder="250000"
              className="w-full px-4 py-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500 text-base font-black text-left"
            />
            <span className="absolute right-4 top-3.5 text-sm text-slate-400 font-semibold">
              تومان
            </span>
          </div>
          {errors?.price && (
            <p className="text-xs text-rose-600 font-bold">{errors.price}</p>
          )}

          <div className="flex flex-wrap gap-2">
            {[100000, 180000, 250000, 350000, 450000].map((quick) => (
              <button
                key={quick}
                type="button"
                onClick={() => onChange({ price: quick })}
                className={`text-xs px-3.5 py-2 rounded-xl border transition-all ${
                  data.price === quick
                    ? "border-teal-500 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-200 font-black shadow-sm"
                    : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                {formatToman(quick)}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Dual Revenue Breakdown Card */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Card A: Digital Sale Breakdown */}
        <div className="p-5 rounded-3xl border border-teal-200 dark:border-teal-900/60 bg-gradient-to-br from-teal-50/70 to-emerald-50/30 dark:from-teal-950/25 dark:to-emerald-950/15 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-black text-sm text-teal-950 dark:text-teal-100">
              <Coins className="w-4 h-4 text-teal-600" />
              <span>فروش فایل دیجیتال</span>
            </div>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-teal-100 dark:bg-teal-900/70 text-teal-800 dark:text-teal-200">
              ۸۰٪ سهم طراح / ۲۰٪ کارمزد دوز
            </span>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between py-1.5 border-b border-teal-100 dark:border-teal-900/40">
              <span className="text-slate-600 dark:text-slate-300">قیمت الگو برای خریدار:</span>
              <span className="font-bold text-slate-900 dark:text-white">
                {isFree ? "رایگان" : formatToman(digitalSplit.priceToman)}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-teal-100 dark:border-teal-900/40">
              <span className="text-slate-600 dark:text-slate-300">کارمزد پلتفرم دوز (۲۰٪):</span>
              <span className="font-semibold text-slate-500 dark:text-slate-400">
                {formatToman(digitalSplit.platformFeeToman)}
              </span>
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="font-bold text-emerald-800 dark:text-emerald-300">
                درآمد خالص شما به ازای هر فروش دیجیتال:
              </span>
              <span className="text-lg font-black text-emerald-700 dark:text-emerald-300">
                {formatToman(digitalSplit.creatorEarningsToman)}
              </span>
            </div>
          </div>
        </div>

        {/* Card B: Printed Version Breakdown */}
        <div
          className={`p-5 rounded-3xl border space-y-4 ${
            data.printEnabled
              ? "border-indigo-200 dark:border-indigo-900/60 bg-gradient-to-br from-indigo-50/70 to-slate-50/60 dark:from-indigo-950/25 dark:to-slate-900"
              : "border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 opacity-75"
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-black text-sm text-indigo-950 dark:text-indigo-100">
              <Printer className="w-4 h-4 text-indigo-600" />
              <span>فروش نسخه پرینت‌شده</span>
            </div>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-200">
              {data.printEnabled ? "۸۰٪ الگو + ۱۵٪ حق‌التالیف چاپ" : "غیرفعال در مرحله ۲"}
            </span>
          </div>

          {data.printEnabled ? (
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between py-1.5 border-b border-indigo-100 dark:border-indigo-900/40">
                <span className="text-slate-600 dark:text-slate-300">
                  پرداختی خریدار (الگو + پلاتر کاغذی):
                </span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {formatToman(buyerPrintedPatternAndPrintTotal)}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-indigo-100 dark:border-indigo-900/40">
                <span className="text-slate-600 dark:text-slate-300">
                  ۸۰٪ قیمت پایه + ۱۵٪ حق چاپ ({formatToman(data.printAddonPrice)}):
                </span>
                <span className="font-bold text-indigo-700 dark:text-indigo-300">
                  {formatToman(digitalSplit.creatorEarningsToman)} + {formatToman(printRoyaltyToman)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="font-bold text-indigo-900 dark:text-indigo-200">
                  درآمد خالص شما از هر سفارش پرینت‌شده:
                </span>
                <span className="text-lg font-black text-indigo-700 dark:text-indigo-300">
                  {formatToman(totalPrintedCreatorEarnings)}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 pt-1">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>بدون کسر هزینه چاپ، کاغذ یا پست از طراح!</span>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              فروش نسخه پرینت‌شده برای این الگو غیرفعال است. در صورت تمایل می‌توانید به مرحله ۲ برگردید و بدون هیچ هزینه‌ای آن را فعال کنید تا خیاطان امکان سفارش کاغذی پلاتر را داشته باشند.
            </p>
          )}
        </div>
      </div>

      {/* Summary Checklist Card */}
      <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/30 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="w-16 h-16 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 shrink-0">
          <img src={data.coverImage} alt={data.title || "کاور الگو"} className="w-full h-full object-cover" />
        </div>
        <div className="flex-1 min-w-0 space-y-1">
          <div className="font-black text-sm text-slate-900 dark:text-white truncate">
            {data.title || "عنوان الگو وارد نشده"}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span>{CATEGORY_LABELS_FA[data.category as ProductCategory] || data.category}</span>
            <span>•</span>
            <span>متد {METHOD_LABEL_FA[data.draftingMethod] || data.draftingMethod}</span>
            <span>•</span>
            <span>
              سایزها: {data.supportedSizes.map((s) => toPersianDigits(s)).join("، ")}
            </span>
            <span>•</span>
            <span>{data.hasSeamAllowance ? "دارای زاپاس دوخت" : "بدون زاپاس دوخت"}</span>
          </div>
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
          <CheckCircle2 className="w-4 h-4" />
          <span>آماده ثبت در دوز</span>
        </div>
      </div>

      {/* Inline API / Validation Error */}
      {submitError && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs sm:text-sm font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}

      {/* Action Buttons */}
      <div className="pt-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={onSaveDraft}
          disabled={isSubmitting}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
        >
          {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>ذخیره پیش‌نویس</span>
        </button>

        <button
          type="button"
          onClick={onPublish}
          disabled={isSubmitting}
          className="inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl bg-gradient-to-l from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white font-black text-sm shadow-lg shadow-teal-500/20 transition-all disabled:opacity-50"
        >
          {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          <span>{isSubmitting ? "در حال انتشار..." : "انتشار در مارکت‌پلیس"}</span>
        </button>
      </div>
    </div>
  );
}
