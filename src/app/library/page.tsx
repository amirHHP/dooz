'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import {
  PRINT_ORDER_STATUS_LABELS_FA,
  PrintOrderStatus,
  CATEGORY_LABELS_FA,
  ProductCategory,
} from '@/types/marketplace';
import { formatToman, formatJalaliDate, toPersianDigits } from '@/lib/format';
import { PatternImage } from '@/components/ui/pattern-image';
import {
  BookOpen,
  Download,
  Printer,
  Sparkles,
  Scissors,
  Truck,
  LogIn,
  ShoppingBag,
  AlertCircle,
  Package,
  MapPin,
  Clock,
  CheckCircle2,
  RefreshCw,
  Ruler,
} from 'lucide-react';

interface LibraryPurchase {
  id: string;
  patternId: string;
  pricePaid: number;
  deliveryFormat: string;
  transactionRef: string;
  status: string;
  createdAt: string;
  pattern: {
    id: string;
    title: string;
    slug: string;
    coverImage: string;
    category: string;
    baseBlock?: string | null;
    draftingMethod: string;
    printEnabled?: boolean;
    printAddonPrice?: number;
    supportedSizes?: string[];
    fileFormats?: string[];
    creator?: { id: string; name?: string | null };
  };
}

interface LibraryPrintOrder {
  id: string;
  patternId: string;
  selectedSizes: string[];
  paperFormat: string;
  recipientName: string;
  recipientPhone: string;
  province: string;
  city: string;
  address: string;
  postalCode: string;
  printCost: number;
  shippingCost: number;
  totalPaid: number;
  status: PrintOrderStatus;
  trackingCode?: string | null;
  createdAt: string;
  pattern?: {
    id: string;
    title: string;
    slug: string;
    coverImage: string;
    category: string;
  };
}

interface LibraryCustomRequest {
  id: string;
  title: string;
  description: string;
  referenceImageUrl?: string | null;
  budgetToman: number;
  preferredFormat: string;
  aiSummary?: any;
  status: string;
  createdAt: string;
}

const PRINT_STATUS_BADGE: Record<PrintOrderStatus, string> = {
  PENDING_PRINT:
    'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800',
  PRINTING:
    'bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-800',
  SHIPPED:
    'bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-200 border-teal-200 dark:border-teal-800',
  DELIVERED:
    'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800',
  CANCELLED:
    'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800',
};

const FORMAT_SHORT_LABELS: Record<string, string> = {
  A4_PDF: 'PDF A4',
  A0_PDF: 'PDF A0',
  SVG: 'SVG',
  DXF: 'DXF',
};

const CUSTOM_FORMAT_LABELS: Record<string, string> = {
  DIGITAL: 'فایل دیجیتال',
  PRINT: 'نسخه چاپی کاغذی',
  DIGITAL_AND_PRINT: 'فایل دیجیتال + نسخه چاپی',
};

