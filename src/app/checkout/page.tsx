'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  MarketplacePattern,
  SEEDED_PATTERNS,
  CATEGORY_LABELS_FA,
  ProductCategory,
} from '@/types/marketplace';
import { formatToman, toPersianDigits, toLatinDigits } from '@/lib/format';
import { PatternImage } from '@/components/ui/pattern-image';
import {
  CreditCard,
  ShieldCheck,
  Printer,
  FileDown,
  Truck,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Download,
  Scissors,
  BookOpen,
  LogIn,
  Lock,
  Loader2,
  MapPin,
} from 'lucide-react';

const SHIPPING_COST_TOMAN = 55000;

const IRAN_PROVINCES = [
  'تهران',
  'البرز',
  'اصفهان',
  'فارس',
  'خراسان رضوی',
  'آذربایجان شرقی',
  'آذربایجان غربی',
  'مازندران',
  'گیلان',
  'خوزستان',
  'قم',
  'یزد',
  'کرمان',
  'کرمانشاه',
  'همدان',
  'قزوین',
  'مرکزی',
  'سمنان',
  'گلستان',
  'هرمزگان',
  'بوشهر',
  'زنجان',
  'اردبیل',
  'لرستان',
  'کردستان',
  'سایر استان‌ها',
];

const FORMAT_LABELS: Record<string, string> = {
  A4_PDF: 'PDF خانگی A4',
  A0_PDF: 'PDF پلاتر A0',
  SVG: 'فایل برداری SVG',
  DXF: 'فایل برش صنعتی DXF',
};

interface CheckoutReceipt {
  success: boolean;
  alreadyOwned?: boolean;
  alreadyOwnedDigital?: boolean;
  deliveryFormat: 'DIGITAL' | 'PRINTED';
  purchaseId?: string;
  printOrderId?: string;
  printOrder?: {
    id: string;
    trackingCode?: string | null;
    status: string;
    selectedSizes: string[];
    paperFormat: string;
    recipientName: string;
    province: string;
    city: string;
    address: string;
  };
  patternId: string;
  totalPriceToman?: number;
  printCostToman?: number;
  shippingCostToman?: number;
  transactionRef?: string;
  trackingCode?: string;
  gatewayRefNumber?: string;
  message?: string;
}

