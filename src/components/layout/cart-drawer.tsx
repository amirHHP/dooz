"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useCart } from "@/lib/cart";
import { formatToman, toPersianDigits } from "@/lib/format";
import { PatternImage } from "@/components/ui/pattern-image";
import { SHIPPING_COST_TOMAN } from "@/lib/cart-pricing";
import {
  ShoppingBag,
  X,
  Trash2,
  Printer,
  FileDown,
  Truck,
  ArrowLeft,
  Sparkles,
} from "lucide-react";

export function CartDrawer() {
  const {
    items,
    isDrawerOpen,
    setDrawerOpen,
    updateItem,
    removeItem,
    totals,
  } = useCart();

  useEffect(() => {
    if (!isDrawerOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setDrawerOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isDrawerOpen, setDrawerOpen]);

  if (!isDrawerOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex justify-end bg-black/50 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={() => setDrawerOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="سبد خرید الگوها"
    >
      <aside
        className="w-full max-w-md bg-background h-full shadow-2xl border-r flex flex-col justify-between"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-foreground">
                سبد خرید الگوها
              </h2>
              <p className="text-[11px] text-muted-foreground">
                {items.length === 0
                  ? "سبد شما خالی است"
                  : `${toPersianDigits(items.length)} الگو انتخاب شده`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="بستن سبد خرید"
            className="h-9 w-9 rounded-xl border hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-4">
              <div className="h-16 w-16 rounded-2xl bg-muted/60 text-muted-foreground flex items-center justify-center">
                <ShoppingBag className="h-8 w-8 opacity-60" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-extrabold text-foreground">
                  هنوز الگویی به سبد اضافه نکرده‌اید
                </p>
                <p className="text-xs text-muted-foreground max-w-xs leading-relaxed">
                  می‌توانید چند الگوی دیجیتال یا کاغذی را هم‌زمان انتخاب کنید و برای سفارش‌های پستی فقط یک‌بار هزینه ارسال بپردازید.
                </p>
              </div>
              <Link
                href="/marketplace"
                onClick={() => setDrawerOpen(false)}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-extrabold text-primary-foreground shadow-sm hover:bg-primary/90"
              >
                <Sparkles className="h-4 w-4" />
                <span>مرور بازار الگوها</span>
              </Link>
            </div>
          ) : (
            items.map((item) => {
              const isPrinted =
                item.deliveryFormat === "PRINTED" && item.printEnabled;
              const breakdown = totals.itemBreakdowns[item.patternId];

              return (
                <div
                  key={item.patternId}
                  className="rounded-2xl border bg-card p-3.5 space-y-3 shadow-sm"
                >
                  <div className="flex items-start gap-3">
                    <Link
                      href={`/marketplace/${item.slug}`}
                      onClick={() => setDrawerOpen(false)}
                      className="w-16 h-14 rounded-xl border bg-muted overflow-hidden shrink-0"
                    >
                      <PatternImage
                        src={item.coverImage}
                        slug={item.slug}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    </Link>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/marketplace/${item.slug}`}
                          onClick={() => setDrawerOpen(false)}
                          className="text-xs font-extrabold text-foreground hover:text-primary line-clamp-2"
                        >
                          {item.title}
                        </Link>
                        <button
                          type="button"
                          onClick={() => removeItem(item.patternId)}
                          aria-label={`حذف ${item.title}`}
                          className="text-muted-foreground hover:text-rose-600 p-1 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        طراح: {item.creatorName || "طراح دوز"}
                      </p>
                    </div>
                  </div>

                  {/* Format Toggle per item */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateItem(item.patternId, { deliveryFormat: "DIGITAL" })
                      }
                      className={`px-2.5 py-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors ${
                        !isPrinted
                          ? "border-primary bg-primary/10 text-primary"
                          : "bg-background text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      <FileDown className="h-3.5 w-3.5" />
                      <span>فایل دیجیتال</span>
                    </button>

                    {item.printEnabled && (
                      <button
                        type="button"
                        onClick={() =>
                          updateItem(item.patternId, { deliveryFormat: "PRINTED" })
                        }
                        className={`px-2.5 py-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors ${
                          isPrinted
                            ? "border-teal-600 bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300"
                            : "bg-background text-muted-foreground hover:bg-muted"
                        }`}
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>کاغذی A0</span>
                      </button>
                    )}
                  </div>

                  {/* Printed quick size chips */}
                  {isPrinted && (
                    <div className="space-y-1.5 pt-1">
                      <span className="text-[10px] font-bold text-muted-foreground block">
                        سایزهای چاپ روی کاغذ:
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {item.supportedSizes.map((sz) => {
                          const active = item.selectedSizes.includes(sz);
                          return (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => {
                                const nextSizes = active
                                  ? item.selectedSizes.length > 1
                                    ? item.selectedSizes.filter((s) => s !== sz)
                                    : item.selectedSizes
                                  : [...item.selectedSizes, sz];
                                updateItem(item.patternId, {
                                  selectedSizes: nextSizes,
                                });
                              }}
                              className={`px-2 py-0.5 rounded-md border text-[10px] font-bold font-mono transition-colors ${
                                active
                                  ? "bg-teal-600 text-white border-teal-600"
                                  : "bg-background text-foreground hover:bg-muted"
                              }`}
                            >
                              {toPersianDigits(sz)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Line total */}
                  <div className="flex items-center justify-between pt-2 border-t text-xs">
                    <span className="text-muted-foreground">
                      {isPrinted ? "فایل + چاپ پلاتر:" : "قیمت فایل دیجیتال:"}
                    </span>
                    <span className="font-mono font-black text-foreground">
                      {breakdown?.lineSubtotal === 0
                        ? "رایگان"
                        : formatToman(breakdown?.lineSubtotal ?? item.price)}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Totals */}
        {items.length > 0 && (
          <div className="p-5 border-t bg-muted/20 space-y-3">
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-muted-foreground">
                <span>جمع فایل‌ها:</span>
                <span className="font-mono font-bold text-foreground">
                  {totals.digitalTotal === 0
                    ? "رایگان"
                    : formatToman(totals.digitalTotal)}
                </span>
              </div>

              {totals.hasPrintedItems && (
                <>
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span>هزینه چاپ پلاتر ({toPersianDigits(totals.printedCount)} الگو):</span>
                    <span className="font-mono font-bold text-foreground">
                      {formatToman(totals.printTotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-teal-700 dark:text-teal-300">
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <Truck className="h-3.5 w-3.5" />
                      ارسال یکپارچه پست پیشتاز:
                    </span>
                    <span className="font-mono font-bold">
                      {formatToman(SHIPPING_COST_TOMAN)}
                    </span>
                  </div>
                </>
              )}

              <div className="pt-2 border-t flex items-center justify-between text-sm font-black">
                <span>جمع کل قابل پرداخت:</span>
                <span className="text-primary font-mono">
                  {totals.grandTotal === 0
                    ? "رایگان (۰ تومان)"
                    : formatToman(totals.grandTotal)}
                </span>
              </div>
            </div>

            <Link
              href="/checkout?mode=cart"
              onClick={() => setDrawerOpen(false)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3.5 text-sm font-extrabold text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all"
            >
              <span>ادامه و تسویه حساب</span>
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </div>
        )}
      </aside>
    </div>
  );
}