export default function LibraryPage() {
  const { status: authStatus } = useSession();
  const [activeTab, setActiveTab] = useState<'PURCHASES' | 'PRINT_ORDERS' | 'CUSTOM_REQUESTS'>(
    'PURCHASES'
  );
  const [purchases, setPurchases] = useState<LibraryPurchase[]>([]);
  const [printOrders, setPrintOrders] = useState<LibraryPrintOrder[]>([]);
  const [customRequests, setCustomRequests] = useState<LibraryCustomRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [partialWarning, setPartialWarning] = useState(false);
  const [reloadCount, setReloadCount] = useState(0);
  const [downloadSizes, setDownloadSizes] = useState<Record<string, string>>({});

  const retryLoad = useCallback(() => {
    setReloadCount((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (authStatus === 'unauthenticated') {
      setLoading(false);
      setUnauthorized(true);
      setError(null);
      return;
    }
    if (authStatus === 'loading') return;

    let active = true;
    const controller = new AbortController();
    setUnauthorized(false);
    setLoading(true);
    setError(null);
    setPartialWarning(false);

    const fetchWithColdStartRetry = async () => {
      for (let attempt = 0; attempt < 2; attempt++) {
        const res = await fetch('/api/library', {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (res.status === 401) {
          return { unauthorized: true as const };
        }
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          return { unauthorized: false as const, data };
        }
        if (res.status >= 500 && attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 650));
          if (!active) return null;
          continue;
        }
        throw new Error(data.error || 'خطا در دریافت اطلاعات کتابخانه');
      }
      throw new Error('خطا در دریافت اطلاعات کتابخانه');
    };

    fetchWithColdStartRetry()
      .then((result) => {
        if (!active || !result) return;
        if (result.unauthorized) {
          setUnauthorized(true);
          return;
        }
        const { data } = result;
        setPurchases(Array.isArray(data.purchases) ? data.purchases : []);
        setPrintOrders(Array.isArray(data.printOrders) ? data.printOrders : []);
        setCustomRequests(Array.isArray(data.customRequests) ? data.customRequests : []);
        setPartialWarning(Boolean(data.partial));
      })
      .catch((err: any) => {
        if (active && err?.name !== 'AbortError') {
          setError(err?.message || 'خطا در بارگذاری کتابخانه.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [authStatus, reloadCount]);

  if (unauthorized) {
    return (
      <div className="container mx-auto max-w-xl px-4 py-16">
        <div className="rounded-3xl border bg-card p-8 text-center space-y-4 shadow-sm">
          <div className="h-14 w-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
            <BookOpen className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-black text-foreground">
            برای مشاهده کتابخانه و سفارش‌های خود وارد شوید
          </h1>
          <p className="text-xs text-muted-foreground leading-relaxed">
            تمامی الگوهای خریداری‌شده، کد رهگیری سفارش‌های پرینت کاغذی A0 و درخواست‌های طراحی اختصاصی شما در این بخش نگهداری می‌شوند.
          </p>
          <Link
            href={`/login?callbackUrl=${encodeURIComponent('/library')}`}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-extrabold text-primary-foreground shadow-md hover:bg-primary/90 transition-colors"
          >
            <LogIn className="h-4 w-4" />
            <span>ورود به حساب کاربری</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-6xl px-4 py-8 space-y-8">
      {/* Header */}
      <div className="rounded-3xl border bg-gradient-to-l from-primary/10 via-background to-teal-500/10 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-black text-foreground">
            کتابخانه و سفارش‌های من
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            دسترسی همیشگی به فایل‌های خریداری‌شده، پیگیری مرسولات پرینت کاغذی و سفارش‌های طراحی اختصاصی
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/marketplace"
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-extrabold text-primary-foreground shadow-sm hover:bg-primary/90 transition-colors"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>مرور بازار الگوها</span>
          </Link>
          <Link
            href="/ai-analyzer"
            className="inline-flex items-center gap-1.5 rounded-xl border bg-background hover:bg-muted px-4 py-2.5 text-xs font-bold text-foreground transition-colors"
          >
            <Sparkles className="h-4 w-4 text-amber-500" />
            <span>سفارش مدل اختصاصی</span>
          </Link>
        </div>
      </div>

      {/* 3 Tabs */}
      <div className="flex flex-wrap gap-2 border-b pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('PURCHASES')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all ${
            activeTab === 'PURCHASES'
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'bg-muted/50 text-muted-foreground hover:text-foreground hover:bg-muted'
          }`}
        >
          <Download className="h-4 w-4" />
          <span>فایل‌های خریداری‌شده</span>
          <span className="font-mono text-[11px] bg-black/10 dark:bg-white/10 px-2 py-0.5 rounded-full">
            {toPersianDigits(purchases.length)}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('PRINT_ORDERS')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all ${
            activeTab === 'PRINT_ORDERS'
              ? 'bg-teal-600 text-white shadow-sm'
              : 'bg-muted/50 text-muted-foreground hover:text-foreground hover:bg-muted'
          }`}
        >
          <Printer className="h-4 w-4" />
          <span>سفارش‌های پرینت‌شده پستی</span>
          <span className="font-mono text-[11px] bg-black/10 dark:bg-white/10 px-2 py-0.5 rounded-full">
            {toPersianDigits(printOrders.length)}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('CUSTOM_REQUESTS')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all ${
            activeTab === 'CUSTOM_REQUESTS'
              ? 'bg-amber-600 text-white shadow-sm'
              : 'bg-muted/50 text-muted-foreground hover:text-foreground hover:bg-muted'
          }`}
        >
          <Sparkles className="h-4 w-4" />
          <span>سفارش‌های طراحی اختصاصی</span>
          <span className="font-mono text-[11px] bg-black/10 dark:bg-white/10 px-2 py-0.5 rounded-full">
            {toPersianDigits(customRequests.length)}
          </span>
        </button>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-700 dark:text-rose-300 font-bold">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={retryLoad}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 px-3.5 py-1.5 text-xs font-extrabold text-white transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>تلاش مجدد</span>
          </button>
        </div>
      )}

      {!error && partialWarning && (
        <div className="rounded-2xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-800 dark:text-amber-200 font-bold">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>برخی از بخش‌های کتابخانه موقتاً در دسترس نبودند و با اطلاعات موجود نمایش داده شدند.</span>
          </div>
          <button
            type="button"
            onClick={retryLoad}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-700 bg-background px-3 py-1 text-xs font-bold hover:bg-muted transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>بروزرسانی</span>
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-44 rounded-2xl border bg-muted/40 animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {/* TAB 1: Digital Purchases */}
          {activeTab === 'PURCHASES' && (
            <div className="space-y-4">
              {purchases.length === 0 ? (
                <div className="rounded-3xl border border-dashed bg-card p-12 text-center space-y-3">
                  <ShoppingBag className="h-12 w-12 text-muted-foreground/40 mx-auto" />
                  <h3 className="text-base font-extrabold text-foreground">
                    هنوز الگویی خریداری نکرده‌اید
                  </h3>
                  <p className="text-xs text-muted-foreground max-w-md mx-auto">
                    در بازار الگوهای دوز می‌توانید الگوهای رایگان و تجاری را انتخاب کرده و فایل ۱:۱ آن‌ها را دانلود کنید.
                  </p>
                  <Link
                    href="/marketplace"
                    className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground"
                  >
                    <span>مشاهده بازار الگوها</span>
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {purchases.map((item) => {
                    const p = item.pattern;
                    if (!p) return null;
                    const formats =
                      Array.isArray(p.fileFormats) && p.fileFormats.length > 0
                        ? p.fileFormats
                        : ['A4_PDF', 'A0_PDF', 'SVG', 'DXF'];
                    const sizes =
                      Array.isArray(p.supportedSizes) && p.supportedSizes.length > 0
                        ? p.supportedSizes
                        : ['36', '38', '40', '42', '44', '46'];
                    const activeSize =
                      downloadSizes[p.id] || (sizes.includes('38') ? '38' : sizes[0]);
                    const studioUrl = `/studio?block=${encodeURIComponent(
                      p.baseBlock || 'BODICE'
                    )}&method=${encodeURIComponent(p.draftingMethod)}&preset=${encodeURIComponent(
                      p.slug
                    )}`;

                    return (
                      <div
                        key={item.id}
                        className="rounded-2xl border bg-card p-5 shadow-sm flex flex-col justify-between gap-4"
                      >
                        <div className="flex items-start gap-4">
                          <Link
                            href={`/marketplace/${p.slug}`}
                            className="w-24 h-20 rounded-xl bg-muted border overflow-hidden shrink-0"
                          >
                            <PatternImage
                              src={p.coverImage}
                              slug={p.slug}
                              alt={p.title}
                              className="w-full h-full object-cover"
                            />
                          </Link>

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[10px] font-bold bg-primary/10 text-primary px-2 py-0.5 rounded-md">
                                {CATEGORY_LABELS_FA[p.category as ProductCategory] || p.category}
                              </span>
                              <span className="text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-md">
                                {item.pricePaid === 0 ? 'رایگان' : formatToman(item.pricePaid)}
                              </span>
                            </div>

                            <Link
                              href={`/marketplace/${p.slug}`}
                              className="text-sm font-extrabold text-foreground hover:text-primary transition-colors line-clamp-1 block"
                            >
                              {p.title}
                            </Link>

                            <p className="text-[11px] text-muted-foreground">
                              طراح: {p.creator?.name || 'طراح دوز'} • تاریخ:{' '}
                              {formatJalaliDate(item.createdAt)}
                            </p>
                            <p className="text-[10px] text-muted-foreground font-mono truncate">
                              پیگیری: {item.transactionRef}
                            </p>
                          </div>
                        </div>

                        {/* Download Size Selector + Format Buttons */}
                        <div className="space-y-2.5 pt-2 border-t">
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-bold text-muted-foreground inline-flex items-center gap-1">
                              <Ruler className="h-3.5 w-3.5 text-primary" />
                              سایز دانلود فایل:
                            </span>
                            <select
                              value={activeSize}
                              onChange={(e) =>
                                setDownloadSizes((prev) => ({
                                  ...prev,
                                  [p.id]: e.target.value,
                                }))
                              }
                              aria-label={`انتخاب سایز دانلود ${p.title}`}
                              className="rounded-lg border bg-background px-2.5 py-1 text-xs font-mono font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                            >
                              {sizes.map((sz) => (
                                <option key={sz} value={sz}>
                                  سایز {toPersianDigits(sz)}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {formats.map((fmt) => (
                              <a
                                key={fmt}
                                href={`/api/patterns/${encodeURIComponent(
                                  p.id
                                )}/download?format=${encodeURIComponent(
                                  fmt
                                )}&size=${encodeURIComponent(activeSize)}`}
                                download
                                className="inline-flex items-center gap-1.5 rounded-lg border border-primary/25 bg-primary/5 hover:bg-primary hover:text-primary-foreground px-3 py-1.5 text-[11px] font-bold text-primary transition-colors"
                              >
                                <Download className="h-3.5 w-3.5" />
                                <span>{FORMAT_SHORT_LABELS[fmt] || fmt}</span>
                              </a>
                            ))}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={studioUrl}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground hover:bg-primary/90 transition-colors"
                            >
                              <Scissors className="h-3.5 w-3.5" />
                              <span>شخصی‌سازی در استودیو</span>
                            </Link>

                            {p.printEnabled !== false && (
                              <Link
                                href={`/checkout?patternId=${encodeURIComponent(
                                  p.id
                                )}&format=PRINTED`}
                                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-teal-600/30 bg-teal-50/50 dark:bg-teal-950/30 hover:bg-teal-100/70 px-3.5 py-2 text-xs font-bold text-teal-800 dark:text-teal-200 transition-colors"
                              >
                                <Printer className="h-3.5 w-3.5 text-teal-600" />
                                <span>سفارش پرینت A0</span>
                              </Link>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Printed Postal Orders */}
          {activeTab === 'PRINT_ORDERS' && (
            <div className="space-y-4">
              {printOrders.length === 0 ? (
                <div className="rounded-3xl border border-dashed bg-card p-12 text-center space-y-3">
                  <Package className="h-12 w-12 text-muted-foreground/40 mx-auto" />
                  <h3 className="text-base font-extrabold text-foreground">
                    هنوز سفارش پرینت کاغذی ثبت نکرده‌اید
                  </h3>
                  <p className="text-xs text-muted-foreground max-w-md mx-auto">
                    می‌توانید هر الگوی دارای قابلیت چاپ را در سایزهای دلخواه با پلاتر A0 سفارش دهید تا با پست پیشتاز برایتان ارسال شود.
                  </p>
                  <Link
                    href="/marketplace?printEnabled=true"
                    className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-xs font-bold text-white"
                  >
                    <Printer className="h-4 w-4" />
                    <span>مشاهده الگوهای قابل ارسال پستی</span>
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {printOrders.map((order) => (
                    <div
                      key={order.id}
                      className="rounded-2xl border bg-card p-5 shadow-sm space-y-4"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3.5">
                        <div className="flex items-center gap-3">
                          {order.pattern && (
                            <Link
                              href={`/marketplace/${order.pattern.slug}`}
                              className="w-16 h-12 rounded-lg border bg-muted overflow-hidden shrink-0"
                            >
                              <PatternImage
                                src={order.pattern.coverImage}
                                slug={order.pattern.slug}
                                alt={order.pattern.title}
                                className="w-full h-full object-cover"
                              />
                            </Link>
                          )}
                          <div>
                            <Link
                              href={order.pattern ? `/marketplace/${order.pattern.slug}` : '/marketplace'}
                              className="text-sm font-extrabold text-foreground hover:text-primary"
                            >
                              {order.pattern?.title || 'الگوی پرینت‌شده دوز'}
                            </Link>
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground mt-0.5">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {formatJalaliDate(order.createdAt)}
                              </span>
                              {order.trackingCode && (
                                <span className="font-mono font-bold text-foreground">
                                  کد مرسوله: {order.trackingCode}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-xl border self-start sm:self-auto ${
                            PRINT_STATUS_BADGE[order.status] ||
                            'bg-muted text-foreground border-border'
                          }`}
                        >
                          <Truck className="h-3.5 w-3.5" />
                          <span>
                            {PRINT_ORDER_STATUS_LABELS_FA[order.status] || order.status}
                          </span>
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                        <div className="space-y-1">
                          <span className="text-muted-foreground block">جزئیات چاپ و سایزها:</span>
                          <p className="font-bold text-foreground">
                            {order.paperFormat === 'A0_PLOTTER'
                              ? 'پلاتر یکپارچه A0'
                              : 'دفترچه کاشی‌بندی A4'}
                          </p>
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {(Array.isArray(order.selectedSizes) ? order.selectedSizes : []).map((sz) => (
                              <span
                                key={sz}
                                className="px-2 py-0.5 rounded-md bg-muted font-mono font-bold text-[11px]"
                              >
                                سایز {toPersianDigits(sz)}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1">
                          <span className="text-muted-foreground flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-teal-600" />
                            گیرنده و نشانی پستی:
                          </span>
                          <p className="font-bold text-foreground">
                            {order.recipientName} ({toPersianDigits(order.recipientPhone)})
                          </p>
                          <p className="text-muted-foreground leading-relaxed">
                            {order.province}، {order.city} — {order.address} (کد پستی:{' '}
                            <span className="font-mono">{toPersianDigits(order.postalCode)}</span>)
                          </p>
                        </div>

                        <div className="space-y-1 md:text-left">
                          <span className="text-muted-foreground block">مبلغ چاپ و ارسال:</span>
                          <p className="text-base font-black text-teal-700 dark:text-teal-300 font-mono">
                            {formatToman(order.totalPaid)}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            چاپ: {formatToman(order.printCost)} + پست: {formatToman(order.shippingCost)}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Custom Pattern Requests */}
          {activeTab === 'CUSTOM_REQUESTS' && (
            <div className="space-y-4">
              {customRequests.length === 0 ? (
                <div className="rounded-3xl border border-dashed bg-card p-12 text-center space-y-3">
                  <Sparkles className="h-12 w-12 text-muted-foreground/40 mx-auto" />
                  <h3 className="text-base font-extrabold text-foreground">
                    هنوز سفارش طراحی الگوی اختصاصی ثبت نکرده‌اید
                  </h3>
                  <p className="text-xs text-muted-foreground max-w-md mx-auto">
                    در بخش تبدیل عکس به الگو می‌توانید عکس مدل دلخواه خود را تحلیل کرده و درخواست الگوسازی اختصاصی برای طراحان دوز ارسال کنید.
                  </p>
                  <Link
                    href="/ai-analyzer"
                    className="inline-flex items-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 px-5 py-2.5 text-xs font-bold text-white"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>ثبت سفارش الگوسازی از روی عکس</span>
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {customRequests.map((req) => (
                    <div
                      key={req.id}
                      className="rounded-2xl border bg-card p-5 shadow-sm space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          {req.referenceImageUrl && (
                            <div className="w-16 h-16 rounded-xl border bg-muted overflow-hidden shrink-0">
                              <img
                                src={req.referenceImageUrl}
                                alt={req.title}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          )}
                          <div className="min-w-0 space-y-1">
                            <h3 className="text-sm font-extrabold text-foreground truncate">
                              {req.title}
                            </h3>
                            <p className="text-[11px] text-muted-foreground">
                              ثبت شده در {formatJalaliDate(req.createdAt)}
                            </p>
                          </div>
                        </div>

                        <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800 px-2.5 py-1 rounded-lg shrink-0">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>
                            {req.status === 'OPEN' ? 'باز (در انتظار طراح)' : req.status}
                          </span>
                        </span>
                      </div>

                      <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                        {req.description}
                      </p>

                      {req.aiSummary?.silhouette?.persianName && (
                        <div className="rounded-xl bg-muted/40 border px-3 py-2 text-[11px] text-foreground">
                          تحلیل هوش مصنوعی: <strong>{req.aiSummary.silhouette.persianName}</strong>
                        </div>
                      )}

                      <div className="pt-2 border-t flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">
                          قالب:{' '}
                          <strong className="text-foreground">
                            {CUSTOM_FORMAT_LABELS[req.preferredFormat] || req.preferredFormat}
                          </strong>
                        </span>
                        <span className="font-mono font-black text-primary">
                          بودجه: {formatToman(req.budgetToman)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
