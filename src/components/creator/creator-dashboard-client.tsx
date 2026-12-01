"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Printer,
  Scissors,
  Sparkles,
  Trash2,
  AlertCircle,
  RefreshCw,
  FilePlus2,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";
import { PatternImage } from "@/components/ui/pattern-image";
import { CATEGORY_LABELS_FA, ProductCategory } from "@/types/marketplace";
import { formatJalaliDate, formatToman, toPersianDigits } from "@/lib/format";
import { METHOD_LABEL_FA, PREFERRED_FORMAT_FA } from "@/components/creator/creator-constants";

export interface CreatorPatternItem {
  id: string;
  title: string;
  slug: string;
  category: string;
  baseBlock: string | null;
  draftingMethod: string;
  fitType: string;
  difficulty: string;
  price: number;
  coverImage: string;
  printEnabled: boolean;
  printAddonPrice: number;
  supportedSizes: string[];
  hasSeamAllowance: boolean;
  isVerified: boolean;
  isPublished: boolean;
  salesCount: number;
  printOrdersCount: number;
  createdAt: string;
}

export interface OpenCustomRequestItem {
  id: string;
  title: string;
  description: string;
  referenceImageUrl: string | null;
  budgetToman: number;
  preferredFormat: string;
  status: string;
  createdAt: string;
  requester?: {
    id: string;
    name: string | null;
  } | null;
}

interface CreatorDashboardClientProps {
  initialPatterns: CreatorPatternItem[];
  initialOpenRequests: OpenCustomRequestItem[];
  canRefreshRequestsFromApi: boolean;
}

