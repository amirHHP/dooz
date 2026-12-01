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
import { Star, ShieldCheck, Printer, FileDown, Ruler } from 'lucide-react';
import { PatternImage } from '@/components/ui/pattern-image';

export interface PatternCardProps {
  pattern: MarketplacePattern;
}

export function PatternCard({ pattern }: PatternCardProps) {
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
  const avgRating =
    reviews.length > 0
      ? reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length
      : 4.8;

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

  return (
    <Link
      href={`/marketplace/${pattern.slug}`}
      className="group rounded-2xl border bg-card overflow-hidden shadow-sm hover:shadow-lg hover:border-primary/40 transition-all flex flex-col justify-between"
    >
      <div>
        {/* Cover Image Container (4:3) */}
        <div className="relative aspect-[4/3] w-full bg-muted/60 overflow-hidden">
          <PatternImage
            src={pattern.coverImage}
            slug={pattern.slug}
            alt={pattern.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
          />

          {/* Top-right Badges: Method + Verified */}
          <div className="absolute top-3 right-3 flex flex-wrap gap-1.5 z-10">
            <span className="text-[11px] font-bold bg-background/95 backdrop-blur px-2.5 py-1 rounded-lg text-foreground shadow-sm border">
              {methodLabel}
            </span>
            {isVerified && (
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-emerald-600/95 text-white px-2 py-1 rounded-lg shadow-sm">
                <ShieldCheck className="h-3 w-3" />
                <span>تایید فنی دوز</span>
              </span>
            )}
          </div>

          {/* Bottom-right Badge: Category */}
          <div className="absolute bottom-3 right-3 z-10">
            <span className="text-[11px] font-bold bg-primary text-primary-foreground px-2.5 py-1 rounded-lg shadow-sm">
              {categoryLabel}
            </span>
          </div>

          {/* Bottom-left Badge: Digital + Print */}
          <div className="absolute bottom-3 left-3 z-10">
            {printEnabled ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-teal-600/95 text-white px-2 py-1 rounded-lg shadow-sm">
                <Printer className="h-3 w-3" />
                <span>فایل + پرینت کاغذی</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-slate-800/90 text-white px-2 py-1 rounded-lg shadow-sm">
                <FileDown className="h-3 w-3" />
                <span>فایل دیجیتال</span>
              </span>
            )}
          </div>
        </div>

        {/* Content Details */}
        <div className="p-4 space-y-2.5">
          <h3 className="text-base font-extrabold text-foreground group-hover:text-primary transition-colors line-clamp-1">
            {pattern.title}
          </h3>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="truncate max-w-[65%]">
              طراح: <strong className="text-foreground/90 font-semibold">{pattern.creator?.name || 'طراح دوز'}</strong>
            </span>
            <div className="flex items-center gap-1 font-mono text-amber-500 font-bold shrink-0">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              <span>{toPersianDigits(avgRating.toFixed(1))}</span>
            </div>
          </div>

          {/* Size Range & Difficulty Chips */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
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

      {/* Footer Price & Print Availability */}
      <div className="px-4 py-3 border-t bg-muted/20 flex items-center justify-between gap-2">
        <div className="flex flex-col">
          {pattern.price === 0 ? (
            <span className="text-sm font-black text-emerald-600">
              رایگان (فایل)
            </span>
          ) : (
            <span className="text-sm font-black text-primary font-mono">
              {formatToman(pattern.price)}
            </span>
          )}
          {printEnabled && (
            <span className="text-[10px] text-teal-700 dark:text-teal-300 font-medium">
              چاپ کاغذی A0: +{formatToman(pattern.printAddonPrice ?? 140000)}
            </span>
          )}
        </div>

        <span className="text-xs font-bold text-primary bg-primary/10 group-hover:bg-primary group-hover:text-primary-foreground px-3 py-1.5 rounded-xl transition-colors shrink-0">
          مشاهده الگو
        </span>
      </div>
    </Link>
  );
}
