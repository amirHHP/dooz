import React, { Suspense } from 'react';
import Link from 'next/link';
import { prisma } from '@/lib/db';
import { MarketplacePattern, SEEDED_PATTERNS } from '@/types/marketplace';
import { resolvePatternImage } from '@/lib/pattern-image';
import { MarketplaceFilterBar } from '@/components/marketplace/filter-bar';
import { PatternCard } from '@/components/marketplace/pattern-card';
import { ShoppingBag, Sparkles, Printer, Palette } from 'lucide-react';
import { toPersianDigits } from '@/lib/format';

export const dynamic = 'force-dynamic';

interface MarketplacePageProps {
  searchParams: Promise<{
    category?: string;
    method?: string;
    difficulty?: string;
    isFree?: string;
    maxPrice?: string;
    q?: string;
    printEnabled?: string;
    sort?: string;
  }>;
}

export default async function MarketplacePage({ searchParams }: MarketplacePageProps) {
  const params = await searchParams;
  const { category, method, difficulty, isFree, maxPrice, q, printEnabled, sort } = params;

  const isFreeBool =
    sort === 'free'
      ? true
      : isFree === 'true'
      ? true
      : isFree === 'false'
      ? false
      : undefined;
  const printEnabledBool = printEnabled === 'true' ? true : undefined;
  const maxPriceNum = maxPrice ? parseInt(maxPrice, 10) : undefined;

  let patterns: MarketplacePattern[] = [];
  let shouldFallback = false;

  try {
    let orderBy: Record<string, 'asc' | 'desc'> = { createdAt: 'desc' };
    if (sort === 'popular') orderBy = { salesCount: 'desc' };
    else if (sort === 'price_asc') orderBy = { price: 'asc' };

    const mappedDifficulty = difficulty === 'MASTER' ? 'ADVANCED' : difficulty;

    const dbPatterns = await prisma.patternProduct.findMany({
      where: {
        isPublished: true,
        ...(category ? { category } : {}),
        ...(method ? { draftingMethod: method as any } : {}),
        ...(mappedDifficulty ? { difficulty: mappedDifficulty as any } : {}),
        ...(printEnabledBool ? { printEnabled: true } : {}),
        ...(isFreeBool !== undefined
          ? isFreeBool
            ? { price: 0 }
            : { price: { gt: 0 } }
          : {}),
        ...(maxPriceNum !== undefined && Number.isFinite(maxPriceNum)
          ? { price: { lte: maxPriceNum } }
          : {}),
        ...(q
          ? {
              OR: [
                { title: { contains: q, mode: 'insensitive' } },
                { description: { contains: q, mode: 'insensitive' } },
                { slug: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        creator: {
          select: { id: true, name: true, email: true, bio: true },
        },
        reviews: {
          select: {
            id: true,
            userId: true,
            patternId: true,
            rating: true,
            fitFeedback: true,
            title: true,
            comment: true,
            createdAt: true,
          },
        },
      },
      orderBy,
    });

    if (dbPatterns && dbPatterns.length > 0) {
      patterns = dbPatterns as unknown as MarketplacePattern[];
    } else {
      // Only fall back to SEEDED_PATTERNS if the DB has zero published patterns at all
      const totalPublished = await prisma.patternProduct.count({
        where: { isPublished: true },
      });
      if (totalPublished === 0) {
        shouldFallback = true;
      }
    }
  } catch (error) {
    console.warn('Prisma query failed, falling back to SEEDED_PATTERNS catalog:', error);
    shouldFallback = true;
  }

  if (shouldFallback) {
    patterns = SEEDED_PATTERNS.filter((p) => {
      if (category && p.category !== category) return false;
      if (method && p.draftingMethod !== method) return false;
      if (difficulty) {
        if (difficulty === 'MASTER') {
          if (p.difficulty !== 'MASTER' && p.difficulty !== 'ADVANCED') return false;
        } else if (p.difficulty !== difficulty) {
          return false;
        }
      }
      if (printEnabledBool && p.printEnabled === false) return false;
      if (isFreeBool !== undefined && (p.price === 0) !== isFreeBool) return false;
      if (maxPriceNum !== undefined && Number.isFinite(maxPriceNum) && p.price > maxPriceNum) {
        return false;
      }
      if (q) {
        const query = q.toLowerCase();
        const matchTitle = p.title.toLowerCase().includes(query);
        const matchDesc = p.description.toLowerCase().includes(query);
        const matchSlug = p.slug.toLowerCase().includes(query);
        const matchCreator = (p.creator?.name || '').toLowerCase().includes(query);
        if (!matchTitle && !matchDesc && !matchSlug && !matchCreator) return false;
      }
      return true;
    }).map((p) => ({
      ...p,
      coverImage: resolvePatternImage(p.coverImage, p.slug),
      galleryImages: p.galleryImages?.length
        ? p.galleryImages.map((img) => resolvePatternImage(img, p.slug))
        : [resolvePatternImage(p.coverImage, p.slug)],
      reviews: p.reviews?.length
        ? p.reviews
        : [
            {
              id: `rev-${p.id}`,
              userId: 'seed-user',
              patternId: p.id,
              rating: 5,
              fitFeedback: 'TRUE_TO_SIZE',
              comment: 'تنخور عالی و برش دقیق',
              createdAt: new Date().toISOString(),
            },
          ],
    }));

    if (sort === 'price_asc') {
      patterns.sort((a, b) => a.price - b.price);
    } else if (sort === 'popular') {
      patterns.sort((a, b) => (b.salesCount ?? 0) - (a.salesCount ?? 0));
    }
  }

  return (
    <div className="container mx-auto max-w-7xl px-4 py-8 space-y-8">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-l from-primary/10 via-background to-teal-500/10 border p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold">
            <Sparkles className="h-3.5 w-3.5" />
            <span>مارکت‌پلیس الگوی دوز (فایل دیجیتال + چاپ کاغذی)</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-black text-foreground">
            بازار الگوهای آماده و استاندارد خیاطی
          </h1>
          <p className="text-sm text-muted-foreground max-w-2xl leading-relaxed">
            الگوی مورد نظرتان را با سایزبندی کامل انتخاب کنید؛ فایل دیجیتال ۱:۱ (A4، A0، DXF) را آنی دانلود کنید یا نسخه پرینت‌شده کاغذی A0 را درب منزل تحویل بگیرید.
          </p>
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground pt-1">
            <span className="inline-flex items-center gap-1.5 font-semibold text-teal-700 dark:text-teal-300">
              <Printer className="h-4 w-4" />
              ارسال نسخه پرینت‌شده پلاتر A0 به سراسر ایران
            </span>
            <span>•</span>
            <span>تضمین دقت متدهای مولر، متریک و گرلاوین</span>
          </div>
        </div>

        <div className="shrink-0">
          <Link
            href="/creator/new"
            className="inline-flex items-center gap-2 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white px-5 py-3 text-xs sm:text-sm font-extrabold shadow-md transition-colors"
          >
            <Palette className="h-4 w-4" />
            <span>طراح هستید؟ الگوی خود را بفروشید</span>
          </Link>
        </div>
      </div>

      {/* Filter Bar Component */}
      <Suspense fallback={<div className="w-full bg-card border rounded-2xl p-5 h-44 animate-pulse" />}>
        <MarketplaceFilterBar
          filters={{
            category,
            method,
            difficulty,
            isFree: isFreeBool,
            printEnabled: printEnabledBool,
            sort,
            q,
          }}
        />
      </Suspense>

      {/* Result Count Bar */}
      <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
        <span>
          نمایش <strong className="text-foreground font-mono">{toPersianDigits(patterns.length)}</strong> الگوی آماده
        </span>
        <Link href="/library" className="text-primary font-bold hover:underline">
          مشاهده خریدها و سفارش‌های من ←
        </Link>
      </div>

      {/* Patterns Grid */}
      {patterns.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-12 text-center bg-card">
          <ShoppingBag className="mx-auto h-12 w-12 text-muted-foreground/50" />
          <h3 className="text-lg font-bold text-foreground mt-4">
            هیچ الگویی با این فیلترها یافت نشد
          </h3>
          <p className="text-xs text-muted-foreground mt-1">
            لطفاً فیلترها را تغییر داده یا از دکمه پاک کردن فیلترها استفاده فرمایید.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {patterns.map((pattern) => (
            <PatternCard key={pattern.id} pattern={pattern} />
          ))}
        </div>
      )}
    </div>
  );
}
