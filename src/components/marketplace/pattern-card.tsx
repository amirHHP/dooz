'use client';

import React from 'react';
import Link from 'next/link';
import {
  MarketplacePattern,
  CATEGORY_LABELS_FA,
  DIFFICULTY_LABELS_FA,
  ProductCategory,
  PatternDifficulty,
} from '@/types/marketplace';
import { formatToman, toPersianDigits } from '@/lib/format';
import { useCart } from '@/lib/cart';
import {
  Star,
  ShieldCheck,
  Printer,
  FileDown,
  Ruler,
  ShoppingBag,
  Check,
} from 'lucide-react';
import { PatternImage } from '@/components/ui/pattern-image';

export interface PatternCardProps {
  pattern: MarketplacePattern;
}

export function PatternCard({ pattern }: PatternCardProps) {
  const { addPattern, isInCart, setDrawerOpen } = useCart();

  const methodLabel =
    pattern.draftingMethod === 'MULLER'
      ? 'متد مولر'
      : pattern.draftingMethod === 'METRIC'
      ? 'متد متریک'
      : 'متد گرلاوین';

  const categoryLabel =
    CATEGORY_LABELS_FA[pattern.category as ProductCategory] || pattern.category;

  const difficultyLabel =
    DIFFICULTY_LABELS_FA[pattern.difficulty as PatternDifficulty] || pattern.difficulty;

  const reviews = pattern.reviews || [];
  const hasReviews = reviews.length > 0;
  const avgRating = hasReviews
    ? reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length
    : null;

  const sizes =
    Array.isArray(pattern.supportedSizes) && pattern.supportedSizes.length > 0
      ? pattern.supportedSizes
      : ['36', '38', '40', '42', '44', '46'];

  const sizeRangeText =
    sizes.length > 1
      ? `سایز ${toPersianDigits(sizes[0])} تا ${toPersianDigits(sizes[sizes.length - 1])}`
      : `سایز ${toPersianDigits(sizes[0])}`;

  const printEnabled = pattern.printEnabled !== false;
  const isVerified = Boolean(pattern.isVerified);
  const inCart = isInCart(pattern.id);

  const handleQuickAdd = () => {
    if (inCart) {
      setDrawerOpen(true);
      return;
    }
    addPattern(pattern, { deliveryFormat: 'DIGITAL', openDrawer: true });
  };

  return (
    <div className="group rounded-2xl border bg-card overflow-hidden shadow-sm hover:shadow-lg hover:border-primary/40 transition-all flex flex-col justify-between">
      <div>
        {/* Clickable Image Area (max 2 clean overlay badges) */}
        <Link
          href={`/marketplace/${pattern.slug}`}
          className="block relative aspect-[4/3] w-full bg-muted/60 overflow-hidden"
        >
          <PatternImage
            src={pattern.coverImage}
            slug={pattern.slug}
            alt={pattern.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
          />

          {/* Top-right Badge: Free OR Verified */}
          <div className="absolute top-3 right-3 z-10">
            {pattern.price === 0 ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold bg-emerald-600 text-white px-2.5 py-1 rounded-lg shadow-sm">
                رایگان
              </span>
            ) : isVerified ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-emerald-600/95 text-white px-2 py-1 rounded-lg shadow-sm">
                <ShieldCheck className="h-3 w-3" />
                <span>تایید فنی دوز</span>
              </span>
            ) : null}
          </div>

          {/* Bottom-left Badge: Delivery Format */}
          <div className="absolute bottom-3 left-3 z-10">
            {printEnabled ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-teal-600/95 text-white px-2 py-1 rounded-lg shadow-sm">
                <Printer className="h-3 w-3" />
                <span>فایل + پرینت A0</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-slate-800/90 text-white px-2 py-1 rounded-lg shadow-sm">
                <FileDown className="h-3 w-3" />
                <span>فایل دیجیتال</span>
              </span>
            )}
          </div>
        </Link>

        {/* Content Details */}
        <div className="p-4 space-y-2.5">
          {/* Category & Method strip (moved out of image for clarity) */}
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-md truncate">
              {categoryLabel}
            </span>
            <span className="text-muted-foreground font-semibold shrink-0">
              {methodLabel}
            </span>
          </div>

          <Link href={`/marketplace/${pattern.slug}`} className="block">
            <h3 className="text-base font-extrabold text-foreground group-hover:text-primary transition-colors line-clamp-1">
              {pattern.title}
            </h3>
          </Link>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="truncate max-w-[65%]">
              طراح: <strong className="text-foreground/90 font-semibold">{pattern.creator?.name || 'طراح دوز'}</strong>
            </span>
            {avgRating !== null ? (
              <div className="flex items-center gap-1 font-mono text-amber-500 font-bold shrink-0">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                <span>{toPersianDigits(avgRating.toFixed(1))}</span>
              </div>
            ) : (
              <span className="text-[10px] font-bold text-muted-foreground bg-muted px-2 py-0.5 rounded-md">
                جدید
              </span>
            )}
          </div>

          {/* Size Range & Difficulty Chips */}
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-muted px-2 py-0.5 rounded-md text-foreground">
              <Ruler className="h-3 w-3 text-primary" />
              <span>{sizeRangeText}</span>
            </span>
            <span className="text-[11px] font-medium bg-muted/60 px-2 py-0.5 rounded-md text-muted-foreground">
              سطح: {difficultyLabel}
            </span>
          </div>
        </div>
      </div>

      {/* Footer Price & Quick Actions */}
      <div className="px-4 py-3 border-t bg-muted/20 flex items-center justify-between gap-2">
        <div className="flex flex-col min-w-0">
          {pattern.price === 0 ? (
            <span className="text-sm font-black text-emerald-600">
              رایگان (فایل)
            </span>
          ) : (
            <span className="text-sm font-black text-primary font-mono truncate">
              {formatToman(pattern.price)}
            </span>
          )}
          {printEnabled && (
            <span className="text-[10px] text-teal-700 dark:text-teal-300 font-medium truncate">
              چاپ A0: +{formatToman(pattern.printAddonPrice ?? 140000)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleQuickAdd}
            title={inCart ? 'مشاهده در سبد خرید' : 'افزودن به سبد خرید'}
            className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
              inCart
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                : 'bg-background hover:bg-primary/10 text-primary border-primary/25'
            }`}
          >
            {inCart ? <Check className="h-3.5 w-3.5" /> : <ShoppingBag className="h-3.5 w-3.5" />}
            <span>{inCart ? 'در سبد' : 'افزودن'}</span>
          </button>

          <Link
            href={`/marketplace/${pattern.slug}`}
            className="text-xs font-bold bg-primary text-primary-foreground hover:bg-primary/90 px-3 py-1.5 rounded-xl transition-colors"
          >
            مشاهده
          </Link>
        </div>
      </div>
    </div>
  );
}