function CheckoutContent() {
  const searchParams = useSearchParams();
  const { data: session, status: authStatus } = useSession();

  const patternIdParam = searchParams.get('patternId') || '';
  const initialFormat =
    searchParams.get('format')?.toUpperCase() === 'PRINTED' ? 'PRINTED' : 'DIGITAL';

  const [pattern, setPattern] = useState<MarketplacePattern | null>(null);
  const [loadingPattern, setLoadingPattern] = useState(true);
  const [patternError, setPatternError] = useState<string | null>(null);

  const [deliveryFormat, setDeliveryFormat] = useState<'DIGITAL' | 'PRINTED'>(initialFormat);
  const [alreadyOwnedDigital, setAlreadyOwnedDigital] = useState(false);

  // Printed Order Fields
  const [selectedSizes, setSelectedSizes] = useState<string[]>(['38', '40']);
  const [paperFormat, setPaperFormat] = useState<'A0_PLOTTER' | 'A4_BOOKLET'>('A0_PLOTTER');
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [province, setProvince] = useState('تهران');
  const [city, setCity] = useState('تهران');
  const [address, setAddress] = useState('');
  const [postalCode, setPostalCode] = useState('');

  // Simulated Card Gateway Fields
  const [cardNumber, setCardNumber] = useState('6219-8610-4412-9012');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [receipt, setReceipt] = useState<CheckoutReceipt | null>(null);

  // Prefill user name/phone from session
  useEffect(() => {
    if (session?.user) {
      if (session.user.name && !recipientName) setRecipientName(session.user.name);
      if (session.user.phone && !recipientPhone) setRecipientPhone(session.user.phone);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  // Load Pattern details
  useEffect(() => {
    if (!patternIdParam) {
      setLoadingPattern(false);
      setPatternError('شناسه الگو مشخص نشده است.');
      return;
    }

    let active = true;
    setLoadingPattern(true);
    setPatternError(null);

    fetch(`/api/patterns/${encodeURIComponent(patternIdParam)}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.pattern) {
          throw new Error(data.error || 'الگو یافت نشد');
        }
        return data.pattern as MarketplacePattern;
      })
      .then((loaded) => {
        if (!active) return;
        setPattern(loaded);
        if (loaded.printEnabled === false) {
          setDeliveryFormat('DIGITAL');
        }
        const sizes = Array.isArray(loaded.supportedSizes) && loaded.supportedSizes.length > 0
          ? loaded.supportedSizes
          : ['36', '38', '40', '42', '44', '46'];
        setSelectedSizes(sizes.includes('38') && sizes.includes('40') ? ['38', '40'] : [sizes[0]]);
      })
      .catch(() => {
        if (!active) return;
        const fallback = SEEDED_PATTERNS.find(
          (p) => p.id === patternIdParam || p.slug === patternIdParam
        );
        if (fallback) {
          setPattern(fallback);
          const sizes = fallback.supportedSizes || ['36', '38', '40', '42', '44', '46'];
          setSelectedSizes(sizes.includes('38') ? ['38'] : [sizes[0]]);
        } else {
          setPatternError('الگوی مورد نظر یافت نشد.');
        }
      })
      .finally(() => {
        if (active) setLoadingPattern(false);
      });

    return () => {
      active = false;
    };
  }, [patternIdParam]);

  // Check if authenticated buyer already owns digital pattern
  useEffect(() => {
    if (authStatus !== 'authenticated' || !pattern?.id) return;
    fetch('/api/library')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.purchases && Array.isArray(data.purchases)) {
          const owned = data.purchases.some(
            (p: any) =>
              p.status === 'COMPLETED' &&
              (p.patternId === pattern.id || p.pattern?.slug === pattern.slug)
          );
          setAlreadyOwnedDigital(owned);
        }
      })
      .catch(() => {});
  }, [authStatus, pattern]);

  const toggleSize = (sz: string) => {
    setSelectedSizes((prev) =>
      prev.includes(sz) ? prev.filter((item) => item !== sz) : [...prev, sz]
    );
  };

  const currentCheckoutUrl = `/checkout?patternId=${encodeURIComponent(
    patternIdParam
  )}&format=${deliveryFormat}`;

  const handleCheckout = async (action: 'PAY' | 'CANCEL') => {
    if (!pattern) return;
    setCheckoutError(null);
    setNeedsLogin(false);

    if (authStatus === 'unauthenticated') {
      setNeedsLogin(true);
      setCheckoutError('برای نهایی‌سازی سفارش و دریافت الگو ابتدا وارد حساب کاربری خود شوید.');
      return;
    }

    if (action === 'PAY' && deliveryFormat === 'PRINTED') {
      if (selectedSizes.length === 0) {
        setCheckoutError('لطفاً حداقل یک سایز را برای چاپ انتخاب کنید.');
        return;
      }
      if (!recipientName.trim() || recipientName.trim().length < 2) {
        setCheckoutError('نام و نام خانوادگی گیرنده را وارد کنید.');
        return;
      }
      const cleanPhone = toLatinDigits(recipientPhone).replace(/\s+/g, '');
      if (cleanPhone.length < 8) {
        setCheckoutError('شماره تماس معتبر گیرنده را وارد کنید.');
        return;
      }
      if (!province.trim() || !city.trim()) {
        setCheckoutError('استان و شهر مقصد را مشخص کنید.');
        return;
      }
      if (!address.trim() || address.trim().length < 5) {
        setCheckoutError('آدرس دقیق پستی را وارد کنید.');
        return;
      }
      const cleanPostal = toLatinDigits(postalCode).replace(/\D/g, '');
      if (cleanPostal.length < 5) {
        setCheckoutError('کد پستی معتبر را وارد کنید.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const payload =
        action === 'CANCEL'
          ? {
              patternId: pattern.id,
              action: 'CANCEL',
              deliveryFormat,
            }
          : {
              patternId: pattern.id,
              action: 'PAY',
              deliveryFormat,
              cardNumber,
              ...(deliveryFormat === 'PRINTED'
                ? {
                    recipientName: recipientName.trim(),
                    recipientPhone: toLatinDigits(recipientPhone).trim(),
                    province: province.trim(),
                    city: city.trim(),
                    address: address.trim(),
                    postalCode: toLatinDigits(postalCode).replace(/\D/g, ''),
                    selectedSizes,
                    paperFormat,
                  }
                : {}),
            };

      const res = await fetch('/api/checkout/sandbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 401) {
        setNeedsLogin(true);
        setCheckoutError(data.error || 'برای تکمیل خرید وارد حساب کاربری شوید.');
        return;
      }

      if (!res.ok || !data.success) {
        setCheckoutError(data.error || 'خطا در انجام عملیات پرداخت.');
        return;
      }

      setReceipt(data as CheckoutReceipt);
    } catch {
      setCheckoutError('خطا در برقراری ارتباط با درگاه پرداخت.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loadingPattern) {
    return (
      <div className="container mx-auto max-w-4xl px-4 py-16 text-center space-y-3">
        <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
        <p className="text-sm font-bold text-muted-foreground">
          در حال بارگذاری اطلاعات الگو و فاکتور...
        </p>
      </div>
    );
  }

  if (patternError || !pattern) {
    return (
      <div className="container mx-auto max-w-xl px-4 py-16">
        <div className="rounded-3xl border bg-card p-8 text-center space-y-4 shadow-sm">
          <AlertCircle className="h-12 w-12 text-rose-500 mx-auto" />
          <h1 className="text-xl font-black text-foreground">
            {patternError || 'الگوی انتخابی یافت نشد'}
          </h1>
          <p className="text-xs text-muted-foreground">
            لطفاً از بازار الگوها یک الگو انتخاب کرده و مجدداً به صفحه پرداخت مراجعه کنید.
          </p>
          <Link
            href="/marketplace"
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground"
          >
            <span>بازگشت به بازار الگوها</span>
          </Link>
        </div>
      </div>
    );
  }

  const printEnabled = pattern.printEnabled !== false;
  const printAddonPrice = pattern.printAddonPrice ?? 140000;
  const digitalBasePrice = alreadyOwnedDigital || pattern.price === 0 ? 0 : pattern.price;
  const printCost = deliveryFormat === 'PRINTED' ? printAddonPrice : 0;
  const shippingCost = deliveryFormat === 'PRINTED' ? SHIPPING_COST_TOMAN : 0;
  const grandTotal = digitalBasePrice + printCost + shippingCost;

  const supportedSizes =
    Array.isArray(pattern.supportedSizes) && pattern.supportedSizes.length > 0
      ? pattern.supportedSizes
      : ['36', '38', '40', '42', '44', '46'];

  const availableFormats =
    Array.isArray(pattern.fileFormats) && pattern.fileFormats.length > 0
      ? pattern.fileFormats
      : ['A4_PDF', 'A0_PDF', 'SVG', 'DXF'];

  // =========================================================================
  // RECEIPT / CONFIRMATION VIEW
  // =========================================================================
  if (receipt) {
    return (
      <div className="container mx-auto max-w-3xl px-4 py-10 space-y-6">
        <div className="rounded-3xl border-2 border-emerald-200 dark:border-emerald-800 bg-card p-6 sm:p-8 shadow-lg space-y-6">
          <div className="text-center space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <h1 className="text-2xl font-black text-foreground">
              {receipt.alreadyOwned
                ? 'این الگو هم‌اکنون در کتابخانه شما فعال است!'
                : 'سفارش شما با موفقیت ثبت و تایید شد!'}
            </h1>
            <p className="text-sm text-muted-foreground">
              {receipt.message || 'پرداخت با موفقیت انجام شد و فایل‌های الگو آماده دانلود هستند.'}
            </p>
          </div>

          {/* Transaction & Print Metadata */}
          <div className="rounded-2xl bg-muted/40 border p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {receipt.transactionRef && (
              <div>
                <span className="text-muted-foreground block">شناسه تراکنش شاپرک:</span>
                <span className="font-mono font-bold text-foreground">{receipt.transactionRef}</span>
              </div>
            )}
            {receipt.trackingCode && (
              <div>
                <span className="text-muted-foreground block">کد رهگیری پرداخت:</span>
                <span className="font-mono font-bold text-foreground">
                  {toPersianDigits(receipt.trackingCode)}
                </span>
              </div>
            )}
            {receipt.printOrder && (
              <>
                <div>
                  <span className="text-muted-foreground block">کد پیگیری چاپ و پست:</span>
                  <span className="font-mono font-black text-teal-700 dark:text-teal-300">
                    {receipt.printOrder.trackingCode || receipt.printOrder.id}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">سایزهای سفارش چاپ:</span>
                  <span className="font-bold text-foreground">
                    {receipt.printOrder.selectedSizes.map((s) => toPersianDigits(s)).join('، ')} (
                    {receipt.printOrder.paperFormat === 'A0_PLOTTER' ? 'پلاتر A0' : 'دفترچه A4'})
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Instant Downloads */}
          <div className="space-y-2.5">
            <h2 className="text-sm font-extrabold text-foreground">
              دانلود مستقیم فایل‌های الگو:
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {availableFormats.map((fmt) => (
                <a
                  key={fmt}
                  href={`/api/patterns/${encodeURIComponent(
                    receipt.patternId || pattern.id
                  )}/download?format=${encodeURIComponent(fmt)}`}
                  download
                  className="inline-flex items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/5 hover:bg-primary hover:text-primary-foreground px-4 py-3 text-xs font-bold text-primary transition-colors"
                >
                  <span>{FORMAT_LABELS[fmt] || fmt}</span>
                  <Download className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>

          {/* Navigation Links */}
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Link
              href="/library"
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-xs sm:text-sm font-extrabold text-primary-foreground shadow-md hover:bg-primary/90 transition-colors"
            >
              <BookOpen className="h-4 w-4" />
              <span>مشاهده کتابخانه و سفارش‌های من</span>
            </Link>
            <Link
              href={`/studio?block=${encodeURIComponent(
                pattern.baseBlock || 'BODICE'
              )}&method=${encodeURIComponent(pattern.draftingMethod)}&preset=${encodeURIComponent(
                pattern.slug
              )}`}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border bg-background hover:bg-muted px-5 py-3 text-xs sm:text-sm font-bold text-foreground transition-colors"
            >
              <Scissors className="h-4 w-4 text-primary" />
              <span>شخصی‌سازی در استودیو آنلاین</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // CHECKOUT FORM & SANDBOX GATEWAY VIEW
  // =========================================================================
  return (
    <div className="container mx-auto max-w-6xl px-4 py-8 space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center justify-between border-b pb-4">
        <Link
          href={`/marketplace/${pattern.slug}`}
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowRight className="h-4 w-4" />
          <span>بازگشت به صفحه الگو</span>
        </Link>
        <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1 rounded-full border border-emerald-200 dark:border-emerald-800 inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5" />
          پرداخت امن شبیه‌ساز شاپرک
        </span>
      </div>

      {/* Auth Warning Banner if unauthenticated */}
      {(authStatus === 'unauthenticated' || needsLogin) && (
        <div className="rounded-2xl border-2 border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Lock className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-extrabold text-amber-900 dark:text-amber-100">
                برای ثبت سفارش و افزودن الگو به کتابخانه، وارد حساب خود شوید
              </p>
              <p className="text-xs text-amber-800/80 dark:text-amber-200/80">
                ورود با کد یکبار مصرف ایمیل در کمتر از ۱۰ ثانیه انجام می‌شود و بلافاصله به همین صفحه برمی‌گردید.
              </p>
            </div>
          </div>
          <Link
            href={`/login?callbackUrl=${encodeURIComponent(currentCheckoutUrl)}`}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-5 py-2.5 text-xs font-extrabold shadow-sm shrink-0"
          >
            <LogIn className="h-4 w-4" />
            <span>ورود / ثبت‌نام سریع</span>
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Right Column: Delivery Option & Shipping Form */}
        <div className="lg:col-span-7 space-y-6">
          {/* Format Switcher */}
          <div className="rounded-3xl border bg-card p-6 shadow-sm space-y-4">
            <h1 className="text-xl font-black text-foreground">
              ۱. انتخاب نوع دریافت الگو
            </h1>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDeliveryFormat('DIGITAL')}
                className={`text-right rounded-2xl border p-4 transition-all space-y-1.5 ${
                  deliveryFormat === 'DIGITAL'
                    ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
                    : 'bg-background hover:bg-muted/40'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-foreground">
                    <FileDown className="h-4 w-4 text-primary" />
                    فایل دیجیتال آنی
                  </span>
                  <span className="text-xs font-black text-primary font-mono">
                    {digitalBasePrice === 0 ? 'رایگان' : formatToman(digitalBasePrice)}
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  دانلود فوری A4 / A0 / DXF + شخصی‌سازی در استودیو
                </p>
              </button>

              {printEnabled && (
                <button
                  type="button"
                  onClick={() => setDeliveryFormat('PRINTED')}
                  className={`text-right rounded-2xl border p-4 transition-all space-y-1.5 ${
                    deliveryFormat === 'PRINTED'
                      ? 'border-teal-600 bg-teal-50/50 dark:bg-teal-950/30 ring-2 ring-teal-500/20'
                      : 'bg-background hover:bg-muted/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-foreground">
                      <Printer className="h-4 w-4 text-teal-600" />
                      نسخه پرینت‌شده پستی
                    </span>
                    <span className="text-xs font-black text-teal-700 dark:text-teal-300 font-mono">
                      {formatToman(digitalBasePrice + printAddonPrice + SHIPPING_COST_TOMAN)}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    چاپ پلاتر کاغذی + ارسال پست پیشتاز + فایل دیجیتال رایگان
                  </p>
                </button>
              )}
            </div>
          </div>

          {/* Printed Options & Shipping Form */}
          {deliveryFormat === 'PRINTED' && printEnabled && (
            <div className="rounded-3xl border bg-card p-6 shadow-sm space-y-6">
              <div className="flex items-center gap-2 border-b pb-3">
                <MapPin className="h-5 w-5 text-teal-600" />
                <h2 className="text-lg font-black text-foreground">
                  ۲. تنظیمات چاپ و نشانی ارسال پستی
                </h2>
              </div>

              {/* Size Multi-Select */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-foreground block">
                  سایزهای مورد نظر برای چاپ روی کاغذ الگو (چند سایز قابل انتخاب است):
                </label>
                <div className="flex flex-wrap gap-2">
                  {supportedSizes.map((sz) => {
                    const active = selectedSizes.includes(sz);
                    return (
                      <button
                        type="button"
                        key={sz}
                        onClick={() => toggleSize(sz)}
                        className={`px-3.5 py-2 rounded-xl border text-xs font-extrabold font-mono transition-all ${
                          active
                            ? 'bg-teal-600 text-white border-teal-600 shadow-sm'
                            : 'bg-background text-foreground hover:bg-muted'
                        }`}
                      >
                        سایز {toPersianDigits(sz)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Paper Format */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-foreground block">
                  نوع کاغذ و فرمت چاپ:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPaperFormat('A0_PLOTTER')}
                    className={`p-3.5 rounded-xl border text-right transition-all ${
                      paperFormat === 'A0_PLOTTER'
                        ? 'border-teal-600 bg-teal-50/50 dark:bg-teal-950/30 text-teal-900 dark:text-teal-100 font-bold'
                        : 'bg-background text-foreground hover:bg-muted/40'
                    }`}
                  >
                    <div className="text-xs font-extrabold">رول پلاتر یکپارچه A0</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      چاپ یک‌تکه آماده برش بدون نیاز به چسباندن صفحات
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaperFormat('A4_BOOKLET')}
                    className={`p-3.5 rounded-xl border text-right transition-all ${
                      paperFormat === 'A4_BOOKLET'
                        ? 'border-teal-600 bg-teal-50/50 dark:bg-teal-950/30 text-teal-900 dark:text-teal-100 font-bold'
                        : 'bg-background text-foreground hover:bg-muted/40'
                    }`}
                  >
                    <div className="text-xs font-extrabold">دفترچه کاشی‌بندی شده A4</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      صفحات شماره‌گذاری شده برای بایگانی و حمل آسان
                    </div>
                  </button>
                </div>
              </div>

              {/* Recipient Address Form */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-foreground">نام و نام خانوادگی گیرنده</label>
                  <input
                    type="text"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="مثال: سارا محمدی"
                    className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-foreground">شماره موبایل گیرنده</label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={recipientPhone}
                    onChange={(e) => setRecipientPhone(e.target.value)}
                    placeholder="09123456789"
                    className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-foreground">استان</label>
                  <select
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    {IRAN_PROVINCES.map((prov) => (
                      <option key={prov} value={prov}>
                        {prov}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-foreground">شهر</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="تهران"
                    className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-bold text-foreground">نشانی دقیق پستی</label>
                  <textarea
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="خیابان، کوچه، پلاک، طبقه و واحد..."
                    className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-bold text-foreground">کد پستی ۱۰ رقمی</label>
                  <input
                    type="text"
                    dir="ltr"
                    inputMode="numeric"
                    maxLength={10}
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="1415512345"
                    className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Left Column: Invoice Summary & Simulated Shaparak Gateway */}
        <div className="lg:col-span-5 space-y-5">
          {/* Pattern Mini Summary */}
          <div className="rounded-3xl border bg-card p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-3.5">
              <div className="w-20 h-16 rounded-xl bg-muted overflow-hidden border shrink-0">
                <PatternImage
                  src={pattern.coverImage}
                  slug={pattern.slug}
                  alt={pattern.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 space-y-1">
                <span className="text-[11px] font-bold text-primary">
                  {CATEGORY_LABELS_FA[pattern.category as ProductCategory] || pattern.category}
                </span>
                <h3 className="text-sm font-extrabold text-foreground line-clamp-2">
                  {pattern.title}
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  طراح: {pattern.creator?.name || 'طراح دوز'}
                </p>
              </div>
            </div>

            {/* Invoice Breakdown */}
            <div className="border-t pt-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between text-muted-foreground">
                <span>فایل دیجیتال الگو:</span>
                <span className="font-mono font-bold text-foreground">
                  {alreadyOwnedDigital
                    ? '۰ تومان (قبلاً خریداری شده)'
                    : pattern.price === 0
                    ? 'رایگان (۰ تومان)'
                    : formatToman(pattern.price)}
                </span>
              </div>

              {deliveryFormat === 'PRINTED' && (
                <>
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span>چاپ پلاتر ({paperFormat === 'A0_PLOTTER' ? 'A0' : 'دفترچه A4'}):</span>
                    <span className="font-mono font-bold text-foreground">
                      {formatToman(printCost)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Truck className="h-3.5 w-3.5 text-teal-600" />
                      ارسال پست پیشتاز:
                    </span>
                    <span className="font-mono font-bold text-foreground">
                      {formatToman(shippingCost)}
                    </span>
                  </div>
                </>
              )}

              <div className="border-t pt-3 flex items-center justify-between text-base font-black">
                <span className="text-foreground">مبلغ قابل پرداخت:</span>
                <span className="text-primary font-mono">
                  {grandTotal === 0 ? 'رایگان (۰ تومان)' : formatToman(grandTotal)}
                </span>
              </div>
            </div>
          </div>

          {/* Simulated Shaparak / Saman Bank Gateway Card */}
          <div className="rounded-3xl border-2 border-primary/20 bg-card p-6 shadow-md space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-xl bg-blue-600 text-white flex items-center justify-center">
                  <CreditCard className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-black text-foreground">
                    درگاه پرداخت اینترنتی شاپرک / سامان
                  </h2>
                  <p className="text-[10px] text-muted-foreground">
                    محیط شبیه‌سازی پرداخت امن دوز (Sandbox)
                  </p>
                </div>
              </div>
            </div>

            {grandTotal > 0 && (
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-muted-foreground">
                    شماره کارت بانکی (تستی)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    className="w-full rounded-xl border bg-muted/30 px-3.5 py-2.5 text-sm font-mono font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3 text-[11px] text-muted-foreground">
                  <div className="rounded-xl border bg-muted/20 px-3 py-2 font-mono">
                    CVV2: <strong className="text-foreground">۴۸۲</strong>
                  </div>
                  <div className="rounded-xl border bg-muted/20 px-3 py-2 font-mono">
                    انقضا: <strong className="text-foreground">۰۶/۰۸</strong>
                  </div>
                </div>
              </div>
            )}

            {checkoutError && (
              <div className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-3 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300 font-medium">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{checkoutError}</span>
              </div>
            )}

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => handleCheckout('PAY')}
                className="w-full py-3.5 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold text-sm shadow-lg shadow-emerald-600/20 transition-all flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>در حال پردازش تراکنش...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      {grandTotal === 0
                        ? 'تایید و فعال‌سازی رایگان در کتابخانه'
                        : `پرداخت ${formatToman(grandTotal)} (تستی موفق)`}
                    </span>
                  </>
                )}
              </button>

              {grandTotal > 0 && (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleCheckout('CANCEL')}
                  className="w-full py-2.5 px-4 rounded-xl border border-border hover:bg-muted text-xs font-bold text-muted-foreground transition-colors"
                >
                  انصراف از پرداخت (شبیه‌سازی لغو تراکنش)
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="container mx-auto max-w-4xl px-4 py-16 text-center">
          <div className="text-sm font-bold text-muted-foreground">
            در حال آماده‌سازی صفحه پرداخت...
          </div>
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
