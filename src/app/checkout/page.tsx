'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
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
import { useCart } from '@/lib/cart';
import {
  CartItem,
  PaperFormat,
  SHIPPING_COST_TOMAN,
  DEFAULT_PRINT_ADDON_TOMAN,
  calculateCartTotals,
  normalizeSupportedSizes,
  getDefaultSelectedSizes,
  validateShippingInput,
} from '@/lib/cart-pricing';
import { resolvePatternImage } from '@/lib/pattern-image';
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
  Trash2,
  Ruler,
  ShoppingBag,
} from 'lucide-react';

const CHECKOUT_DRAFT_KEY = 'dooz_checkout_draft_v1';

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

interface ReceiptLineItem {
  patternId: string;
  slug: string;
  title: string;
  supportedSizes?: string[];
  fileFormats?: string[];
  deliveryFormat: 'DIGITAL' | 'PRINTED';
  alreadyOwnedDigital?: boolean;
  purchaseId?: string;
  printOrderId?: string;
}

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
  printOrders?: Array<{
    id: string;
    trackingCode?: string | null;
    selectedSizes: string[];
    paperFormat: string;
  }>;
  items?: ReceiptLineItem[];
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
  const {
    items: cartItems,
    hydrated: cartHydrated,
    updateItem: updateCartItem,
    removeItem: removeCartItem,
    clearCart,
  } = useCart();

  const patternIdParam = searchParams.get('patternId') || '';
  const modeParam = searchParams.get('mode') || '';
  const initialFormat =
    searchParams.get('format')?.toUpperCase() === 'PRINTED' ? 'PRINTED' : 'DIGITAL';
  const initialSizesParam = searchParams.get('sizes');
  const initialPaperParam: PaperFormat =
    searchParams.get('paper')?.toUpperCase() === 'A4_BOOKLET'
      ? 'A4_BOOKLET'
      : 'A0_PLOTTER';

  const isCartMode = modeParam === 'cart' || (!patternIdParam && cartItems.length > 0);

  const [singlePattern, setSinglePattern] = useState<MarketplacePattern | null>(null);
  const [loadingPattern, setLoadingPattern] = useState(!isCartMode && Boolean(patternIdParam));
  const [patternError, setPatternError] = useState<string | null>(null);
  const [isFallbackOnlyPattern, setIsFallbackOnlyPattern] = useState(false);

  const [deliveryFormat, setDeliveryFormat] = useState<'DIGITAL' | 'PRINTED'>(initialFormat);
  const [selectedSizes, setSelectedSizes] = useState<string[]>(() => {
    if (initialSizesParam) {
      const parsed = initialSizesParam
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (parsed.length > 0) return parsed;
    }
    return ['38', '40'];
  });
  const [paperFormat, setPaperFormat] = useState<PaperFormat>(initialPaperParam);

  const [ownedPatternIds, setOwnedPatternIds] = useState<string[]>([]);

  // Printed Shipping Fields (persisted across login redirects!)
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [province, setProvince] = useState('تهران');
  const [city, setCity] = useState('تهران');
  const [address, setAddress] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [draftRestored, setDraftRestored] = useState(false);

  // Simulated Card Gateway Fields
  const [cardNumber, setCardNumber] = useState('6219-8610-4412-9012');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [receipt, setReceipt] = useState<CheckoutReceipt | null>(null);
  const [receiptDownloadSizes, setReceiptDownloadSizes] = useState<Record<string, string>>({});

  // Restore saved checkout form draft on mount
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(CHECKOUT_DRAFT_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved.recipientName) setRecipientName(saved.recipientName);
        if (saved.recipientPhone) setRecipientPhone(saved.recipientPhone);
        if (saved.province) setProvince(saved.province);
        if (saved.city) setCity(saved.city);
        if (saved.address) setAddress(saved.address);
        if (saved.postalCode) setPostalCode(saved.postalCode);
        if (!isCartMode && saved.patternId === patternIdParam) {
          if (saved.deliveryFormat === 'DIGITAL' || saved.deliveryFormat === 'PRINTED') {
            setDeliveryFormat(saved.deliveryFormat);
          }
          if (Array.isArray(saved.selectedSizes) && saved.selectedSizes.length > 0) {
            setSelectedSizes(saved.selectedSizes);
          }
          if (saved.paperFormat === 'A0_PLOTTER' || saved.paperFormat === 'A4_BOOKLET') {
            setPaperFormat(saved.paperFormat);
          }
        }
      }
    } catch {
      // Ignore storage read failure
    } finally {
      setDraftRestored(true);
    }
  }, [isCartMode, patternIdParam]);

  // Persist checkout form draft before any potential /login redirect
  useEffect(() => {
    if (!draftRestored || receipt) return;
    try {
      window.sessionStorage.setItem(
        CHECKOUT_DRAFT_KEY,
        JSON.stringify({
          patternId: patternIdParam,
          deliveryFormat,
          selectedSizes,
          paperFormat,
          recipientName,
          recipientPhone,
          province,
          city,
          address,
          postalCode,
        })
      );
    } catch {
      // Ignore storage error
    }
  }, [
    draftRestored,
    receipt,
    patternIdParam,
    deliveryFormat,
    selectedSizes,
    paperFormat,
    recipientName,
    recipientPhone,
    province,
    city,
    address,
    postalCode,
  ]);

  // Prefill user name/phone from session if fields are still empty
  useEffect(() => {
    if (session?.user) {
      if (session.user.name && !recipientName) setRecipientName(session.user.name);
      if (session.user.phone && !recipientPhone) setRecipientPhone(session.user.phone);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  // Load Single Pattern details when not in cart mode
  useEffect(() => {
    if (isCartMode) {
      setLoadingPattern(false);
      setPatternError(null);
      return;
    }
    if (!patternIdParam) {
      setLoadingPattern(false);
      if (cartHydrated && cartItems.length === 0) {
        setPatternError('الگویی برای پرداخت انتخاب نشده است.');
      }
      return;
    }

    let active = true;
    setLoadingPattern(true);
    setPatternError(null);
    setIsFallbackOnlyPattern(false);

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
        setSinglePattern(loaded);
        if (loaded.printEnabled === false) {
          setDeliveryFormat('DIGITAL');
        }
        if (!initialSizesParam) {
          setSelectedSizes(getDefaultSelectedSizes(loaded.supportedSizes));
        }
      })
      .catch(() => {
        if (!active) return;
        const fallback = SEEDED_PATTERNS.find(
          (p) => p.id === patternIdParam || p.slug === patternIdParam
        );
        if (fallback) {
          setSinglePattern(fallback);
          setIsFallbackOnlyPattern(true);
          if (!initialSizesParam) {
            setSelectedSizes(getDefaultSelectedSizes(fallback.supportedSizes));
          }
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
  }, [isCartMode, patternIdParam, cartHydrated, cartItems.length, initialSizesParam]);

  // Check owned digital patterns
  useEffect(() => {
    if (authStatus !== 'authenticated') return;
    fetch('/api/library')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.purchases && Array.isArray(data.purchases)) {
          const ids = data.purchases
            .filter((p: any) => p.status === 'COMPLETED')
            .flatMap((p: any) => [p.patternId, p.pattern?.slug].filter(Boolean));
          setOwnedPatternIds(ids);
        }
      })
      .catch(() => {});
  }, [authStatus]);

  // Unified items list (either cart items or single pattern mapped to CartItem)
  const activeItems: CartItem[] = useMemo(() => {
    if (isCartMode) return cartItems;
    if (!singlePattern) return [];
    return [
      {
        patternId: singlePattern.id,
        slug: singlePattern.slug,
        title: singlePattern.title,
        coverImage: resolvePatternImage(singlePattern.coverImage, singlePattern.slug),
        category: singlePattern.category,
        creatorName: singlePattern.creator?.name || 'طراح دوز',
        price: singlePattern.price,
        printEnabled: singlePattern.printEnabled !== false,
        printAddonPrice: singlePattern.printAddonPrice ?? DEFAULT_PRINT_ADDON_TOMAN,
        supportedSizes: normalizeSupportedSizes(singlePattern.supportedSizes),
        deliveryFormat:
          deliveryFormat === 'PRINTED' && singlePattern.printEnabled !== false
            ? 'PRINTED'
            : 'DIGITAL',
        selectedSizes,
        paperFormat,
      },
    ];
  }, [isCartMode, cartItems, singlePattern, deliveryFormat, selectedSizes, paperFormat]);

  const totals = useMemo(
    () => calculateCartTotals(activeItems, ownedPatternIds),
    [activeItems, ownedPatternIds]
  );

  const toggleSingleSize = (sz: string) => {
    setSelectedSizes((prev) =>
      prev.includes(sz) ? prev.filter((item) => item !== sz) : [...prev, sz]
    );
  };

  const toggleCartItemSize = (item: CartItem, sz: string) => {
    const active = item.selectedSizes.includes(sz);
    const next = active
      ? item.selectedSizes.filter((s) => s !== sz)
      : [...item.selectedSizes, sz];
    updateCartItem(item.patternId, { selectedSizes: next });
  };

  const currentCheckoutUrl = isCartMode
    ? '/checkout?mode=cart'
    : `/checkout?patternId=${encodeURIComponent(patternIdParam)}&format=${deliveryFormat}`;

  const handleCheckout = async (action: 'PAY' | 'CANCEL') => {
    if (activeItems.length === 0) return;
    setCheckoutError(null);
    setNeedsLogin(false);

    if (authStatus === 'unauthenticated') {
      setNeedsLogin(true);
      setCheckoutError(
        'برای نهایی‌سازی سفارش و دریافت الگو ابتدا وارد حساب کاربری خود شوید. اطلاعات فرم شما حفظ می‌شود.'
      );
      return;
    }

    if (action === 'PAY' && totals.hasPrintedItems) {
      for (const item of activeItems) {
        if (item.deliveryFormat === 'PRINTED' && item.selectedSizes.length === 0) {
          setCheckoutError(
            `لطفاً حداقل یک سایز برای چاپ الگوی «${item.title}» انتخاب کنید.`
          );
          return;
        }
      }

      const validation = validateShippingInput({
        recipientName,
        recipientPhone,
        province,
        city,
        address,
        postalCode,
      });
      if (!validation.valid) {
        setCheckoutError(validation.error);
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const payload =
        action === 'CANCEL'
          ? {
              ...(isCartMode
                ? {
                    items: activeItems.map((i) => ({
                      patternId: i.patternId,
                      deliveryFormat: i.deliveryFormat,
                    })),
                  }
                : {
                    patternId: activeItems[0].patternId,
                    deliveryFormat: activeItems[0].deliveryFormat,
                  }),
              action: 'CANCEL',
            }
          : {
              ...(isCartMode
                ? {
                    items: activeItems.map((i) => ({
                      patternId: i.patternId,
                      deliveryFormat: i.deliveryFormat,
                      ...(i.deliveryFormat === 'PRINTED'
                        ? {
                            selectedSizes: i.selectedSizes,
                            paperFormat: i.paperFormat,
                          }
                        : {}),
                    })),
                  }
                : {
                    patternId: activeItems[0].patternId,
                    deliveryFormat: activeItems[0].deliveryFormat,
                    ...(activeItems[0].deliveryFormat === 'PRINTED'
                      ? {
                          selectedSizes: activeItems[0].selectedSizes,
                          paperFormat: activeItems[0].paperFormat,
                        }
                      : {}),
                  }),
              action: 'PAY',
              cardNumber,
              ...(totals.hasPrintedItems
                ? {
                    recipientName: recipientName.trim(),
                    recipientPhone: toLatinDigits(recipientPhone).trim(),
                    province: province.trim(),
                    city: city.trim(),
                    address: address.trim(),
                    postalCode: toLatinDigits(postalCode).replace(/\D/g, ''),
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

      const typedReceipt = data as CheckoutReceipt;
      setReceipt(typedReceipt);

      // Initialize per-item download size selectors on receipt
      const initialSizeMap: Record<string, string> = {};
      const receiptList = typedReceipt.items?.length
        ? typedReceipt.items
        : activeItems.map((i) => ({
            patternId: i.patternId,
            slug: i.slug,
            title: i.title,
            supportedSizes: i.supportedSizes,
          }));
      for (const rItem of receiptList) {
        const sizes = normalizeSupportedSizes(rItem.supportedSizes);
        initialSizeMap[rItem.patternId] = sizes.includes('38') ? '38' : sizes[0];
      }
      setReceiptDownloadSizes(initialSizeMap);

      try {
        window.sessionStorage.removeItem(CHECKOUT_DRAFT_KEY);
      } catch {
        // Ignore
      }
      if (isCartMode) {
        clearCart();
      }
    } catch {
      setCheckoutError('خطا در برقراری ارتباط با درگاه پرداخت.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loadingPattern || (!cartHydrated && !patternIdParam)) {
    return (
      <div className="container mx-auto max-w-4xl px-4 py-16 text-center space-y-3">
        <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
        <p className="text-sm font-bold text-muted-foreground">
          در حال بارگذاری اطلاعات الگو و فاکتور...
        </p>
      </div>
    );
  }

  // =========================================================================
  // RECEIPT / CONFIRMATION VIEW
  // =========================================================================
  if (receipt) {
    const receiptItems: ReceiptLineItem[] =
      receipt.items && receipt.items.length > 0
        ? receipt.items
        : singlePattern
        ? [
            {
              patternId: receipt.patternId || singlePattern.id,
              slug: singlePattern.slug,
              title: singlePattern.title,
              supportedSizes: singlePattern.supportedSizes,
              fileFormats: singlePattern.fileFormats,
              deliveryFormat: receipt.deliveryFormat,
            },
          ]
        : [];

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

          {/* Per-item Instant Downloads WITH Size Selector */}
          <div className="space-y-4">
            <h2 className="text-sm font-extrabold text-foreground">
              دانلود مستقیم فایل‌های الگو (با انتخاب سایز دلخواه):
            </h2>
            {receiptItems.map((item) => {
              const sizes = normalizeSupportedSizes(item.supportedSizes);
              const activeSize =
                receiptDownloadSizes[item.patternId] ||
                (sizes.includes('38') ? '38' : sizes[0]);
              const formats =
                Array.isArray(item.fileFormats) && item.fileFormats.length > 0
                  ? item.fileFormats
                  : ['A4_PDF', 'A0_PDF', 'SVG', 'DXF'];

              return (
                <div
                  key={item.patternId}
                  className="rounded-2xl border bg-muted/20 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-foreground">
                      {item.title}
                    </span>

                    <div className="inline-flex items-center gap-1.5 text-xs">
                      <Ruler className="h-3.5 w-3.5 text-primary" />
                      <span className="text-muted-foreground font-semibold">سایز دانلود:</span>
                      <select
                        value={activeSize}
                        onChange={(e) =>
                          setReceiptDownloadSizes((prev) => ({
                            ...prev,
                            [item.patternId]: e.target.value,
                          }))
                        }
                        aria-label={`انتخاب سایز دانلود ${item.title}`}
                        className="rounded-lg border bg-background px-2.5 py-1 text-xs font-mono font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                      >
                        {sizes.map((sz) => (
                          <option key={sz} value={sz}>
                            سایز {toPersianDigits(sz)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {formats.map((fmt) => (
                      <a
                        key={fmt}
                        href={`/api/patterns/${encodeURIComponent(
                          item.patternId
                        )}/download?format=${encodeURIComponent(
                          fmt
                        )}&size=${encodeURIComponent(activeSize)}`}
                        download
                        className="inline-flex items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/5 hover:bg-primary hover:text-primary-foreground px-4 py-2.5 text-xs font-bold text-primary transition-colors"
                      >
                        <span>
                          {FORMAT_LABELS[fmt] || fmt} (سایز {toPersianDigits(activeSize)})
                        </span>
                        <Download className="h-4 w-4" />
                      </a>
                    ))}
                  </div>
                </div>
              );
            })}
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
            {receiptItems[0] && (
              <Link
                href={`/studio?preset=${encodeURIComponent(receiptItems[0].slug)}`}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border bg-background hover:bg-muted px-5 py-3 text-xs sm:text-sm font-bold text-foreground transition-colors"
              >
                <Scissors className="h-4 w-4 text-primary" />
                <span>شخصی‌سازی در استودیو آنلاین</span>
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Empty cart / missing pattern state
  if (patternError || activeItems.length === 0) {
    return (
      <div className="container mx-auto max-w-xl px-4 py-16">
        <div className="rounded-3xl border bg-card p-8 text-center space-y-4 shadow-sm">
          <ShoppingBag className="h-12 w-12 text-muted-foreground/50 mx-auto" />
          <h1 className="text-xl font-black text-foreground">
            {patternError || 'سبد خرید شما خالی است'}
          </h1>
          <p className="text-xs text-muted-foreground">
            لطفاً از بازار الگوها یک یا چند الگو را انتخاب کرده و به سبد خرید اضافه کنید.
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

  return (
    <div className="container mx-auto max-w-6xl px-4 py-8 space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center justify-between border-b pb-4">
        <Link
          href={isCartMode ? '/marketplace' : `/marketplace/${activeItems[0].slug}`}
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowRight className="h-4 w-4" />
          <span>{isCartMode ? 'بازگشت به بازار الگوها' : 'بازگشت به صفحه الگو'}</span>
        </Link>
        <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1 rounded-full border border-emerald-200 dark:border-emerald-800 inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5" />
          پرداخت امن شبیه‌ساز شاپرک
        </span>
      </div>

      {/* Warning if DB was unseeded and pattern came from static fallback */}
      {isFallbackOnlyPattern && (
        <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 flex items-center gap-2.5 text-xs text-amber-800 dark:text-amber-200 font-bold">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>
            در حال نمایش کاتالوگ پیش‌فرض — برای نهایی‌سازی پرداخت لازم است پایگاه داده با <code dir="ltr">prisma db seed</code> مقداردهی شده باشد.
          </span>
        </div>
      )}

      {/* Auth Warning Banner if unauthenticated */}
      {(authStatus === 'unauthenticated' || needsLogin) && (
        <div className="rounded-2xl border-2 border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Lock className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-extrabold text-amber-900 dark:text-amber-100">
                برای نهایی‌سازی خرید و ذخیره الگو در کتابخانه خود وارد شوید
              </p>
              <p className="text-xs text-amber-800/80 dark:text-amber-200/80">
                نگران نباشید؛ اطلاعات فرم و نشانی که وارد می‌کنید ذخیره می‌شود و بلافاصله بعد از ورود به همین صفحه برمی‌گردید.
              </p>
            </div>
          </div>
          <Link
            href={`/login?role=USER&callbackUrl=${encodeURIComponent(currentCheckoutUrl)}`}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-5 py-2.5 text-xs font-extrabold shadow-sm shrink-0"
          >
            <LogIn className="h-4 w-4" />
            <span>ورود / ثبت‌نام سریع خریدار</span>
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Right Column: Items + Delivery Option + Shipping Form */}
        <div className="lg:col-span-7 space-y-6">
          {!isCartMode && singlePattern ? (
            /* Single Item Format Switcher */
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
                      {totals.digitalTotal === 0 ? 'رایگان' : formatToman(totals.digitalTotal)}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    دانلود فوری A4 / A0 / DXF + شخصی‌سازی در استودیو
                  </p>
                </button>

                {singlePattern.printEnabled !== false && (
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
                        {formatToman(
                          totals.digitalTotal +
                            (singlePattern.printAddonPrice ?? DEFAULT_PRINT_ADDON_TOMAN) +
                            SHIPPING_COST_TOMAN
                        )}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      چاپ پلاتر کاغذی + ارسال پست پیشتاز + فایل دیجیتال رایگان
                    </p>
                  </button>
                )}
              </div>
            </div>
          ) : (
            /* Multi-Item Cart List */
            <div className="rounded-3xl border bg-card p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h1 className="text-xl font-black text-foreground">
                  ۱. الگوهای سبد خرید ({toPersianDigits(activeItems.length)} مورد)
                </h1>
                <Link
                  href="/marketplace"
                  className="text-xs font-bold text-primary hover:underline"
                >
                  + افزودن الگوی بیشتر
                </Link>
              </div>

              <div className="space-y-4">
                {activeItems.map((item) => {
                  const isPrinted = item.deliveryFormat === 'PRINTED' && item.printEnabled;
                  const bd = totals.itemBreakdowns[item.patternId];
                  return (
                    <div
                      key={item.patternId}
                      className="rounded-2xl border bg-background p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-16 h-12 rounded-xl bg-muted border overflow-hidden shrink-0">
                            <PatternImage
                              src={item.coverImage}
                              slug={item.slug}
                              alt={item.title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-sm font-extrabold text-foreground truncate">
                              {item.title}
                            </h3>
                            <p className="text-[11px] text-muted-foreground">
                              {CATEGORY_LABELS_FA[item.category as ProductCategory] || item.category}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs font-mono font-black text-primary">
                            {bd?.lineSubtotal === 0
                              ? 'رایگان'
                              : formatToman(bd?.lineSubtotal ?? item.price)}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeCartItem(item.patternId)}
                            className="p-1.5 rounded-lg text-muted-foreground hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                            aria-label={`حذف ${item.title}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateCartItem(item.patternId, { deliveryFormat: 'DIGITAL' })
                          }
                          className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 ${
                            !isPrinted
                              ? 'border-primary bg-primary/10 text-primary'
                              : 'bg-card text-muted-foreground hover:bg-muted'
                          }`}
                        >
                          <FileDown className="h-3.5 w-3.5" />
                          <span>فایل دیجیتال</span>
                        </button>

                        {item.printEnabled && (
                          <button
                            type="button"
                            onClick={() =>
                              updateCartItem(item.patternId, { deliveryFormat: 'PRINTED' })
                            }
                            className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 ${
                              isPrinted
                                ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300'
                                : 'bg-card text-muted-foreground hover:bg-muted'
                            }`}
                          >
                            <Printer className="h-3.5 w-3.5" />
                            <span>نسخه کاغذی A0 (+{formatToman(item.printAddonPrice)})</span>
                          </button>
                        )}
                      </div>

                      {isPrinted && (
                        <div className="pt-2 border-t space-y-2.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-bold text-muted-foreground ml-1">
                              سایزهای چاپ:
                            </span>
                            {item.supportedSizes.map((sz) => {
                              const active = item.selectedSizes.includes(sz);
                              return (
                                <button
                                  type="button"
                                  key={sz}
                                  onClick={() => toggleCartItemSize(item, sz)}
                                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold font-mono ${
                                    active
                                      ? 'bg-teal-600 text-white border-teal-600'
                                      : 'bg-card text-foreground hover:bg-muted'
                                  }`}
                                >
                                  {toPersianDigits(sz)}
                                </button>
                              );
                            })}
                          </div>

                          <div className="flex items-center gap-2 text-[11px]">
                            <span className="font-bold text-muted-foreground">نوع کاغذ:</span>
                            <button
                              type="button"
                              onClick={() =>
                                updateCartItem(item.patternId, { paperFormat: 'A0_PLOTTER' })
                              }
                              className={`px-2.5 py-1 rounded-lg border font-bold ${
                                item.paperFormat === 'A0_PLOTTER'
                                  ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/30 text-teal-800 dark:text-teal-200'
                                  : 'bg-card text-muted-foreground'
                              }`}
                            >
                              پلاتر A0 یکپارچه
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateCartItem(item.patternId, { paperFormat: 'A4_BOOKLET' })
                              }
                              className={`px-2.5 py-1 rounded-lg border font-bold ${
                                item.paperFormat === 'A4_BOOKLET'
                                  ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/30 text-teal-800 dark:text-teal-200'
                                  : 'bg-card text-muted-foreground'
                              }`}
                            >
                              دفترچه A4
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Printed Options & Shipping Form */}
          {totals.hasPrintedItems && (
            <div className="rounded-3xl border bg-card p-6 shadow-sm space-y-6">
              <div className="flex items-center gap-2 border-b pb-3">
                <MapPin className="h-5 w-5 text-teal-600" />
                <h2 className="text-lg font-black text-foreground">
                  ۲. تنظیمات چاپ و نشانی ارسال پستی
                </h2>
              </div>

              {!isCartMode && singlePattern && (
                <>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-foreground block">
                      سایزهای مورد نظر برای چاپ روی کاغذ الگو (چند سایز قابل انتخاب است):
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {normalizeSupportedSizes(singlePattern.supportedSizes).map((sz) => {
                        const active = selectedSizes.includes(sz);
                        return (
                          <button
                            type="button"
                            key={sz}
                            onClick={() => toggleSingleSize(sz)}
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
                </>
              )}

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
          {/* Invoice Summary */}
          <div className="rounded-3xl border bg-card p-5 shadow-sm space-y-4">
            {!isCartMode && singlePattern ? (
              <div className="flex items-center gap-3.5">
                <div className="w-20 h-16 rounded-xl bg-muted overflow-hidden border shrink-0">
                  <PatternImage
                    src={singlePattern.coverImage}
                    slug={singlePattern.slug}
                    alt={singlePattern.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 space-y-1">
                  <span className="text-[11px] font-bold text-primary">
                    {CATEGORY_LABELS_FA[singlePattern.category as ProductCategory] ||
                      singlePattern.category}
                  </span>
                  <h3 className="text-sm font-extrabold text-foreground line-clamp-2">
                    {singlePattern.title}
                  </h3>
                  <p className="text-[11px] text-muted-foreground">
                    طراح: {singlePattern.creator?.name || 'طراح دوز'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <span className="text-sm font-black text-foreground">
                  خلاصه فاکتور سبد خرید
                </span>
                <span className="text-xs font-bold text-primary bg-primary/10 px-2.5 py-1 rounded-lg">
                  {toPersianDigits(activeItems.length)} الگو
                </span>
              </div>
            )}

            {/* Invoice Breakdown */}
            <div className="border-t pt-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between text-muted-foreground">
                <span>فایل‌های دیجیتال الگو:</span>
                <span className="font-mono font-bold text-foreground">
                  {totals.digitalTotal === 0
                    ? 'رایگان (۰ تومان)'
                    : formatToman(totals.digitalTotal)}
                </span>
              </div>

              {totals.hasPrintedItems && (
                <>
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span>
                      چاپ پلاتر ({toPersianDigits(totals.printedCount)} الگو):
                    </span>
                    <span className="font-mono font-bold text-foreground">
                      {formatToman(totals.printTotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Truck className="h-3.5 w-3.5 text-teal-600" />
                      ارسال پست پیشتاز (یکجا):
                    </span>
                    <span className="font-mono font-bold text-foreground">
                      {formatToman(totals.shippingCost)}
                    </span>
                  </div>
                </>
              )}

              <div className="border-t pt-3 flex items-center justify-between text-base font-black">
                <span className="text-foreground">مبلغ قابل پرداخت:</span>
                <span className="text-primary font-mono">
                  {totals.grandTotal === 0 ? 'رایگان (۰ تومان)' : formatToman(totals.grandTotal)}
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

            {totals.grandTotal > 0 && (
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
              <div className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-3 flex flex-col gap-2 text-xs text-rose-700 dark:text-rose-300 font-medium">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{checkoutError}</span>
                </div>
                {needsLogin && (
                  <Link
                    href={`/login?role=USER&callbackUrl=${encodeURIComponent(currentCheckoutUrl)}`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-3 py-2 text-xs font-extrabold self-start"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    <span>ورود سریع و بازگشت به ادامه پرداخت</span>
                  </Link>
                )}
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
                      {totals.grandTotal === 0
                        ? 'تایید و فعال‌سازی رایگان در کتابخانه'
                        : `پرداخت ${formatToman(totals.grandTotal)} (تستی موفق)`}
                    </span>
                  </>
                )}
              </button>

              {totals.grandTotal > 0 && (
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
