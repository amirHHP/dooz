import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import {
  MarketplacePattern,
  CATEGORY_LABELS_FA,
  DIFFICULTY_LABELS_FA,
  ProductCategory,
  PatternDifficulty,
  SEEDED_PATTERNS,
} from '@/types/marketplace';
import { resolvePatternImage } from '@/lib/pattern-image';
import { TechnicalFlat } from '@/components/marketplace/technical-flat';
import { FabricCalculator } from '@/components/marketplace/fabric-calculator';
import { TransformationAccordion } from '@/components/marketplace/transformation-accordion';
import { ReviewsSection } from '@/components/marketplace/reviews-section';
import { PatternBuyBox } from '@/components/marketplace/pattern-buy-box';
import { PatternSheetPreview } from '@/components/marketplace/pattern-sheet-preview';
import { ArrowRight, ShieldCheck, User } from 'lucide-react';
import { PatternImage } from '@/components/ui/pattern-image';

export const dynamic = 'force-dynamic';

interface PatternDetailPageProps {
  params: Promise<{ slug: string }>;
}

export default async function PatternDetailPage({ params }: PatternDetailPageProps) {
  const { slug } = await params;

  const session = await auth().catch(() => null);
  const currentUserId = session?.user?.id || null;
  const currentUserRole = session?.user?.role || null;

  let pattern: MarketplacePattern | null = null;
  let hasPurchased = false;
  let isDbRecord = false;

  try {
    const dbPattern = await prisma.patternProduct.findFirst({
      where: { OR: [{ slug }, { id: slug }] },
      include: {
        creator: {
          select: { id: true, name: true, email: true, bio: true },
        },
        steps: {
          orderBy: { stepOrder: 'asc' },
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
            user: { select: { name: true, email: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (dbPattern) {
      isDbRecord = true;
      const verifiedPurchases = await prisma.purchase.findMany({
        where: { patternId: dbPattern.id, status: 'COMPLETED' },
        select: { userId: true },
      });
      const verifiedUserIds = new Set(verifiedPurchases.map((p) => p.userId));

      if (currentUserId) {
        hasPurchased = verifiedUserIds.has(currentUserId);
      }

      const enrichedReviews = dbPattern.reviews.map((r) => ({
        ...r,
        isVerifiedPurchase: verifiedUserIds.has(r.userId),
      }));

      pattern = {
        ...(dbPattern as unknown as MarketplacePattern),
        reviews: enrichedReviews as any,
      };
    }
  } catch (error) {
    console.warn('Prisma lookup failed, falling back to SEEDED_PATTERNS:', error);
  }

  // Fallback to seeded patterns when DB is unreachable or unseeded
  if (!pattern) {
    const seeded = SEEDED_PATTERNS.find((p) => p.slug === slug || p.id === slug);
    if (!seeded) {
      notFound();
      return null;
    }

    const resolvedCover = resolvePatternImage(seeded.coverImage, seeded.slug);
    pattern = {
      ...seeded,
      coverImage: resolvedCover,
      galleryImages: seeded.galleryImages?.length
        ? seeded.galleryImages.map((img) => resolvePatternImage(img, seeded.slug))
        : [resolvedCover],
      creator: seeded.creator || {
        id: 'creator-mahsa',
        name: 'مهسا رادمنش',
        bio: 'مدرس طراحی الگو و مدلسازی به روش مولر آلمان با ۱۰ سال سابقه تدریس',
      },
      steps: seeded.steps || [
        {
          id: 'step-1',
          stepOrder: 1,
          title: 'انتقال پنس سرشانه به زیر بغل (برش فرانسوی)',
          description:
            'پنس بزرگ سرشانه با رسم خط زاویه‌دار به نوک سینه متصل شده، برش خورده و به زیر بغل (پنس پهلو) انتقال یافته تا تنخور جلو بدون چین و جذب بماند.',
        },
        {
          id: 'step-2',
          stepOrder: 2,
          title: 'اوزمان دادن برای ایجاد فرم استاندارد مدل',
          description:
            'خطوط کنترل الگو مشخص شده و اوزمان‌های استاندارد متناسب با متد الگو اعمال گردیده‌اند.',
        },
        {
          id: 'step-3',
          stepOrder: 3,
          title: 'تعیین حق درزها و زاپاس دوخت (Seam Allowances)',
          description:
            'حق درزهای استاندارد برای دور یقه ۱٫۰ سانتی‌متر، درزهای پهلو ۲٫۰ سانتی‌متر، و لبه پایین ۳٫۵ سانتی‌متر در نظر گرفته شده است.',
        },
      ],
      reviews: seeded.reviews || [
        {
          id: 'rev-01',
          userId: 'user-01',
          patternId: seeded.id,
          rating: 5,
          fitFeedback: 'TRUE_TO_SIZE',
          title: 'الگوی بسیار خوش‌دوخت و استاندارد',
          comment: 'بدون هیچ تغییری روی تن نشست. کیفیت فایل‌های PDF و برش عالی بود.',
          isVerifiedPurchase: true,
          createdAt: new Date().toISOString(),
          user: { name: 'فاطمه حسینی' },
        },
      ],
    };
  }

  if (!pattern) {
    notFound();
    return null;
  }

  const currentPattern: MarketplacePattern = pattern;
  const isCreator = Boolean(
    currentUserId &&
      (currentUserId === currentPattern.creatorId || currentUserRole === 'ADMIN')
  );

  // Respect draft visibility if non-owner tries to view unpublished DB record
  if (isDbRecord && currentPattern.isPublished === false && !isCreator) {
    notFound();
    return null;
  }

  const categoryLabel =
    CATEGORY_LABELS_FA[currentPattern.category as ProductCategory] || currentPattern.category;

  const difficultyLabel =
    DIFFICULTY_LABELS_FA[currentPattern.difficulty as PatternDifficulty] ||
    currentPattern.difficulty;

  const methodLabel =
    currentPattern.draftingMethod === 'MULLER'
      ? 'متد مولر آلمان'
      : currentPattern.draftingMethod === 'METRIC'
      ? 'متد متریک'
      : 'متد گرلاوین';

  return (
    <div className="container mx-auto max-w-6xl px-4 py-8 space-y-10">
      {/* Breadcrumb Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-4">
        <Link
          href="/marketplace"
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowRight className="h-4 w-4" />
          <span>بازگشت به بازار الگوها</span>
        </Link>
        <span className="text-xs bg-muted px-2.5 py-1 rounded-lg text-muted-foreground font-mono">
          شناسه الگو: {currentPattern.slug}
        </span>
      </div>

      {/* Garment Hero & Buy Box Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Gallery / Cover Image */}
        <div className="lg:col-span-5 space-y-3">
          <div className="aspect-[4/3] rounded-3xl bg-muted/60 overflow-hidden border shadow-sm">
            <PatternImage
              src={currentPattern.coverImage}
              slug={currentPattern.slug}
              alt={currentPattern.title}
              className="w-full h-full object-cover"
            />
          </div>

          {currentPattern.galleryImages && currentPattern.galleryImages.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {currentPattern.galleryImages.map((img, i) => (
                <div
                  key={i}
                  className="h-20 w-24 rounded-xl border overflow-hidden shrink-0 bg-muted"
                >
                  <PatternImage
                    src={img}
                    slug={currentPattern.slug}
                    alt={`${currentPattern.title} - ${i + 1}`}
                    className="w-full h-full object-cover"
                  />
                </div>
              ))}
            </div>
          )}

          {/* Creator Profile Card */}
          {currentPattern.creator && (
            <div className="rounded-2xl border bg-card p-4 flex items-center gap-4 shadow-sm">
              <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary shrink-0">
                <User className="h-6 w-6" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <span className="text-[11px] text-muted-foreground">طراح و مدرس الگو:</span>
                <h4 className="text-sm font-bold text-foreground truncate">
                  {currentPattern.creator.name || 'طراح دوز'}
                </h4>
                {currentPattern.creator.bio && (
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {currentPattern.creator.bio}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Details & PatternBuyBox */}
        <div className="lg:col-span-7 space-y-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold bg-primary text-primary-foreground px-3 py-1 rounded-full">
                {categoryLabel}
              </span>
              <span className="text-xs font-bold bg-muted text-foreground px-3 py-1 rounded-full border">
                {methodLabel}
              </span>
              <span className="text-xs font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-800/40 px-3 py-1 rounded-full">
                سطح: {difficultyLabel}
              </span>
              {currentPattern.isVerified && (
                <span className="inline-flex items-center gap-1 text-xs font-extrabold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 px-3 py-1 rounded-full">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>تایید فنی دوز</span>
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-foreground leading-snug">
              {currentPattern.title}
            </h1>

            <p className="text-sm text-muted-foreground leading-relaxed">
              {currentPattern.description}
            </p>
          </div>

          <PatternBuyBox
            pattern={currentPattern}
            hasPurchased={hasPurchased}
            isCreator={isCreator}
            isLoggedIn={Boolean(currentUserId)}
          />
        </div>
      </div>

      {/* Included File Formats, Sizes & Seam Allowance Sheet Preview */}
      <PatternSheetPreview pattern={currentPattern} />

      {/* Technical Flat Sketches */}
      <TechnicalFlat
        frontSvg={currentPattern.technicalFlatFront}
        backSvg={currentPattern.technicalFlatBack}
        title={`طرح فنی برداری: ${currentPattern.title}`}
      />

      {/* Category-Aware Smart Fabric Consumption Calculator */}
      <FabricCalculator
        category={currentPattern.category}
        fabricRequirements={currentPattern.fabricRequirements}
      />

      {/* Pattern Transformation Steps Accordion */}
      <TransformationAccordion steps={currentPattern.steps} />

      {/* Verified Reviews Section */}
      <ReviewsSection
        patternId={currentPattern.id}
        patternSlug={currentPattern.slug}
        reviews={currentPattern.reviews}
        hasPurchased={hasPurchased}
      />
    </div>
  );
}