export function CreatorDashboardClient({
  initialPatterns,
  initialOpenRequests,
  canRefreshRequestsFromApi,
}: CreatorDashboardClientProps) {
  const [patterns, setPatterns] = useState<CreatorPatternItem[]>(initialPatterns);
  const [filterStatus, setFilterStatus] = useState<"ALL" | "PUBLISHED" | "DRAFT">("ALL");
  const [busyPatternId, setBusyPatternId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const [openRequests, setOpenRequests] = useState<OpenCustomRequestItem[]>(initialOpenRequests);
  const [refreshingRequests, setRefreshingRequests] = useState(false);

  const filteredPatterns = patterns.filter((p) => {
    if (filterStatus === "PUBLISHED") return p.isPublished;
    if (filterStatus === "DRAFT") return !p.isPublished;
    return true;
  });

  const handleTogglePublish = async (pattern: CreatorPatternItem) => {
    setBusyPatternId(pattern.id);
    setActionFeedback(null);
    const nextPublished = !pattern.isPublished;

    try {
      const res = await fetch(`/api/patterns/${pattern.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: nextPublished }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json.error || "خطا در تغییر وضعیت انتشار الگو");
      }

      setPatterns((prev) =>
        prev.map((item) =>
          item.id === pattern.id ? { ...item, isPublished: nextPublished } : item
        )
      );
      setActionFeedback({
        type: "success",
        message: nextPublished
          ? `الگوی «${pattern.title}» با موفقیت در مارکت‌پلیس منتشر شد.`
          : `الگوی «${pattern.title}» به حالت پیش‌نویس منتقل شد.`,
      });
    } catch (err: any) {
      setActionFeedback({
        type: "error",
        message: err?.message || "تغییر وضعیت الگو انجام نشد.",
      });
    } finally {
      setBusyPatternId(null);
    }
  };

  const handleDeletePattern = async (pattern: CreatorPatternItem) => {
    setBusyPatternId(pattern.id);
    setActionFeedback(null);

    try {
      const res = await fetch(`/api/patterns/${pattern.id}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok || !json.success) {
        throw new Error(json.error || "حذف الگو انجام نشد.");
      }

      setPatterns((prev) => prev.filter((item) => item.id !== pattern.id));
      setConfirmDeleteId(null);
      setActionFeedback({
        type: "success",
        message: `الگوی «${pattern.title}» با موفقیت حذف شد.`,
      });
    } catch (err: any) {
      setConfirmDeleteId(null);
      setActionFeedback({
        type: "error",
        message: err?.message || "خطا در حذف الگو.",
      });
    } finally {
      setBusyPatternId(null);
    }
  };

  const handleRefreshOpenRequests = async () => {
    if (!canRefreshRequestsFromApi) return;
    setRefreshingRequests(true);
    try {
      const res = await fetch("/api/custom-requests?scope=open");
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success && Array.isArray(json.requests)) {
        setOpenRequests(json.requests);
      }
    } finally {
      setRefreshingRequests(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Patterns List Section */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-black text-slate-900 dark:text-white">
              مدیریت الگوهای شما
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              الگوهای منتشر شده، پیش‌نویس‌ها، وضعیت تایید فنی و فروش نسخه پرینت‌شده
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Filter Tabs */}
            <div className="flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs font-bold">
              {[
                { id: "ALL" as const, label: `همه (${toPersianDigits(patterns.length)})` },
                {
                  id: "PUBLISHED" as const,
                  label: `منتشر شده (${toPersianDigits(patterns.filter((p) => p.isPublished).length)})`,
                },
                {
                  id: "DRAFT" as const,
                  label: `پیش‌نویس (${toPersianDigits(patterns.filter((p) => !p.isPublished).length)})`,
                },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterStatus(tab.id)}
                  className={`px-3 py-1.5 rounded-lg transition-all ${
                    filterStatus === tab.id
                      ? "bg-white dark:bg-slate-900 text-teal-600 dark:text-teal-400 shadow-sm"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <Link
              href="/creator/new"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-sm transition-colors"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>آپلود الگوی جدید</span>
            </Link>
          </div>
        </div>

        {/* Inline Feedback Banner */}
        {actionFeedback && (
          <div
            className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-between gap-2 ${
              actionFeedback.type === "error"
                ? "bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300"
                : "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
            }`}
          >
            <div className="flex items-center gap-2">
              {actionFeedback.type === "error" ? (
                <AlertCircle className="w-4 h-4 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              )}
              <span>{actionFeedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionFeedback(null)}
              className="text-current opacity-60 hover:opacity-100 px-1"
            >
              ✕
            </button>
          </div>
        )}

        {filteredPatterns.length === 0 ? (
          <div className="text-center py-12 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl space-y-3">
            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
              {patterns.length === 0
                ? "هنوز هیچ الگویی ثبت نکرده‌اید"
                : "الگویی در این فیلتر یافت نشد"}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
              فایل الگوی خود (PDF یا DXF) را آپلود کنید یا از استودیو پارامتریک خروجی بگیرید؛ دوز هم فایل دیجیتال و هم نسخه پرینت‌شده کاغذی را برای خریداران ارسال می‌کند.
            </p>
            <Link
              href="/creator/new"
              className="inline-flex items-center gap-2 mt-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow-sm transition-colors"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>شروع ویزارد ۳ مرحله‌ای انتشار الگو</span>
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredPatterns.map((p) => {
              const isBusy = busyPatternId === p.id;
              const isConfirmingDelete = confirmDeleteId === p.id;
              const categoryLabel =
                CATEGORY_LABELS_FA[p.category as ProductCategory] || p.category;
              const methodLabel = METHOD_LABEL_FA[p.draftingMethod] || p.draftingMethod;

              return (
                <div
                  key={p.id}
                  className="py-5 first:pt-2 last:pb-2 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  {/* Pattern Info */}
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="w-20 h-20 rounded-2xl bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700">
                      <PatternImage
                        src={p.coverImage}
                        slug={p.slug}
                        alt={p.title}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="min-w-0 space-y-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-black text-sm sm:text-base text-slate-900 dark:text-white">
                          {p.title}
                        </h3>

                        {/* Publish Badge */}
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full font-bold border ${
                            p.isPublished
                              ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                              : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                          }`}
                        >
                          {p.isPublished ? (
                            <>
                              <Eye className="w-3 h-3" />
                              <span>منتشر شده</span>
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3 h-3" />
                              <span>پیش‌نویس</span>
                            </>
                          )}
                        </span>

                        {/* Verified Badge */}
                        {p.isVerified ? (
                          <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full font-bold bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                            <ShieldCheck className="w-3 h-3" />
                            <span>تایید فنی دوز</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full font-medium bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                            <Clock className="w-3 h-3" />
                            <span>در انتظار تایید فنی</span>
                          </span>
                        )}

                        {/* Print Enabled Badge */}
                        {p.printEnabled ? (
                          <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full font-bold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                            <Printer className="w-3 h-3" />
                            <span>نسخه پرینت‌شده فعال (+{formatToman(p.printAddonPrice)})</span>
                          </span>
                        ) : (
                          <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
                            فقط دیجیتال
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <span>دسته: {categoryLabel}</span>
                        <span>•</span>
                        <span>متد: {methodLabel}</span>
                        <span>•</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          قیمت دیجیتال: {p.price === 0 ? "رایگان" : formatToman(p.price)}
                        </span>
                        <span>•</span>
                        <span>فروش: {toPersianDigits(p.salesCount)} عدد</span>
                        {p.printOrdersCount > 0 && (
                          <>
                            <span>•</span>
                            <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
                              سفارش پرینت: {toPersianDigits(p.printOrdersCount)}
                            </span>
                          </>
                        )}
                        {p.supportedSizes.length > 0 && (
                          <>
                            <span>•</span>
                            <span>
                              سایز: {toPersianDigits(p.supportedSizes[0])} تا{" "}
                              {toPersianDigits(p.supportedSizes[p.supportedSizes.length - 1])}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Interactive Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-2 p-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800">
                        <span className="text-xs font-bold text-rose-700 dark:text-rose-300 px-2">
                          حذف دائمی الگو؟
                        </span>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDeletePattern(p)}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50"
                        >
                          {isBusy ? "..." : "بله، حذف شود"}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold border border-slate-200 dark:border-slate-700"
                        >
                          انصراف
                        </button>
                      </div>
                    ) : (
                      <>
                        {/* Publish / Unpublish */}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleTogglePublish(p)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors disabled:opacity-50 ${
                            p.isPublished
                              ? "border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 hover:bg-amber-100"
                              : "border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100"
                          }`}
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : p.isPublished ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                          <span>{p.isPublished ? "تبدیل به پیش‌نویس" : "انتشار در مارکت‌پلیس"}</span>
                        </button>

                        {/* View in Marketplace */}
                        <Link
                          href={`/marketplace/${p.slug}`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <ShoppingBag className="w-3.5 h-3.5 text-slate-500" />
                          <span>مشاهده در مارکت‌پلیس</span>
                          <ExternalLink className="w-3 h-3 opacity-60" />
                        </Link>

                        {/* Open in Studio */}
                        <Link
                          href={`/studio?block=${p.baseBlock || "BODICE"}&method=${p.draftingMethod}&preset=${p.slug}`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-200/70 dark:border-teal-800/70 text-xs font-bold hover:bg-teal-100 dark:hover:bg-teal-900/50 transition-colors"
                        >
                          <Scissors className="w-3.5 h-3.5" />
                          <span>باز کردن در استودیو</span>
                        </Link>

                        {/* Delete */}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(p.id)}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-rose-200/80 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold transition-colors disabled:opacity-50"
                          title="حذف الگو"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Open Custom Pattern Requests Section (Buyer Demand) */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white">
                سفارش‌های الگوی اختصاصی باز
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                مدل‌هایی که خریداران و مزون‌داران هم‌اکنون به دنبال الگوی آماده آن‌ها هستند — الگویشان را بسازید و بفروشید!
              </p>
            </div>
          </div>

          {canRefreshRequestsFromApi && (
            <button
              type="button"
              onClick={handleRefreshOpenRequests}
              disabled={refreshingRequests}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors self-start sm:self-auto"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshingRequests ? "animate-spin" : ""}`} />
              <span>بروزرسانی درخواست‌ها</span>
            </button>
          )}
        </div>

        {openRequests.length === 0 ? (
          <div className="p-6 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
            در حال حاضر سفارش اختصاصی بازی ثبت نشده است. با انتشار الگوهای پرفروش، خریداران مستقیماً به شما متصل می‌شوند.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {openRequests.map((req) => (
              <div
                key={req.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-4 flex flex-col justify-between gap-3 hover:border-teal-300 dark:hover:border-teal-800 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white leading-snug">
                      {req.title}
                    </h3>
                    <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                      باز
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-3 leading-relaxed">
                    {req.description}
                  </p>

                  {req.referenceImageUrl && (
                    <div className="w-full h-28 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                      <img
                        src={req.referenceImageUrl}
                        alt={req.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">بودجه پیشنهادی:</span>
                    <span className="font-extrabold text-teal-700 dark:text-teal-300">
                      {formatToman(req.budgetToman)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      فرمت:{" "}
                      <strong className="text-slate-700 dark:text-slate-300">
                        {PREFERRED_FORMAT_FA[req.preferredFormat] || req.preferredFormat}
                      </strong>
                    </span>
                    <span>{formatJalaliDate(req.createdAt)}</span>
                  </div>

                  <Link
                    href={`/creator/new?title=${encodeURIComponent(req.title)}`}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 text-xs font-bold transition-colors"
                  >
                    <FilePlus2 className="w-3.5 h-3.5" />
                    <span>طراحی و انتشار برای این سفارش</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
